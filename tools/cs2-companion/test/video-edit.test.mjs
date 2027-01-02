import test from "node:test";
import { MUSIC_TRACKS } from "../video-music-tracks.mjs";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { rewindCuts } from "../rewind.mjs";
import { cleanEdit, editEffects, editGraph, editScenes, planEdit, sceneEdit, MAX_TURNS, EDIT_FX, EDIT_V7_CAPABILITY, EDIT_V8_CAPABILITY, EDIT_V9_CAPABILITY, jobEdit, withoutSlow, EDIT_STYLES, SLOW_LEVELS } from "../video-edit.mjs";
import { FIRE_FREE, KILL_FREE } from "../video-layers.mjs";
import { shortZones } from "../short-stage.mjs";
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

/** Alles, was eine Szene sieht: erst der durchlaufende Look, dann die Effekte, die rund um jeden Schuss verschwinden. */
const look = (args) => {
  const all = editEffects(args);
  return { ...all, filters: [all.base, all.filters].filter(Boolean).join(",") };
};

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

test("Durchlauf: Die Effekte wechseln von Szene zu Szene, geprüft wie jede Mischung", () => {
  const edit = cleanEdit({ style: "mix", slow: "some", fx: ["impact", "bleach"], turns: [["steel", "spin", "movie=x"], ["nix"], "cyber", ["cyber", "neon", "mirror"]] });
  assert.deepEqual(edit, { style: "mix", slow: "some", fx: ["bleach", "impact"], turns: [["steel", "spin"], ["mirror", "cyber"].sort((a, b) => Object.keys(EDIT_FX).indexOf(a) - Object.keys(EDIT_FX).indexOf(b))] });
  assert.equal(cleanEdit({ style: "mix", turns: Array(40).fill(["push"]) }).turns.length, MAX_TURNS);
  assert.equal(cleanEdit({ style: "mix", slow: "off", fx: [], turns: [[], null] }), null);
  assert.equal("turns" in cleanEdit({ style: "hard", slow: "off", turns: [["push"]] }), false, "fertige Stile haben keinen Durchlauf");
  // Der Wechsel geht vor, danach beginnt er von vorn; Intro und Outro bleiben außen vor.
  assert.ok(sceneEdit(edit, 0).fx.includes("steel") && !sceneEdit(edit, 0).fx.includes("bleach"));
  assert.ok(sceneEdit(edit, 1).fx.includes("cyber") && sceneEdit(edit, 1).fx.includes("impact"));
  assert.deepEqual(sceneEdit(edit, 2), sceneEdit(edit, 0));
  assert.deepEqual(sceneEdit(edit, undefined).fx, edit.fx);
  // Jede Szene sieht genau so aus, als hätte man ihre Mischung allein gewählt.
  const whole = planEdit({ parts, scenes, fps: 60, edit });
  assert.equal(whole.parts.flatMap((p) => p.hits).length, 4);
  for (const i of [1, 3, 4]) {
    const size = { width: 1920, height: 1080 }, graph = (e) => editGraph({ parts: [whole.parts[i]], fps: 60, duration: whole.parts[i].duration }, [parts[i]], { edit: e, ...size }).graph;
    assert.equal(graph(edit), graph(sceneEdit(edit, parts[i].scene)), `Szene ${parts[i].scene}`);
  }
  assert.notEqual(editGraph(whole, parts, { edit, width: 1920, height: 1080 }).graph, editGraph(whole, parts, { edit: { ...edit, turns: undefined }, width: 1920, height: 1080 }).graph);
});

test("Regie: eigene Effekte je Szene gehen Durchlauf und Grundmischung vor, geprüft wie jede Mischung", () => {
  const asked = (edit, ...fx) => validateJob({ ...job, sequences: job.sequences.map((s, i) => (fx[i] === undefined ? s : { ...s, fx: fx[i] })), branding: { edit } });
  const mix = { style: "mix", slow: "some", fx: ["bleach", "impact"] };
  const ready = asked(mix, ["photo", "spin", "movie=x", "photo"], ["nix"]);
  assert.deepEqual(ready.sequences.map((s) => s.fx), [cleanEdit({ style: "mix", fx: ["photo", "spin"] }).fx, undefined], "nur bekannte Kennungen");
  for (const bad of ["photo", 3, null, {}, [["photo"]]]) assert.equal("fx" in asked(mix, bad).sequences[0], false);
  assert.equal("fx" in asked({ style: "hard", slow: "off" }, ["photo"]).sequences[0], false, "fertige Stile bleiben, wie sie sind");
  assert.deepEqual(validateJob(ready).sequences, ready.sequences, "zweimal geprüft bleibt es gleich");

  const edit = jobEdit(ready);
  assert.deepEqual(new Set(sceneEdit(edit, 0).fx), new Set(["bleach", "impact", "photo", "spin"]));
  assert.deepEqual(sceneEdit(edit, 1).fx, sceneEdit(ready.branding.edit, 1).fx, "ohne eigene Effekte gilt die Grundmischung");
  assert.deepEqual(sceneEdit(edit, undefined).fx, ready.branding.edit.fx, "Intro und Outro bleiben außen vor");
  assert.deepEqual(jobEdit(asked(mix)), asked(mix).branding.edit, "ältere Aufträge bleiben gleich");
  assert.equal(jobEdit({ branding: {}, sequences: [{ fx: ["photo"] }] }), null);

  // Eine Farbe je Szene: eigene vor Durchlauf vor Grundmischung.
  const all = jobEdit(asked({ ...mix, turns: [["steel"], ["cyber"]] }, ["noir"]));
  assert.ok(sceneEdit(all, 0).fx.includes("noir") && !sceneEdit(all, 0).fx.some((f) => f === "steel" || f === "bleach"));
  assert.ok(sceneEdit(all, 1).fx.includes("cyber") && !sceneEdit(all, 1).fx.includes("bleach"));

  // Im fertigen Schnitt sieht jede Szene aus, als hätte man ihre Mischung allein gewählt, und kein Kill geht verloren.
  const own = { ...mix, own: [["photo", "spin"], ["tunnel", "riser"], [], ["clock", "subdrop"]] };
  for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
    const whole = planEdit({ parts, scenes, fps: 60, edit: own });
    assert.equal(whole.parts.flatMap((p) => p.hits).length, 4);
    for (const i of [1, 3, 4]) {
      const graph = (e) => editGraph({ parts: [whole.parts[i]], fps: 60, duration: whole.parts[i].duration }, [parts[i]], { edit: e, ...size }).graph;
      assert.equal(graph(own), graph(sceneEdit(own, parts[i].scene)), `Szene ${parts[i].scene}`);
    }
  }
  assert.equal(EDIT_V8_CAPABILITY, "video-edit-v8");
});

