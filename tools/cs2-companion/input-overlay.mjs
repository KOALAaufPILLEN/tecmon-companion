import { badgeSpan, badgeTexts } from "./public/rewind/badges.js";
/**
 * YouTube Shorts (shorts-v1) und Eingabe-Anzeige (input-overlay-v1).
 *
 * Die Webseite liest aus der Demo, welche Tasten der Szenen-Spieler hält (m_nButtonDownMaskPrev) und
 * wie sich sein Blick ändert, und schickt je Szene nur Zahlen (`inputs`). Der Companion liest dafür
 * weder Tastatur noch Maus mit. Daraus zeichnet er hier das Eingabe-Panel als APNG (eigener kleiner
 * Rasterer, nur Rechtecke mit abgeschnittenen Ecken, Linien und Punkte) und setzt mit FFmpeg das
 * Hochkant-Video zusammen. Dort liegen die Tasten nur als Umrisse ohne Hintergrund über der eigenen Sicht.
 * Beschriftungen kommen nur aus festen Wörtern (`KEYS`), Namen nur aus gesperrten Textdateien.
 */
import { deflateSync } from "node:zlib";
import { killWords } from "./cyber-hud.mjs";
import { videoText } from "./public/rewind/video-text.js";
import { composeShort, SHORT_FRAME, SHORT_HEADER, SHORT_KEYS, shortViews, shortZones } from "./short-stage.mjs";

/** Bits im Feld `keys` (gleiche Liste wie `INPUT_KEYS` in lib/demoReplay/inputTrack.ts der Webseite). */
export const KEYS = Object.freeze([
  { id: "w", label: "W" },
  { id: "a", label: "A" },
  { id: "s", label: "S" },
  { id: "d", label: "D" },
  { id: "space", label: "SPACE" },
  { id: "ctrl", label: videoText.control },
  { id: "shift", label: "SHIFT" },
  { id: "e", label: "E" },
  { id: "r", label: "R" },
  { id: "m1", label: "M1" },
  { id: "m2", label: "M2" },
  { id: "tab", label: "TAB" },
  { id: "f", label: "F" },
]);
const BIT = Object.fromEntries(KEYS.map((k, i) => [k.id, 1 << i]));
export const KEY_MASK = (1 << KEYS.length) - 1;
/** Waffenplätze 1–5 (0 = unbekannt), aus dem Wechsel der aktiven Waffe in der Demo. */
export const GUN_SLOTS = 5;
/** Größte Blickänderung je Messpunkt in Zehntelgrad. */
export const MAX_LOOK = 1800;
export const MAX_SAMPLES = 6000;
/** YouTube nimmt Shorts bis 3 Minuten an. */
export const SHORT_MAX_SECONDS = 180;
export const TITLE_SECONDS = 5;
export const SHORT_GAMEPLAY_SECONDS = SHORT_MAX_SECONDS - 2 * TITLE_SECONDS;

/**
 * Eingaben einer Szene prüfen: `every` Ticks je Messpunkt, gleich lange Listen aus Ganzzahlen,
 * die die Szene abdecken. `keys` darf fehlen (ältere Auswertungen ohne Tasten), dann zeigt das
 * Panel nur den Mausweg.
 */
export function cleanInputs(value, startTick, endTick, fail) {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) fail();
  for (const key of Object.keys(value)) if (!["every", "keys", "dx", "dy", "gun"].includes(key)) fail();
  const { every } = value;
  if (!Number.isSafeInteger(every) || every < 1 || every > 16) fail();
  const list = (v, min, max, optional) => {
    if (v === undefined && optional) return undefined;
    if (!Array.isArray(v) || v.length < 2 || v.length > MAX_SAMPLES) fail();
    for (const x of v) if (!Number.isSafeInteger(x) || x < min || x > max) fail();
    return v.slice();
  };
  const dx = list(value.dx, -MAX_LOOK, MAX_LOOK);
  const dy = list(value.dy, -MAX_LOOK, MAX_LOOK);
  const keys = list(value.keys, 0, KEY_MASK, true);
  const gun = list(value.gun, 0, GUN_SLOTS, true);
  const n = dx.length;
  if (dy.length !== n || (keys && keys.length !== n) || (gun && gun.length !== n)) fail();
  // Die Messpunkte müssen zur Szene passen (zwei Messpunkte Spielraum an den Rändern).
  const span = endTick - startTick;
  if (Math.abs((n - 1) * every - span) > 2 * every + 1) fail();
  return { every, dx, dy, ...(keys ? { keys } : {}), ...(gun ? { gun } : {}) };
}

