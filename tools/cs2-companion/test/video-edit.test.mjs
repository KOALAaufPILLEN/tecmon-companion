import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { rewindCuts } from "../rewind.mjs";
import { cleanEdit, editEffects, editGraph, editScenes, planEdit, EDIT_STYLES, SLOW_LEVELS } from "../video-edit.mjs";
import { validateJob } from "../job.mjs";
import { jobProgress } from "../job-progress.mjs";
import { sha256, verifyBrandingPack } from "../branding-assets.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";

const job = {
  format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_dust2", tickRate: 64,
  sequences: [
    { startTick: 640, endTick: 1152, steamId: "76561198000000000", playerName: "A", kills: [[904, 1, 1], [1010, 2, 0]] },
    { startTick: 2000, endTick: 2512, steamId: "76561198000000001", playerName: "B", kills: [[2264, 1, 1]] },
  ],
};

test("Der Edit-Stil nimmt nur bekannte Kennungen aus dem Auftrag", () => {
  assert.deepEqual(cleanEdit({ style: "hard", slow: "all", filter: "movie=x" }), { style: "hard", slow: "all" });
  assert.deepEqual(cleanEdit({ style: "clean", slow: "9" }), { style: "clean", slow: "off" });
  for (const bad of [null, "hard", [], {}, { style: "__proto__" }, { style: "constructor" }]) assert.equal(cleanEdit(bad), null);
  const branding = (b) => validateJob({ ...job, branding: b }).branding;
  assert.equal(branding({ edit: { style: "cinema" } }).edit.style, "cinema");
  assert.equal(branding({}).edit, undefined, "ältere Aufträge bleiben gleich");
});

const parts = [
  { kind: "rewind-intro", duration: 5 },
  { kind: "scene", scene: 0, duration: 14 },
  { kind: "switch", duration: 1.1 },
  { kind: "scene", scene: 1, duration: 9 },
  { kind: "scene", scene: 2, duration: 8 },
  { kind: "outro", duration: 5 },
];
const scenes = [
  { kills: [{ t: 5.3, count: 1 }, { t: 7.9, count: 2 }, { t: 8.1, count: 3, series: true, finale: true }], keepHead: false },
  { kills: [{ t: 3.3, count: 1, finale: true }], keepHead: true },
  { kills: [], keepHead: false },
];

test("Kein Kill fällt weg, die Bilder gehen genau auf und nur Vor- und Nachlauf werden kürzer", () => {
  for (const style of Object.keys(EDIT_STYLES))
    for (const slow of SLOW_LEVELS) {
      const plan = planEdit({ parts, scenes, fps: 60, edit: { style, slow } });
      const hits = plan.parts.flatMap((p) => p.hits);
      assert.equal(hits.length, 4, "jeder Kill bleibt im Video");
      assert.equal(hits.some((h) => h.slow > 0), slow !== "off");
      for (const [i, p] of plan.parts.entries()) {
        assert.equal(p.segments.reduce((s, x) => s + x.frames, 0), p.frames);
        for (const [k, s] of p.segments.entries()) {
          assert.ok(s.from >= -1e-9 && s.to <= parts[i].duration + 1e-6 && s.to > s.from);
          if (k) assert.ok(Math.abs(s.from - p.segments[k - 1].to) < 1e-6, "in der Szene fehlt nichts");
        }
        const first = p.segments[0].from, last = p.segments.at(-1).to;
        const kills = parts[i].scene === undefined ? [] : scenes[parts[i].scene].kills;
        for (const { t } of kills) assert.ok(t > first && t < last);
        if (!EDIT_STYLES[style].tight || !kills.length) assert.ok(first === 0 && Math.abs(last - parts[i].duration) < 1e-6, "ungekürzt");
      }
      assert.equal(plan.parts[3].segments[0].from, 0, "ein Kamera-Intro bleibt ganz");
      if (EDIT_STYLES[style].tight) assert.ok(Math.abs(plan.parts[1].segments[0].from - 2.7) < 1e-6 && Math.abs(plan.parts[1].segments.at(-1).to - 10.5) < 1e-6);
    }
});

test("Zeitlupe gibt es nur auf Wunsch und an den gewählten Kills", () => {
  const off = planEdit({ parts, scenes, fps: 60, edit: { style: "clean", slow: "off" } });
  assert.ok(Math.abs(off.duration - 42.1) < 0.02);
  const few = planEdit({ parts, scenes, fps: 60, edit: { style: "clean", slow: "few" } });
  assert.ok(few.duration > off.duration + 0.8);
  assert.deepEqual(few.parts.flatMap((p) => p.hits.map((h) => h.slow > 0)), [false, false, true, true]);
});