test("Eigener Schnitt je Szene: ersetzt Thema und Zeitlupe nur dort, auch ohne Stil fürs ganze Video (video-edit-v9)", () => {
  const spec = (edit, cuts) => ({
    format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_dust2", tickRate: 64, branding: edit ? { edit } : {},
    sequences: cuts.map((cut, i) => ({ startTick: 640 + i * 1000, endTick: 1152 + i * 1000, steamId: "76561198000000000", playerName: "A", slot: 1, kills: [[832 + i * 1000, 1, 0]], ...(cut ? { edit: cut } : {}) })),
  });
  const base = { style: "mix", slow: "off", fx: ["teal", "wipe"] };
  const job = validateJob(spec(base, [null, { slow: "all", fx: ["mono", "gibt-es-nicht", "noir", 7] }, { slow: "nein" }, "mono"]));
  assert.deepEqual(job.sequences.map((s) => s.edit), [undefined, { style: "mix", slow: "all", fx: sceneEdit({ style: "mix", fx: ["mono", "noir"], turns: [["mono"]] }, 0).fx }, { style: "mix", slow: "off", fx: [] }, undefined]);
  const edit = jobEdit(job);
  assert.deepEqual(sceneEdit(edit, 0), { style: "mix", slow: "off", fx: cleanEdit(base).fx });
  assert.equal(sceneEdit(edit, 1), job.sequences[1].edit, "nichts vom Hauptthema bleibt übrig");
  assert.deepEqual(sceneEdit(edit, 2).fx, []);
  // Ohne Stil fürs ganze Video zählt die eigene Wahl trotzdem; alle anderen Szenen laufen normal.
  const alone = jobEdit(validateJob(spec(null, [null, { slow: "few", fx: ["mono"] }])));
  assert.equal(sceneEdit(alone, 0).style, "");
  assert.deepEqual(sceneEdit(alone, 1).fx, ["mono"]);
  assert.equal(jobEdit(validateJob(spec(null, [null]))), null);
  // Zu lange Shorts versuchen es ohne Zeitlupe, dann auch ohne die der einzelnen Szenen.
  assert.deepEqual(withoutSlow(edit).cuts.map((c) => c?.slow), [undefined, "off", "off", undefined]);
  assert.equal(withoutSlow(withoutSlow(edit)), null);
  // Im fertigen Schnitt: Zeitlupe nur in der einen Szene, und jede Szene sieht aus wie mit ihrer Wahl allein.
  const at = parts.map((p, i) => ({ i, scene: p.scene })).filter((p) => p.scene !== undefined && scenes[p.scene].kills.length);
  const cuts = scenes.map(() => null);
  cuts[at[1].scene] = { style: "mix", slow: "all", fx: ["mono"] };
  const mixed = { ...base, cuts }, plan = planEdit({ parts, scenes, fps: 60, edit: mixed });
  for (const { i, scene } of at) {
    assert.equal(plan.parts[i].slows.length > 0, scene === at[1].scene);
    const graph = (e) => editGraph({ parts: [plan.parts[i]], fps: 60, duration: plan.parts[i].duration }, [parts[i]], { edit: e, width: 1920, height: 1080 }).graph;
    assert.equal(graph(mixed), graph(cuts[scene] ?? base));
  }
  assert.equal(EDIT_V9_CAPABILITY, "video-edit-v9");
});

test("Flächen der Effekte machen eine Szene nie länger als ihren Ton", () => {
  // Masken und Flächen laufen etwas über; ohne Schuss in der Szene hat sie früher niemand gekürzt.
  const only = [parts[4]], plan = planEdit({ parts, scenes, fps: 60, edit: { style: "mix", slow: "some", fx: ["heart"] } });
  const { graph } = editGraph({ parts: [plan.parts[4]], fps: 60, duration: plan.parts[4].duration }, only, { edit: { style: "mix", slow: "some", fx: ["heart"] }, width: 1920, height: 1080 });
  assert.ok(graph.includes(`trim=end_frame=${plan.parts[4].frames}[v0]`), graph.slice(0, 300));
});