/* ---------- Aufbau ---------- */

/** 1080 × 1920; die Zonen (Kopfzeile, eigene Sicht mit Tasten, zweite Ansicht) stehen in short-layout.js. */
export const SHORT = Object.freeze({ ...SHORT_FRAME, header: SHORT_HEADER });
/** Größe des Panels im Querformat. */
export const PANEL = Object.freeze({ w: 1080, h: 500 });
export const PANEL_FPS = 30;

const U = 92;
const K = 84;
const X0 = 40;
/** Tasten im Panel (Panel-Koordinaten). */
export const KEY_BOXES = Object.freeze({
  g1: { x: X0 + U * 0.5, y: 36, w: K - 18, h: 60 },
  g2: { x: X0 + U * 1.5, y: 36, w: K - 18, h: 60 },
  g3: { x: X0 + U * 2.5, y: 36, w: K - 18, h: 60 },
  g4: { x: X0 + U * 3.5, y: 36, w: K - 18, h: 60 },
  g5: { x: X0 + U * 4.5, y: 36, w: K - 18, h: 60 },
  tab: { x: X0, y: 110, w: U * 1.5 - 8, h: K },
  w: { x: X0 + U * 2.5, y: 110, w: K, h: K },
  e: { x: X0 + U * 3.5, y: 110, w: K, h: K },
  r: { x: X0 + U * 4.5, y: 110, w: K, h: K },
  shift: { x: X0, y: 202, w: U * 1.75 - 8, h: K },
  a: { x: X0 + U * 1.75, y: 202, w: K, h: K },
  s: { x: X0 + U * 2.75, y: 202, w: K, h: K },
  d: { x: X0 + U * 3.75, y: 202, w: K, h: K },
  f: { x: X0 + U * 4.75, y: 202, w: K, h: K },
  ctrl: { x: X0, y: 294, w: U * 1.75 - 8, h: K },
  space: { x: X0 + U * 2.25, y: 294, w: U * 4 - 8, h: K },
});
export const MOUSE = Object.freeze({ x: 672, y: 96, w: 124, h: 230, buttonH: 96 });
const LANDSCAPE_PAD = Object.freeze({ x: 822, y: 36, w: 218, h: 342 });

export { LANDSCAPE_PAD as PAD };

const C = {
  bg: [11, 6, 18],
  bgHi: [20, 11, 34],
  edge: [139, 77, 255],
  edgeDim: [70, 42, 125],
  key: [24, 14, 40],
  gold: [239, 201, 109],
  goldHi: [255, 226, 150],
  cyan: [156, 239, 255],
  white: [255, 255, 255],
};

