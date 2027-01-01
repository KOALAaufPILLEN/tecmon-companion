import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readdir, symlink, readFile, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createSceneCleanup, SCENE_FILE, FINAL, TEMP_HOURS, ABORTED_HOURS, UNANSWERED_DAYS, DEMO_DAYS } from "../scene-cleanup.mjs";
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

test("Nach dem Highlight wird nur gefragt, bis zur Frist bleibt alles", async () => {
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
  await c.setAuto(false);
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

/* Selbst aufräumen (Nutzerwunsch 26.12.2026). Feste Uhr, Dateizeiten werden passend gesetzt. */
const HOUR = 3600_000, DAY = 24 * HOUR;
const START = Date.UTC(2026, 11, 26, 12);
const age = async (file, ms) => utimes(file, new Date(ms), new Date(ms));
/** Alle Dateien und Ordner unter dir auf eine Zeit setzen, innen zuerst. */
async function ageAll(dir, ms) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await ageAll(full, ms); else if (entry.isFile()) await age(full, ms);
  }
  await age(dir, ms);
}
async function aborted(jobs, id = OTHER, ms = START) {
  const dir = path.join(jobs, id);
  await mkdir(path.join(dir, "1-sequence", "take0000"), { recursive: true });
  await writeFile(path.join(dir, "1-sequence", "take0000", "video.mp4"), "r".repeat(500));
  await writeFile(path.join(dir, "1-sequence", "take0000", "audio.wav"), "a".repeat(100));
  await mkdir(path.join(dir, "branding-work"));
  await writeFile(path.join(dir, "branding-work", "part.mp4"), "b".repeat(50));
  await writeFile(path.join(dir, "sequence-1-tick-100-to-150.mp4"), "s".repeat(10));
  await writeFile(path.join(dir, "recording-diagnostics.txt"), "Protokoll");
  await writeFile(path.join(dir, "tecmon-job.json"), "{}");
  await ageAll(dir, ms);
  return dir;
}
async function cleaner(jobs, options = {}) {
  const clock = { now: START, busy: false };
  const c = await createSceneCleanup({ jobsDir: jobs, now: () => clock.now, busy: () => clock.busy, ...options });
  return { c, clock };
}

test("Abgebrochene Aufnahme verschwindet nach 24 Stunden, Auftrag und Diagnose bleiben", async () => {
  const { jobs, dir: ready } = await setup({ scenes: 0 });
  const dir = await aborted(jobs);
  const logs = [];
  const { c, clock } = await cleaner(jobs, { log: (m) => logs.push(m) });
  const [job] = await c.list();
  assert.deepEqual({ ...job, scenes: 0 }, { job: OTHER, state: "aborted", deleteAt: START + ABORTED_HOURS * HOUR, time: START, size: 660, scenes: 0 });
  assert.ok(!JSON.stringify(job).includes(jobs), "keine Pfade");
  clock.now += ABORTED_HOURS * HOUR - 1;
  await c.tick();
  assert.equal((await files(dir)).length, 5);
  clock.now += 11 * 60_000;
  await c.tick();
  assert.deepEqual(await files(dir), ["recording-diagnostics.txt", "tecmon-job.json", "tecmon-scenes.json"]);
  assert.ok((await files(ready)).includes(FINAL));
  assert.equal(logs.length, 1);
  assert.ok(!logs[0].includes(jobs), "keine Pfade im Protokoll");
  assert.deepEqual(await c.list(), []);
});

test("Alte Reste verschwinden nicht sofort nach dem Update", async () => {
  const { jobs } = await setup({ scenes: 0 });
  const dir = await aborted(jobs, OTHER, START - 60 * DAY);
  const { c, clock } = await cleaner(jobs);
  await c.tick();
  assert.ok((await files(dir)).includes("1-sequence"));
  // Ein Neustart verlängert die Frist nicht.
  const again = await createSceneCleanup({ jobsDir: jobs, now: () => clock.now });
  clock.now += ABORTED_HOURS * HOUR;
  await again.tick();
  assert.ok(!(await files(dir)).includes("1-sequence"));
});

