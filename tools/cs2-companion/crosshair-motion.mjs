import { readFile, writeFile, rename, mkdir, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

/*
 * Bewegtes Overlay-Fadenkreuz (Experiment, Nutzerwunsch 06.12.2026, zuerst für Bodycam ohne
 * Spiel-Fadenkreuz). Die Figur liest nur, solange es an ist und die gewählte App vorn liegt:
 * relative Mausbewegung (Raw Input, kein Hook) und den Zustand fester Tasten (W, A, S, D, Umschalt,
 * Strg, C, linke/rechte Maustaste). Nichts wird gespeichert, protokolliert oder gesendet; kein Zugriff
 * auf den Spielprozess, keine Eingaben ans Spiel. Standardmäßig aus, eigener Hinweis mit Version.
 */
export const MOTION_NOTICE_VERSION = 1;
export const MOTION_NOTICE = [
  "Experiment: Das Fadenkreuz bewegt sich wie eine geschätzte Waffe. TecMon kennt die echte Waffe, ihren Rückstoß und ihre Position nicht. Die Bewegung ist nur eine Nachahmung aus deinen Eingaben und kann vom Spiel abweichen.",
  "Solange es an ist und die gewählte App vorn liegt, liest die Figur deine Mausbewegung und ob W, A, S, D, Umschalt, Strg, C sowie die linke und rechte Maustaste gedrückt sind. Andere Tasten und getippter Text werden nicht gelesen. Nichts davon wird gespeichert oder verschickt.",
  "Kein Zugriff auf das Spiel: kein Hook, keine Injektion, kein Speicherzugriff, keine simulierten Eingaben. Trotzdem können Spiel- oder Anti-Cheat-Regeln (etwa bei Bodycam) zusätzliche Fadenkreuze oder Programme, die Eingaben mitlesen, verbieten. Prüfe die Regeln selbst.",
  "Du nutzt das Experiment auf eigenes Risiko. TecMon haftet nicht für Sperren, Banns oder andere Folgen.",
];

/* Ganze Zahlen 0–100, außer rpm (Schuss pro Minute). Gleiche Standards wie public/crosshair-motion.js. */
export const MOTION_RANGES = Object.freeze({
  sway: [0, 100, 30], drag: [0, 100, 50], walk: [0, 100, 50], sprint: [0, 100, 60], crouch: [0, 100, 50],
  ads: [0, 100, 70], recoil: [0, 100, 40], recover: [0, 100, 50], bloom: [0, 100, 40], smooth: [0, 100, 50],
  mouse: [0, 100, 50], rpm: [60, 1200, 600],
});
export const MOTION_KEYS = Object.freeze(["W", "A", "S", "D", "Shift", "Control", "C", "LeftButton", "RightButton"]);
export const DEFAULT_MOTION = Object.freeze({
  ...Object.fromEntries(Object.entries(MOTION_RANGES).map(([key, [, , value]]) => [key, value])),
  hideOnAds: true, app: "bodycam",
});

export function cleanMotion(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  if (src.app !== undefined && (typeof src.app !== "string" || !/^[a-zA-Z0-9_. -]{1,104}$/.test(src.app.trim())))
    throw new Error("Bitte für das bewegte Fadenkreuz einen Exe-Namen ohne Pfad eingeben, z. B. bodycam.exe.");
  const out = {};
  for (const [key, [min, max, fallback]] of Object.entries(MOTION_RANGES)) {
    const n = Number(src[key]);
    out[key] = Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n))) : fallback;
  }
  out.hideOnAds = typeof src.hideOnAds === "boolean" ? src.hideOnAds : DEFAULT_MOTION.hideOnAds;
  out.app = typeof src.app === "string" ? src.app.trim().replace(/\.exe$/i, "").trim().toLowerCase() : DEFAULT_MOTION.app;
  if (!/^[a-z0-9_. -]{1,100}$/.test(out.app))
    throw new Error("Bitte für das bewegte Fadenkreuz einen Exe-Namen ohne Pfad eingeben, z. B. bodycam.exe.");
  return out;
}

async function writeAtomic(file, text) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, file);
}

export async function createMotionSettings(dir) {
  const file = path.join(dir, "crosshair-motion.json");
  let current = { ...DEFAULT_MOTION, enabled: false, accepted: 0 };
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    current = { ...cleanMotion(saved), enabled: saved?.enabled === true, accepted: Number.isInteger(saved?.accepted) ? saved.accepted : 0 };
  } catch { /* noch nichts gespeichert */ }
  if (current.accepted !== MOTION_NOTICE_VERSION) current.enabled = false;
  let chain = Promise.resolve();
  const get = () => ({ ...current, accepted: current.accepted === MOTION_NOTICE_VERSION });
  return {
    get,
    /** Werte ändern; einschalten nur mit bestätigtem Hinweis (accept === MOTION_NOTICE_VERSION). */
    update(input = {}) {
      // Ganzer Ablauf in der Warteschlange: jede Änderung baut auf dem zuletzt gespeicherten Stand auf.
      const run = chain.catch(() => {}).then(async () => {
        const next = { ...current, ...cleanMotion({ ...current, ...(input.motion || {}) }) };
        if (typeof input.enabled === "boolean") {
          if (input.enabled && input.accept !== MOTION_NOTICE_VERSION && current.accepted !== MOTION_NOTICE_VERSION)
            throw new Error("Bitte erst den Hinweis zum bewegten Fadenkreuz lesen und bestätigen.");
          if (input.enabled) next.accepted = MOTION_NOTICE_VERSION;
          next.enabled = input.enabled;
        }
        await mkdir(dir, { recursive: true });
        await writeAtomic(file, JSON.stringify(next));
        // Erst nach erfolgreichem Schreiben gilt der neue Stand; bei Fehlern bleibt der alte sichtbar.
        current = next;
        return get();
      });
      chain = run;
      return run;
    },
    reset() {
      const run = chain.catch(() => {}).then(async () => {
        current = { ...DEFAULT_MOTION, enabled: false, accepted: 0 };
        try { await unlink(file); } catch (error) { if (error.code !== "ENOENT") throw error; }
      });
      chain = run;
      return run;
    },
  };
}
