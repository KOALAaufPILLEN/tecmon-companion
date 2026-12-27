import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { cleanMusic, musicWav, planMusic, renderMusic, MUSIC_TRACKS, MAX_SEED } from "../video-music.mjs";
import { mixMusic, musicScenes, MUSIC_CAPABILITY } from "../music-mix.mjs";
import { crossfadeGraph } from "../cyber-hud.mjs";
import { rewindCuts } from "../rewind.mjs";
import { validateJob } from "../job.mjs";
import { jobProgress } from "../job-progress.mjs";
import { sha256, verifyBrandingPack } from "../branding-assets.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";

const ENGINE_SHA256 = "7f810ca636805fb9a592834d47cdcff5846aa2b1c0e1d32a6d61171b51f24658";
const scenes = [
  { start: 5, end: 13, kills: [[8.2, 1], [10.1, 2]] },
  { start: 14.1, end: 24, kills: [[16.7, 1], [18.2, 2], [19.9, 3], [22.4, 4]] },
  { start: 24, end: 33, kills: [[29.3, 1]] },
];
const job = {
  format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_dust2", tickRate: 64,
  sequences: [
    { startTick: 640, endTick: 768, steamId: "76561198000000000", playerName: "A", kills: [[704, 1, 0]] },
    { startTick: 1000, endTick: 1128, steamId: "76561198000000001", playerName: "B", kills: [[1064, 1, 1]] },
  ],
};