test("Einzelszenen ohne Antwort nach 7 Tagen löschen, Highlight und fremde Dateien bleiben", async () => {
  const { jobs, dir } = await setup();
  await ageAll(dir, START);
  const { c, clock } = await cleaner(jobs);
  await c.finished(ID);
  assert.equal((await c.list())[0].deleteAt, START + UNANSWERED_DAYS * DAY);
  clock.now += UNANSWERED_DAYS * DAY - 1;
  await c.tick();
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
  clock.now += 11 * 60_000;
  await c.tick();
  assert.deepEqual(await files(dir), ["notes.mp4", "recording.json", FINAL, "tecmon-scenes.json"]);
});

test("„Alle behalten“ und „Behalten“ schützen auch vor dem Aufräumen", async () => {
  const { jobs, dir } = await setup();
  const rest = await aborted(jobs);
  const { c, clock } = await cleaner(jobs);
  await c.decide(ID, { mode: "all" });
  await c.leftover(OTHER, { keep: true });
  await assert.rejects(() => c.leftover(ID, { keep: false }), /Keine Reste/);
  await assert.rejects(() => c.leftover("../x", { keep: false }), /Auftrag nicht gefunden/);
  await assert.rejects(() => c.leftover(OTHER, {}), /Unbekannte Auswahl/);
  assert.deepEqual(await c.list(), []);
  clock.now += 400 * DAY;
  await c.tick();
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
  assert.ok((await files(rest)).includes("1-sequence"));
});

test("Gemerktes „alle behalten“ gilt auch für ältere Highlights ohne Antwort", async () => {
  const { jobs, dir } = await setup();
  const { c, clock } = await cleaner(jobs);
  await c.setRemember("all");
  clock.now += 400 * DAY;
  await c.tick();
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
});

test("Reste sofort löschen; laufende Aufnahme wird nie angezeigt oder gelöscht", async () => {
  const { jobs } = await setup({ scenes: 0 });
  const dir = await aborted(jobs);
  const { c, clock } = await cleaner(jobs);
  clock.busy = true;
  assert.deepEqual(await c.list(), []);
  for (const keep of [true, false]) await assert.rejects(() => c.leftover(OTHER, { keep }), /arbeitet gerade/);
  clock.now += 100 * DAY;
  await c.tick();
  assert.ok((await files(dir)).includes("1-sequence"));
  clock.busy = false;
  const result = await c.leftover(OTHER, { keep: false });
  assert.deepEqual(result, { failed: 0, freed: 660 });
  assert.deepEqual(await files(dir), ["recording-diagnostics.txt", "tecmon-job.json", "tecmon-scenes.json"]);
});

test("Geladene Demos 14 Tage nach der letzten Nutzung löschen, Fremdes bleibt", async () => {
  const { jobs } = await setup({ scenes: 0 });
  const make = async (parent, id, names) => {
    const dir = path.join(jobs, parent, id);
    await mkdir(dir, { recursive: true });
    for (const name of names) await writeFile(path.join(dir, name), "d".repeat(100));
    await ageAll(dir, START);
    return dir;
  };
  const base = "match730_003712345678901234567_0123456789_123";
  const own = await make("Downloads", ID, [`${base}.dem`, `${base}.tecmon-swap.dem`, `${base}.tecmon-swap.request.json`]);
  const mixed = await make("Auto-Demos", ID, [`${base}.dem`, "meine-notizen.txt"]);
  const used = await make("Browser-Demos", ID, ["match.dem"]);
  const foreign = await make("Downloads", "Meine Demos", ["match.dem"]);
  await writeFile(path.join(jobs, "match.dem"), "eigene Demo daneben");
  const { c, clock } = await cleaner(jobs);
  assert.deepEqual(await c.demos(), { count: 3, size: 500, deleteAt: START + DEMO_DAYS * DAY });
  clock.now += DEMO_DAYS * DAY - 1;
  await c.tick();
  assert.equal((await files(own)).length, 3);
  await age(path.join(used, "match.dem"), clock.now); // wieder benutzt
  clock.now += 11 * 60_000;
  await c.tick();
  assert.deepEqual(await files(path.join(jobs, "Downloads")), ["Meine Demos"]);
  assert.deepEqual(await files(mixed), ["meine-notizen.txt"]);
  assert.deepEqual(await files(used), ["match.dem"]);
  assert.deepEqual(await files(foreign), ["match.dem"]);
  assert.ok((await files(jobs)).includes("match.dem"));
  assert.equal((await c.demos()).count, 1);
});

