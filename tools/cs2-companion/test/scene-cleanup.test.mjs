import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readdir, symlink, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createSceneCleanup, SCENE_FILE, FINAL, TEMP_HOURS } from "../scene-cleanup.mjs";
import { workState } from "../work-status.mjs";

const ID = "11111111-2222-4333-8444-555555555555";
const OTHER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
async function setup({ final = true, scenes = 3 } = {}) {
  const jobs = await mkdtemp(path.join(tmpdir(), "tecmon-scenes-"));
  const dir = path.join(jobs, ID);
  await mkdir(dir);
  if (final) await writeFile(path.join(dir, FINAL), "final-video");
  for (let i = 1; i <= scenes; i++) await writeFile(path.join(dir, `sequence-${i}-tick-${i * 100}-to-${i * 100 + 50}.mp4`), "x".repeat(i * 10));
  await writeFile(path.join(dir, "recording.json"), "{}");
  await writeFile(path.join(dir, "notes.mp4"), "fremd");
  return { jobs, dir };
}
const files = async (dir) => (await readdir(dir)).sort();

test("Szenendateien nur nach festem Muster", () => {
  assert.ok(SCENE_FILE.test("sequence-1-tick-100-to-150.mp4"));
  for (const bad of [FINAL, "notes.mp4", "../sequence-1-tick-1-to-2.mp4", "sequence-1-tick-1-to-2.mp4.lnk", "sequence-x-tick-1-to-2.mp4"])
    assert.ok(!SCENE_FILE.test(bad), bad);
});

test("Nach dem Highlight wird nur gefragt, ohne Antwort bleibt alles", async () => {
  const { jobs, dir } = await setup();
  let now = 1_000;
  const c = await createSceneCleanup({ jobsDir: jobs, now: () => now });
  assert.equal(await c.finished(ID), "ask");
  const before = await files(dir);
  now += 100 * 3600_000;
  await c.tick();
  assert.deepEqual(await files(dir), before);
  const [job] = await c.list();
  assert.equal(job.job, ID);
  assert.equal(job.state, "ask");
  assert.deepEqual(job.scenes.map((s) => s.number), [1, 2, 3]);
  assert.ok(!JSON.stringify(job).includes(jobs), "keine Pfade");
});

test("Einzelne behalten löscht nur andere Szenen, nie Highlight oder fremde Dateien", async () => {
  const { jobs, dir } = await setup();
  const c = await createSceneCleanup({ jobsDir: jobs });
  await c.finished(ID);
  const result = await c.decide(ID, { mode: "pick", keep: ["sequence-2-tick-200-to-250.mp4", "../recording.json", FINAL] });
  assert.equal(result.failed, 0);
  assert.equal(result.freed, 40);
  assert.deepEqual(await files(dir), ["notes.mp4", "recording.json", "sequence-2-tick-200-to-250.mp4", FINAL, "tecmon-scenes.json"]);
  assert.deepEqual(await c.list(), []);
});

test("Nur temporär löscht erst nach 24 Stunden, Highlight bleibt", async () => {
  const { jobs, dir } = await setup();
  let now = 5_000;
  const c = await createSceneCleanup({ jobsDir: jobs, now: () => now });
  await c.finished(ID);
  await c.decide(ID, { mode: "temp" });
  assert.equal((await c.list())[0].deleteAt, 5_000 + TEMP_HOURS * 3600_000);
  now += TEMP_HOURS * 3600_000 - 1;
  assert.equal(await c.tick(), 0);
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
  now += 1;
  assert.equal(await c.tick(), 1);
  assert.deepEqual(await files(dir), ["notes.mp4", "recording.json", FINAL, "tecmon-scenes.json"]);
});

test("Nie löschen, solange Aufnahme oder Branding läuft", async () => {
  const { jobs, dir } = await setup();
  let busy = true, now = 0;
  const c = await createSceneCleanup({ jobsDir: jobs, now: () => now, busy: () => busy });
  await c.finished(ID);
  const r = await c.decide(ID, { mode: "pick", keep: [] });
  assert.ok(r.later);
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
  assert.equal(await c.tick(), 0);
  busy = false;
  assert.equal(await c.tick(), 1);
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 0);
});

