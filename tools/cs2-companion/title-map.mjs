/**
 * Kartendaten für den Look „Holo-Karte“ (`title-looks-v2`, Nutzerwunsch 01.01.2027: „schau bitte was du aus der demo rauslesen
 * kannst … für die videos“). Die Webseite liest sie aus der Demo: der Boden, auf dem im Match jemand stand, der Weg des Spielers bis
 * zur ersten Szene und die Plätze der gezeigten Kills. Hier werden nur Zahlen angenommen, keine Namen und kein Text. Passt etwas
 * nicht, gibt es keine Karte, und Intro oder Outro erscheinen im bisherigen Look.
 */
/** Grenzen gleich mit `lib/titleMap.ts` der Webseite. */
export const MAP_SIDE = 112, MAP_PATH = 48, MAP_KILLS = 250;
const METRE = 39.37;

const whole = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
const row = (v, length) => Array.isArray(v) && v.length === length;

/** Geprüfte Kopie oder null. */
export function cleanTitleMap(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { cols, rows, cell, rise, floor, path, start, end, kills } = value;
  if (!whole(cols, 8, MAP_SIDE) || !whole(rows, 8, MAP_SIDE) || !whole(cell, 16, 400) || !whole(rise, 1, 12000) || !whole(start, 0, 359)) return null;
  const wide = cols * cell, deep = rows * cell, high = rise + 400;
  const spot = (p) => whole(p[0], 0, wide) && whole(p[1], 0, deep) && whole(p[2], 0, high);
  if (typeof floor !== "string" || floor.length !== 4 * Math.ceil((cols * rows) / 3) || !/^[A-Za-z0-9+/]*={0,2}$/.test(floor)) return null;
  const bytes = Buffer.from(floor, "base64");
  if (bytes.length !== cols * rows || bytes.toString("base64") !== floor) return null;
  if (!Array.isArray(path) || !path.length || path.length > MAP_PATH || !path.every((p) => row(p, 3) && spot(p))) return null;
  if (!row(end, 4) || !spot(end) || !whole(end[3], 0, 359)) return null;
  if (!Array.isArray(kills) || kills.length > MAP_KILLS || !kills.every((k) => row(k, 7) && spot(k) && spot(k.slice(3)) && whole(k[6], 0, 1))) return null;
  let cells = 0;
  for (const byte of bytes) if (byte) cells++;
  if (cells < 100) return null;
  return { cols, rows, cell, rise, floor, path: path.map((p) => [...p]), start, end: [...end], kills: kills.map((k) => [...k]) };
}

/** Zahlen für das Outro. Gezählt und gemessen wird hier aus den gezeigten Kills, nie aus fertigen Angaben im Auftrag. */
export function mapStats({ kills }) {
  return {
    kills: kills.length,
    headshots: kills.reduce((sum, k) => sum + k[6], 0),
    longest: Math.round(Math.max(0, ...kills.map((k) => Math.hypot(k[0] - k[3], k[1] - k[4], k[2] - k[5]))) / METRE),
  };
}