test("Kein Kill fällt weg, die Bilder gehen genau auf und nur Vor- und Nachlauf werden kürzer", () => {
  for (const style of Object.keys(EDIT_STYLES))
    for (const slow of SLOW_LEVELS) {
      const plan = planEdit({ parts, scenes, fps: 60, edit: { style, slow } });
      const hits = plan.parts.flatMap((p) => p.hits);
      assert.equal(hits.length, 4, "jeder Kill bleibt im Video");
      assert.equal(plan.parts.some((p) => p.slows.length > 0), slow !== "off");
      for (const [i, p] of plan.parts.entries()) {
        assert.equal(p.segments.reduce((s, x) => s + x.frames, 0), p.frames);
        const first = p.segments[0].from, last = p.segments.at(-1).to;
        let shown = first;
        for (const s of p.segments) {
          assert.ok(s.from >= -1e-9 && s.to <= parts[i].duration + 1e-6 && s.to > s.from);
          // Wiederholungen dürfen zurückspringen, aber nie etwas überspringen.
          assert.ok(s.from <= shown + 1e-6, "in der Szene fehlt nichts");
          if (!EDIT_STYLES[style].trick) assert.ok(Math.abs(s.from - shown) < 1e-6, "ohne Wiederholung läuft alles genau einmal");
          shown = Math.max(shown, s.to);
        }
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
  const { filters } = look({ part: close, style: "hard", fps: 60, width: 1920, height: 1080, index: 0 });
  const flash = filters.match(/eq=brightness='min\(0\.6,(.*?)\)':eval/)[1].match(/gte\(t,([\d.]+)\)/g).map((x) => Number(x.slice(6, -1)));
  assert.ok(flash.every((t, i) => !i || t - flash[i - 1] >= 0.33));
});

/** Jeder Baustein allein, jedes Paar und alles auf einmal; `cleanEdit()` löst Unverträgliches auf. */
const mixes = () => {
  const ids = Object.keys(EDIT_FX), found = new Map();
  for (const fx of [...ids.map((id) => [id]), ...ids.flatMap((a) => ids.map((b) => [a, b])), ids, [...ids].reverse(), []]) {
    const edit = cleanEdit({ style: "mix", slow: "some", fx });
    found.set(edit.fx.join(), edit);
  }
  return [...found.values()];
};

test("Eigener Modus: nur bekannte Bausteine, je Gruppe einer, feste Reihenfolge", () => {
  // Muss zu EDIT_FX in lib/videoEdit.ts der Webseite passen.
  assert.deepEqual(Object.keys(EDIT_FX), ["teal", "neon", "mono", "retro", "gold", "crisp", "film", "red", "replay", "comic", "stutter", "poster", "lens", "split", "push", "bars", "dark",
    "tunnel", "tempo", "tight", "wipe", "flash", "shift", "glow", "soft", "drain", "tilt", "whip", "long",
    // Ab hier `video-edit-v4`.
    "blockbuster", "midnight", "noir", "steel", "cyber", "dusk", "celluloid", "bleach", "cctv", "twotone", "fever", "spot", "club", "photo", "mirror", "wall", "slices",
    "embers", "snow", "rain", "haze", "leak", "rays", "iris", "shade", "tube", "ink", "burn", "tiles", "slip", "sketch", "focuspull", "through", "spin",
    "glitch", "dip", "tease", "inhale", "surge", "ramp", "steps", "slide", "breathe", "fisheye", "prism", "heart", "narrow", "silence", "hall", "pencil",
    "neonline", "scan", "crt", "inkrim", "rack", "drop", "beatcut", "onbeat",
    // Ab video-edit-v5.
    "diopter", "miniature", "reedglass", "undertow", "puddle", "origami", "porthole", "contact", "anvil", "raindrop",
    "chronicle", "tide", "traces", "shadows", "rings", "imprint", "crescent", "accordion", "timedial", "exposure",
    "press", "inlay", "strata", "fibre", "clay", "stencil", "motes", "confetti", "frost", "linen",
    // Ab video-edit-v6.
    "impact", "braam", "riser", "subdrop", "suction", "whoosh", "clockwork", "retrigger", "pump", "rebound", "barbeat", "multiply", "vivid", "reframe", "burst",
    // Ab video-edit-v7.
    "worlds", "thaw", "echo", "panel", "blinds", "clock", "blocks", "ghost", "paint", "print", "finder"]);
  assert.deepEqual(cleanEdit({ style: "mix", slow: "few", fx: ["tempo", "gold", "neon", "bars", "bars", "movie=x", 7, "constructor", "comic", "replay"], extra: 1 }),
    { style: "mix", slow: "few", fx: ["gold", "comic", "bars", "tempo"] });
  assert.deepEqual(cleanEdit({ style: "mix", slow: "all" }), { style: "mix", slow: "all", fx: [] }, "nur Zeitlupe ist erlaubt");
  assert.equal(cleanEdit({ style: "mix", fx: ["nichts"] }), null);
  assert.equal(cleanEdit({ style: "mix", fx: "gold" }), null);
  assert.deepEqual(cleanEdit({ style: "hard", slow: "off", fx: ["gold"] }), { style: "hard", slow: "off" }, "fertige Stile bleiben, wie sie sind");
  assert.deepEqual(validateJob({ ...job, branding: { edit: { style: "mix", slow: "some", fx: ["split", "gold"] } } }).branding.edit, { style: "mix", slow: "some", fx: ["gold", "split"] });
});

test("Jede Mischung ergibt einen vollständigen Schnitt: kein Kill fehlt, jeder Zwischenschritt wird genau einmal benutzt", () => {
  const all = mixes();
  assert.ok(all.length > 150);
  for (const edit of all)
    for (const [width, height] of [[1920, 1080], [1080, 1920]]) {
      const name = edit.fx.join("+");
      const plan = planEdit({ parts, scenes, fps: 60, edit });
      assert.equal(plan.parts.flatMap((p) => p.hits).length, 4, name);
      for (const p of plan.parts) assert.equal(p.segments.reduce((s, x) => s + x.frames, 0), p.frames, name);
      const { graph, inputs } = editGraph(plan, parts, { edit, width, height });
      assert.doesNotMatch(graph, /NaN|undefined|Infinity|\[object|movie|https?:/, name);
      assert.match(graph, /concat=n=6:v=1:a=1\[v\]\[a\]$/);
      const labels = graph.replace(/'[^']*'/g, "").match(/\[[a-z]\w*\]/g);
      for (const label of new Set(labels)) assert.equal(labels.filter((x) => x === label).length, ["[v]", "[a]"].includes(label) ? 1 : 2, `${name}: ${label}`);
      assert.equal(/\[t1\]overlay/.test(graph), edit.fx.includes("bars") && width > height, name);
      void inputs;
    }
  const part = { hits: [{ t: 1.25, count: 3, slow: 0.8 }], duration: 5 };
  const seen = (fx) => look({ part, style: { style: "mix", slow: "some", fx }, fps: 60, width: 1920, height: 1080, index: 0 });
  assert.match(seen(["gold", "tunnel", "shift"]).filters, /vignette[\s\S]*/);
  assert.equal(new Set(Object.keys(EDIT_FX).filter((id) => EDIT_FX[id].one === "colour").map((id) => {
    const edit = { style: "mix", slow: "some", fx: [id] };
    return editGraph(planEdit({ parts, scenes, fps: 60, edit }), parts, { edit, width: 1920, height: 1080 }).graph;
  })).size, 24, "jede Farbe sieht anders aus");
  assert.equal(Object.values(EDIT_FX).filter((fx) => fx.one === "colour").length, 24);
  for (const edit of all) for (const found of look({ part, style: edit, fps: 60, width: 1920, height: 1080, index: 0 }).filters.match(/eq=brightness='[^']*'|chromashift=[^,']*(?:'[^']*'[^,']*)?/g) ?? [])
    assert.doesNotMatch(found, /1\.25/, `${edit.fx}: nichts liegt auf dem Schuss`);
});

