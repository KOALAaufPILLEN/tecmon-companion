import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import path from "node:path";
import os from "node:os";
import { verifyBrandingPack, sha256 } from "../branding-assets.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";
import { validateJob } from "../job.mjs";
import { SHORT_FRAME, SHORT_HEADER, SHORT_KEYS, SHORT_SAFE_BOTTOM, shortStage } from "../public/rewind/short-layout.js";
import { placeOnStage } from "../short-stage.mjs";
import { editGraph, planEdit } from "../video-edit.mjs";
import { cleanInputs, renderInputPanel, mousePath, shortScene, KEYS, KEY_MASK, SHORT, PAD } from "../input-overlay.mjs";

const packed = await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url));

function track(startTick, endTick, every = 4, withKeys = true) {
  const n = Math.round((endTick - startTick) / every) + 1;
  const out = { every, dx: [], dy: [], ...(withKeys ? { keys: [], gun: [] } : {}) };
  for (let i = 0; i < n; i++) {
    out.dx.push(Math.round(Math.sin(i / 5) * 80));
    out.dy.push(Math.round(Math.cos(i / 7) * 20));
    if (withKeys) {
      out.keys.push(i % 8 < 4 ? 1 : 2 | (1 << 9));
      out.gun.push(i < n / 2 ? 1 : 2);
    }
  }
  return out;
}
const base = (extra = {}) => ({
  format: "tecmon-cs2-job",
  version: 1,
  tickRate: 64,
  map: "de_mirage",
  title: "Highlights",
  sequences: [{ startTick: 128, endTick: 448, steamId: "76561198000000000", playerName: "KOALA", inputs: track(128, 448) }],
  ...extra,
});

test("inputs: only bounded integers that cover the scene", () => {
  const fail = () => {
    throw new Error("bad");
  };
  const ok = track(0, 320);
  assert.deepEqual(cleanInputs(ok, 0, 320, fail), ok);
  assert.equal(cleanInputs(undefined, 0, 320, fail), undefined);
  assert.ok(cleanInputs(track(0, 320, 4, false), 0, 320, fail), "keys may be missing (older analyses)");
  for (const broken of [
    { ...ok, every: 0 },
    { ...ok, every: 17 },
    { ...ok, dx: ok.dx.slice(1) },
    { ...ok, keys: ok.keys.map(() => KEY_MASK + 1) },
    { ...ok, gun: ok.gun.map(() => 6) },
    { ...ok, dx: ok.dx.map(() => 1.5) },
    { ...ok, dy: ok.dy.map(() => 99999) },
    { ...ok, extra: [1, 2] },
    { ...ok, keys: "w" },
  ])
    assert.throws(() => cleanInputs(broken, 0, 320, fail));
  // Messpunkte müssen zur Szene passen.
  assert.throws(() => cleanInputs(ok, 0, 3200, fail));
  assert.equal(KEYS.length, 13, "same bit list as INPUT_KEYS on the website");
});

test("short job: forces branding, both formats accept demo inputs, no inputs on deathcam", () => {
  const short = validateJob(base({ short: true, branding: { enabled: false } }));
  assert.equal(short.short, true);
  assert.equal(short.branding.enabled, true);
  for (const short of [true, false]) {
    const { branding } = validateJob(base({ short, branding: { enabled: false, intro: false, outro: false } }));
    assert.ok(branding.enabled && branding.intro && branding.outro);
  }
  assert.equal(short.sequences[0].inputs.every, 4);
  const normal = validateJob(base());
  assert.equal(normal.short, undefined);
  assert.deepEqual(normal.sequences[0].inputs, short.sequences[0].inputs);
  normal.sequences[0].deathcam = "Test";
  assert.equal(validateJob(normal).sequences[0].inputs, undefined);
  assert.throws(() => validateJob(base({ short: "yes" })));
  const long = base({ short: true });
  long.sequences = [{ startTick: 0, endTick: 64 * 181, steamId: "76561198000000000", playerName: "KOALA" }];
  assert.throws(() => validateJob(long), /3 Minuten/);
  long.sequences[0].endTick = 64 * 170;
  assert.equal(validateJob(long).sequences[0].endTick, 64 * 170);
  long.sequences[0].endTick++;
  assert.throws(() => validateJob(long), /2:50/);
  // Revalidation (recordingConfig) keeps the cleaned job unchanged.
  assert.deepEqual(validateJob(short), short);
});

