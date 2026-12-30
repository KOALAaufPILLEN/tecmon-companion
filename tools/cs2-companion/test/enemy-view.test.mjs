import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, readFile, writeFile, readdir } from "node:fs/promises";
import { validateJob, recordingConfig } from "../job.mjs";
import { buildActions, jobSlots } from "../internal-recorder.mjs";
import { scriptPlan, scriptSource } from "../camera-script.mjs";
import { enemyTakes, enemyWindows, MAX_ENEMIES, MAX_ENEMY_TAKES } from "../enemy-view.mjs";
import { editGraph, editScenes, planEdit } from "../video-edit.mjs";
import { shortZones } from "../public/rewind/short-layout.js";
import { renderBranding, sequenceFile } from "../video-branding.mjs";
import { renderRewind } from "../rewind.mjs";
import { verifyBrandingPack, sha256 } from "../branding-assets.mjs";

const ME = "76561198000000001";
const FOES = ["76561198000000002", "76561198000000003", "76561198000000004"];
const enemy = (tick, k, extra = {}) => ({ tick, steamId: FOES[k], playerName: `Foe "${k}";quit`, slot: 5 + k, ...extra });
/** Double Kill bei 2,0 und 2,8 s, dritter Kill bei 7 s. */
const scene = (extra = {}) => ({
  startTick: 1000, endTick: 1640, steamId: ME, playerName: "Me", slot: 2,
  kills: [[1128, 1, 0], [1179, 2, 1], [1448, 3, 0]],
  enemies: [enemy(1179, 1), enemy(1128, 0)],
  ...extra,
});
const job = (sequences = [scene()], extra = {}) => ({
  format: "tecmon-cs2-job", version: 1, title: "Test", map: "de_mirage", tickRate: 64, branding: { enabled: true }, sequences, ...extra,
});