/** RGBA-Fläche, am Anfang durchsichtig. */
class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = Buffer.alloc(w * h * 4);
  }
  /** Farbe auftragen; `null` macht den Bildpunkt wieder durchsichtig. */
  blend(x, y, c, a) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const i = (y * this.w + x) * 4;
    if (!c || a >= 1) {
      for (let k = 0; k < 3; k++) this.px[i + k] = c ? c[k] : 0;
      this.px[i + 3] = c ? 255 : 0;
      return;
    }
    const below = (this.px[i + 3] / 255) * (1 - a), all = a + below;
    for (let k = 0; k < 3; k++) this.px[i + k] = Math.round((c[k] * a + this.px[i + k] * below) / all);
    this.px[i + 3] = Math.round(all * 255);
  }
  /** Rechteck mit abgeschnittener Ecke oben links und unten rechts (TecMon-Stil). */
  cut(x, y, w, h, cut, c, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    for (let r = 0; r < h; r++) {
      const left = Math.max(0, cut - r);
      const right = Math.max(0, cut - (h - 1 - r));
      for (let q = left; q < w - right; q++) this.blend(x + q, y + r, c, a);
    }
  }
  /** Rahmen + Füllung mit abgeschnittenen Ecken. */
  box(b, cut, edge, fill, t = 3) {
    this.cut(b.x, b.y, b.w, b.h, cut, edge);
    this.cut(b.x + t, b.y + t, b.w - 2 * t, b.h - 2 * t, Math.max(0, cut - t), fill);
  }
  /** Weiche Linie (Abstand zur Strecke), Breite in Pixeln. */
  line(x0, y0, x1, y1, width, c, alpha) {
    const r = width / 2 + 1;
    const minX = Math.floor(Math.min(x0, x1) - r), maxX = Math.ceil(Math.max(x0, x1) + r);
    const minY = Math.floor(Math.min(y0, y1) - r), maxY = Math.ceil(Math.max(y0, y1) + r);
    const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const t = len2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2)) : 0;
        const d = Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
        const cover = Math.max(0, Math.min(1, width / 2 + 0.5 - d));
        if (cover > 0) this.blend(x, y, c, cover * alpha);
      }
  }
  disc(cx, cy, radius, c, alpha = 1) {
    this.line(cx, cy, cx, cy, radius * 2, c, alpha);
  }
}

function staticPanel(withKeys) {
  const cv = new Canvas(PANEL.w, PANEL.h);
  cv.cut(0, 0, cv.w, cv.h, 0, C.bg);
  // Feines Raster und lila Oberkante, goldene Hauptecke oben links.
  for (let x = 0; x < cv.w; x += 36) cv.cut(x, 0, 1, cv.h, 0, C.bgHi);
  for (let y = 0; y < cv.h; y += 36) cv.cut(0, y, cv.w, 1, 0, C.bgHi);
  cv.cut(0, 0, cv.w, 4, 0, C.edge);
  cv.cut(0, 0, 120, 8, 0, C.gold);
  cv.cut(0, 0, 8, 60, 0, C.gold);
  if (withKeys) for (const b of Object.values(KEY_BOXES)) cv.box(b, 14, C.edgeDim, C.key);
  // Maus: Körper, zwei Tasten, Mausrad.
  cv.box(MOUSE, 24, C.edgeDim, C.key);
  const half = MOUSE.w / 2;
  cv.box({ x: MOUSE.x, y: MOUSE.y, w: half + 2, h: MOUSE.buttonH }, 24, C.edgeDim, C.key);
  cv.box({ x: MOUSE.x + half - 2, y: MOUSE.y, w: half + 2, h: MOUSE.buttonH }, 8, C.edgeDim, C.key);
  cv.cut(MOUSE.x + half - 5, MOUSE.y + 26, 10, 36, 0, C.edge);
  // Feld für den Mausweg mit Fadenkreuz in der Mitte.
  cv.box(LANDSCAPE_PAD, 18, C.edgeDim, [14, 8, 24]);
  cv.cut(LANDSCAPE_PAD.x + LANDSCAPE_PAD.w / 2, LANDSCAPE_PAD.y + 12, 1, LANDSCAPE_PAD.h - 24, 0, C.edgeDim);
  cv.cut(LANDSCAPE_PAD.x + 12, LANDSCAPE_PAD.y + LANDSCAPE_PAD.h / 2, LANDSCAPE_PAD.w - 24, 1, 0, C.edgeDim);
  return cv;
}

