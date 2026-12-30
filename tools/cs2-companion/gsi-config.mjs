import { readFile, writeFile, rename, unlink, mkdir, stat } from "node:fs/promises";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { DEFAULT_OFF, GRENADE_HOLDS, GRENADE_HOLD_DEFAULT } from "./game-tips.mjs";

export const GSI_FILE = "gamestate_integration_tecmon.cfg";
export const GSI_PORT = 31977;

/**
 * Offizielle CS2-GSI-Konfiguration: nur eigene Spielerdaten, kein Zuschauer-/Bombenblock.
 * phase_countdowns dient nur dazu, den Kauf-Check vor Ende der Kaufzeit zu zeigen; andere
 * Countdowns (zum Beispiel der Bombe) wertet der Companion nicht aus.
 */
export function gsiConfigText(token, port = GSI_PORT) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error("Ungültiges GSI-Token.");
  return `"TecMon Companion Rundentipps"
{
  "uri" "http://127.0.0.1:${port}/gsi"
  "timeout" "1.1"
  "buffer" "0.1"
  "throttle" "0.25"
  "heartbeat" "2.0"
  "auth"
  {
    "token" "${token}"
  }
  "data"
  {
    "provider" "1"
    "map" "1"
    "round" "1"
    "player_id" "1"
    "player_state" "1"
    "player_weapons" "1"
    "player_match_stats" "1"
    "phase_countdowns" "1"
  }
}
`;
}

/** cfg-Ordner aus dem Pfad zu cs2.exe (…\game\bin\win64\cs2.exe → …\game\csgo\cfg). */
export function gsiConfigPath(cs2Exe) {
  if (!cs2Exe || path.basename(cs2Exe).toLowerCase() !== "cs2.exe") return "";
  return path.join(path.dirname(cs2Exe), "..", "..", "csgo", "cfg", GSI_FILE);
}

async function writeAtomic(file, text, mode) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, text, mode ? { mode } : undefined);
  await rename(temporary, file);
}

function cleanFeatures(value) {
  const result = {};
  if (!value || typeof value !== "object") return result;
  for (const [key, on] of Object.entries(value))
    if (/^[a-z]{2,20}$/.test(key) && typeof on === "boolean") result[key] = on;
  return result;
}

/**
 * Stand der Standardwerte (Nutzerentscheid 23.11.2026: in CS2 ist alles an, außer dem Fadenkreuz-Overlay).
 * Ältere Dateien ohne diesen Stand bekommen die neuen Standards einmal; danach zählt nur, was man selbst schaltet.
 */
export const DEFAULTS_VERSION = 2;

const cleanHold = (value) => (GRENADE_HOLDS.includes(value) ? value : GRENADE_HOLD_DEFAULT);

/**
 * Einstellungen (Token, an/aus) bleiben über Neustarts erhalten, damit CS2 nicht neu gestartet werden muss.
 * `defaultEnabled`: CS2-Rundentipps sind standardmäßig an; Dota 2 bleibt aus, bis man es einschaltet.
 */
export async function createGsiSettings(directory, { defaultEnabled = false } = {}) {
  await mkdir(directory, { recursive: true });
  const file = path.join(directory, "gsi.json");
  let settings = { version: 1, defaults: DEFAULTS_VERSION, enabled: defaultEnabled, token: randomBytes(32).toString("hex"), features: {}, grenadeHold: GRENADE_HOLD_DEFAULT };
  let migrate = defaultEnabled;
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    if (saved.version === 1 && /^[a-f0-9]{64}$/.test(saved.token)) {
      const current = saved.defaults === DEFAULTS_VERSION;
      settings = {
        version: 1,
        defaults: DEFAULTS_VERSION,
        // Früher war „aus“ der Standard: ohne neuen Stand einmal einschalten, danach gilt die eigene Wahl.
        enabled: current || !defaultEnabled ? saved.enabled === true : true,
        token: saved.token,
        features: cleanFeatures(saved.features),
        grenadeHold: cleanHold(saved.grenadeHold),
      };
      migrate = defaultEnabled && !current;
    }
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  const save = () => writeAtomic(file, JSON.stringify(settings), 0o600);
  if (migrate) await save();
  const expected = Buffer.from(settings.token);
  return {
    get enabled() {
      return settings.enabled;
    },
    get token() {
      return settings.token;
    },
    matches(token) {
      const given = Buffer.from(typeof token === "string" ? token : "");
      return given.length === expected.length && timingSafeEqual(given, expected);
    },
    async setEnabled(value) {
      settings.enabled = value === true;
      await save();
    },
    /** Paket neu installiert: Standards wieder herstellen (an, alle Funktionen auf Standard). */
    async resetDefaults() {
      settings.enabled = defaultEnabled;
      settings.features = {};
      settings.grenadeHold = GRENADE_HOLD_DEFAULT;
      await save();
    },
    /** Sekunden, die das Bild der Standard-Smoke nach Rundenstart stehen bleibt. */
    get grenadeHold() {
      return settings.grenadeHold;
    },
    async setGrenadeHold(seconds) {
      if (!GRENADE_HOLDS.includes(seconds)) throw new Error("Unbekannte Anzeigedauer.");
      settings.grenadeHold = seconds;
      await save();
    },
    /** Abgeschaltete Funktionen sind false; nicht gespeicherte gelten als an, außer DEFAULT_OFF. */
    feature(id) {
      const value = settings.features[id];
      return value === undefined ? !DEFAULT_OFF.has(id) : value !== false;
    },
    get features() {
      return { ...settings.features };
    },
    async setFeatures(features) {
      settings.features = { ...settings.features, ...cleanFeatures(features) };
      await save();
    },
  };
}

/** Legt die cfg-Datei an oder aktualisiert sie. Gibt den Pfad zurück. */
export async function installGsiConfig(cs2Exe, token) {
  const file = gsiConfigPath(cs2Exe);
  if (!file) throw new Error("CS2 wurde nicht gefunden.");
  const folder = path.dirname(file);
  if (!(await stat(folder).catch(() => null))?.isDirectory())
    throw new Error("Der CS2-Ordner für Konfigurationen wurde nicht gefunden.");
  const text = gsiConfigText(token);
  const existing = await readFile(file, "utf8").catch(() => "");
  if (existing !== text) await writeAtomic(file, text);
  return file;
}

/** Entfernt nur die eigene TecMon-Datei. */
export async function removeGsiConfig(cs2Exe) {
  const file = gsiConfigPath(cs2Exe);
  if (!file) return;
  try {
    await unlink(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

export async function gsiConfigInstalled(cs2Exe, token) {
  const file = gsiConfigPath(cs2Exe);
  if (!file) return false;
  return (await readFile(file, "utf8").catch(() => "")) === gsiConfigText(token);
}