test("Auftrag nimmt nur Gegner an, die in dieser Szene sterben", () => {
  const [s] = validateJob(job()).sequences;
  assert.deepEqual(s.enemies.map((e) => [e.tick, e.steamId, e.slot]), [[1128, FOES[0], 5], [1179, FOES[1], 6]], "nach Zeit sortiert");
  assert.doesNotMatch(s.enemies[0].playerName, /[";]/, "keine Befehlstrenner im Namen");
  assert.equal(validateJob(job([scene({ enemies: undefined })])).sequences[0].enemies, undefined, "alte Webseiten senden nichts");
  assert.equal(validateJob(job([scene({ deathcam: "Foe" })])).sequences[0].enemies, undefined, "nie in einer Deathcam");
  for (const enemies of [
    [enemy(1129, 0)],
    [enemy(1128, 0, { steamId: ME })],
    [enemy(1128, 0, { steamId: Number(FOES[0]) })],
    [enemy(1128, 0, { slot: undefined })],
    [enemy(1128, 0, { slot: 2 })],
    [enemy(1128, 0), enemy(1179, 0)],
    Array(MAX_ENEMIES + 1).fill(enemy(1128, 0)),
    "alle",
  ]) assert.throws(() => validateJob(job([scene({ enemies })])), undefined, JSON.stringify(enemies));
  const many = Array.from({ length: MAX_ENEMY_TAKES / 2 + 1 }, () => scene());
  assert.throws(() => validateJob(job(many)), undefined, "Grenze für den ganzen Auftrag");
});

test("Jede Gegner-Sicht wird eine kurze Aufnahme ohne Ton hinter den Szenen", () => {
  const spec = validateJob(job([scene(), scene({ startTick: 1100, endTick: 1300, kills: [[1128, 1, 0]], enemies: [enemy(1128, 0)] })]));
  const takes = enemyTakes(spec);
  assert.deepEqual(takes.map((t) => [t.scene, t.number, t.startTick, t.endTick]), [[0, 3, 1000, 1166], [0, 4, 1051, 1217], [1, 5, 1100, 1166]], "nie außerhalb der eigenen Szene");
  const recording = recordingConfig(spec, "C:\\a.dem", "C:\\Out", "1080p60");
  assert.deepEqual(recording.sequences.map((s) => s.number), [1, 2, 3, 4, 5]);
  assert.deepEqual(recording.sequences.map((s) => s.recordAudio), [true, true, false, false, false]);
  const plan = buildActions(recording, { tickRate: 64, slots: jobSlots(spec) });
  const view = plan.find((p) => p.actions.some((a) => a.cmd.includes("/4-sequence"))).actions;
  assert.ok(view.some((a) => a.cmd === "spec_player 6" && a.tick === 1051), "Kamera beim Getöteten");
  assert.ok(view.some((a) => a.cmd.includes(`attackerMatch=x${ME}`)), "Killfeed zeigt den Kill des Spielers");
  assert.equal(jobSlots(validateJob(job([scene(), scene({ enemies: [enemy(1128, 0, { slot: 9 })] })]))), null, "widersprüchliche Slots nicht raten");
});

test("Kameraskript zählt die Gegner-Sichten mit, damit dort keine Kamerafahrt läuft", () => {
  const spec = validateJob(job([scene({ cuts: [{ tick: 1000, kind: "player" }, { tick: 1200, kind: "follow", distance: 160, height: 40, orbit: 0, angle: 0 }] })]));
  const plan = scriptPlan(spec);
  assert.equal(plan.scenes, 3);
  assert.deepEqual(plan.segments.map((s) => s.from), [1200], "nur in der eigentlichen Szene");
  assert.doesNotThrow(() => scriptSource(plan));
});

test("Beim Double Kill stehen beide Sichten gemeinsam im Bild und enden mit der Außenkamera", () => {
  const segments = [{ from: 0, to: 10, frames: 600, take: 0 }];
  const enemies = [{ t: 2, from: 0 }, { t: 2.8, from: 0.8 }, { t: 7, from: 5 }];
  const groups = enemyWindows({ enemies, segments, fps: 60 });
  assert.deepEqual(groups.map((g) => g.shows.map((s) => s.enemy)), [[0, 1], [2]]);
  for (const g of groups) {
    assert.ok(g.to - g.from >= 1.3 && g.to - g.from <= 3.6, "nur kurz");
    for (const s of g.shows) assert.ok(g.from < s.hit && g.to > s.hit + 0.3, "der Kill ist zu sehen");
  }
  const [short] = enemyWindows({ enemies: [{ t: 2, from: 0, view: 2.4 }], segments, fps: 60 });
  assert.ok(Math.abs(short.to - 2.4) < 1e-6);
  // Zeigt der Schnitt den Kill nicht, gibt es auch keine Sicht.
  assert.deepEqual(enemyWindows({ enemies, segments: [{ from: 0, to: 1.5, frames: 90, take: 0 }], fps: 60 }), []);
});

test("Splitscreen teilt das Bild mit dem Gegner, das TecMon-Overlay liegt darüber", () => {
  const spec = validateJob(job([scene()], { branding: { enabled: true, edit: { style: "split", slow: "some" } } }));
  const from = { video: "[g]", overlay: "[1:v]", audio: "[0:a]", enemies: [{ t: 2, from: 0, input: "[2:v:0]" }, { t: 2.8, from: 0.8, input: "[3:v:0]" }] };
  const graphs = {};
  for (const [name, enemies] of [["mit", from.enemies], ["ohne", undefined]]) {
    const part = { kind: "scene-rewind", scene: 0, duration: 10, overlay: true, from: { ...from, enemies } };
    for (const style of ["split", "lens", "cinema", "replay"]) {
      const edit = { style, slow: "some" };
      const plan = planEdit({ parts: [part], scenes: editScenes(spec), fps: 60, edit });
      const { graph, duration } = editGraph(plan, [part], { edit, width: 1920, height: 1080 });
      graphs[`${style}-${name}`] = { graph, duration };
      // Jede Marke wird genau einmal erzeugt und höchstens einmal gelesen.
      const made = graph.split(";").flatMap((c) => c.match(/(\[[a-z]\w*\])+$/)?.[0].match(/\[\w+\]/g) ?? []);
      assert.equal(new Set(made).size, made.length, `${style} ${name}`);
      assert.doesNotMatch(graph, /NaN|undefined|Infinity/);
    }
  }
  const { graph } = graphs["split-mit"];
  assert.ok(graph.includes("[2:v:0]") && graph.includes("[3:v:0]"));
  assert.ok(graph.lastIndexOf("[g0][h0]overlay") > graph.lastIndexOf("[n0"), "Overlay zuletzt");
  assert.ok(!graphs["split-ohne"].graph.includes("n0"), "ohne Gegner-Sicht wie bisher");
  for (const style of ["split", "lens", "cinema", "replay"])
    assert.equal(graphs[`${style}-mit`].duration, graphs[`${style}-ohne`].duration, "Gegner-Sicht verlängert das Video nicht");
});

test("Short: eigene Sicht oben, Gegner unten", () => {
  const spec = validateJob(job([scene()], { short: true, branding: { enabled: true, edit: { style: "split", slow: "some" } } }));
  const zones = shortZones(true);
  const from = { video: "[g]", overlay: "[1:v]", audio: "[0:a]", enemies: [{ t: 2, from: 0, input: "[2:v:0]" }, { t: 2.8, from: 0.8, input: "[3:v:0]" }] };
  const part = { kind: "scene-rewind", scene: 0, duration: 10, overlay: true, zones, from };
  const edit = { style: "split", slow: "some" };
  const { graph } = editGraph(planEdit({ parts: [part], scenes: editScenes(spec), fps: 60, edit }), [part], { edit, width: 1080, height: 1920 });
  assert.doesNotMatch(graph, /NaN|undefined|Infinity/);
  // Entscheidung vom 30.12.2026: nicht tauschen. Die Gegner stehen im Platz der zweiten Ansicht und verdecken nichts anderes.
  assert.ok(graph.includes(`overlay=0:${zones.game.y}:`), "eigene Sicht oben");
  [0, 1].forEach((k) => {
    assert.match(graph, new RegExp(`\\[n0f0_${k}\\]overlay=x='${k * 540}':y='${zones.view.y}\\+`), "Gegner unten nebeneinander");
    assert.match(graph, new RegExp(`crop=540:${zones.view.h}:[^;]*\\[n0f0_${k}\\]`));
  });
  // Dort stört sie nicht und fängt deshalb früher an als im Querformat.
  const segments = [{ from: 0, to: 10, frames: 600, take: 0 }], enemies = [{ t: 3, from: 1 }];
  assert.ok(enemyWindows({ enemies, segments, fps: 60, zone: zones.view })[0].from < enemyWindows({ enemies, segments, fps: 60 })[0].from);
  const made = graph.split(";").flatMap((c) => c.match(/(\[[a-z]\w*\])+$/)?.[0].match(/\[\w+\]/g) ?? []);
  assert.equal(new Set(made).size, made.length);
});

/** Ganzer Schnittlauf ohne echtes FFmpeg; `breaks` lässt jeden Graphen mit Gegner-Sicht scheitern. */
async function render({ missing = [], broken = [], breaks = false, branding = {} } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), "tm-enemy-"));
  const spec = validateJob(job([scene()], { branding: { enabled: true, ...branding } }));
  const assets = verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)));
  const files = [sequenceFile(spec.sequences[0], 0), ...enemyTakes(spec).map((t) => sequenceFile(t, t.number - 1))];
  for (const [i, file] of files.entries()) if (!missing.includes(i)) await writeFile(path.join(directory, file), "mock-source");
  const graphs = [], log = [];
  const result = await renderBranding({
    job: spec, directory, assets, slots: 2,
    rewind: (options) => renderRewind({
      ...options, edge: "fixture",
      draw: async ({ output }) => (await writeFile(output, "checked"), { path: output, sha256: sha256("checked") }),
    }),
    probe: async (_, file) => {
      if (broken.includes(files.indexOf(path.basename(file)))) throw new Error("kaputt");
      return { width: 1920, height: 1080, duration: 10, fps: 60, audio: false };
    },
    progress: (message) => log.push(message),
    execute: async ({ args, files: locked, cwd }) => {
      for (const item of locked) assert.equal(sha256(await readFile(item.path)), item.sha256);
      const output = args.at(-1);
      if (output.endsWith(".jpg")) return writeFile(output, Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(64)]));
      if (!args.includes("concat")) {
        const graph = await readFile(path.join(cwd, args[args.indexOf("-/filter_complex") + 1]), "utf8");
        const views = locked.filter((f) => files.indexOf(path.basename(f.path)) > 0).length;
        if (path.basename(output).endsWith("-1.mov")) graphs.push({ graph, views, inputs: args.filter((a) => a === "-i").length });
        if (breaks && graph.includes("n0")) throw new Error("Filter fehlt");
      }
      await writeFile(output, "mp4");
    },
  });
  assert.equal(await readFile(result, "utf8"), "mp4");
  assert.deepEqual(await readdir(path.join(directory, "branding-work")), []);
  return { graphs, log: log.join("\n") };
}