/** Umriss ohne Füllung; die dunkle Linie darunter hält ihn auch vor hellen Wänden lesbar. */
function outline(cv, b, colour = C.white) {
  const cut = Math.min(10, b.w / 4);
  cv.cut(b.x, b.y, b.w, b.h, cut, C.bg, 0.6);
  cv.cut(b.x + 1, b.y + 1, b.w - 2, b.h - 2, cut, colour);
  cv.cut(b.x + 4, b.y + 4, b.w - 8, b.h - 8, Math.max(0, cut - 3), C.bg, 0.6);
  cv.cut(b.x + 5, b.y + 5, b.w - 10, b.h - 10, Math.max(0, cut - 4), null);
}

/** Körper der Maus unter den beiden Tasten. */
const { mouse, m1, pad } = SHORT_KEYS;
const SHORT_BODY = Object.freeze({ x: mouse.x, y: m1.y + m1.h + 4, w: mouse.w, h: mouse.h - m1.h - 4 });
/** Der Mausweg bleibt in einem Quadrat innerhalb des runden Felds. */
const SHORT_TRAIL = Object.freeze({ x: pad.x + 24, y: pad.y + 24, w: pad.w - 48, h: pad.h - 48 });
/** Ohne Tastendaten steht nur das Feld für den Mausweg da, dann in der Mitte. */
const trailShift = (withKeys) => (withKeys ? 0 : SHORT_KEYS.w / 2 - pad.x - pad.w / 2);
const moved = (b, x) => ({ ...b, x: b.x + x });

/** Tastenanzeige im Short: nur Umrisse, alles andere bleibt durchsichtig. Dieselben Plätze wie im Rewind-Overlay. */
function shortPanel(withKeys) {
  const cv = new Canvas(SHORT_KEYS.w, SHORT_KEYS.h);
  if (withKeys) {
    for (const b of [...Object.values(SHORT_KEYS.keys), m1, SHORT_KEYS.m2, SHORT_BODY]) outline(cv, b);
    cv.cut(SHORT_KEYS.wheel.x, SHORT_KEYS.wheel.y, SHORT_KEYS.wheel.w, SHORT_KEYS.wheel.h, 6, C.edge);
  }
  const cx = pad.x + pad.w / 2 + trailShift(withKeys), cy = pad.y + pad.h / 2, r = pad.w / 2 - 4;
  const at = (k) => [cx + r * Math.cos((k * Math.PI) / 48), cy + r * Math.sin((k * Math.PI) / 48)];
  for (const [width, colour] of [[6, C.bg], [3, C.white]])
    for (let k = 0; k < 96; k++) cv.line(...at(k), ...at(k + 1), width, colour, 0.9);
  return cv;
}

/** Mausweg: Blickänderungen aufsummieren, langsam zur Mitte zurückziehen, im Feld halten. */
export function mousePath(inputs, tickRate, PAD = LANDSCAPE_PAD) {
  const dt = inputs.every / tickRate;
  const keep = Math.exp(-dt / 0.45);
  const gainX = (PAD.w / 2 - 16) / 28;
  const gainY = (PAD.h / 2 - 16) / 18;
  const limX = PAD.w / 2 - 12, limY = PAD.h / 2 - 12;
  const out = [];
  let x = 0, y = 0;
  for (let i = 0; i < inputs.dx.length; i++) {
    x = Math.max(-limX, Math.min(limX, x * keep + (inputs.dx[i] / 10) * gainX));
    y = Math.max(-limY, Math.min(limY, y * keep + (inputs.dy[i] / 10) * gainY));
    out.push([x, y]);
  }
  return out;
}

const TRAIL_SECONDS = 0.7;
const GUN_FLASH = 0.45;