test("Gemerkte Wahl gilt für das nächste Highlight und bleibt nach Neustart", async () => {
  const { jobs } = await setup();
  const c = await createSceneCleanup({ jobsDir: jobs });
  await c.finished(ID);
  await c.decide(ID, { mode: "all", remember: true });
  const again = await createSceneCleanup({ jobsDir: jobs });
  assert.equal(again.state().remember, "all");
  const other = path.join(jobs, OTHER);
  await mkdir(other);
  await writeFile(path.join(other, FINAL), "v");
  await writeFile(path.join(other, "sequence-1-tick-1-to-2.mp4"), "s");
  assert.equal(await again.finished(OTHER), "all");
  assert.deepEqual(await again.list(), []);
  assert.equal(JSON.parse(await readFile(path.join(other, "tecmon-scenes.json"), "utf8")).state, "done");
  await assert.rejects(() => again.setRemember("pick"));
  await again.setRemember("");
  assert.equal(again.state().remember, "");
});

test("Ohne fertiges Highlight nichts fragen und nichts löschen; falsche IDs abgelehnt", async () => {
  const { jobs, dir } = await setup({ final: false });
  const c = await createSceneCleanup({ jobsDir: jobs });
  assert.equal(await c.finished(ID), null);
  await assert.rejects(() => c.decide(ID, { mode: "pick", keep: [] }), /Highlight fehlt/);
  await assert.rejects(() => c.decide("../x", { mode: "pick" }), /Auftrag nicht gefunden/);
  await assert.rejects(() => c.decide(ID, { mode: "weg" }), /Bitte wählen/);
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
});

test("Ältere Aufträge nur auf Wunsch zur Prüfung holen, ohne zu löschen", async () => {
  const { jobs, dir } = await setup();
  const c = await createSceneCleanup({ jobsDir: jobs });
  assert.deepEqual(await c.list(), []);
  assert.equal(await c.review(), 1);
  assert.equal(await c.review(), 0);
  assert.equal((await c.list())[0].state, "ask");
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
});

test("Verknüpfter Auftragsordner außerhalb wird abgelehnt", { skip: process.platform === "win32" }, async () => {
  const { jobs } = await setup();
  const outside = await mkdtemp(path.join(tmpdir(), "tecmon-outside-"));
  await writeFile(path.join(outside, FINAL), "v");
  await writeFile(path.join(outside, "sequence-1-tick-1-to-2.mp4"), "s");
  await symlink(outside, path.join(jobs, OTHER));
  const c = await createSceneCleanup({ jobsDir: jobs });
  await assert.rejects(() => c.decide(OTHER, { mode: "pick", keep: [] }), /Auftrag nicht gefunden/);
  assert.deepEqual((await readdir(outside)).sort(), ["sequence-1-tick-1-to-2.mp4", FINAL].sort());
});

test("Sprechblase nennt die Frage nach den Einzelszenen", () => {
  const job = (scenes) => new Map([["a", { id: "a", status: "done", scenes, job: { sequences: [{}] } }]]);
  assert.match(workState(job("ask")).text, /Einzelszenen behalten\?/);
  assert.match(workState(job("temp")).text, /24 Stunden/);
  assert.doesNotMatch(workState(job(null)).text, /Einzelszenen/);
});

test("Auftrag nach dem Upload löschen: nur der eigene Ordner, nie während der Arbeit", async () => {
  const { jobs, dir } = await setup();
  const other = path.join(jobs, OTHER);
  await mkdir(other);
  await writeFile(path.join(other, FINAL), "anderes-video");
  let busy = true;
  const cleanup = await createSceneCleanup({ jobsDir: jobs, busy: () => busy });
  await assert.rejects(cleanup.removeJob(ID), /arbeitet gerade/);
  assert.ok((await readdir(jobs)).includes(ID));
  busy = false;
  for (const bad of ["../x", "..", "", OTHER + "/..", 42]) await assert.rejects(cleanup.removeJob(bad));
  await symlink(other, path.join(jobs, "22222222-2222-4333-8444-555555555555"), "dir");
  await assert.rejects(cleanup.removeJob("22222222-2222-4333-8444-555555555555"), /nicht gefunden/);
  assert.equal(await cleanup.removeJob(ID), true);
  const left = await readdir(jobs);
  assert.ok(!left.includes(ID));
  assert.equal(await readFile(path.join(other, FINAL), "utf8"), "anderes-video", "ältere Videos bleiben");
  void dir;
});