test("Musik-Engine ist dieselbe Datei wie auf der Webseite und lädt nichts nach", async () => {
  const code = await readFile(new URL("../video-music.mjs", import.meta.url), "utf8");
  // Ändert sich die Datei, auch lib/videoMusic/engine.mjs im Repo tecmon und beide Prüfsummen erneuern.
  assert.equal(sha256(Buffer.from(code)), ENGINE_SHA256);
  assert.doesNotMatch(code, /^import |\bimport\(|\bfetch\(|https?:/m);
});

test("Nur bekannte Stile und begrenzte Werte kommen aus dem Auftrag", () => {
  assert.equal(MUSIC_CAPABILITY, "video-music-v1");
  assert.deepEqual(cleanMusic({ track: "dnb", level: "high", seed: 12, file: "C:\\x.mp3" }), { track: "dnb", level: "high", seed: 12 });
  assert.deepEqual(cleanMusic({ track: "trap", level: "9", seed: MAX_SEED + 1 }), { track: "trap", level: "normal", seed: 0 });
  for (const bad of [null, "dnb", [], {}, { track: "__proto__" }, { track: "constructor" }, { track: "a;movie=x" }])
    assert.equal(cleanMusic(bad), null);
  assert.deepEqual(validateJob({ ...job, branding: { music: { track: "phonk", seed: 3 } } }).branding.music, { track: "phonk", level: "normal", seed: 3 });
  assert.equal(validateJob({ ...job, branding: { music: { track: "mp3" } } }).branding.music, undefined);
  assert.equal(validateJob(job).branding.music, undefined, "ältere Aufträge bleiben ohne Musik");
});

test("Der Plan legt Akzente genau auf jeden Kill und bleibt im Video", () => {
  for (const track of Object.keys(MUSIC_TRACKS)) {
    const plan = planMusic({ track, seed: 7, scenes });
    assert.equal(plan.start, 5);
    assert.equal(plan.end, 33);
    assert.equal(plan.kills.length, 7);
    assert.ok(plan.onBeat >= 4, `${track}: ${plan.onBeat} von 7 Kills auf einem Schlag`);
    assert.ok(plan.beats.every((t, i) => !i || t > plan.beats[i - 1]));
    assert.ok(plan.sections.some((s) => s.type === "drop"));
  }
});

test("Gleicher Auftrag ergibt dieselbe Musik, eine andere Variante eine andere", async () => {
  const short = [{ start: 1, end: 5, kills: [[3, 1]] }];
  const wav = (seed) => musicWav(planMusic({ track: "trap", seed, scenes: short }), { rate: 8000 });
  const [a, b, c] = [await wav(1), await wav(1), await wav(2)];
  assert.equal(sha256(Buffer.from(a)), sha256(Buffer.from(b)));
  assert.notEqual(sha256(Buffer.from(a)), sha256(Buffer.from(c)));
  assert.equal(Buffer.from(a.subarray(0, 4)).toString(), "RIFF");
  let peak = 0, sum = 0, n = 0;
  for await (const [left] of renderMusic(planMusic({ track: "trap", seed: 1, scenes: short }), { rate: 8000 }))
    for (const x of left) { assert.ok(Number.isFinite(x)); peak = Math.max(peak, Math.abs(x)); sum += x * x; n++; }
  assert.ok(peak <= 1 && Math.sqrt(sum / n) > 0.02, "hörbar und nicht übersteuert");
});

test("Randfälle: ohne Kills, eine sehr kurze Szene, viele Szenen", () => {
  assert.ok(planMusic({ track: "dnb", seed: 0, scenes: [{ start: 5, end: 25, kills: [] }] }).beats.length > 10);
  assert.ok(planMusic({ track: "dnb", seed: 0, scenes: [{ start: 5, end: 5.4, kills: [[5.2, 1]] }] }));
  const many = Array.from({ length: 40 }, (_, i) => ({ start: 5 + i * 30, end: 35 + i * 30, kills: Array.from({ length: 5 }, (_, k) => [10 + i * 30 + k * 3, k + 1]) }));
  const at = performance.now();
  const plan = planMusic({ track: "synthwave", seed: 5, scenes: many });
  assert.equal(plan.kills.length, 200);
  assert.ok(performance.now() - at < 5000);
});

test("Szenenzeiten stimmen in beiden Schnittarten", () => {
  const parts = [
    { kind: "rewind-intro", duration: 5 },
    { kind: "scene", duration: 2, scene: 0 },
    { kind: "switch", duration: 1.1 },
    { kind: "scene", duration: 2, scene: 1 },
    { kind: "outro", duration: 5 },
  ];
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1 / 60, `${a} ≠ ${b}`);
  const hard = musicScenes(parts, rewindCuts(parts, 60).starts, validateJob(job));
  near(hard[0].start, 5); near(hard[0].kills[0][0], 6); near(hard[1].start, 8.1); near(hard[1].kills[0][0], 9.1);
  const soft = crossfadeGraph(parts, 60);
  // Überblendung vom Intro 0,3 s, Spielerwechsel hart, Outro 0,45 s.
  near(soft.starts[1], 4.7); near(soft.starts[3], 7.8); near(soft.starts[4] + 5, soft.duration);
});

test("Branding mischt die Musik als gesperrte Datei; ohne Auswahl bleibt alles wie bisher", async () => {
  const pack = verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)));
  for (const music of [undefined, { track: "dnb", level: "low", seed: 4 }]) {
    const dir = await mkdtemp(path.join(tmpdir(), "tecmon-music-"));
    const spec = validateJob({ ...job, branding: music ? { music } : {} });
    for (let i = 0; i < 2; i++) await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
    const log = [];
    let last;
    await renderBranding({
      job: spec, directory: dir, assets: pack, progress: (m) => log.push(m),
      probe: async () => ({ width: 1280, height: 720, fps: 30, duration: 2, audio: true }),
      execute: async (request) => {
        last = { ...request, graph: null };
        const g = request.args.indexOf("-/filter_complex");
        if (g > 0) last.graph = await readFile(path.join(request.cwd, request.args[g + 1]), "utf8");
        for (const file of request.files) assert.equal(sha256(await readFile(file.path)), file.sha256);
        await writeFile(request.args.at(-1), "encoded fixture");
      },
    });
    const wav = last.files.filter((f) => f.path.endsWith("music.wav"));
    if (!music) {
      assert.equal(wav.length, 0);
      assert.ok(last.args.includes("concat"));
      assert.ok(!log.some((m) => m.startsWith("Musik")));
      continue;
    }
    assert.equal(wav.length, 1);
    assert.ok(last.args.includes("[mix]") && last.args.includes("music.wav"));
    assert.match(last.graph, /sidechaincompress=.*alimiter=/);
    assert.match(last.graph, /\[5:a\]aresample=48000,aformat=channel_layouts=stereo,volume=0\.28/);
    assert.ok(log.some((m) => /^Musik passend/.test(m)));
    assert.match(jobProgress({ status: "branding", log: "Musik passend zu Schnitten und Kills wird berechnet …" }).detail, /Musik/);
  }
});

test("Der Mischgraph kennt nur feste Lautstärken", () => {
  assert.match(mixMusic("[0:a]anull[a]", 3, "0,movie=x"), /volume=0\.5,/);
});
