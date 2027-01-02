import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, readFile, writeFile, readdir, stat } from "node:fs/promises";
import { validateJob, recordingConfig } from "../job.mjs";
import { buildActions, jobSlots } from "../internal-recorder.mjs";
import { scriptPlan } from "../camera-script.mjs";
import { CINEMA_SHOTS, MAX_HERO, cinemaPieces, cinemaTakes, heroMoment } from "../cinema-shots.mjs";
import { editGraph, editScenes, planEdit, PLAIN_EDIT } from "../video-edit.mjs";
import { shortZones } from "../short-stage.mjs";
import { heroFilm, heroFrame, heroMask, heroScene } from "../hero-frame.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";
import { renderRewind } from "../rewind.mjs";
import { verifyBrandingPack, sha256 } from "../branding-assets.mjs";

const still = (from) => Array.from({ length: 7 }, (_, i) => [from + i * 6, 100, 5, 80, -4, 170, 50]);
const scene = (extra = {}) => ({
  startTick: 1000, endTick: 1640, steamId: "76561198000000001", playerName: "Me", slot: 2,
  kills: [[1448, 1, 0]], cinema: { shot: "hero", keys: still(1472) }, ...extra,
});
const job = (sequences = [scene()], extra = {}) => ({
  format: "tecmon-cs2-job", version: 1, title: "Test", map: "de_mirage", tickRate: 64, branding: { enabled: true }, sequences, ...extra,
});

/** Kleines Bild: gemusterte Wand, davor eine Figur mit Kopf, daneben ihr Schatten und ein Blutfleck. */
const W = 320, H = 180;
function pair({ figure = true, cut = false } = {}) {
  const frame = Buffer.alloc(W * H * 3), plate = Buffer.alloc(W * H * 3), real = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, wall = 130 + ((x >> 4) + (y >> 4)) % 2 * 18, noise = ((x * 7 + y * 13) % 5) - 2, mid = cut ? 20 : 180;
    const body = figure && (Math.hypot(x - mid, y - 60) < 18 || (Math.abs(x - mid) < 34 && y > 76));
    const shade = figure && !body && Math.abs(x - mid - 40) < 30 && y > 110 ? 0.65 : 1, blood = Math.hypot(x - 40, y - 40) < 3;
    real[i] = body ? 1 : 0;
    [wall + 20, wall, wall - 30].forEach((v, c) => {
      plate[i * 3 + c] = blood ? [120, 10, 10][c] : v + noise;
      frame[i * 3 + c] = body ? [38, 44, 60][c] + noise : v * shade - noise;
    });
  }
  return { frame, plate, real };
}

test("Die Figur wird sauber getrennt; Schatten und Blut gehören nicht dazu", () => {
  const { frame, plate, real } = pair(), { mask, box } = heroMask(frame, plate, W, H);
  const wrong = mask.reduce((sum, v, i) => sum + (v !== real[i] ? 1 : 0), 0), size = real.reduce((a, b) => a + b, 0);
  assert.ok(wrong < size * 0.06, `${wrong} von ${size}`);
  assert.ok(Math.abs(box.left - 147) <= 3 && Math.abs(box.right - 213) <= 3 && Math.abs(box.top - 43) <= 3, JSON.stringify(box));
});

test("Ein Durchblick zwischen Arm und Körper bleibt frei, eine dunkle Figur bekommt Licht", () => {
  const { frame, plate } = pair();
  // Lücke von 5 × 9 Pixeln, in Full HD etwa 30 × 54: Dort steht in beiden Bildern dieselbe Wand.
  for (let y = 120; y < 129; y++) for (let x = 190; x < 195; x++) for (let c = 0; c < 3; c++) frame[(y * W + x) * 3 + c] = plate[(y * W + x) * 3 + c];
  const { mask } = heroMask(frame, plate, W, H);
  assert.equal(mask[124 * W + 192], 0, "Durchblick");
  assert.equal(mask[124 * W + 180], 1, "Figur daneben");
  const { lift } = heroScene(frame, plate, W, H);
  assert.ok(lift > 1.4 && lift <= 1.6, `${lift}`);
});