test("Auf dem Schuss liegt kein Blitz, kein Wackeln und kein Farbversatz", () => {
  // Nutzer 31.12.2026 zu den Schusseffekten: „die ziehen es etwas ins lächerliche“.
  const part = { hits: [{ t: 1.25, count: 3, slow: 0.8 }, { t: 3.5, count: 4, slow: 0 }], duration: 5 };
  for (const [style, values] of Object.entries(EDIT_STYLES)) {
    const { filters } = look({ part, style, fps: 60, width: 1920, height: 1080, index: 0 });
    for (const [name, text] of [["Blitz", /eq=brightness='[^']*'/g], ["Farbversatz", /chromashift=[^,']*(?:'[^']*'[^,']*)?/g]])
      for (const found of filters.match(text) ?? []) assert.doesNotMatch(found, /1\.25|3\.5/, `${style}: ${name}`);
    assert.doesNotMatch(filters.match(/perspective=.*?eval=frame/)[0], /sin\(|cos\(/, `${style}: kein Wackeln`);
    assert.ok(!("shake" in values) && values.punch <= 0.05 && values.flash <= 0.22, `${style}: nur kleine Akzente`);
  }
  // Der Heranzoom beginnt beim Schuss bei null, es gibt keinen Ruck.
  assert.match(look({ part, style: "hard", fps: 60, width: 1920, height: 1080, index: 0 }).filters, /gte\(on\/60,1\.25\),[\d.]+\*\(1-exp\(-6\*\(on\/60-1\.25\)\)\)/);
});