/** Ein Bild des Panels zum Zeitpunkt t (Sekunden ab Szenenbeginn). */
function drawFrame(cv, base, inputs, path, tickRate, t) {
  base.px.copy(cv.px);
  const at = (t * tickRate) / inputs.every;
  const last = inputs.dx.length - 1;
  const i = Math.max(0, Math.min(last, Math.floor(at)));
  const mask = inputs.keys ? inputs.keys[i] : 0;
  if (inputs.keys)
    for (const k of KEYS) {
      const b = KEY_BOXES[k.id];
      if (b && mask & BIT[k.id]) cv.box(b, 14, C.goldHi, C.gold);
    }
  if (inputs.gun && inputs.keys) {
    const now = inputs.gun[i];
    if (now) cv.box(KEY_BOXES["g" + now], 14, C.gold, C.key);
    const back = Math.ceil((GUN_FLASH * tickRate) / inputs.every);
    for (let j = i; j > 0 && j >= i - back; j--)
      if (inputs.gun[j] !== inputs.gun[j - 1] && inputs.gun[j]) {
        cv.box(KEY_BOXES["g" + inputs.gun[j]], 14, C.goldHi, C.gold);
        break;
      }
  }
  const half = MOUSE.w / 2;
  if (mask & BIT.m1) cv.box({ x: MOUSE.x, y: MOUSE.y, w: half + 2, h: MOUSE.buttonH }, 24, C.goldHi, C.gold);
  if (mask & BIT.m2) cv.box({ x: MOUSE.x + half - 2, y: MOUSE.y, w: half + 2, h: MOUSE.buttonH }, 8, C.goldHi, C.gold);
  if (mask & (BIT.m1 | BIT.m2)) cv.cut(MOUSE.x + half - 5, MOUSE.y + 26, 10, 36, 0, C.edge);
  drawTrail(cv, LANDSCAPE_PAD, inputs, path, tickRate, at, i);
}

/** Mausweg der letzten 0,7 s als ausblendende Linie, Kopf als heller Punkt. */
function drawTrail(cv, PAD, inputs, path, tickRate, at, i) {
  const last = inputs.dx.length - 1;
  const frac = Math.max(0, Math.min(1, at - i));
  const cx = PAD.x + PAD.w / 2, cy = PAD.y + PAD.h / 2;
  const head = i < last ? [path[i][0] + (path[i + 1][0] - path[i][0]) * frac, path[i][1] + (path[i + 1][1] - path[i][1]) * frac] : path[i];
  const steps = Math.max(1, Math.round((TRAIL_SECONDS * tickRate) / inputs.every));
  const points = [head];
  for (let j = i; j >= 0 && j > i - steps; j--) points.push(path[j]);
  for (let p = 0; p < points.length - 1; p++) {
    const fade = 1 - p / points.length;
    cv.line(cx + points[p][0], cy + points[p][1], cx + points[p + 1][0], cy + points[p + 1][1], 3 + 4 * fade, C.gold, 0.25 + 0.75 * fade);
  }
  cv.disc(cx + head[0], cy + head[1], 8, C.white);
  cv.disc(cx + head[0], cy + head[1], 5, C.goldHi);
}

/** Ein Bild der Tastenanzeige im Short: Gedrückte Tasten sind gold gefüllt, sonst steht nur der Umriss. */
function drawShort(cv, base, inputs, path, tickRate, t) {
  base.px.copy(cv.px);
  const at = (t * tickRate) / inputs.every;
  const i = Math.max(0, Math.min(inputs.dx.length - 1, Math.floor(at)));
  if (inputs.keys)
    for (const { id } of KEYS) {
      const b = SHORT_KEYS.keys[id] ?? SHORT_KEYS[id];
      if (inputs.keys[i] & BIT[id]) cv.box(b, 10, C.goldHi, C.gold);
    }
  drawTrail(cv, moved(SHORT_TRAIL, trailShift(inputs.keys)), inputs, path, tickRate, at, i);
}

/* ---------- APNG ---------- */

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}
const u32 = (...v) => {
  const b = Buffer.alloc(v.length * 4);
  v.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4));
  return b;
};