test("Dunkles Haar vor einer dunklen Wand bekommt keine Löcher", () => {
  // Gemessen in einer echten Aufnahme: Haar vor Wand 42 und 40 mit Unterschied 7 und 9, Holsterlücke vor Wand 64 mit Unterschied 4.
  for (const [wall, change, open] of [[42, 7, false], [40, 8, false], [62, 7, false], [64, 4, true], [190, 7, true]]) {
    const { frame, plate } = pair();
    for (let y = 85; y < 95; y++) for (let x = 172; x < 184; x++) for (let c = 0; c < 3; c++) {
      plate[(y * W + x) * 3 + c] = wall;
      frame[(y * W + x) * 3 + c] = wall - change;
    }
    assert.equal(heroMask(frame, plate, W, H).mask[90 * W + 178], open ? 0 : 1, `Wand ${wall}, Unterschied ${change}`);
  }
});

test("Ohne klare Figur gibt es kein Heldenbild", () => {
  const same = pair({ figure: false });
  assert.equal(heroMask(same.frame, same.plate, W, H), null, "niemand im Bild");
  const edge = pair({ cut: true });
  assert.equal(heroMask(edge.frame, edge.plate, W, H), null, "am Rand abgeschnitten");
  assert.equal(heroMask(Buffer.alloc(W * H * 3, 250), same.plate, W, H), null, "das ganze Bild ist anders");
});

test("Der Übergang ist nahtlos, die Figur bleibt scharf und nichts blitzt", () => {
  const { frame, plate } = pair(), film = heroScene(frame, plate, W, H);
  const mean = (b) => b.reduce((a, v) => a + v, 0) / b.length;
  const off = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
  assert.ok(off(heroFrame(film, 0), frame) < 1.5, "beginnt mit dem angehaltenen Bild");
  let before = mean(frame);
  for (let u = 0; u <= 1; u += 0.05) {
    const light = mean(heroFrame(film, u));
    assert.ok(Math.abs(light - before) < 16, `kein Lichtsprung bei ${u.toFixed(2)}`);
    before = light;
  }
  const end = heroFrame(film, 1), at = (b, x, y) => b[(y * W + x) * 3 + 2];
  assert.ok(at(end, 180, 140) > 60 && at(end, 180, 140) < 100, "Figur scharf und nur etwas heller");
  assert.ok(mean(end) < mean(frame), "Hintergrund dunkler");
});

test("Der eigene Thread schreibt alle Bilder; falsche Größen werden abgelehnt", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "tm-hero-")), file = path.join(directory, "film.rgb"), { frame, plate } = pair();
  assert.equal(await heroFilm({ frame, plate, width: W, height: H, count: 5, file }), true);
  assert.equal((await stat(file)).size, W * H * 3 * 5);
  assert.equal(await heroFilm({ frame, plate: plate.subarray(3), width: W, height: H, count: 5, file: `${file}2` }), false);
  assert.equal(await heroFilm({ frame, plate: frame, width: W, height: H, count: 5, file: `${file}2` }), false);
  assert.deepEqual(await readdir(directory), ["film.rgb"]);
});

test("Ein Heldenbild sind zwei Aufnahmen derselben Ticks, die zweite ohne Spieler; danach sind alle wieder da", () => {
  const spec = validateJob(job([scene(), scene({ cinema: undefined })], { xray: true }));
  const [take, plate, ...rest] = cinemaTakes(spec, 0);
  assert.equal(rest.length, 0);
  assert.deepEqual([take.number, plate.number, plate.plate, take.plate], [3, 4, true, undefined]);
  assert.deepEqual([plate.startTick, plate.endTick, plate.keys], [take.startTick, take.endTick, take.keys]);
  assert.deepEqual(scriptPlan(spec).segments.map((s) => s.scene), [3, 4], "dieselbe Kamera für beide");
  const recording = recordingConfig(spec, "C:\\a.dem", "C:\\Out", "1080p60"), plan = buildActions(recording, { tickRate: 64, slots: jobSlots(spec) });
  const of = (n) => plan.find((p) => p.actions.some((a) => a.cmd.includes(`/${n}-sequence`))).actions.map((a) => a.cmd);
  assert.deepEqual([1, 2, 3, 4].map((n) => of(n).filter((c) => c.startsWith("r_drawcsplayers"))), [["r_drawcsplayers 1"], ["r_drawcsplayers 1"], ["r_drawcsplayers 1"], ["r_drawcsplayers 0"]]);
  assert.ok(of(1).includes("spec_show_xray 1") && of(3).includes("spec_show_xray 0") && of(4).includes("spec_show_xray 0"), "keine Umrisse anderer im Heldenbild");
  const portrait = validateJob(job([scene({ cinema: { shot: "portrait", keys: still(1484).slice(0, 6) } })]));
  assert.doesNotMatch(JSON.stringify(buildActions(recordingConfig(portrait, "C:\\a.dem", "C:\\Out", "1080p60"), { tickRate: 64, slots: jobSlots(portrait) })), /r_drawcsplayers/, "ohne Heldenbild bleibt der Befehl weg");
  assert.throws(() => validateJob(job(Array.from({ length: MAX_HERO + 1 }, () => scene()))));
});

