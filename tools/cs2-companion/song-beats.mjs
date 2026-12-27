/**
 * Songs auswerten: Tempo, Schläge, Takte und Drops aus den Tönen selbst, ohne fremde Bibliothek und ohne Netz.
 * Eingabe ist ein Mono-Signal mit `SONG_RATE`; FFmpeg liefert es aus der geprüften Songdatei.
 */
import { isMainThread, parentPort, workerData } from "node:worker_threads";

export const SONG_RATE = 22050;
const SIZE = 1024;
const HOP = 256;
const FPS = SONG_RATE / HOP;
const MIN_BPM = 70;
const MAX_BPM = 185;

/** Betragsspektren über eine einfache Radix-2-FFT, Bänder als Summen je Bild. */
function bands(pcm) {
  const frames = Math.max(0, Math.floor((pcm.length - SIZE) / HOP) + 1);
  const window = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
  const cos = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
  const sin = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / SIZE));
  const reverse = new Uint16Array(SIZE);
  for (let i = 1; i < SIZE; i++) reverse[i] = (reverse[i >> 1] >> 1) | (i & 1 ? SIZE >> 1 : 0);
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  let last = new Float64Array(SIZE / 2);
  let now = new Float64Array(SIZE / 2);
  const onset = new Float64Array(frames);
  const kick = new Float64Array(frames);
  const low = new Float64Array(frames);
  const energy = new Float64Array(frames);
  const lowBins = Math.round((150 * SIZE) / SONG_RATE);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < SIZE; i++) {
      re[reverse[i]] = pcm[f * HOP + i] * window[i];
      im[i] = 0;
    }
    for (let span = 2; span <= SIZE; span <<= 1) {
      const half = span >> 1;
      const step = SIZE / span;
      for (let start = 0; start < SIZE; start += span)
        for (let k = 0; k < half; k++) {
          const a = start + k;
          const b = a + half;
          const c = cos[k * step];
          const s = sin[k * step];
          const tr = re[b] * c + im[b] * s;
          const ti = im[b] * c - re[b] * s;
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
        }
    }
    let flux = 0;
    let lowFlux = 0;
    let lowSum = 0;
    let sum = 0;
    for (let i = 1; i < SIZE / 2; i++) {
      const power = re[i] * re[i] + im[i] * im[i];
      const level = Math.log1p(10 * Math.sqrt(power));
      now[i] = level;
      const rise = level - last[i];
      if (rise > 0) {
        flux += rise;
        if (i <= lowBins) lowFlux += rise;
      }
      sum += power;
      if (i <= lowBins) lowSum += power;
    }
    onset[f] = f ? flux / (SIZE / 2) + (0.6 * lowFlux) / lowBins : 0;
    kick[f] = f ? lowFlux / lowBins : 0;
    low[f] = lowSum;
    energy[f] = sum;
    [last, now] = [now, last];
  }
  return { onset, kick, low, energy };
}

/** Lokalen Mittelwert abziehen, damit laute Stellen die leisen nicht verdecken. */
function sharpen(values) {
  const radius = Math.round(FPS * 0.35);
  const out = new Float64Array(values.length);
  let sum = 0;
  let count = 0;
  let peak = 0;
  for (let i = -radius; i < values.length; i++) {
    if (i + radius < values.length) (sum += values[i + radius]), count++;
    if (i - radius - 1 >= 0) (sum -= values[i - radius - 1]), count--;
    if (i >= 0) {
      out[i] = Math.max(0, values[i] - sum / count);
      peak += out[i];
    }
  }
  const mean = peak / Math.max(1, values.length) || 1;
  for (let i = 0; i < out.length; i++) out[i] /= mean;
  return out;
}

const at = (values, x) => {
  const i = Math.floor(x);
  if (i < 0 || i + 1 >= values.length) return 0;
  const t = x - i;
  return values[i] * (1 - t) + values[i + 1] * t;
};

/**
 * Grobes Tempo aus der Autokorrelation. Ein echtes Tempo wiederholt sich auch nach zwei, vier, acht und sechzehn
 * Schlägen; bei punktierten Rhythmen (drei Viertel des Schlags) sind ganze Takte schwächer. Leichte Vorliebe für Tempi um 135.
 */
