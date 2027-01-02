/**
 * Heldenbild (cinema-shot-v2, Vorlage aus der Vergleichsseite der Kinoeffekte, Nutzerwunsch 31.12.2026: „pack welche dazu die fehlen“):
 * Nach dem letzten Kill bleibt das Bild stehen. Der Spieler steht freigestellt vor einem weichen Hintergrund in Violett und Gold,
 * goldene und violette Umrisse laufen auf ihn zu.
 *
 * CS2 nimmt dieselben Ticks zweimal mit stehender Kamera auf, einmal ohne Spieler (`plate`). Der Unterschied beider Bilder ist die
 * Figur. Alles hier rechnet nur mit den Pixeln der eigenen Aufnahme. Ist die Figur nicht sauber zu trennen, gibt es kein Heldenbild
 * (`null`) und die Fahrt läuft normal weiter. Auf dem Schuss liegt nichts: Der ist da längst gefallen.
 */
import { open, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v) => { const u = clamp(v); return u * u * (3 - 2 * u); };

/** Weichzeichner mit gleitender Summe; `n` Kanäle, `r` in Pixeln. */
function blur(src, w, h, n, r) {
  const mid = new Float32Array(src.length), out = new Float32Array(src.length), size = 2 * r + 1;
  const pass = (from, to, lines, length, line, step) => {
    for (let l = 0; l < lines; l++) for (let c = 0; c < n; c++) {
      const o = l * line + c;
      let sum = from[o] * (r + 1);
      for (let i = 1; i <= r; i++) sum += from[o + Math.min(i, length - 1) * step];
      for (let i = 0; i < length; i++) {
        to[o + i * step] = sum / size;
        sum += from[o + Math.min(i + r + 1, length - 1) * step] - from[o + Math.max(i - r, 0) * step];
      }
    }
  };
  pass(src, mid, h, w, w * n, n);
  pass(mid, out, w, h, n, w * n);
  return out;
}

/** Abstand jedes Pixels zur nächsten Stelle mit `on(i)` (Felzenszwalb), in Pixeln. */
function distance(on, w, h) {
  const FAR = 1e12, field = new Float64Array(w * h), most = Math.max(w, h);
  for (let i = 0; i < field.length; i++) field[i] = on(i) ? 0 : FAR;
  const f = new Float64Array(most), v = new Int32Array(most), z = new Float64Array(most + 1);
  const line = (start, step, length) => {
    for (let i = 0; i < length; i++) f[i] = field[start + i * step];
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < length; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k])); }
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < length; q++) {
      while (z[j + 1] < q) j++;
      field[start + q * step] = (q - v[j]) ** 2 + f[v[j]];
    }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
  return Float32Array.from(field, Math.sqrt);
}

/** Zusammenhängende Flächen von `on`: Nummer je Pixel und Größe je Nummer. */
function areas(on, w, h) {
  const label = new Int32Array(w * h), size = [0], stack = new Int32Array(w * h);
  for (let start = 0; start < label.length; start++) {
    if (!on[start] || label[start]) continue;
    const id = size.length;
    let top = 0, count = 0;
    stack[top++] = start; label[start] = id;
    while (top) {
      const i = stack[--top], x = i % w;
      count++;
      if (x > 0 && on[i - 1] && !label[i - 1]) { label[i - 1] = id; stack[top++] = i - 1; }
      if (x < w - 1 && on[i + 1] && !label[i + 1]) { label[i + 1] = id; stack[top++] = i + 1; }
      if (i >= w && on[i - w] && !label[i - w]) { label[i - w] = id; stack[top++] = i - w; }
      if (i < label.length - w && on[i + w] && !label[i + w]) { label[i + w] = id; stack[top++] = i + w; }
    }
    size.push(count);
  }
  return { label, size };
}

/** Ab diesem Farbunterschied (0–255) gehört ein Pixel zur Figur. */
const DIFFERENT = 20;
/** Bis hierher sind beide Bilder gleich: Dort ist sicher Hintergrund zu sehen. */
const SAME = 9;
/** Dunkles Haar vor dunkler Wand sieht fast gleich aus: Ein Durchblick braucht genug Licht und wenig Unterschied, gemessen an der Helligkeit. */
const VIEW = { light: 48, part: 0.09 };
/** Anteil des Bildes, den eine Figur mindestens und höchstens füllt. */
const FILL = [0.03, 0.5];

