import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { validateJob } from "../job.mjs";
import { MAX_DEMOS, collectTakes, demoDir, demoJob, jobMaps, keepDemos, sceneMap, takeMoves } from "../multi-demo.mjs";
import { sequenceFile } from "../video-branding.mjs";
import { editScenes } from "../video-edit.mjs";
import { encodeShareCode } from "../share-code.mjs";

const ME = "76561197992597660", ENEMY = "76561197992597661";
const CODE = encodeShareCode({ matchId: "3712345678901234567", outcomeId: "3712345678901239999", tvPort: 1234 });
const scene = (demo, start, extra = {}) => ({
  demo, startTick: start, endTick: start + 640, steamId: ME, playerName: "Player", slot: 2, kills: [[start + 320, 1, 0]], ...extra,
});
const enemy = (start) => [{ steamId: ENEMY, playerName: "Gegner", slot: 5, tick: start + 320 }];
const job = (extra = {}) => ({
  format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_mirage", tickRate: 64, branding: {},
  demos: [{ map: "de_mirage", shareCode: CODE }, { map: "de_nuke" }, { map: "de_mirage" }],
  sequences: [scene(1, 5000, { enemies: enemy(5000) }), scene(0, 1000, { enemies: enemy(1000) }), scene(2, 3000), scene(0, 9000, { enemies: enemy(9000) })],
  ...extra,
});

test("ein Auftrag mit einer Demo bleibt genau wie bisher", () => {
  const { demos, ...single } = job();
  single.sequences = single.sequences.map(({ demo, ...s }) => s);
  const clean = validateJob(single);
  assert.equal("demos" in clean, false);
  assert.equal(clean.sequences.some((s) => "demo" in s), false);
  assert.deepEqual(jobMaps(clean), ["de_mirage"]);
});

test("mehrere Demos: Karte, Share-Code und Demo je Szene bleiben erhalten, auch beim zweiten Prüfen", () => {
  const clean = validateJob(job());
  assert.deepEqual(clean.demos, [{ map: "de_mirage", shareCode: CODE }, { map: "de_nuke" }, { map: "de_mirage" }]);
  assert.deepEqual(clean.sequences.map((s) => s.demo), [1, 0, 2, 0]);
  assert.deepEqual(validateJob(clean), clean);
  assert.deepEqual(clean.sequences.map((s) => sceneMap(clean, s)), ["de_nuke", "de_mirage", "de_mirage", "de_mirage"]);
  assert.deepEqual(jobMaps(clean), ["de_nuke", "de_mirage"]);
});

test("unpassende Angaben lehnt der Companion ab", () => {
  const bad = [
    { demos: [] }, { demos: [{ map: "de_nuke" }] }, { demos: Array(MAX_DEMOS + 1).fill({ map: "de_nuke" }) }, { demos: "x" },
    { demos: [{ map: "de_nuke" }, null, { map: "de_nuke" }] },
    { sequences: [scene(0, 1000), scene(1, 1000), scene(3, 1000)] },
    { sequences: [scene(0, 1000), scene(1, 1000), { ...scene(2, 1000), demo: undefined }] },
    // Eine Demo ohne Szene müsste niemand laden.
    { sequences: [scene(0, 1000), scene(1, 1000)] },
  ];
  for (const extra of bad) assert.throws(() => validateJob(job(extra)), undefined, JSON.stringify(extra).slice(0, 80));
  assert.throws(() => validateJob({ ...job(), demos: undefined }), undefined, "demo je Szene ohne Liste");
});

test("die Holo-Karte gehört zu einer Demo und fällt bei mehreren weg", () => {
  const clean = validateJob(job({ branding: { titles: { intro: "map", outro: "holo" }, map: { any: 1 } } }));
  assert.deepEqual(clean.branding.titles, { intro: "rewind", outro: "holo" });
  assert.equal("map" in clean.branding, false);
});