test("input panel: valid APNG, merged identical frames, mouse path stays in the pad", () => {
  const inputs = track(0, 320);
  const png = renderInputPanel(inputs, { tickRate: 64, duration: 5 });
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = [];
  for (let o = 8; o < png.length; ) {
    const len = png.readUInt32BE(o);
    chunks.push({ type: png.toString("ascii", o + 4, o + 8), data: png.subarray(o + 8, o + 8 + len) });
    o += 12 + len;
  }
  const ihdr = chunks.find((c) => c.type === "IHDR").data;
  assert.equal(ihdr.readUInt32BE(0), SHORT.width);
  assert.equal(ihdr.readUInt32BE(4), SHORT.panelH);
  const frames = chunks.filter((c) => c.type === "fcTL");
  assert.equal(chunks.find((c) => c.type === "acTL").data.readUInt32BE(0), frames.length);
  const delays = frames.reduce((sum, f) => sum + f.data.readUInt16BE(20), 0);
  assert.equal(delays, 150, "5 s at 30 frames per second");
  // Erstes Bild vollständig und entpackbar.
  const first = inflateSync(chunks.find((c) => c.type === "IDAT").data);
  assert.equal(first.length, SHORT.panelH * (SHORT.width * 3 + 1));
  // Ohne Bewegung und ohne Tasten bleibt es ein einziges Bild.
  const still = { every: 4, dx: Array(81).fill(0), dy: Array(81).fill(0) };
  const quiet = renderInputPanel(still, { tickRate: 64, duration: 5 });
  assert.equal(quiet.toString("latin1").split("fcTL").length - 1, 1);
  for (const [x, y] of mousePath({ every: 4, dx: Array(50).fill(1800), dy: Array(50).fill(-1800) }, 64)) {
    assert.ok(Math.abs(x) <= PAD.w / 2 && Math.abs(y) <= PAD.h / 2);
  }
});

test("short scene graph: cropped gameplay, panel input, names only from locked files", () => {
  const graph = shortScene({ fps: 60, playerFile: "name-0.txt", mapFile: "caption-0.txt", inputs: track(0, 320), kills: [{ t: 1, n: 2 }] });
  // Mit Tasten steht das Spiel quadratisch und Pixel für Pixel im Fenster, ohne Tasten reicht es weiter nach unten.
  assert.match(graph, /crop=1080:1080,/);
  assert.match(graph, /\[2:v\]setsar=1,fps=60,.*\[pan\]/);
  assert.match(graph, /\[3:v\]scale=226:-1:flags=lanczos\[brand\]/);
  assert.ok(graph.includes("[4:v]scale=240:-1:flags=lanczos[site]"));
  assert.ok(graph.includes("textfile=name-0.txt:expansion=none"));
  assert.ok(graph.includes("text='DOUBLE KILL'"));
  for (const word of ["AIM TRAIL", "CTRL", "DEMO INPUTS"]) assert.ok(graph.includes("text='" + word + "'"));
  const noKeys = shortScene({ fps: 60, playerFile: "n.txt", mapFile: "m.txt", inputs: track(0, 320, 4, false) });
  assert.match(noKeys, /NO KEY DATA/);
  assert.ok(!graph.includes("KOALA"));
  const noPanel = shortScene({ fps: 30, playerFile: "n.txt", mapFile: "m.txt" });
  assert.doesNotMatch(noPanel, /\[pan\]/);
  assert.match(noPanel, /crop=1080:1304,/);
  assert.match(noPanel, /\[2:v\]scale=226:-1:flags=lanczos\[brand\]/);
});

test("renderBranding short: vertical titles and scenes with hashed APNG panels", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-short-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const job = base({ short: true, branding: { enabled: true, intro: true, outro: true } });
  job.sequences.push({ startTick: 900, endTick: 1220, steamId: "76561198000000001", playerName: "NiKo", inputs: track(900, 1220, 4, false) });
  const spec = validateJob(job);
  for (let i = 0; i < spec.sequences.length; i++) await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
  const seen = [];
  const final = await renderBranding({
    job: spec,
    directory: dir,
    assets: verifyBrandingPack(packed),
    motion: null,
    ffmpeg: "unused",
    launcher: "unused",
    slots: 1,
    probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 5, audio: true }),
    execute: async (request) => {
      for (const file of request.files) assert.equal(sha256(await readFile(file.path)), file.sha256);
      const out = path.basename(request.args.at(-1));
      seen.push(out);
      if (out.startsWith("scene-")) {
        const graph = await readFile(path.join(request.cwd, request.args[request.args.indexOf("-/filter_complex") + 1]), "utf8");
        assert.match(graph, /crop=/);
        const apng = request.args.indexOf("apng");
        assert.ok(apng > 0, "panel comes from an APNG file");
        assert.ok(request.files.some(f => path.basename(f.path) === "wordmark.png"));
        assert.equal(request.args[apng + 4], "wordmark.png");
        assert.equal(request.args[apng + 6], "address.png");
        assert.ok(request.files.some(f => path.basename(f.path) === "address.png"));
        assert.ok(request.files.some((f) => path.basename(f.path) === request.args[apng + 2]));
      }
      await writeFile(request.args.at(-1), "encoded fixture");
    },
  });
  assert.deepEqual(seen, [
    "intro.mp4", "scene-0.mp4", "scene-1.mp4", "outro.mp4",
    "cut-0-0.mov", "cut-0-1.mov", "cut-0-2.mov", "cut-0-3.mov", "tecmon-highlight.mp4",
  ]);
  assert.equal(path.basename(final), "tecmon-highlight.mp4");
});

