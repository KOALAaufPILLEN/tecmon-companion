import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Fortschritt eines Aufnahme-Auftrags für die Webseite (`job-progress-v1`, Feld `progress` in `/bridge/job`).
 * Nur Schritt, Zähler, Zeiten und feste Texte; der Fehlergrund ist die eigene Meldung des Companions ohne Pfade.
 * Spielernamen aus Fortschrittszeilen (etwa „Spielerwechsel zu …“) gehen nie hinaus.
 */
export const JOB_PROGRESS_CAPABILITY = "job-progress-v1";

/** Schritte eines Video-Auftrags in fester Reihenfolge (1–5). */
const STEP = { downloading: 1, preparing: 2, analyzing: 2, recording: 3, camera: 3, branding: 4, done: 5 };

/** Feste Texte aus bekannten Protokollzeilen, jüngste passende Zeile gewinnt. */
const DETAILS = [
  [/^CS2 über HLAE starten/, "CS2 wird gestartet …"],
  [/^CS2 nimmt auf/, "CS2 spielt die Demo ab und nimmt die Szenen auf. Danach schließt sich CS2 von selbst."],
  [/^CS2 nimmt versteckt auf/, "CS2 spielt die Demo versteckt ab und nimmt die Szenen auf. Nutz den PC ruhig weiter, nur CS2 ist solange belegt."],
  [/^Szenen mit FFmpeg zusammenführen/, "Aufnahme fertig, CS2 ist zu. Die Szenen werden umgewandelt …"],
  [/^Demo \d+ von \d+$/, "Die nächste Demo wird vorbereitet …"],
  [/Intro/, "Intro wird erstellt …"],
  [/^Spielerwechsel/, "Spielerwechsel wird eingefügt …"],
  [/Eingabe-Panel/, "Eingabe-Panel wird gezeichnet …"],
  [/Overlay für Szene|HUD mit dauerhaftem|YouTube Short/, "Szenen bekommen Spielerkarte und Schnitt …"],
  [/Outro/, "Outro wird erstellt …"],
  [/^Musik wird geladen/, "Die Musik wird geladen …"],
  [/^Schüsse (werden )?in der Tonspur/, "Die Schüsse werden für die Musik gemessen …"],
  [/^Musik im Takt|mit der Musik gemischt/, "Alles wird zum fertigen Video zusammengefügt und mit der Musik gemischt …"],
  [/^Edit-Stil/, "Zeitlupe und Effekte kommen auf die Kills, dann entsteht das fertige Video …"],
  [/zusammengefügt|überblendet|bildgenau angefügt/, "Alles wird zum fertigen Video zusammengefügt …"],
];
/** So viele Zeilen oben in `DETAILS` gehören zur Aufnahme, der Rest zum Schnitt. */
const RECORDING_DETAILS = 5;
const COUNT = /Szene (\d+)(?: von |\/)(\d+)/;

/** Merkt Startzeit, Wechsel des Status und den Schritt, in dem ein Fehler auftrat. */
export function trackPhase(job, now = Date.now) {
  let status = job.status;
  job.startedAt = job.phaseAt = now();
  Object.defineProperty(job, "status", {
    enumerable: true,
    configurable: true,
    get: () => status,
    set: (value) => {
      if (value === status) return;
      if (value === "error" && STEP[status] && status !== "done") job.failedIn = status;
      status = value;
      job.phaseAt = now();
      if (value === "done" || value === "error") job.endedAt = job.phaseAt;
    },
  });
  return job;
}

/** Eigene Fehlermeldung des Companions, eine Zeile, ohne Pfade, höchstens 300 Zeichen. */
export function cleanReason(message) {
  const line = String(message || "").split(/\r?\n/).find((l) => l.trim()) || "";
  return line
    .replace(/[A-Za-z]:\\[^\s"'<>|]*/g, "…")
    .replace(/(^|[\s"'(])\/(?:[^\s"'<>|/]+\/)+[^\s"'<>|]*/g, "$1…")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, 300);
}

/** Aufgenommene Rohszenen zählen, solange CS2 läuft (Plugin legt `<n>-sequence/video.mp4` an). */
function recordedScenes(job, exists) {
  if (!job.rawDir || !job.sceneCount) return 0;
  let n = 0;
  for (let i = 1; i <= job.sceneCount; i++) if (exists(path.join(job.rawDir, `${i}-sequence`, "video.mp4"))) n++;
  return n;
}

/** `{ step, steps, detail, current, total, phaseSeconds, totalSeconds, demo?, demos?, skipped?, failedIn?, reason? }` */
export function jobProgress(job, { now = Date.now, exists = existsSync } = {}) {
  const capture = Array.isArray(job.job?.sequences) && job.job.sequences.length > 0;
  const lines = String(job.log || "").split("\n").map((l) => l.trim()).filter(Boolean);
  let detail = "";
  let current = 0;
  let total = 0;
  if (job.status === "recording" || job.status === "branding") {
    for (let i = lines.length - 1; i >= 0 && !detail; i--) {
      const hit = DETAILS.find(([pattern]) => pattern.test(lines[i]));
      if (!hit) continue;
      // Branding-Zeilen gelten erst im Branding, Aufnahme-Zeilen nur während der Aufnahme.
      const recordingLine = DETAILS.indexOf(hit) < RECORDING_DETAILS;
      if (recordingLine !== (job.status === "recording")) continue;
      detail = hit[1];
      const count = COUNT.exec(lines[i]);
      if (count && job.status === "branding") [current, total] = [Number(count[1]), Number(count[2])];
    }
    if (job.status === "recording" && detail.startsWith("CS2 spielt")) {
      total = job.sceneCount || 0;
      current = recordedScenes(job, exists);
    }
  }
  const at = now();
  const seconds = (t) => (Number.isFinite(t) ? Math.max(0, Math.round((at - t) / 1000)) : 0);
  return {
    step: STEP[job.status] || 0,
    steps: capture ? 5 : 1,
    detail,
    current,
    total,
    phaseSeconds: job.status === "done" || job.status === "error" ? 0 : seconds(job.phaseAt),
    totalSeconds: Number.isFinite(job.endedAt) ? Math.max(0, Math.round((job.endedAt - job.startedAt) / 1000)) : seconds(job.startedAt),
    // Video aus mehreren Demos (multi-demo-v1): welche gerade dran ist und welche mit welchem Grund fehlen.
    ...(job.demos ? { demo: job.demo || 0, demos: job.demos, skipped: job.skipped.map((s) => ({ demo: s.demo, reason: cleanReason(s.reason) })) } : {}),
    ...(job.status === "error"
      ? { failedIn: job.failedIn || "", reason: cleanReason(job.reason) }
      : {}),
  };
}