/** Geänderter Bereich zwischen zwei Bildern oder null. */
function changed(a, b, w, h) {
  let minX = w, minY = h, maxX = -1, maxY = -1;
  const row = w * 4;
  for (let y = 0; y < h; y++) {
    const o = y * row;
    if (a.compare(b, o, o + row, o, o + row) === 0) continue;
    if (y < minY) minY = y;
    maxY = y;
    for (let x = 0; x < w; x++) {
      const i = o + x * 4;
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  return maxY < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}
function packRect(px, w, r) {
  const out = Buffer.alloc(r.h * (r.w * 4 + 1));
  for (let y = 0; y < r.h; y++) {
    const o = y * (r.w * 4 + 1);
    out[o] = 0;
    px.copy(out, o + 1, ((r.y + y) * w + r.x) * 4, ((r.y + y) * w + r.x + r.w) * 4);
  }
  return deflateSync(out, { level: 3 });
}

/**
 * Eingabe-Panel einer Szene als APNG (RGBA, 30 Bilder/s), `short` für die Anzeige im Hochformat. Gleiche Bilder werden zu einem
 * längeren Bild zusammengefasst, sonst nur der geänderte Bereich gespeichert.
 */
export function renderInputPanel(inputs, { tickRate, duration, fps = PANEL_FPS, short = false }) {
  const base = (short ? shortPanel : staticPanel)(Boolean(inputs.keys));
  const draw = short ? drawShort : drawFrame;
  const cv = new Canvas(base.w, base.h);
  const prev = Buffer.from(base.px);
  const path = mousePath(inputs, tickRate, short ? SHORT_TRAIL : LANDSCAPE_PAD);
  const total = Math.max(1, Math.ceil(duration * fps));
  const frames = [];
  for (let f = 0; f < total; f++) {
    draw(cv, base, inputs, path, tickRate, f / fps);
    const rect = f === 0 ? { x: 0, y: 0, w: cv.w, h: cv.h } : changed(prev, cv.px, cv.w, cv.h);
    if (!rect) {
      frames[frames.length - 1].delay++;
      continue;
    }
    frames.push({ rect, data: packRect(cv.px, cv.w, rect), delay: 1 });
    cv.px.copy(prev);
  }
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])];
  parts.push(chunk("IHDR", Buffer.concat([u32(cv.w, cv.h), Buffer.from([8, 6, 0, 0, 0])])));
  parts.push(chunk("acTL", u32(frames.length, 1)));
  let seq = 0;
  frames.forEach((frame, k) => {
    const { rect } = frame;
    const fc = Buffer.alloc(26);
    fc.writeUInt32BE(seq++, 0);
    fc.writeUInt32BE(rect.w, 4);
    fc.writeUInt32BE(rect.h, 8);
    fc.writeUInt32BE(rect.x, 12);
    fc.writeUInt32BE(rect.y, 16);
    fc.writeUInt16BE(Math.min(65535, frame.delay), 20);
    fc.writeUInt16BE(fps, 22);
    fc[24] = 0; // dispose: nichts
    fc[25] = 0; // blend: ersetzen
    parts.push(chunk("fcTL", fc));
    if (k === 0) parts.push(chunk("IDAT", frame.data));
    else parts.push(chunk("fdAT", Buffer.concat([u32(seq++), frame.data])));
  });
  parts.push(chunk("IEND", Buffer.alloc(0)));
  return Buffer.concat(parts);
}

/* ---------- FFmpeg-Graph einer Short-Szene ---------- */