/** Kills je Szene als `[Sekunde, Nummer in der Runde, Kopfschuss]`; Szenen laufen 2 s vor bis 1,25 s nach den Kills. */
const slowIn = (list, slow) => {
  const spec = { tickRate: 64, sequences: list.map(({ who = "1", kills }) => {
    const start = Math.round((kills[0][0] - 2) * 64);
    return { steamId: who, startTick: start, endTick: Math.round((kills.at(-1)[0] + 1.25) * 64), kills: kills.map(([s, n, hs = 0]) => [Math.round(s * 64), n, hs]) };
  }) };
  const own = spec.sequences.map((s, i) => ({ kind: "scene", scene: i, duration: (s.endTick - s.startTick) / 64 }));
  return planEdit({ parts: own, scenes: editScenes(spec), fps: 60, edit: { style: "hard", slow } }).parts.map((p) => p.hits.map((h) => (h.slow > 0 ? 1 : 0)).join(""));
};

test("Zeitlupe kommt am Ende eines Spielzugs und bei schnellen Kill-Serien, nicht nach jedem Kill", () => {
  // Vier Kills einer Runde als einzelne Szenen, dann eine Runde mit nur einem Kill, dann das Videoende.
  const round = [{ kills: [[100, 1, 1]] }, { kills: [[110, 2, 1]] }, { kills: [[125, 3, 1]] }, { kills: [[140, 4]] }];
  const lone = { kills: [[300, 1, 1]] }, end = { kills: [[500, 1]] };
  for (const level of ["few", "some"]) assert.deepEqual(slowIn([...round, lone, end], level), ["0", "0", "0", "1", "0", "1"], level);
  assert.deepEqual(slowIn([...round, lone, end], "all"), ["1", "1", "1", "1", "1", "1"]);
  // Drei schnelle Kills in einer Szene, der vierte erst viel später: Serie und Rundenende.
  const spray = [{ kills: [[100, 1, 1], [101.5, 2, 1], [104, 3]] }, { kills: [[130, 4]] }];
  assert.deepEqual(slowIn(spray, "some"), ["001", "1"]);
  assert.deepEqual(slowIn(spray, "few"), ["000", "1"]);
  // Dieselbe Serie auf zwei Szenen verteilt zählt genauso, die Reihenfolge im Video ist egal.
  assert.deepEqual(slowIn([{ kills: [[130, 3]] }, { kills: [[103, 2]] }, { kills: [[100, 1]] }], "some"), ["1", "1", "1"]);
  assert.deepEqual(slowIn([{ kills: [[100, 1]] }, { kills: [[103, 2]] }, { kills: [[130, 3]] }], "some"), ["0", "1", "1"]);
  // Kills verschiedener Spieler bilden keinen gemeinsamen Spielzug.
  assert.deepEqual(slowIn([{ who: "1", kills: [[100, 1]] }, { who: "2", kills: [[102, 2]] }, { who: "1", kills: [[300, 1]] }], "some"), ["0", "0", "1"]);
});

test("Der Graph besteht nur aus festen Filtern; Blitze kommen höchstens dreimal je Sekunde", () => {
  for (const style of Object.keys(EDIT_STYLES))
    for (const [width, height] of [[1920, 1080], [1080, 1920]]) {
      const edit = { style, slow: "all" };
      const plan = planEdit({ parts, scenes, fps: 60, edit });
      const { graph, duration } = editGraph(plan, parts, { edit, width, height });
      assert.equal(duration, plan.duration);
      assert.doesNotMatch(graph, /NaN|undefined|Infinity|movie|https?:|tmix/);
      assert.match(graph, /concat=n=6:v=1:a=1\[v\]\[a\]$/);
      assert.equal(/\[t1\]overlay/.test(graph), EDIT_STYLES[style].bars && width > height, "Kinobalken nur im Querformat");
    }
  const close = { hits: Array.from({ length: 6 }, (_, i) => ({ t: 1 + i * 0.1, count: i + 1, slow: 0 })), duration: 4 };
  const { filters } = editEffects({ part: close, style: "hard", fps: 60, width: 1920, height: 1080, index: 0 });
  const flash = filters.match(/eq=brightness='min\(0\.6,(.*?)\)':eval/)[1].match(/gte\(t,([\d.]+)\)/g).map((x) => Number(x.slice(6, -1)));
  assert.ok(flash.every((t, i) => !i || t - flash[i - 1] >= 0.33));
});