test("jede Demo wird ein eigener, gültiger Auftrag", () => {
  const clean = validateJob(job());
  const part = demoJob(clean, 0);
  assert.deepEqual(part.scenes, [1, 3]);
  assert.equal(part.job.map, "de_mirage");
  assert.equal(part.job.shareCode, CODE);
  assert.deepEqual(validateJob(part.job), part.job);
  assert.equal("shareCode" in demoJob(clean, 1).job, false);
});

test("fehlende Demos fallen heraus, die Reihenfolge der übrigen Szenen bleibt", () => {
  const clean = validateJob(job());
  assert.equal(keepDemos(clean, [0, 1, 2]), clean);
  const two = keepDemos(clean, [2, 0]);
  assert.deepEqual(two.sequences.map((s) => [s.demo, s.startTick]), [[0, 1000], [1, 3000], [0, 9000]]);
  assert.deepEqual(validateJob(two), two);
  const one = keepDemos(clean, [1]);
  assert.equal("demos" in one, false);
  assert.equal(one.map, "de_nuke");
  assert.deepEqual(validateJob(one), one);
});

test("jede Aufnahme bekommt ihre Nummer im ganzen Video", () => {
  const clean = validateJob(job());
  const moves = takeMoves(clean, clean, [0, 1, 2]);
  assert.ok(moves.every((m) => m.to));
  assert.ok(moves.every((m) => m.from.startTick === m.to.startTick && m.from.endTick === m.to.endTick));
  // Demo 1 hat zwei Szenen und zwei Gegner-Sichten, im ganzen Video sind es vier Szenen.
  assert.deepEqual(moves.filter((m) => m.demo === 0).map((m) => [m.from.number, m.to.number]), [[1, 2], [2, 4], [3, 6], [4, 7]]);
  assert.equal(new Set(moves.map((m) => m.to.number)).size, moves.length);
});

test("Dateien landen unter der neuen Nummer, auch wenn eine Demo und eine Gegner-Sicht fehlen", async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), "tecmon-multi-demo-"));
  const clean = validateJob(job()), kept = [0, 2], final = keepDemos(clean, kept);
  for (const demo of [0, 1, 2]) await mkdir(path.join(output, demoDir(demo), "1-sequence"), { recursive: true });
  const moves = takeMoves(clean, final, kept);
  const missing = moves.find((m) => !m.needed);
  for (const m of moves) if (m !== missing) await writeFile(path.join(output, demoDir(m.demo), sequenceFile(m.from, m.from.number - 1)), `${m.from.startTick}`);
  await collectTakes({ original: clean, job: final, kept, output, fileName: sequenceFile });
  const files = await readdir(output);
  assert.equal(files.some((f) => f.startsWith("demo-")), false);
  assert.equal(files.length, moves.length - 1);
  for (const [i, s] of final.sequences.entries()) assert.equal(await readFile(path.join(output, sequenceFile(s, i)), "utf8"), `${s.startTick}`);
});

test("fehlt eine Szene, bricht das Zusammenlegen ab", async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), "tecmon-multi-demo-"));
  const clean = validateJob(job());
  await assert.rejects(collectTakes({ original: clean, job: clean, kept: [0, 1, 2], output, fileName: sequenceFile }), { code: "ENOENT" });
});

test("Kills aus verschiedenen Demos zählen nie als ein Spielzug", () => {
  const two = (demo) => [scene(0, 1000), scene(demo, 1100, { kills: [[1500, 2, 0]] }), scene(2, 90000)];
  const play = (demo) => editScenes(validateJob(job({
    demos: [{ map: "de_mirage" }, { map: "de_nuke" }, { map: "de_mirage" }],
    sequences: [...two(demo), scene(1, 50000)],
  })));
  assert.equal(play(0)[1].kills[0].series, true);
  assert.equal(play(1)[1].kills[0].series, false);
  assert.equal(play(1)[1].kills[0].finale, false);
});