test("landscape fallback protects the input layer, keeps silent audio mapped and omits deathcam inputs", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "tecmon-inputs-"));
  const job = base();
  job.sequences.push({ ...job.sequences[0], deathcam: "Other" });
  for (const [i, s] of job.sequences.entries()) await writeFile(path.join(directory, sequenceFile(s, i)), "fixture");
  const checked = [];
  await renderBranding({
    job, directory, assets: verifyBrandingPack(packed), ffmpeg: "fixture",
    probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 5, audio: false }),
    execute: async ({ files, args, cwd }) => {
      const out = path.basename(args.at(-1));
      if (out.startsWith("scene-")) {
        const panel = out === "scene-0.mp4";
        const graph = await readFile(path.join(cwd, args[args.indexOf("-/filter_complex") + 1]), "utf8");
        assert.equal(graph.includes("[5:v]setsar=1"), panel);
        assert.equal(graph.includes("DEMO INPUTS"), panel);
        assert.equal(args.includes("apng"), panel);
        assert.ok(args.includes(panel ? "6:a:0" : "5:a:0"));
        assert.equal(files.some(f => f.path.endsWith(".apng")), panel);
        for (const f of files) assert.equal(sha256(await readFile(f.path)), f.sha256);
        checked.push(out);
      }
      await writeFile(args.at(-1), "encoded");
    },
  });
  assert.deepEqual(checked, ["scene-0.mp4", "scene-1.mp4"]);
});

test("Shorts: feste Zonen, unten bleibt Platz für die Bedienelemente von YouTube", () => {
  const free = SHORT_FRAME.height - SHORT_SAFE_BOTTOM;
  for (const keys of [true, false]) {
    const stage = shortStage(keys);
    assert.equal(stage.y, SHORT_HEADER, "das Spiel beginnt unter der Kopfzeile");
    assert.equal(stage.w, SHORT_FRAME.width);
    for (const value of Object.values(stage)) assert.equal(value % 2, 0, "gerade Maße für yuv420p");
    assert.ok(stage.y + stage.h <= free);
    // Eine Aufnahme in 1080p wird nie mehr als etwa ein Fünftel vergrößert, mit Tasten gar nicht.
    assert.ok(stage.h / 1080 <= (keys ? 1 : 1.25));
  }
  const { y, h } = shortStage(true);
  assert.ok(SHORT_KEYS.y >= y + h, "Tasten liegen nie über dem Spiel");
  assert.ok(SHORT_KEYS.x + SHORT_KEYS.width <= SHORT_FRAME.width - 70);
});

test("Shorts: Videostile bleiben im Spielfenster, Kopfzeile und Tasten liegen unverändert darüber", () => {
  const stage = shortStage(true);
  const scenes = [{ kills: [[2, 1, 0], [5, 2, 0]].map(([t, n]) => ({ t, n })), keepHead: false }];
  for (const style of ["split", "lens", "comic", "cinema", "hard"]) {
    const edit = { style, slow: "some" };
    const graph = (extra) => {
      const parts = [{ kind: "scene-rewind", scene: 0, duration: 8, ...extra }];
      return editGraph(planEdit({ parts, scenes, fps: 60, edit }), parts, { edit, width: 1080, height: 1920 }).graph;
    };
    const chains = graph({ overlay: true, stage }).split(";");
    const compose = chains.findIndex((c) => c.includes(`overlay=0:${stage.y}`));
    const cover = chains.findIndex((c) => c.startsWith("[g0][h0]overlay=0:0"));
    assert.ok(compose > 0 && cover > compose, style);
    // Alles, was der Stil macht, steht vor dem Einsetzen auf die Fläche.
    assert.doesNotMatch(chains.slice(compose + 1).join(";"), /zoompan|edgedetect|alphamerge|eq=/, style);
    // Im FFmpeg-Ersatzweg sind Kopfzeile und Tasten schon im Bild: nur Schnitt und Tempo.
    assert.doesNotMatch(graph({}), /zoompan|edgedetect|alphamerge|crop=|eq=|vignette/, style);
  }
  assert.equal(placeOnStage("a", "b", stage).filter((c) => c.endsWith("[b]")).length, 1);
});
