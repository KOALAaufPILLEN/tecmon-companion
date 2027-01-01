import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { cleanReason, jobProgress, trackPhase } from "../job-progress.mjs";

const seq = [{ steamId: "76561198000000001" }, { steamId: "76561198000000002" }, { steamId: "76561198000000001" }];

test("Schritte, Zeiten und Fehlerschritt", () => {
  let t = 1_000_000;
  const job = trackPhase({ status: "downloading", log: "", job: { sequences: seq } }, () => t);
  t += 5000;
  assert.deepEqual([jobProgress(job, { now: () => t }).step, jobProgress(job, { now: () => t }).phaseSeconds], [1, 5]);
  job.status = "recording";
  t += 3000;
  const p = jobProgress(job, { now: () => t });
  assert.equal(p.step, 3);
  assert.equal(p.steps, 5);
  assert.equal(p.phaseSeconds, 3);
  assert.equal(p.totalSeconds, 8);
  job.reason = "Raw files not found: Szene 2 ohne Video. C:\\Users\\geheim\\Jobs\\x\\video.mp4\nzweite Zeile";
  job.status = "error";
  t += 60000;
  const e = jobProgress(job, { now: () => t });
  assert.equal(e.failedIn, "recording");
  assert.equal(e.totalSeconds, 8, "Gesamtzeit bleibt beim Fehler stehen");
  assert.match(e.reason, /Szene 2 ohne Video/);
  assert.ok(!e.reason.includes("geheim") && !e.reason.includes("zweite"));
});

test("Aufnahme zählt fertige Rohszenen, Branding liest Szene x von y ohne Namen", () => {
  const job = trackPhase({ status: "recording", log: "\nCS2 über HLAE starten …\nCS2 nimmt auf …", job: { sequences: seq } });
  job.rawDir = "/r";
  job.sceneCount = 3;
  const files = new Set([path.join("/r", "1-sequence", "video.mp4"), path.join("/r", "2-sequence", "video.mp4")]);
  const p = jobProgress(job, { exists: (f) => files.has(f) });
  assert.deepEqual([p.current, p.total], [2, 3]);
  assert.match(p.detail, /schließt sich CS2 von selbst/);
  job.log += "\nSzenen mit FFmpeg zusammenführen …";
  assert.match(jobProgress(job, { exists: () => true }).detail, /CS2 ist zu/);
  job.status = "branding";
  job.log += "\nSpielerwechsel zu GeheimerName …";
  let b = jobProgress(job);
  assert.equal(b.step, 4);
  assert.match(b.detail, /Spielerwechsel/);
  assert.ok(!JSON.stringify(b).includes("GeheimerName"));
  job.log += "\nTecMon-Overlay für Szene 4 von 21 …";
  b = jobProgress(job);
  assert.deepEqual([b.current, b.total], [4, 21]);
  assert.equal(b.reason, undefined);
});

test("Fehlergrund ohne Pfade und Steuerzeichen", () => {
  assert.equal(cleanReason(""), "");
  assert.equal(cleanReason("Datei /home/x/geheim.dem fehlt"), "Datei … fehlt");
  assert.equal(cleanReason("x".repeat(400)).length, 300);
});

test("Mehrere Demos: welche gerade läuft und welche mit welchem Grund fehlt", () => {
  const job = trackPhase({ status: "recording", log: "\nCS2 nimmt auf …\nSzenen mit FFmpeg zusammenführen …\nDemo 3 von 4", job: { sequences: seq }, demo: 3, demos: 4, skipped: [{ demo: 2, reason: "C:\\Users\\geheim\\x.dem fehlt" }] });
  const p = jobProgress(job);
  assert.deepEqual([p.demo, p.demos, p.skipped], [3, 4, [{ demo: 2, reason: "… fehlt" }]]);
  assert.match(p.detail, /nächste Demo/, "nicht mehr „CS2 ist zu“ von der Demo davor");
  assert.equal(jobProgress(trackPhase({ status: "recording", log: "", job: { sequences: seq } })).demos, undefined);
});