/** Maske der Figur (1 = Figur) aus Bild und leerem Bild (RGB), sonst `null`. */
export function heroMask(frame, plate, w, h) {
  const px = h / 1080, r = Math.max(1, Math.round(px)), soft = Math.max(2, Math.round(3 * px));
  const a = blur(frame, w, h, 3, r), b = blur(plate, w, h, 3, r);
  const wideA = blur(frame, w, h, 3, soft), wideB = blur(plate, w, h, 3, soft);
  // 1 = Figur, 2 = vielleicht nur ein Schatten.
  const raw = new Uint8Array(w * h), same = new Uint8Array(w * h);
  for (let i = 0, o = 0; i < raw.length; i++, o += 3) {
    const change = Math.max(Math.abs(a[o] - b[o]), Math.abs(a[o + 1] - b[o + 1]), Math.abs(a[o + 2] - b[o + 2]));
    if (change < SAME) same[i] = 1;
    if (change < DIFFERENT) continue;
    // Ein Schatten macht die Wand nur gleichmäßig dunkler; er gehört nicht zur Figur.
    const R = (wideA[o] + 4) / (wideB[o] + 4), G = (wideA[o + 1] + 4) / (wideB[o + 1] + 4), B = (wideA[o + 2] + 4) / (wideB[o + 2] + 4);
    const mean = (R + G + B) / 3;
    raw[i] = mean > 0.45 && mean < 0.97 && Math.max(R, G, B) - Math.min(R, G, B) < 0.05 ? 2 : 1;
  }
  // Haut vor einer Wand sieht rechnerisch wie ein Schatten aus. Liegt die Stelle zwischen zwei Teilen der Figur, gehört sie dazu.
  const reach = 140 * px;
  for (let y = 0; y < h; y++) {
    let left = -Infinity;
    for (let x = 0, open = -1; x < w; x++) {
      const i = y * w + x;
      if (raw[i] === 2 && open < 0) open = x;
      if (raw[i] !== 1) continue;
      if (open >= 0 && x - left <= reach) for (let k = open; k < x; k++) if (raw[y * w + k] === 2) raw[y * w + k] = 3;
      left = x;
      open = -1;
    }
  }
  for (let i = 0; i < raw.length; i++) raw[i] = raw[i] === 1 || raw[i] === 3 ? 1 : 0;
  // Lücken schließen: erst wachsen, dann um denselben Abstand schrumpfen.
  const gap = 5 * px, near = distance((i) => raw[i] === 1, w, h);
  const grown = Uint8Array.from(near, (d) => (d <= gap ? 1 : 0)), inner = distance((i) => !grown[i], w, h);
  // Ein Durchblick zwischen Arm, Waffe und Beinen bleibt frei, wenn dort auf einer ganzen Fläche der leere Hintergrund steht.
  const view = areas(same, w, h), clear = 260 * px * px;
  const off = new Float64Array(view.size.length), light = new Float64Array(view.size.length);
  for (let i = 0, o = 0; i < same.length; i++, o += 3) if (same[i]) {
    off[view.label[i]] += Math.max(Math.abs(frame[o] - plate[o]), Math.abs(frame[o + 1] - plate[o + 1]), Math.abs(frame[o + 2] - plate[o + 2]));
    light[view.label[i]] += plate[o + 1];
  }
  const seen = view.size.map((count, id) => count >= clear && light[id] >= VIEW.light * count && off[id] <= VIEW.part * light[id]);
  const free = (i) => same[i] === 1 && seen[view.label[i]];
  const closed = Uint8Array.from(inner, (d, i) => (d > gap && !free(i) ? 1 : 0));
  // Die Figur ist die größte Fläche; Blut und Einschüsse daneben sehen in jeder Aufnahme anders aus und fallen weg.
  const { label, size } = areas(closed, w, h);
  let best = 0;
  size.forEach((count, id) => { if (id && count > (size[best] || 0)) best = id; });
  if (!best) return null;
  // Bei ähnlicher Haut- und Wandfarbe reißt die Maske an Kinn oder Headset ein.
  // Nur zwischen Teilen derselben Figur schließen. Ein nachgewiesener Durchblick
  // (z. B. zwischen Waffe und Arm) unterbricht die Suche sofort.
  const inside = Uint8Array.from(label, (id) => Number(id === best));
  const bridge = (lines, length, stride, step, limit) => {
    for (let line = 0; line < lines; line++) {
      let last = -Infinity;
      for (let pos = 0, i = line * stride; pos < length; pos++, i += step) {
        if (inside[i]) {
          if (pos - last <= limit)
            for (let j = 1; j < pos - last; j++) inside[i - j * step] = 1;
          last = pos;
        } else if (free(i)) last = -Infinity;
      }
    }
  };
  bridge(w, h, 1, w, reach);
  bridge(h, w, w, 1, 38 * px);
  // Übrige kleine Löcher füllen.
  const outside = areas(Uint8Array.from(inside, (v) => 1 - v), w, h), hole = 0.0015 * w * h;
  // Kante glätten: Rauschen und kleine Zacken verschwinden.
  const plain = Float32Array.from(inside, (v, i) => (v || !free(i) && outside.size[outside.label[i]] < hole ? 1 : 0));
  const mask = Uint8Array.from(blur(plain, w, h, 1, Math.max(1, Math.round(3 * px))), (v) => (v > 0.5 ? 1 : 0));
  let count = 0, left = w, right = 0, top = h;
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    const x = i % w;
    count++;
    if (x < left) left = x;
    if (x > right) right = x;
    top = Math.min(top, (i / w) | 0);
  }
  // Zu klein, zu groß, am Rand abgeschnitten: Dann ist etwas anderes als eine freie Figur im Bild.
  if (count < FILL[0] * w * h || count > FILL[1] * w * h || left < 0.02 * w || right > 0.98 * w || top < 0.01 * h) return null;
  return { mask, box: { left, right, top } };
}