function roughPeriod(onset) {
  const min = (60 / MAX_BPM) * FPS;
  const max = (60 / MIN_BPM) * FPS;
  const cap = Float64Array.from(onset, (v) => Math.min(6, v));
  const average = cap.reduce((a, b) => a + b, 0) / cap.length;
  for (let i = 0; i < cap.length; i++) cap[i] -= average;
  const corr = new Float64Array(Math.min(onset.length, Math.ceil(max * 16) + 2));
  for (let lag = Math.floor(min); lag < corr.length; lag++) {
    let sum = 0;
    for (let i = lag; i < cap.length; i++) sum += cap[i] * cap[i - lag];
    corr[lag] = sum / (cap.length - lag);
  }
  // Ein Bild Spielraum: kleine Rundungsfehler des Tempos dürfen lange Abstände nicht verfehlen.
  const near = (x) => Math.max(at(corr, x - 0.7), at(corr, x), at(corr, x + 0.7));
  let best = [-Infinity, max];
  for (let lag = min; lag <= max; lag += 0.05) {
    const bpm = (60 * FPS) / lag;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 135) / 1.4) ** 2);
    const value = prior * (near(lag) + 0.5 * near(lag * 2) + near(lag * 4) + 1.5 * near(lag * 8) + 0.4 * near(lag * 16));
    if (value > best[0]) best = [value, lag];
  }
  return best[1];
}

/** Schläge mit dynamischer Programmierung (nach Ellis 2007): laute Einsätze mit möglichst gleichem Abstand. */
function track(onset, period) {
  const n = onset.length;
  const score = new Float64Array(n);
  const from = new Int32Array(n).fill(-1);
  const near = Math.max(1, Math.round(period * 0.8));
  const far = Math.round(period * 1.25);
  const cost = Float64Array.from({ length: far + 1 }, (_, d) => (d < near ? 0 : -120 * Math.log(d / period) ** 2));
  for (let i = 0; i < n; i++) {
    let best = 0;
    for (let d = near; d <= far && d <= i; d++) {
      const value = score[i - d] + cost[d];
      if (value > best) (best = value), (from[i] = i - d);
    }
    score[i] = Math.min(6, onset[i]) + best;
  }
  let end = n - 1;
  for (let i = Math.max(0, n - far); i < n; i++) if (score[i] > score[end]) end = i;
  const beats = [];
  for (let i = end; i >= 0; i = from[i]) beats.push(i);
  return beats.reverse();
}

/**
 * Fast alle Songs für Videos laufen mit festem Tempo. Dann ist ein gerades Raster genauer als einzelne Schläge.
 * Liefert Abstand und Lage in Bildern oder null, wenn der Song das Tempo wechselt.
 */
function steady(beats, onset) {
  if (beats.length < 16) return null;
  const gaps = beats.slice(1).map((b, i) => b - beats[i]).sort((a, b) => a - b);
  const middle = gaps.slice(Math.floor(gaps.length * 0.2), Math.ceil(gaps.length * 0.8));
  const guess = middle.reduce((a, b) => a + b, 0) / middle.length;
  const smooth = Float64Array.from(onset, (_, i) => 0.25 * (onset[i - 1] || 0) + 0.5 * onset[i] + 0.25 * (onset[i + 1] || 0));
  const fit = (period) => {
    let best = [-1, 0];
    const steps = Math.ceil(period * 2);
    for (let s = 0; s < steps; s++) {
      const phase = (s / steps) * period;
      let sum = 0;
      let count = 0;
      for (let x = phase; x < smooth.length - 1; x += period) (sum += Math.min(6, at(smooth, x))), count++;
      if (sum / count > best[0]) best = [sum / count, phase];
    }
    return best;
  };
  let best = [-1, 0, guess];
  const spread = guess * 0.03;
  // Über den ganzen Song darf der letzte Schlag höchstens ein Bild danebenliegen.
  const fine = Math.max(1e-4, (0.5 * guess) / smooth.length);
  for (let p = guess - spread; p <= guess + spread; p += fine) {
    const [value, phase] = fit(p);
    if (value > best[0]) best = [value, phase, p];
  }
  const [value, phase, period] = best;
  const tracked = beats.reduce((sum, b) => sum + Math.min(6, smooth[b]), 0) / beats.length;
  return value >= 0.62 * tracked ? { phase, period } : null;
}

const mean = (values, from, to) => {
  let sum = 0;
  let count = 0;
  for (let i = Math.max(0, Math.round(from)); i < Math.min(values.length, Math.round(to)); i++) (sum += values[i]), count++;
  return count ? sum / count : 0;
};

/**
 * `{ duration, bpm, steady, beats, downbeat, drops, end, level }`: Schläge in Sekunden, `downbeat` = Index des ersten Taktanfangs
 * (danach jeder vierte Schlag), `end` = Index, ab dem der Song ausklingt, `level` = Pegel der lauten Stellen,
 * `drops` = Indizes von Schlägen, an denen der Song hörbar losgeht, stärkster zuerst.
 */