test("Das Bild hält genau dort an, wo das Tempo wechselt, und jedes Bild wird einmal gezeigt", () => {
  const window = { shot: "hero", from: 7.375, to: 7.9375 }, pieces = cinemaPieces(window, [], 60);
  assert.equal(pieces.length, 2);
  assert.ok(Math.abs(pieces[1].from - heroMoment(window)) < 1e-9);
  assert.equal(pieces[1].speed, 60 / CINEMA_SHOTS.hero.fps);
});

/** Ganzer Schnittlauf ohne echtes FFmpeg; Einzelbilder und Aufnahmen kommen aus dem Test. */
async function render({ missing = false, figure = true, short = false } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), "tm-hero-")), spec = validateJob(job(undefined, { short })), { frame, plate } = pair({ figure });
  const takes = cinemaTakes(spec, 0), files = [sequenceFile(spec.sequences[0], 0), ...takes.map((t) => sequenceFile(t, t.number - 1))];
  for (const [i, file] of files.entries()) if (!(missing && i === 2)) await writeFile(path.join(directory, file), `mock-${i}`);
  const assets = verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)));
  const log = [], runs = [], cuts = [];
  await renderBranding({
    job: spec, directory, assets, slots: 2,
    rewind: (options) => renderRewind({ ...options, edge: "fixture", draw: async ({ output }) => (await writeFile(output, "checked"), { path: output, sha256: sha256("checked") }) }),
    probe: async (_, file) => ({ width: W, height: H, duration: path.basename(file) === files[0] ? 10 : (takes[0].endTick - takes[0].startTick) / 64, fps: 60, audio: false }),
    progress: (message) => log.push(message),
    execute: async ({ args, files: locked }) => {
      for (const item of locked) assert.equal(sha256(await readFile(item.path)), item.sha256, "nur geprüfte Dateien");
      const output = args.at(-1), name = path.basename(output);
      assert.ok(!args.includes("-") && !args.includes("pipe:0"), "keine Rohbilder über stdin");
      if (name === "hero-2-a.rgb") return writeFile(output, frame);
      if (name === "hero-2-b.rgb") return writeFile(output, plate);
      if (name === "hero-2.mp4") runs.push(args);
      if (locked.some((f) => /hero-2\.mp4$/.test(f.path))) cuts.push(name);
      if (output.endsWith(".jpg")) return writeFile(output, Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(64)]));
      await writeFile(output, "mp4");
    },
  });
  assert.deepEqual(await readdir(path.join(directory, "branding-work")), [], "nichts bleibt liegen");
  return { log: log.join("\n"), runs, cuts };
}

test("Schnitt: Das Heldenbild ersetzt die Aufnahme ab dem Anhalten", async () => {
  const { log, runs, cuts } = await render();
  assert.match(log, /Spieler freigestellt/);
  assert.match(log, /Kinofahrten im Video: 1 von 1/);
  assert.equal(runs.length, 1);
  assert.match(runs[0].join(" "), /-framerate 240 .*overlay=0:0/);
  assert.ok(cuts.length, "das Spielbild nimmt die neue Datei");
});

test("Fehlt das leere Bild oder ist niemand zu erkennen, bleibt das ruhige Porträt und das Video entsteht", async () => {
  for (const options of [{ missing: true }, { figure: false }]) {
    const { log, runs, cuts } = await render(options);
    assert.match(log, /ruhigen Porträt/);
    assert.match(log, /Kinofahrten im Video: 1 von 1/);
    assert.deepEqual([runs.length, cuts.length], [0, 0]);
  }
});