test("Schnitt sperrt und nutzt die Gegner-Sichten, auch ohne Videostil", async () => {
  for (const branding of [{}, { edit: { style: "split", slow: "some" } }]) {
    const { graphs, log } = await render({ branding });
    assert.equal(graphs.length, 1);
    const [{ graph, views, inputs }] = graphs;
    assert.equal(views, 2);
    assert.equal(inputs, 5, "Szene, Overlay, zwei Sichten, Stille");
    assert.ok(graph.includes("[2:v:0]") && graph.includes("[3:v:0]") && graph.includes("[4:a:0]"), "Stille hinter den Sichten");
    assert.match(log, /Gegner-Sichten im Video: 2 von 2/);
  }
});

test("Fehlt eine Gegner-Sicht oder scheitert ihr Filter, entsteht das Video trotzdem", async () => {
  const some = await render({ missing: [1], broken: [2] });
  assert.match(some.log, /Gegner-Sichten im Video: 0 von 2/);
  assert.ok(!some.graphs[0].graph.includes("[n0"));
  const retry = await render({ breaks: true, branding: { edit: { style: "split", slow: "some" } } });
  assert.doesNotMatch(retry.log, /Rewind nicht verfügbar/);
  assert.ok(retry.graphs[0].graph.includes("n0") && !retry.graphs.at(-1).graph.includes("n0"));
  assert.match(retry.graphs.at(-1).graph, /setpts='\(if\(/, "der Videostil bleibt erhalten");
});