const GOLD = [255, 200, 74], VIOLET = [168, 92, 255], SHADE = [36, 12, 74], LIGHT = [255, 184, 88];

/** Einmalige Vorarbeit für alle Bilder eines Heldenbilds oder `null`. */
export function heroScene(frame, plate, w, h) {
  const found = heroMask(frame, plate, w, h);
  if (!found) return null;
  const { mask, box } = found, px = h / 1080;
  const out = distance((i) => mask[i] === 1, w, h), inside = distance((i) => mask[i] === 0, w, h);
  // Kante als Abstand: außen positiv, innen negativ, etwas nach innen gesetzt gegen helle Säume.
  const edge = new Float32Array(w * h);
  for (let i = 0; i < edge.length; i++) edge[i] = (mask[i] ? -inside[i] : out[i]) + 1.5 * px;
  const r = Math.max(2, Math.round(11 * px));
  const soft = blur(blur(plate, w, h, 3, r), w, h, 3, r), back = new Float32Array(soft.length);
  const luma = (from, o) => (0.299 * from[o] + 0.587 * from[o + 1] + 0.114 * from[o + 2]) / 255;
  let wall = 0, body = 0, count = 0;
  for (let i = 0; i < mask.length; i++) { wall += luma(soft, i * 3); if (mask[i]) { body += luma(frame, i * 3); count++; } }
  // Vor hellen Wänden bliebe sonst kein Violett übrig; eine Figur im Schatten bekommt mehr Licht.
  const tone = 1.15 * Math.min(1, 0.4 / (wall / mask.length)), lift = Math.max(1.1, Math.min(1.6, 0.36 / (body / count)));
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 3) {
    // Schatten violett, Lichter gold; zum Rand hin dunkler.
    const t = smooth(luma(soft, o) * tone);
    const dim = 0.86 - 0.42 * smooth(Math.hypot((x / w - 0.5) * 1.25, y / h - 0.5) * 1.35);
    for (let c = 0; c < 3; c++) back[o + c] = dim * (0.14 * soft[o + c] + 0.86 * (SHADE[c] + (LIGHT[c] - SHADE[c]) * t));
  }
  return { frame, w, h, edge, back: blur(back, w, h, 3, 1), box, px, lift };
}