test("Jeder Stil hat ein eigenes Bild; Pixelwerte wachsen mit der Bildhöhe", () => {
  // Muss zu EDIT_STYLES in lib/videoEdit.ts der Webseite passen.
  assert.deepEqual(Object.keys(EDIT_STYLES), ["clean", "cinema", "hard", "quick", "neon", "mono", "retro", "gold", "focus"]);
  const part = { hits: [{ t: 1, count: 1, slow: 0.8 }], duration: 4 };
  const render = (style, height = 1080) => editEffects({ part, style, fps: 60, width: (height * 16) / 9, height, index: 0 }).filters;
  assert.equal(new Set(Object.keys(EDIT_STYLES).map((s) => render(s))).size, 9);
  assert.match(render("retro"), /chromashift=cbh=3:crh=-3,/);
  assert.match(render("retro", 2160), /chromashift=cbh=6:crh=-6,/);
  assert.match(render("mono"), /hue=s='min\(1,if\(gte\(t,1\)/, "Farbe erst ab dem Treffer");
  assert.equal(editEffects({ part: { hits: [], duration: 4 }, style: "mono", fps: 60, width: 1920, height: 1080, index: 0 }).filters.includes("hue=s='min(1,0)'"), true);
});

test("TecMon-Overlay läuft im selben Tempo mit und liegt unverändert über Effekten und Kinobalken", () => {
  const layered = parts.map((p) => (p.kind === "scene" ? { ...p, overlay: true } : p));
  const at = layered.findIndex((p) => p.overlay);
  const edit = { style: "hard", slow: "all" };
  const plan = planEdit({ parts: layered, scenes, fps: 60, edit });
  const { graph } = editGraph(plan, layered, { edit, width: 1920, height: 1080 });
  const steps = graph.split(";");
  const layer = steps.find((s) => s.startsWith(`[${at}:v:1]`));
  assert.doesNotMatch(layer, /perspective|eq=|hue|vignette|gblur/);
  const clock = (step) => step.match(/setpts='([^']+)'/)[1];
  assert.equal(clock(layer), clock(steps.find((s) => s.startsWith(`[${at}:v:0]`))), "gleiches Tempo wie das Spiel");
  assert.ok(steps.includes(`[g${at}][h${at}]overlay=0:0:eof_action=repeat,format=yuv420p[v${at}]`), "zuletzt aufgelegt");
  // Scheitert der Edit, setzt auch der einfache Schnitt das Overlay wieder ein.
  assert.match(rewindCuts(layered, 60, { width: 1920, height: 1080 }).graph, new RegExp(`\\[g${at}\\]\\[h${at}\\]overlay=0:0`));
});

test("Kills und Vorlauf kommen aus dem geprüften Auftrag", () => {
  const list = editScenes(validateJob(job));
  assert.deepEqual(list[0].kills.map((k) => [k.t, k.count, k.series, k.finale]), [[4.125, 1, false, false], [5.78125, 2, true, true]]);
  assert.equal(list[0].keepHead, false);
  const cut = (tick) => editScenes({ tickRate: 64, sequences: [{ startTick: 0, kills: [[200, 1, 0]], cuts: [{ kind: "follow", tick }] }] })[0].keepHead;
  assert.deepEqual([cut(0), cut(210)], [true, false], "nur eine Kamera vor dem ersten Kill hält den Vorlauf");
});

test("Branding nutzt den Edit-Stil und fällt bei Fehlern auf den normalen Schnitt zurück", async () => {
  const pack = verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)));
  async function run(branding, { fail = () => false } = {}) {
    const dir = await mkdtemp(path.join(tmpdir(), "tecmon-edit-"));
    await mkdir(dir, { recursive: true });
    const spec = validateJob({ ...job, branding });
    for (let i = 0; i < 2; i++) await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
    const log = [], finals = [];
    await renderBranding({
      job: spec, directory: dir, assets: pack, progress: (m) => log.push(m),
      probe: async () => ({ width: 1280, height: 720, fps: 30, duration: 8, audio: true }),
      execute: async (request) => {
        const g = request.args.indexOf("-/filter_complex");
        for (const file of request.files) assert.equal(sha256(await readFile(file.path)), file.sha256);
        if (path.basename(request.args.at(-1)) === "tecmon-highlight.mp4") {
          const name = g > 0 ? request.args[g + 1] : "concat";
          finals.push({ name, args: request.args, files: request.files, graph: g > 0 ? await readFile(path.join(request.cwd, name), "utf8") : "" });
          if (fail(name)) throw new Error("Filter fehlt");
        }
        await writeFile(request.args.at(-1), "encoded fixture");
      },
    });
    return { log, finals };
  }
  const good = await run({ edit: { style: "hard", slow: "few" } });
  assert.deepEqual(good.finals.map((x) => x.name), ["edit-0.graph"]);
  assert.ok(good.finals[0].args.includes("[a]"));
  assert.match(good.finals[0].graph, /perspective=/);
  assert.match(jobProgress({ status: "branding", log: good.log.at(-1) }).detail, /Zeitlupe und Effekte/);
  const plain = await run({ edit: { style: "hard", slow: "few" } }, { fail: (name) => name.startsWith("edit-") });
  assert.equal(plain.finals.length, 2);
  assert.doesNotMatch(plain.finals.at(-1).name, /^edit-/, "das Video entsteht in jedem Fall");
  const old = await run({});
  assert.equal(old.finals[0].name, "concat");
  assert.ok(!old.log.some((m) => /Edit-Stil/.test(m)));
});
