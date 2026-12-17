import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createPerformance, dedicatedVram, matchPreset, ocrCorePercent, parseGpus, parseOcrBench, presetPlan, recommendPreset, requestSetupPreset, PRESETS } from "../performance.mjs";
import { DESKTOP_DEFAULTS } from "../desktop-settings.mjs";

const valuesOf = (plan) => ({ figure: { ...plan.figure }, translator: { ...plan.translator }, chat: { ...plan.chat } });

test("Presets: Sparsam hält die Figur still und ohne Mausblick, Ausgewogen = Standardwerte", () => {
  const eco = presetPlan("eco");
  assert.equal(eco.figure.followMouse, false, "Sparsam: Figur folgt der Maus nicht (Nutzerwunsch 17.12.2026)");
  assert.equal(eco.figure.quality, "low");
  assert.equal(eco.figure.motion, "still");
  assert.equal(eco.translator.mode, "fast");
  assert.equal(eco.translator.economyFast, true);
  const balanced = presetPlan("balanced");
  for (const key of Object.keys(balanced.figure)) assert.equal(balanced.figure[key], DESKTOP_DEFAULTS[key], key);
  assert.equal(presetPlan("gaming").figure.followMouse, false);
  assert.equal(presetPlan("highend").figure.gameEconomy, false);
  assert.throws(() => presetPlan("turbo"));
});

test("Presets wählen nur schon geladene Übersetzer und melden das fehlende", () => {
  assert.deepEqual(presetPlan("highend", {}).translator.mode, "fast");
  assert.equal(presetPlan("highend", {}).missing, "exact");
  assert.equal(presetPlan("highend", { balanced: true }).translator.mode, "balanced");
  assert.equal(presetPlan("highend", { balanced: true, exact: true }).translator.mode, "exact");
  assert.equal(presetPlan("highend", { balanced: true, exact: true }).missing, "");
  assert.equal(presetPlan("gaming", { exact: true }).translator.mode, "fast", "Gaming nimmt nie Gemma");
  for (const name of PRESETS) for (const interval of [presetPlan(name).chat.interval]) assert.ok(interval >= 500 && interval <= 3000);
});

test("Aktives Preset erkennen, jede eigene Änderung ist „custom“", () => {
  const ready = { balanced: true };
  for (const name of PRESETS) assert.equal(matchPreset(valuesOf(presetPlan(name, ready)), ready), name);
  const changed = valuesOf(presetPlan("gaming", ready));
  changed.figure.animate = false;
  assert.equal(matchPreset(changed, ready), "custom");
  assert.equal(matchPreset(null), "custom");
});

test("Empfehlung: schwacher PC Sparsam, eigene Grafikkarte Gaming, nur sehr starke PCs Highend", () => {
  assert.equal(recommendPreset({ threads: 4, ramGb: 16, gpus: [] }).preset, "eco");
  assert.equal(recommendPreset({ threads: 12, ramGb: 6, gpus: [] }).preset, "eco");
  const office = recommendPreset({ threads: 8, ramGb: 16, gpus: [{ name: "Intel(R) UHD Graphics", mib: 1024, integrated: true }] });
  assert.equal(office.preset, "balanced");
  assert.ok(office.notes.includes("no-gpu") && office.notes.includes("weak-cpu"));
  const laptop = { threads: 32, ramGb: 64, gpus: [{ name: "NVIDIA GeForce RTX 4080 Laptop GPU", mib: 12282, integrated: false }, { name: "Intel(R) UHD Graphics", mib: 2048, integrated: true }] };
  assert.equal(recommendPreset(laptop).preset, "gaming", "Referenz-PC des Nutzers");
  assert.equal(recommendPreset(laptop, { figure: { poseMs: 40 } }).preset, "eco", "langsame Figur");
  const big = { threads: 32, ramGb: 64, gpus: [{ name: "NVIDIA GeForce RTX 5090", mib: 32607, integrated: false }] };
  assert.equal(recommendPreset(big, { figure: { poseMs: 10 } }).preset, "highend");
  assert.equal(recommendPreset(big, { figure: { poseMs: 10 }, translators: { exact: { ms: 2500 } } }).preset, "gaming");
});

