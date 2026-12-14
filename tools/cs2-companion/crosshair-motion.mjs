import { readFile, writeFile, rename, mkdir, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { SPRAY_PATTERNS } from "./spray-patterns.mjs";

/*
 * Bewegtes Overlay-Fadenkreuz (Experiment, Nutzerwunsch 06.12.2026, zuerst für Bodycam ohne
 * Spiel-Fadenkreuz). Die Figur liest nur, solange es an ist und die gewählte App vorn liegt:
 * relative Mausbewegung (Raw Input, kein Hook) und den Zustand fester Tasten (W, A, S, D, Umschalt,
 * Strg, C, linke/rechte Maustaste). Nichts wird gespeichert, protokolliert oder gesendet; kein Zugriff
 * auf den Spielprozess, keine Eingaben ans Spiel. Standardmäßig aus, eigener Hinweis mit Version.
 */
export const MOTION_NOTICE_VERSION = 4;
/* „Recoil nachzeichnen“ ist auf Nutzerwunsch (14.12.2026, „wir nehmen das recoil nachzeichnen raus“) entfernt:
   keine Spraymuster, kein CS2-genau, kein Lesen von CS2-Werten und das bewegte Fadenkreuz nicht in CS2.
   Code und gespeicherte Werte bleiben; wieder an nur mit neuem Nutzerentscheid. */
export const RECOIL_PAUSED = true;
/** Bewegtes Fadenkreuz für CS2 gehört zu „Recoil nachzeichnen“. */
export const cs2MotionApp = (app) => /^cs2/i.test(String(app || "").trim());
export const MOTION_NOTICE = [
  "Experiment: Das Fadenkreuz bewegt sich wie eine geschätzte Waffe. TecMon kennt die echte Waffe, ihren Rückstoß und ihre Position nicht. Die Bewegung ist nur eine Nachahmung aus deinen Eingaben und kann vom Spiel abweichen.",
  "Solange es an ist und die gewählte App vorn liegt, liest die Figur deine Mausbewegung und ob W, A, S, D, Umschalt, Strg, C sowie die linke und rechte Maustaste gedrückt sind. Andere Tasten und getippter Text werden nicht gelesen. Nichts davon wird gespeichert oder verschickt.",
  "Spraymuster (Nutzerwunsch 07.12.2026): Gehaltene linke Maustaste fährt das hinterlegte Spraymuster der Waffe ab, zum Üben. In CS2 nimmt TecMon dafür die aktive Waffe aus deiner offiziellen Game State Integration (nur deine eigene Waffe). Echte Schüsse und Nachladen kennt TecMon nicht: es zählt nur deine gehaltene Taste, nach so vielen Schüssen wie im Muster gilt das Magazin als leer. Zeigt Windows einen Mauszeiger (etwa im Kaufmenü), zählt Linksklick nicht als Schuss. Die Bewegung kann vom echten Rückstoß abweichen. FACEIT, Turniere und andere Anti-Cheats können solche Overlays verbieten.",
  "CS2-genau (Nutzerwunsch 09.12.2026): Das Fadenkreuz zeigt beim Sprayen, wo der nächste Schuss einschlägt, umgerechnet aus Bildschirm und CS2-Sichtfeld; ein zweiter Punkt zeigt, wohin dein Ziel durch deine Mausbewegung gewandert ist (aus deiner eingetragenen Sensitivity). Sensitivity, m_yaw und m_pitch holt TecMon beim Einschalten, beim ersten Öffnen von „Recoil nachzeichnen“ und auf Knopfdruck nur lesend aus deiner CS2-Einstellungsdatei (cs2_user_convars), sonst gilt die eingetragene Sensitivity und der CS2-Standard 0,022; DPI und Bildformat trägst du immer selbst ein. Andere Werte liest TecMon dort nicht, und es ändert nichts an der Datei. Das Muster bleibt eine Schätzung, echte Schüsse haben zusätzliche Streuung.",
  "Kein Zugriff auf das Spiel: kein Hook, keine Injektion, kein Speicherzugriff, keine simulierten Eingaben. Trotzdem können Spiel- oder Anti-Cheat-Regeln (etwa bei Bodycam) zusätzliche Fadenkreuze oder Programme, die Eingaben mitlesen, verbieten. Prüfe die Regeln selbst.",
  "Du nutzt das Experiment auf eigenes Risiko. TecMon haftet nicht für Sperren, Banns oder andere Folgen.",
];

/* Ganze Zahlen 0–100, außer rpm (Schuss pro Minute), sens (CS2-Sensitivity × 100) und dpi (Maus).
   Gleiche Standards wie public/crosshair-motion.js. */
export const MOTION_RANGES = Object.freeze({
  sway: [0, 100, 30], drag: [0, 100, 50], walk: [0, 100, 50], sprint: [0, 100, 60], crouch: [0, 100, 50],
  ads: [0, 100, 70], recoil: [0, 100, 40], recover: [0, 100, 50], bloom: [0, 100, 40], smooth: [0, 100, 50],
  mouse: [0, 100, 50], rpm: [60, 1200, 600], sens: [1, 2000, 100], dpi: [100, 32000, 800],
  /* m_yaw/m_pitch aus CS2 als Grad × 100000 (Nutzerentscheid 13.12.2026), Standard 2200 = 0,022. */
  yaw: [100, 10000, 2200], pitch: [100, 10000, 2200],
});
/* Schuss pro Minute der Vollautomaten (CS2-Waffendaten), passend zu SPRAY_PATTERNS. */
export const SPRAY_RPM = Object.freeze({
  weapon_ak47: 600, weapon_m4a1: 666, weapon_m4a1_silencer: 600, weapon_galilar: 666, weapon_famas: 666,
  weapon_aug: 600, weapon_sg556: 545, weapon_mac10: 800, weapon_mp9: 857, weapon_mp7: 750, weapon_mp5sd: 750,
  weapon_ump45: 666, weapon_p90: 857, weapon_bizon: 750, weapon_m249: 750, weapon_negev: 800, weapon_cz75a: 600,
});
/* "auto" = aktive Waffe aus CS2-GSI, "" = allgemeine Schätzung, sonst eine feste Waffe aus SPRAY_PATTERNS. */
export const SPRAY_CHOICES = Object.freeze(["auto", "", ...Object.keys(SPRAY_PATTERNS)]);
export const SPRAY_LIST = Object.freeze(Object.entries(SPRAY_PATTERNS).map(([id, value]) => ({ id, label: value.label, rpm: SPRAY_RPM[id] || 600, points: value.points })));
/** Spraymuster für die Figur: nur Zahlen aus der festen Tabelle, nie aus dem Auftrag oder der Oberfläche. */
export function sprayFor(pattern, gsiWeapon = "") {
  const id = pattern === "auto" ? String(gsiWeapon || "") : pattern;
  if (!id || !Object.hasOwn(SPRAY_PATTERNS, id)) return null;
  return { weapon: id, label: SPRAY_PATTERNS[id].label, rpm: SPRAY_RPM[id] || 600, points: SPRAY_PATTERNS[id].points };
}
export const MOTION_KEYS = Object.freeze(["W", "A", "S", "D", "Shift", "Control", "C", "LeftButton", "RightButton"]);
export const DEFAULT_MOTION = Object.freeze({
  ...Object.fromEntries(Object.entries(MOTION_RANGES).map(([key, [, , value]]) => [key, value])),
  hideOnAds: true, exact: false, stretch: false, app: "bodycam", pattern: "auto",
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
  for (const key of ["hideOnAds", "exact", "stretch"]) out[key] = typeof src[key] === "boolean" ? src[key] : DEFAULT_MOTION[key];
  out.pattern = typeof src.pattern === "string" && SPRAY_CHOICES.includes(src.pattern) ? src.pattern : DEFAULT_MOTION.pattern;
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
        } else if (input.enableIfAccepted === true && current.accepted === MOTION_NOTICE_VERSION) {
          // „Für CS2 einrichten“: einschalten nach dem aktuell gespeicherten Hinweisstand, nicht nach einem alten Tab.
          next.enabled = true;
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