const esc = (s) => s.replace(/[\\':]/g, (c) => "\\" + c);
const label = (text, x, y, size, color, border = 2) =>
  `drawtext=fontfile=font.ttf:text='${esc(text)}':fontsize=${size}:fontcolor=${color}:borderw=${border}:bordercolor=black@0.7:x=${Math.round(x)}-text_w/2:y=${Math.round(y)}-text_h/2`;

/** Feste Beschriftungen des Panels im Querformat. */
export function panelLabels(withKeys, y0 = 0) {
  const list = [];
  if (withKeys) {
    for (const [id, b] of Object.entries(KEY_BOXES)) {
      const text = id.startsWith("g") ? id.slice(1) : KEYS.find((k) => k.id === id).label;
      list.push(label(text, b.x + b.w / 2, y0 + b.y + b.h / 2, text.length > 2 ? 24 : 32, "white"));
    }
  }
  const half = MOUSE.w / 2;
  list.push(label("M1", MOUSE.x + half / 2, y0 + MOUSE.y + MOUSE.buttonH / 2 + 12, 24, "white"));
  list.push(label("M2", MOUSE.x + half * 1.5, y0 + MOUSE.y + MOUSE.buttonH / 2 + 12, 24, "white"));
  list.push(label(videoText.aimTrail, LANDSCAPE_PAD.x + LANDSCAPE_PAD.w / 2, y0 + LANDSCAPE_PAD.y + LANDSCAPE_PAD.h + 30, 20, "0x9cefff", 1));
  list.push(label(withKeys ? videoText.demoInputs : videoText.noKeys, X0 + U * 3.1, y0 + 418, 20, "0x9cefff", 1));
  return list;
}

/** Feste Beschriftungen der Tastenanzeige im Short, an ihrem Platz im Video. */
function shortLabels(inputs, { x, y }, tickRate) {
  const at = (text, b, size) => label(text, x + b.x + b.w / 2, y + b.y + b.h / 2, size, "white");
  // Waffenplatz als Zahl neben den Tasten, wie im Querformat; jeder Wechsel ist ein eigener Abschnitt.
  const slots = [];
  (inputs.gun ?? []).forEach((gun, i, list) => gun !== list[i - 1] && slots.push([i, gun]));
  const second = (i) => ((i * inputs.every) / tickRate).toFixed(4);
  return [
    ...(inputs.keys ? [
      ...Object.entries(SHORT_KEYS.keys).map(([id, b]) => {
        const text = KEYS.find((k) => k.id === id).label;
        return at(text, b, text.length > 1 ? 22 : 32);
      }),
      at("M1", { ...m1, y: 46, h: 40 }, 21),
      at("M2", { ...SHORT_KEYS.m2, y: 46, h: 40 }, 21),
      ...slots.map(([i, gun], k) => gun && at(String(gun), SHORT_KEYS.gun, 30).replace("fontcolor=white", "fontcolor=0xefc96d") +
        `:enable='gte(t,${second(i)})${slots[k + 1] ? `*lt(t,${second(slots[k + 1][0])})` : ""}'`).filter(Boolean),
    ] : []),
    at(videoText.aimTrail, moved(SHORT_KEYS.label, trailShift(inputs.keys)), 19),
  ];
}

/** Eingaben im Querformat, wenn der Rewind-Renderer fehlt. Das Panel liegt oberhalb der Munition. */
export function landscapeInputs(graph, stream, width, height, withKeys) {
  if (!graph.endsWith("[v]")) throw new Error("Der Videoausgang für die Eingabeanzeige fehlt.");
  const w = Math.round(width * (withKeys ? 0.238 : 0.066) / 2) * 2;
  const left = Math.round(width * 0.905) - w;
  const labels = withKeys ? panelLabels(true, 0) : [
    label(videoText.aimTrail, LANDSCAPE_PAD.x + LANDSCAPE_PAD.w / 2, LANDSCAPE_PAD.y + LANDSCAPE_PAD.h + 30, 20, "white"),
    "crop=254:430:804:0",
  ];
  return graph.slice(0, -3) + "[withHud];" +
    `[${stream}:v]setsar=1,${labels.join(",")},scale=${w}:-2:flags=lanczos,` +
    "format=rgba,colorchannelmixer=aa=0.76[controls];" +
    `[withHud][controls]overlay=${left}:${Math.round(height * 0.897)}-h:eof_action=repeat[v]`;
}

/**
 * Szene im Hochkant-Format. Aufnahme, Logo, optionales Panel-APNG, dann Schriftzug.
 * Dieselben Zonen wie im Rewind-Overlay (short-layout.js): Kopfzeile, eigene Sicht mit Radar, Nahaufnahme, Tasten mittig über beiden.
 * `look(from, to, w, h)` = Szenenfilter (video-filters.mjs), nur aufs Gameplay.
 */
export function shortScene({ fps, playerFile, mapFile, inputs = null, look = null, kills = [], profileBadges = [], badgeAt = null, tickRate = 64 }) {
  const titles = badgeTexts(profileBadges, badgeAt);
  const { header } = SHORT;
  const zones = shortZones(false, Boolean(inputs));
  const end = zones.view.y;
  const text = (file, size, x, y, color) =>
    `drawtext=fontfile=font.ttf:textfile=${file}:expansion=none:fontsize=${size}:fontcolor=${color}:borderw=2:bordercolor=black@0.6:x=${x}:y=${y}`;
  const box = (x, y, w, h, color) => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${color}:t=fill`;
  const parts = [
    `[0:v]setsar=1,fps=${fps}[game0];`,
    ...shortViews("game0", "game", zones, { look }).map((line) => line + ";"),
    ...composeShort("game", "placed", zones).map((line) => line + ";"),
    `[placed]${[
      box(0, 0, "iw", header, "0x110a22"),
      box(0, header - 4, "iw", 4, "0x8b4dff"),
      box(0, header - 4, 210, 4, "0xefc96d"),
      // Die Linie zwischen beiden Ansichten endet neben den Tasten, sonst liefe sie durch deren Beschriftung.
      ...(zones.keys
        ? [box(0, end, zones.keys.x - 14, 4, "0x8b4dff"), box(zones.keys.x + SHORT_KEYS.w + 14, end, "iw", 4, "0xefc96d")]
        : [box(0, end, "iw", 4, "0x8b4dff"), box("iw-210", end, 210, 4, "0xefc96d")]),
      `drawbox=x=${zones.radar.x - 3}:y=${zones.radar.y - 3}:w=${zones.radar.size + 6}:h=${zones.radar.size + 6}:color=0x8b4dff:t=3`,
    ].join(",")}[g1];`,
  ];
  let last = "g1";
  if (inputs) {
    parts.push(
      `[2:v]setsar=1,fps=${fps},format=rgba[pan];` +
        `[g1][pan]overlay=${zones.keys.x}:${zones.keys.y}:eof_action=repeat,${shortLabels(inputs, zones.keys, tickRate).join(",")}[g2];`,
    );
    last = "g2";
  }
  parts.push(`[1:v]scale=118:118[logo];[${last}][logo]overlay=44:32[g3];`);
  parts.push(`[${inputs ? 3 : 2}:v]scale=226:-1:flags=lanczos[brand];[g3][brand]overlay=718:73-h/2:eof_action=repeat[marked];`);
  parts.push(`[${inputs ? 4 : 3}:v]scale=240:-1:flags=lanczos[site];[marked][site]overlay=711:126-h/2:eof_action=repeat[g4];`);
  const chrome = [
    text(playerFile, 50, 184, 44, "white"),
    text(mapFile, 25, 184, 108, "0xefc96d"),
    ...titles.map(([from, title], i) => label(title, SHORT.width / 2, 172, 25, "0xefc96d") + badgeSpan(from, titles[i + 1]?.[0])),
  ];
  // Kills kurz unter dem Radar in der eigenen Sicht (feste Wörter aus killWords()), wie im Rewind-Overlay.
  const under = zones.radar.y + zones.radar.size;
  kills.forEach(({ t, n }, i) => {
    const until = kills[i + 1] ? Math.min(kills[i + 1].t, t + 2.6) : t + 2.6;
    const on = `enable='gte(t,${t.toFixed(7)})*lt(t,${until.toFixed(7)})'`;
    const [big, small] = killWords(n);
    chrome.push(`drawtext=fontfile=font.ttf:text='${big}':fontsize=76:fontcolor=white:borderw=3:bordercolor=black@0.7:x=24:y=${under + 20}:${on}`);
    chrome.push(`drawtext=fontfile=font.ttf:text='${small}':fontsize=40:fontcolor=0xefc96d:borderw=2:bordercolor=black@0.7:x=26:y=${under + 100}:${on}`);
  });
  return parts.join("") + `[g4]${chrome.join(",")}[v]`;
}