/** Ein Bild bei `u` (0 = eben angehalten, 1 = Ende) als RGB. */
export function heroFrame(scene, u) {
  const { frame, w, h, edge, back, box, px, lift } = scene, out = Buffer.allocUnsafe(w * h * 3);
  const calm = smooth(u / 0.28), grow = 1 + 0.09 * smooth(u), cx = (box.left + box.right) / 2;
  // Umrisse laufen von außen auf die Figur zu und bleiben als doppelter Rand stehen.
  const close = 1 - (1 - clamp(u / 0.6)) ** 3;
  const lines = [[VIOLET, (150 - 126 * close) * px, 5 * px], [GOLD, (108 - 96 * close) * px, 4 * px]];
  const light = Float32Array.from({ length: 256 }, (_, v) => 255 * (1 - (1 - v / 255) ** (1 + (lift - 1) * calm)));
  const show = smooth(u / 0.16), rim = 5 * px * calm, far = 170 * px, last = w * h - w - 1;
  for (let y = 0, o = 0; y < h; y++) {
    const sy = Math.max(0, h - 1 - (h - 1 - y) / grow), y0 = Math.min(h - 2, sy | 0), fy = sy - y0;
    for (let x = 0; x < w; x++, o += 3) {
      const sx = Math.max(0, Math.min(w - 1, cx + (x - cx) / grow)), x0 = Math.min(w - 2, sx | 0), fx = sx - x0;
      const i = Math.min(last, y0 * w + x0), k = (y * w + x) * 3;
      const p = (1 - fx) * (1 - fy), q = fx * (1 - fy), s = (1 - fx) * fy, t = fx * fy;
      const d = (edge[i] * p + edge[i + 1] * q + edge[i + w] * s + edge[i + w + 1] * t) * grow;
      const body = clamp(0.5 - d / (1.6 * px));
      for (let c = 0; c < 3; c++) {
        // Der Hintergrund wird weich, die Figur bleibt scharf stehen.
        let v = frame[k + c] + (back[k + c] - frame[k + c]) * calm;
        if (body < 1 && d < far) {
          for (const [color, at, wide] of lines) v += (color[c] - v) * show * clamp(1 - Math.abs(d - at) / wide) * 0.95;
          if (d < rim) v += (255 - v) * calm * clamp(rim - d);
        }
        if (body) {
          const j = i * 3 + c, own = frame[j] * p + frame[j + 3] * q + frame[j + w * 3] * s + frame[j + w * 3 + 3] * t;
          v += (light[Math.round(own)] - v) * body;
        }
        out[o + c] = v;
      }
    }
  }
  return out;
}

/** Länger darf die Rechnung nicht dauern (ms); danach bleibt es beim normalen Bild. */
const PATIENCE = 120_000;

/**
 * Schreibt `count` Bilder (RGB, hintereinander) nach `file`; `false`, wenn die Figur nicht zu trennen ist. Rechnet in einem eigenen
 * Thread, damit der Dienst weiter antwortet.
 */
export function heroFilm({ frame, plate, width, height, count, file }) {
  if (frame.length !== width * height * 3 || plate.length !== frame.length || !(count > 1 && count < 1000)) return Promise.resolve(false);
  return new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { hero: { frame, plate, width, height, count, file } } });
    let made = false;
    const timer = setTimeout(() => worker.terminate(), PATIENCE);
    worker.on("message", (value) => (made = value === true));
    worker.on("error", (error) => { clearTimeout(timer); reject(error); });
    worker.on("exit", () => { clearTimeout(timer); resolve(made); });
  });
}

if (!isMainThread && workerData?.hero) {
  const { frame, plate, width, height, count, file } = workerData.hero;
  const scene = heroScene(frame, plate, width, height);
  if (scene) {
    const out = await open(file, "wx", 0o600);
    try {
      for (let i = 0; i < count; i++) await out.writeFile(heroFrame(scene, i / (count - 1)));
    } catch (error) {
      await rm(file, { force: true });
      throw error;
    } finally {
      await out.close();
    }
    parentPort.postMessage(true);
  }
}