test("Haut vor einer ähnlich gefärbten Wand zerlegt die Kontur nicht", () => {
  const { frame, plate } = pair();
  // Der Unterschied liegt zwischen SAME und DIFFERENT. Die Lücke läuft seitlich ins Freie.
  for (let y = 61; y < 68; y++) for (let x = 170; x < 207; x++) for (let c = 0; c < 3; c++) {
    const o = 3 * (y * W + x) + c;
    frame[o] = plate[o] - (x < 197 ? 14 : 0);
  }
  const { mask } = heroMask(frame, plate, W, H);
  assert.equal(mask[64 * W + 180], 1, "Kinn");
  assert.equal(mask[64 * W + 205], 0, "Wand");
});

test("Short nimmt nur ein stehendes Heldenbild nach der letzten Salve mit zwei synchronen Spuren auf", () => {
  const cinema = { shot: "hero", keys: [...still(1482).slice(0, 5), still(1508)[0]] };
  const make = (extra = {}) => validateJob(job([scene({ cinema, fire: [1448, 1459, 1470], ...extra })], { short: true }));
  const spec = make(), [take, plate] = cinemaTakes(spec);
  assert.deepEqual(take.keys, cinema.keys);
  assert.deepEqual([take.startTick, take.endTick, take.fps, plate.fps, plate.plate], [1466, 1516, 240, 60, true]);
  assert.deepEqual(take.keys, plate.keys);
  assert.equal(scriptPlan(spec).segments.length, 2);
  assert.deepEqual(recordingConfig(spec, "a.dem", "Out", "1080p60").sequences.map((s) => !!s.cinemaView), [false, true, true]);
  assert.throws(() => validateJob(job([scene(), scene()], { short: true })));
  const moving = structuredClone(cinema);
  moving.keys[1][1]++;
  for (const extra of [{ kills: [] }, { kills: [[1470, 1, 0]] }, { cinema: moving }, { cinema: { ...cinema, shot: "portrait" } },
    ...[1471, 1482, 1492, 1508, 1524].map((t) => ({ fire: [t] }))]) {
    assert.equal(cinemaTakes(make(extra)).length, 0);
  }
});

test("Im Short bleibt die zweite Sicht frei, das Heldenbild passt oben und alle Schüsse liegen davor", () => {
  const spec = validateJob(job([scene({ fire: [1448, 1459, 1470] })], { short: true }));
  const window = { shot: "hero", from: 482 / 64, to: 508 / 64 };
  const cinema = { shot: "hero", from: 466 / 64, to: 516 / 64, input: "[2:v:0]" };
  for (const duo of [true, false]) for (const keys of [true, false]) {
    const zones = shortZones(duo, keys);
    const part = { kind: "scene-rewind", scene: 0, duration: 10, overlay: true, zones, from: { video: "[g]", overlay: "[1:v]", audio: "[0:a]", cinema } };
    const plan = planEdit({ parts: [part], scenes: [{ ...editScenes(spec)[0], cinema: window }], fps: 60, edit: PLAIN_EDIT });
    const [cut] = plan.parts;
    const start = cut.segments.slice(0, cut.segments.findIndex((s) => s.tag === "cine")).reduce((n, s) => n + s.frames, 0);
    assert.ok(cut.protectedFrames.length && cut.protectedFrames.every(([, end]) => end < start));
    const { graph } = editGraph(plan, [part], { edit: PLAIN_EDIT, width: 1080, height: 1920 });
    assert.ok(graph.includes(`crop=${zones.game.w}:${zones.game.h}:(iw-ow)`));
    assert.ok(graph.includes(`[k0p]overlay=0:${zones.game.y}:eof_action=pass`));
    assert.ok(graph.indexOf("[k0p]overlay") < graph.indexOf("[g0][h0]overlay"));
    cut.protectedFrames.push([start, start + 2]);
    const guarded = editGraph(plan, [part], { edit: PLAIN_EDIT, width: 1080, height: 1920 });
    assert.ok(guarded.graph.includes("*not(between(t,"), "auch die gerundeten Schutzfenster im fertigen Schnitt zählen");
  }
});

test("Heldenbild läuft durch den Short-Schnitt mit und ohne brauchbare Freistellung", async () => {
  for (const missing of [false, true]) {
    const { log, runs } = await render({ short: true, missing });
    assert.equal(runs.length, missing ? 0 : 1);
    assert.match(log, missing ? /ruhigen Porträt/ : /Spieler freigestellt/);
    assert.doesNotMatch(log, /einfacherer Versuch/);
  }
});