test("Ausgeschaltet löscht TecMon nichts von selbst; Wiedereinschalten beginnt alle Fristen neu", async () => {
  const { jobs, dir } = await setup();
  const rest = await aborted(jobs);
  const demo = path.join(jobs, "Downloads", ID);
  await mkdir(demo, { recursive: true });
  await writeFile(path.join(demo, "match.dem"), "d");
  const { c, clock } = await cleaner(jobs);
  await c.setAuto(false);
  await assert.rejects(() => c.setAuto("ja"), /Unbekannte Auswahl/);
  clock.now += 100 * DAY;
  const again = await createSceneCleanup({ jobsDir: jobs, now: () => clock.now });
  assert.equal(again.state().auto, false);
  await again.tick();
  assert.deepEqual(await again.list(), []);
  assert.equal((await again.demos()).deleteAt, null);
  await again.setAuto(true);
  await again.tick();
  assert.equal((await files(dir)).filter((f) => SCENE_FILE.test(f)).length, 3);
  assert.ok((await files(rest)).includes("1-sequence"));
  assert.deepEqual(await files(demo), ["match.dem"]);
  assert.equal((await again.list()).find((j) => j.state === "aborted").deleteAt, clock.now + ABORTED_HOURS * HOUR);
});

test("Aufräumen folgt keinen Verknüpfungen", { skip: process.platform === "win32" }, async () => {
  const { jobs } = await setup({ scenes: 0 });
  const dir = await aborted(jobs);
  const outside = await mkdtemp(path.join(tmpdir(), "tecmon-outside-"));
  await writeFile(path.join(outside, "match.dem"), "fremd");
  await symlink(outside, path.join(dir, "2-sequence"));
  await symlink(outside, path.join(dir, "1-sequence", "link"));
  await symlink(outside, path.join(jobs, "22222222-2222-4333-8444-555555555555"));
  await symlink(outside, path.join(jobs, "Auto-Demos"));
  await mkdir(path.join(jobs, "Downloads"));
  await symlink(outside, path.join(jobs, "Downloads", ID));
  const { c, clock } = await cleaner(jobs);
  assert.equal((await c.demos()).count, 0);
  clock.now += 100 * DAY;
  await c.tick();
  assert.ok(!(await files(dir)).includes("1-sequence"));
  assert.deepEqual(await files(outside), ["match.dem"]);
});

test("Sprechblase nennt die Frist nur mit eingeschaltetem Aufräumen", () => {
  const job = (scenesAuto) => new Map([["a", { id: "a", status: "done", scenes: "ask", scenesAuto, job: { sequences: [{}] } }]]);
  assert.match(workState(job(true)).text, /nach 7 Tagen/);
  assert.doesNotMatch(workState(job(false)).text, /7 Tagen/);
});

test("Abgebrochenes Video aus mehreren Demos: auch die Ordner je Demo verschwinden", async () => {
  const { jobs } = await setup({ scenes: 0 });
  const dir = await aborted(jobs);
  await mkdir(path.join(dir, "demo-2", "1-sequence"), { recursive: true });
  await writeFile(path.join(dir, "demo-2", "1-sequence", "video.mp4"), "r".repeat(40));
  await ageAll(dir, START);
  const { c, clock } = await cleaner(jobs);
  assert.equal((await c.list())[0].size, 700);
  clock.now += ABORTED_HOURS * HOUR + 1;
  await c.tick();
  assert.deepEqual(await files(dir), ["recording-diagnostics.txt", "tecmon-job.json", "tecmon-scenes.json"]);
});