test("Grafikkarten aus der Registrierung: eingebaute Grafik zählt nicht, Namen bereinigt", () => {
  const gpus = parseGpus(JSON.stringify([{ name: "NVIDIA GeForce RTX 4080 Laptop GPU", bytes: 12878610432 }, { name: "Intel(R) UHD Graphics", bytes: 2147483648 }, { name: "NVIDIA GeForce RTX 4080 Laptop GPU", bytes: 1 }, { name: "\u0007" }]));
  assert.equal(gpus.length, 2);
  assert.equal(gpus[0].mib, 12282);
  assert.equal(gpus[1].integrated, true);
  assert.equal(dedicatedVram(gpus), 12282);
  assert.deepEqual(parseGpus(JSON.stringify({ name: "AMD Radeon RX 7800 XT", bytes: 17163091968 })).map((g) => g.mib), [16368]);
  assert.deepEqual(parseGpus("kaputt"), []);
});

test("Texterkennung: Median ohne Aufwärmrunde, Fehler lesbar", () => {
  assert.deepEqual(parseOcrBench('{"ms":[300,40,60,50],"lines":6}'), { ms: 50, lines: 6 });
  assert.match(parseOcrBench('{"error":"no-ocr"}').error, /Texterkennung/);
  assert.ok(parseOcrBench("").error);
  assert.equal(ocrCorePercent(50, 1000), 4.8);
  assert.equal(ocrCorePercent(NaN, 1000), null);
});

function harness(over = {}) {
  let values = valuesOf(presetPlan("balanced"));
  const applied = [];
  return {
    applied,
    values: () => values,
    options: {
      platform: "linux",
      current: () => values,
      ready: () => ({}),
      applyPlan: async (plan) => { applied.push(plan); values = { figure: { ...values.figure, ...plan.figure }, translator: { ...values.translator, ...plan.translator }, chat: { ...values.chat, ...plan.chat } }; },
      hardwareInfo: async () => ({ threads: 32, ramGb: 64, gpus: [{ name: "RTX", mib: 12000, integrated: false }] }),
      benchTranslator: async (key) => (key === "fast" ? { ms: 30, loadMs: 400 } : { skipped: "missing" }),
      figureTimeoutMs: 200,
      ...over,
    },
  };
}

test("Leistungstest: misst, empfiehlt und stellt erst nach Klick um; Rückgängig stellt alles wieder her", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-perf-"));
  const h = harness();
  const perf = await createPerformance({ dir, ...h.options });
  assert.equal(perf.state().preset, "balanced");
  const running = perf.run();
  // Die Figur beantwortet die Messanfrage über /api/state → /api/performance/figure.
  await new Promise((r) => setTimeout(r, 10));
  const ask = perf.figureRequest();
  assert.ok(ask && ask.id);
  assert.equal(perf.figureResult({ id: ask.id + 1, poseMs: 1 }), false, "fremde Kennung zählt nicht");
  assert.equal(perf.figureResult({ id: ask.id, poseMs: 18.44, poses: 12, cpu: 3.21 }), true);
  const state = await running;
  assert.equal(state.result.figure.poseMs, 18.4);
  assert.equal(state.result.recommendation.preset, "gaming");
  assert.equal(state.result.translators.fast.ms, 30);
  assert.equal(h.applied.length, 0, "Test stellt nichts selbst um");
  await perf.apply("gaming");
  assert.equal(perf.state().preset, "gaming");
  assert.equal(h.values().figure.followMouse, false);
  assert.equal(perf.state().canUndo, true);
  await perf.undo();
  assert.equal(perf.state().preset, "balanced");
  assert.equal(perf.state().canUndo, false);
  const saved = JSON.parse(await readFile(path.join(dir, "performance.json"), "utf8"));
  assert.equal(saved.result.recommendation.preset, "gaming");
});

test("Leistungstest: ohne Figur geht es weiter, während eines Spiels gar nicht", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-perf-"));
  let reason = "dawnofwar4 läuft.";
  const perf = await createPerformance({ dir, ...harness({ busy: () => reason }).options });
  await assert.rejects(perf.run(), /dawnofwar4/);
  assert.match(perf.state().error, /dawnofwar4/);
  reason = "";
  const state = await perf.run();
  assert.equal(state.result.figure.skipped, "no-figure");
  assert.equal(perf.figureRequest(), null);
});

test("Setup-Wahl wird einmal beim Start angewendet; „auto“ entscheidet nach Hardware", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-perf-"));
  await requestSetupPreset(dir, "auto");
  await requestSetupPreset(dir, "turbo"); // unbekannt: bleibt beim alten Wunsch
  const h = harness();
  const perf = await createPerformance({ dir, ...h.options });
  assert.equal(await perf.applyPending(), "gaming");
  assert.equal(h.applied.length, 1);
  assert.equal(await perf.applyPending(), null, "nur einmal");
  await requestSetupPreset(dir, "eco");
  const again = await createPerformance({ dir, ...h.options });
  assert.equal(await again.applyPending(), "eco");
  assert.equal(h.values().figure.followMouse, false);
});