export function analyzeSong(pcm, bpmHint = 0) {
  const duration = pcm.length / SONG_RATE;
  if (!(duration >= 5)) throw new Error("Der Song ist zu kurz.");
  const { onset: raw, kick, low, energy } = bands(pcm);
  const onset = sharpen(raw);
  if (!onset.some((v) => v > 0)) throw new Error("Im Song sind keine Schläge zu erkennen.");
  const rough = bpmHint ? (60 / bpmHint) * FPS : roughPeriod(onset);
  const found = track(onset, rough);
  const grid = steady(found, onset);
  const frames = grid
    ? Array.from({ length: Math.floor((onset.length - grid.phase) / grid.period) }, (_, i) => grid.phase + i * grid.period)
    : found;
  if (frames.length < 8) throw new Error("Im Song sind zu wenige Schläge zu erkennen.");
  const period = grid ? grid.period : (frames.at(-1) - frames[0]) / (frames.length - 1);

  // Taktanfang: dort sitzen im Mittel die kräftigsten tiefen Einsätze und die größten Wechsel im Klang.
  const sharpKick = sharpen(kick);
  const level = frames.map((f) => Math.log1p(mean(energy, f, f + period)));
  const change = [0, 0, 0, 0];
  const count = [0, 0, 0, 0];
  frames.forEach((f, i) => {
    const jump = i ? Math.abs(level[i] - level[i - 1]) : 0;
    change[i % 4] += Math.min(6, at(sharpKick, f)) + 2 * jump;
    count[i % 4]++;
  });
  const bars = change.map((v, i) => v / Math.max(1, count[i]));
  let downbeat = bars.indexOf(Math.max(...bars));

  // Drops: an einem Taktanfang werden Bass und Lautstärke für mehrere Takte deutlich stärker.
  const bass = frames.map((f) => mean(low, f, f + period));
  const loud = frames.map((f) => mean(energy, f, f + period));
  const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.9)] || 1;
  const topBass = [...bass].sort((a, b) => a - b)[Math.floor(bass.length * 0.9)] || 1;
  const avg = (list, from, to) => {
    const part = list.slice(Math.max(0, from), Math.max(0, to));
    return part.length ? part.reduce((a, b) => a + b, 0) / part.length : 0;
  };
  const rise = (i) => {
    const after = Math.sqrt(avg(loud, i, i + 16) / top);
    const before = Math.sqrt(avg(loud, i - 8, i) / top);
    const bassAfter = Math.sqrt(avg(bass, i, i + 16) / topBass);
    const bassBefore = Math.sqrt(avg(bass, i - 4, i) / topBass);
    return after - before + 1.2 * (bassAfter - bassBefore) + 0.6 * after;
  };
  const scores = frames.map((_, i) => (i + 16 <= frames.length ? rise(i) : -1));
  // Der stärkste Sprung sitzt immer auf einer Eins; er entscheidet, wenn die Takte sonst nicht eindeutig sind.
  const strongest = scores.indexOf(Math.max(...scores));
  if (scores[strongest] > 0.9 && bars[strongest % 4] > 0.8 * bars[downbeat]) downbeat = strongest % 4;
  const drops = [];
  const order = frames
    .map((_, i) => i)
    .filter((i) => i % 4 === downbeat && scores[i] > 0.75 && avg(loud, i, i + 16) > 0.35 * top)
    .sort((a, b) => scores[b] - scores[a]);
  for (const i of order) {
    if (drops.length >= 6) break;
    if (i < 8) continue;
    if (drops.every((d) => Math.abs(d - i) >= 16)) drops.push(i);
  }
  // Nutzbares Ende: letzter Taktanfang, bis zu dem der Song noch nicht ausklingt; von dort springt er zurück.
  let end = downbeat;
  for (let i = downbeat; i < frames.length; i += 4) if (avg(loud, i - 4, i) > 0.2 * top) end = i;
  // Pegel der lauten Stellen, damit leise und laute Songs im Video gleich laut wirken.
  let square = 0;
  for (let i = 0; i + SONG_RATE <= pcm.length; i += SONG_RATE) {
    let sum = 0;
    for (let k = 0; k < SONG_RATE; k += 4) sum += pcm[i + k] ** 2;
    square = Math.max(square, sum / (SONG_RATE / 4));
  }
  // Die Fensterung sieht einen Einsatz im Mittel eine halbe Fensterlänge später.
  const shift = SIZE / 2 / SONG_RATE;
  return {
    duration,
    bpm: Math.round(((60 * FPS) / period) * 10) / 10,
    steady: Boolean(grid),
    beats: frames.map((f) => (f * HOP) / SONG_RATE + shift),
    downbeat,
    drops,
    end,
    level: Math.sqrt(square) || 0.2,
  };
}

/** 32-Bit-Float-Bytes aus FFmpeg (`-f f32le`) als Signal. */
export function pcmFrom(buffer) {
  const samples = new Float32Array(Math.floor(buffer.byteLength / 4));
  for (let i = 0; i < samples.length; i++) samples[i] = buffer.readFloatLE(i * 4);
  return samples;
}

// Als Worker gestartet (`video-songs.mjs`): einen Song auswerten, `null` heißt „kein Takt gefunden“.
if (!isMainThread && workerData?.tecmonSong) {
  const pcm = workerData.tecmonSong;
  let result = null;
  try {
    result = analyzeSong(pcm);
  } catch {
    result = null;
  }
  parentPort.postMessage(result);
}