test("Ein früher Treffer schützt den Einstieg, ein später den Ausstieg, auch bei Wiederholungen", () => {
  const style = { style: "mix", slow: "off", fx: ["flash", "shift", "wipe", "whip"] };
  const marks = (times) => times.map((t, i) => ({ t, count: i + 1, slow: 0 }));
  for (const fps of [30, 60]) for (const short of [false, true]) {
    const filters = (times, echoes = []) => look({
      style, part: { hits: marks(times), echoes: marks(echoes), duration: 4 },
      fps, width: 1920, height: 1080, index: 0, short,
    }).filters;
    const early = filters([3 / 64, 12 / 64]);
    assert.doesNotMatch(early, /eq=brightness|chromashift|gblur=sigma=(16|34):|exp\(-11/);
    assert.match(early, /gblur=sigma=30:/, "Der freie Ausstieg bleibt erhalten");
    const late = filters([4 - 3 / 64]);
    assert.match(late, /chromashift/);
    assert.match(late, /eq=brightness/);
    assert.match(late, /gblur=sigma=16:/);
    assert.doesNotMatch(late, /gblur=sigma=30:|exp\(-16/);
    assert.doesNotMatch(filters([1.25], [0.06, 3.94]), /eq=brightness|chromashift|gblur=|exp\(-11|exp\(-16/);
    assert.match(filters([1.25]), /gblur=sigma=34:/, "Unkritische Szenen behalten den Schwenk");
  }
});

test("Effekte ab `video-edit-v4` verändern das Bild auch im Short, lassen die Schüsse frei und zeigen nichts zu früh", () => {
  // Nutzerwunsch 01.01.2027: „Und die Effekte einzeln sollten deutlich mehr sein“, für Shorts und normale Videos.
  const ids = Object.keys(EDIT_FX), fresh = ids.slice(ids.indexOf("blockbuster"));
  assert.ok(fresh.length >= 50 && ids.length >= 80);
  assert.equal(fresh.filter((id) => EDIT_FX[id].one === "cut").length, 16);
  assert.equal(fresh.filter((id) => EDIT_FX[id].one === "mood").length, 6);
  const zones = shortZones(false, false), tall = parts.map((p) => (p.kind === "scene" ? { ...p, zones } : p));
  const graph = (fx, [width, height]) => {
    const edit = { style: "mix", slow: "some", fx }, list = height > width ? tall : parts;
    return editGraph(planEdit({ parts: list, scenes, fps: 60, edit }), list, { edit, width, height }).graph;
  };
  for (const size of [[1920, 1080], [1080, 1920]]) {
    const plain = graph([], size), seen = new Map();
    for (const id of fresh) {
      const text = graph([id], size);
      assert.ok(text !== plain, `${id} ändert nichts (${size})`);
      assert.ok(!seen.has(text), `${id} macht dasselbe wie ${seen.get(text)}`);
      seen.set(text, id);
    }
  }
  // Je Gruppe einer: eine Stimmung und ein Übergang.
  assert.deepEqual(cleanEdit({ style: "mix", slow: "off", fx: ["rain", "snow", "burn", "iris", "slide"] }).fx, ["rain", "burn", "slide"]);
  // Der Vorgriff zeigt das Ende der Szene ein zweites Mal, kein Kill fehlt oder zählt doppelt, und das TecMon-Overlay bleibt dabei stehen.
  const edit = { style: "mix", slow: "some", fx: ["tease"] }, plan = planEdit({ parts, scenes, fps: 60, edit });
  assert.ok(plan.parts.some((p) => p.segments[0].tag === "tease"));
  assert.equal(plan.parts.flatMap((p) => p.hits).length, 4);
  for (const p of plan.parts) for (const s of p.segments.slice(1)) assert.notEqual(s.tag, "tease", "nur ganz am Anfang");
});

test("Effekte auf der Musik liegen auf ihren Schlägen und lassen jeden Schuss frei", () => {
  // Nutzerwunsch 01.01.2027: „Sprich ein Thema was passend zur Musik geht wäre auch genial“.
  const music = { id: "heat-check", ...MUSIC_TRACKS["heat-check"] }, beat = 60 / music.bpm;
  const edit = { style: "mix", slow: "all", fx: ["drop", "beatcut", "onbeat"] };
  const plan = planEdit({ parts, scenes, fps: 60, edit, music });
  let at = 0;
  const starts = plan.parts.map((p) => { const t = at; at += p.duration; return t; });
  const lead = plan.parts.findIndex((p) => p.hits.length), drop = starts[lead] + plan.parts[lead].hits[0].t;
  assert.ok(plan.parts[lead].rhythm.lead && plan.parts.filter((p) => p.rhythm?.lead).length === 1);
  const seen = (fx, part, index = 1) => look({ part, style: { ...edit, fx }, fps: 60, width: 1920, height: 1080, index });
  plan.parts.forEach((part, i) => {
    if (!part.rhythm) return;
    assert.ok(Math.abs(starts[i] + part.rhythm.zero - drop) < 1e-6 && Math.abs(part.rhythm.beat - beat) < 1e-3);
    // Die harten Schnitte beginnen auf einem Schlag; rund um jeden Schuss bleibt der Ausschnitt weit.
    for (const [, a, b] of seen(["beatcut"], part).filters.matchAll(/gte\(on\/60,([\d.-]+)\)\*lt\(on\/60,([\d.]+)\),0\.\d+\+/g)) {
      const steps = (Number(a) + 0.5 / 60 - part.rhythm.zero) / beat;
      assert.ok(Math.abs(steps - Math.round(steps)) < 0.01);
      for (const h of part.hits) assert.ok(Number(a) >= h.t + 0.28 || Number(b) <= h.t - 0.28, "kein Schnitt um den Schuss");
    }
  });
  // Vor dem ersten Kill eng und blass, kurz vor dem Schuss ist alles wieder offen; spätere Szenen bleiben frei davon.
  const late = Number(seen(["drop"], plan.parts[lead]).filters.match(/hue=.*?enable='lt\(t,([\d.]+)\)'/)?.[1] ?? 0);
  assert.ok(late === 0 || late < plan.parts[lead].hits[0].t);
  for (const part of plan.parts.slice(lead + 1)) assert.doesNotMatch(seen(["drop"], part).filters, /hue=/);
});

test("Umgebaute frühere Effekte: Plakat nur nach dem letzten Kill, Leuchten nie auf dem Schuss, Schwenk nur am Szenenschnitt", () => {
  // Nutzerwunsch 31.12.2026: „schau welche der alten effekte wir nutzen können wenn du diese anpasst“.
  const mix = (fx, slow = "some") => planEdit({ parts: clip, scenes: clipScenes, fps: 60, edit: { style: "mix", slow, fx } }).parts[0];
  const poster = mix(["poster"]);
  // Ein Standbild je Serie, mit Abstand hinter dem Schuss; nach dem ersten schnellen Kill läuft das Bild weiter.
  const holds = poster.segments.filter((s) => s.hold);
  assert.ok(holds.length >= 1 && holds.length <= 2);
  for (const h of holds) for (const { t } of clipScenes[0].kills) assert.ok(h.from < t || h.from - t > 0.3, `Standbild bei ${h.from}`);
  assert.ok(holds.some((h) => h.from > 6.53));
  assert.ok(!holds.some((h) => h.from > 2 && h.from < 2.83));
  const last = (part) => part.slows.at(-1).duration;
  assert.ok(last(mix(["long"])) > last(mix(["push"])) * 1.3, "lange Zeitlupe");
  const part = { hits: [{ t: 1.25, count: 1, slow: 0.8 }], duration: 5 };
  const filters = (fx) => look({ part, style: { style: "mix", slow: "some", fx: [fx] }, fps: 60, width: 1920, height: 1080, index: 0 }).filters;
  // Der Schwenk steckt nur in Anfang und Ende der Szene, die Schräglage beginnt beim Schuss bei null.
  assert.match(filters("whip"), /exp\(-11\*on\/60\)|exp\(-11\*/);
  assert.doesNotMatch(filters("whip"), /gblur=[^,]*enable='[^']*1\.25/);
  assert.doesNotMatch(filters("tilt"), /sin\(|cos\(/);
  assert.match(filters("drain"), /^(?:.*,)?hue=s='1-0\.9\*min\(1,/);
  const own = [{ ...clip[0], overlay: true }];
  const graph = (fx) => { const edit = { style: "mix", slow: "some", fx: [fx] }; return editGraph(planEdit({ parts: own, scenes: clipScenes, fps: 60, edit }), own, { edit, width: 1920, height: 1080 }).graph; };
  for (const fx of ["glow", "soft"]) assert.match(graph(fx), /gblur/, fx);
});

test("Jeder Stil hat ein eigenes Bild; Pixelwerte wachsen mit der Bildhöhe", () => {
  // Muss zu EDIT_STYLES in lib/videoEdit.ts der Webseite passen.
  assert.deepEqual(Object.keys(EDIT_STYLES), ["clean", "cinema", "hard", "quick", "neon", "mono", "retro", "gold", "focus", "tempo", "replay", "comic", "stutter", "lens", "split"]);
  const part = { hits: [{ t: 1, count: 1, slow: 0.8 }], duration: 4 };
  const render = (style, height = 1080) => look({ part, style, fps: 60, width: (height * 16) / 9, height, index: 0 }).filters;
  // Die letzten sechs unterscheiden sich im Schnitt; dafür gibt es einen eigenen Test.
  assert.equal(new Set(Object.keys(EDIT_STYLES).slice(0, 9).map((s) => render(s))).size, 9);
  assert.match(render("retro"), /chromashift=cbh=3:crh=-3,/);
  assert.match(render("retro", 2160), /chromashift=cbh=6:crh=-6,/);
  assert.match(render("mono"), /hue=s='min\(1,if\(gte\(t,1\)/, "Farbe erst ab dem Treffer");
  assert.equal(look({ part: { hits: [], duration: 4 }, style: "mono", fps: 60, width: 1920, height: 1080, index: 0 }).filters.includes("hue=s='min(1,0)'"), true);
});

/** Szene des Nutzers vom 29.12.2026: zwei Kills kurz nacheinander, der dritte knapp vier Sekunden später. */
const clip = [{ kind: "scene", scene: 0, duration: 7.78 }];
const clipScenes = [{ kills: [{ t: 2, count: 1 }, { t: 2.83, count: 2 }, { t: 6.53, count: 3, series: true, finale: true }], keepHead: false }];
const cutClip = (style, slow = "some", scenes = clipScenes) => planEdit({ parts: clip, scenes, fps: 60, edit: { style, slow } }).parts[0];
/** Tempo an einer Stelle der Aufnahme (erster Durchgang). */
const paceAt = (part, t) => {
  const s = part.segments.find((x) => !x.hold && t >= x.from && t < x.to);
  return (s.to - s.from) / (s.frames / 60);
};

test("Eine Zeitlupe läuft über beide schnellen Kills, danach kurz schneller und beim letzten Kill wieder langsam", () => {
  for (const style of ["clean", "cinema", "hard", "lens", "tempo"]) {
    const part = cutClip(style);
    for (const t of [2.02, 2.4, 2.8, 2.9]) assert.ok(paceAt(part, t) < 0.75, `${style}: langsam bei ${t}`);
    assert.ok(paceAt(part, 4.5) > 1.4, `${style}: dazwischen schneller`);
    assert.ok(paceAt(part, 6.4) < 1.05, `${style}: nie im Zeitraffer durch einen Kill`);
    assert.ok(paceAt(part, 6.6) < 0.5, `${style}: langsam beim letzten Kill`);
    assert.equal(part.slows.length, 2);
  }
  assert.equal(cutClip("clean", "few").slows.length, 1, "wenig: nur das Ende des Spielzugs");
});

test("Tempo läuft durchgehend schnell und nur bei jedem Kill normal, auf Wunsch mit Zeitlupe", () => {
  const off = cutClip("tempo", "off");
  for (const t of [0.8, 4.5, 7.4]) assert.ok(paceAt(off, t) > 2);
  for (const { t } of clipScenes[0].kills) for (const near of [-0.1, 0, 0.3]) assert.ok(Math.abs(paceAt(off, t + near) - 1) < 0.05, "Kill in normalem Tempo");
  assert.ok(off.duration < 5.2);
  assert.equal(off.slows.length, 0);
  // Eigene Kamera vor dem ersten Kill und Szenen ohne Kill bleiben in normalem Tempo.
  assert.ok(Math.abs(paceAt(cutClip("tempo", "off", [{ ...clipScenes[0], keepHead: true }]), 0.8) - 1) < 0.05);
  assert.ok(Math.abs(cutClip("tempo", "off", [{ kills: [], keepHead: false }]).duration - 7.78) < 0.02);
});

test("Rückspulen, Comic, Stakkato, Lupe und Splitscreen schneiden wirklich anders", () => {
  const graph = (style, slow = "some", [width, height] = [1920, 1080]) => {
    const own = [{ ...clip[0], overlay: true }];
    const edit = { style, slow };
    return editGraph(planEdit({ parts: own, scenes: clipScenes, fps: 60, edit }), own, { edit, width, height }).graph;
  };
  const replay = cutClip("replay");
  assert.equal(replay.backs.length, 1);
  assert.equal(replay.hits.length, 3);
  assert.equal(replay.echoes.length, 1, "der letzte Kill kommt noch einmal");
  assert.match(graph("replay"), /,reverse,/);
  assert.match(graph("replay"), /,areverse,/);
  const comic = cutClip("comic");
  assert.equal(comic.holds.length, 3, "jeder Kill hält kurz an");
  for (const hold of comic.holds) assert.ok(Math.abs(hold.duration - 0.45) < 0.03);
  assert.match(graph("comic"), /edgedetect=.*mode=wires.*blend=c0_mode=multiply/);
  assert.doesNotMatch(graph("comic", "some", [1920, 1080]).split(";").find((s) => s.includes("[h0]")), /blend|edgedetect/);
  const stutter = cutClip("stutter");
  assert.deepEqual(stutter.beats.map((b) => b.zoom), [0, 0.16, 0.34, 0, 0.16, 0.34]);
  assert.equal(stutter.echoes.length, 4);
  // Dicht hintereinander, aber nie mehr als drei Lichtblitze je Sekunde: Stakkato blitzt gar nicht.
  assert.equal(EDIT_STYLES.stutter.flash, 0);
  assert.match(graph("lens"), /alphamerge/);
  assert.match(graph("split"), /split=4/);
  for (const style of ["replay", "comic", "stutter", "lens", "split"])
    for (const size of [[1920, 1080], [1080, 1920]])
      for (const slow of SLOW_LEVELS) {
        const text = graph(style, slow, size);
        assert.doesNotMatch(text, /NaN|undefined|Infinity/);
        // Jeder Eingang der Aufnahme darf im Graphen nur einmal vorkommen, sonst bricht FFmpeg ab.
        for (const input of ["[0:v:0]", "[0:v:1]"]) assert.equal(text.split(input).length, 2, `${style} ${input}`);
        assert.match(text, /\[g0\]\[h0\]overlay=0:0:eof_action=repeat/, "TecMon-Overlay zuletzt");
      }
});

test("Lupe verschwindet, bevor die Außenkamera den Spieler selbst zeigt", () => {
  const seen = [{ ...clipScenes[0], outside: [3.05, 6.7] }];
  const part = cutClip("lens", "some", seen);
  const views = part.hits.map((h) => h.view);
  // Kill 1 und 2 enden an derselben Außenkamera, Kill 3 an seiner eigenen.
  assert.ok(views[0] === views[1] && views[1] > part.hits[1].t && views[2] > part.hits[2].t);
  const own = [{ ...clip[0], overlay: true }];
  const edit = { style: "lens", slow: "some" };
  const windows = (scenes) =>
    look({ part: cutClip("lens", "some", scenes), style: "lens", fps: 60, width: 1920, height: 1080, index: 0 }).inset("a", "b", "z", 60).at(-1);
  assert.notEqual(windows(seen), windows(clipScenes));
  assert.doesNotMatch(editGraph(planEdit({ parts: own, scenes: seen, fps: 60, edit }), own, { edit, width: 1920, height: 1080 }).graph, /NaN|undefined|Infinity/);
  const cuts = [{ kind: "follow", tick: 240 }, { kind: "player", tick: 300 }];
  assert.deepEqual(editScenes({ tickRate: 64, sequences: [{ startTick: 0, kills: [[200, 1, 0]], cuts }] })[0].outside, [3.75]);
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
        const out = path.basename(request.args.at(-1));
        if (out === "tecmon-highlight.mp4" || out.endsWith(".mov")) {
          const name = g > 0 ? request.args[g + 1] : "concat";
          if (fail(name)) throw new Error("Filter fehlt");
          finals.push({ name, args: request.args, files: request.files, graph: g > 0 ? await readFile(path.join(request.cwd, name), "utf8") : "" });
        }
        await writeFile(request.args.at(-1), "encoded fixture");
      },
    });
    return { log, finals };
  }
  const good = await run({ edit: { style: "hard", slow: "few" } });
  assert.deepEqual(good.finals.map((x) => x.name).sort(), ["concat", ...[0, 1, 2, 3, 4].map((i) => `cut-edit-0-${i}.graph`)], "Intro, Szenen, Wechsel und Outro einzeln, dann aneinanderhängen");
  assert.equal(good.finals.at(-1).name, "concat");
  assert.ok(good.finals[0].args.includes("[a]"));
  assert.equal(good.finals.filter((x) => /perspective=/.test(x.graph)).length, 2, "Effekte nur auf den Szenen");
  assert.match(jobProgress({ status: "branding", log: good.log.find((m) => /^Edit-Stil/.test(m)) }).detail, /Zeitlupe und Effekte/);
  assert.match(jobProgress({ status: "branding", log: good.log.join("\n") }).detail, /fertigen Video zusammengefügt/);
  const plain = await run({ edit: { style: "hard", slow: "few" } }, { fail: (name) => name.startsWith("cut-edit-") });
  assert.deepEqual(plain.finals.map((x) => x.name), ["concat"], "das Video entsteht in jedem Fall");
  assert.ok(plain.log.some((m) => /Filter fehlt/.test(m)));
  const old = await run({});
  assert.equal(old.finals[0].name, "concat");
  assert.ok(!old.log.some((m) => /Edit-Stil/.test(m)));
});

test("v5 prüft Schussticks, schützt Fehlschüsse und hält den Ton einer Salve zusammen", () => {
  const withFire = (fire) => validateJob({ ...job, sequences: [{ ...job.sequences[0], fire }] });
  for (const fire of [null, {}, "712", [639], [1153], [712, 712], [781, 712], [711.5], [NaN], Array(2049).fill(645)])
    assert.throws(() => withFire(fire));
  const spec = withFire([643, 650, 761, 888, 901, 904, 910, 1010, 1150]);
  const scenes = editScenes(spec);
  assert.equal(scenes[0].fire[0], 3 / 64);
  const edit = { style: "mix", slow: "all", fx: ["tempo", "ramp", "surge", "flash", "dark", "heart", "motes", "rings", "diopter"] };
  for (const fps of [30, 60]) for (const music of [null, { id: "heat-check", ...MUSIC_TRACKS["heat-check"] }]) {
    const parts = [{ scene: 0, duration: 8 }];
    const plan = planEdit({ parts, scenes, fps, edit, music });
    const [part] = plan.parts;
    assert.equal(part.hits.length, 2);
    for (const t of scenes[0].fire) {
      let at = 0, covered = false;
      for (const s of part.segments) {
        if (s.from <= t && t < s.to) {
          // Zeitlupe bleibt Zeitlupe, sonst läuft das Spiel rund um den Schuss in echter Geschwindigkeit, nie schneller.
          const speed = (s.to - s.from) * fps / s.frames, kill = scenes[0].kills.some((k) => Math.abs(k.t - t) < 1e-6);
          assert.ok(speed <= 1 + 1.01 / s.frames, `Schuss bei ${t} läuft mit ${speed}`);
          const f = at + s.frames * (t - s.from) / (s.to - s.from);
          assert.ok(part.protectedFrames.some(([a, b]) => a <= Math.max(0, f - fps * (kill ? KILL_FREE : FIRE_FREE)[0]) && b >= Math.min(part.frames, f + fps * (kill ? KILL_FREE : FIRE_FREE)[1])));
          covered = true;
        }
        at += s.frames;
      }
      assert.ok(covered, `Schuss bei ${t} fehlt`);
    }
    const graph = editGraph(plan, parts, { edit, width: 1280, height: 720 }).graph;
    assert.match(graph, /maskedmerge=planes=15/);
    assert.doesNotMatch(graph, /\[dry0\]/, "der Ton wird rund um Schüsse nicht mehr ausgetauscht");
    assert.doesNotMatch(graph, /NaN|Infinity|undefined/);
  }
});

test("v5 hält auch die erneute Passage im Rücklauf frei", () => {
  const parts = [{ scene: 0, duration: 5 }];
  const scenes = [{ kills: [{ t: 2, count: 1, finale: true }], fire: [1.85, 2], outside: [] }];
  const edit = { style: "mix", slow: "all", fx: ["replay", "imprint", "miniature", "fibre"] };
  const [part] = planEdit({ parts, scenes, edit, fps: 60 }).parts;
  const back = part.segments.find((s) => s.back);
  assert.ok(back);
  const begin = part.segments.slice(0, part.segments.indexOf(back)).reduce((n, s) => n + s.frames, 0);
  const hit = begin + back.frames * (back.to - 2) / (back.to - back.from);
  assert.ok(part.protectedFrames.some(([a, b]) => a <= hit - 60 * KILL_FREE[0] && b >= hit + 60 * KILL_FREE[1]));
  assert.equal(part.echoes.length, 1);
});

test("v5 kombiniert drei unabhängige Gruppen, je Gruppe bleibt die erste Wahl", () => {
  const edit = cleanEdit({ style: "mix", fx: ["linen", "stencil", "rings", "chronicle", "inlay", "diopter", "puddle", "rain"] });
  assert.deepEqual(edit.fx, ["rain", "diopter", "rings", "linen"]);
});

test("v7 bringt elf frühere Effekte zurück, ohne Wetter, Teilchen oder gemalte Kugel", () => {
  // Nutzer 02.01.2027: „wir hatte früher noch andere schau das diese wieder reinkommen“.
  const back = ["worlds", "thaw", "echo", "panel", "blinds", "clock", "blocks", "ghost", "paint", "print", "finder"];
  const plain = { style: "mix", slow: "some", fx: ["vivid"] };
  // Im Short liegen die Ansichten in ihren festen Zonen, erst dort wirken Effekte.
  const zones = shortZones(false, false), zoned = parts.map((p) => (p.kind === "scene" ? { ...p, zones } : p));
  const graph = (edit, tall) => editGraph(planEdit({ parts, scenes, fps: 60, edit }), tall ? zoned : parts, { edit, width: tall ? 1080 : 1920, height: tall ? 1920 : 1080 }).graph;
  for (const id of back) for (const tall of [false, true]) {
    const edit = cleanEdit({ style: "mix", slow: "some", fx: [id] });
    assert.deepEqual(edit.fx, [id]);
    assert.notEqual(graph(edit, tall), graph(plain, tall), id);
  }
  assert.equal(EDIT_V7_CAPABILITY, "video-edit-v7");
});
