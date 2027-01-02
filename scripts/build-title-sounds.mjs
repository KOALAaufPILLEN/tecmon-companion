// Computes the sound effects of the selectable title looks. Effects only, no music and no recordings:
// every sample comes from the formulas below, so the result has no foreign rights.
// Usage: node scripts/build-title-sounds.mjs [look ...]   (ffmpeg must be on the PATH)
// Afterwards run node scripts/rewind-manifest.mjs.
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import os from "node:os";
import path from "node:path";
import { TITLE_LOOKS, titleSeconds } from "../tools/cs2-companion/title-looks.mjs";

const RATE = 48000, TAU = Math.PI * 2;
const target = fileURLToPath(new URL("../tools/cs2-companion/public/rewind/", import.meta.url));
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function mixer(seconds) {
  const n = Math.round(seconds * RATE), dry = [new Float32Array(n), new Float32Array(n)], wet = [new Float32Array(n), new Float32Array(n)];
  let seed = 20261229;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = () => rand() * 2 - 1;
  /** Adds fn(time since start, progress 0..1) with constant power panning from -1 (left) to 1 (right). */
  function add(at, length, gain, fn, { pan = 0, room = 0.15 } = {}) {
    const first = Math.round(at * RATE), count = Math.round(length * RATE);
    for (let i = 0; i < count; i++) {
      const k = first + i;
      if (k < 0) continue;
      if (k >= n) break;
      const u = i / count, value = fn(i / RATE, u) * gain, p = (clamp(typeof pan === "function" ? pan(u) : pan, -1, 1) + 1) * Math.PI / 4;
      // Short ramps at both ends: no clicks from cut waves.
      const ramp = Math.min(1, i / 48, (count - i) / 240);
      dry[0][k] += value * ramp * Math.cos(p);
      dry[1][k] += value * ramp * Math.sin(p);
      wet[0][k] += value * ramp * room * Math.cos(p);
      wet[1][k] += value * ramp * room * Math.sin(p);
    }
  }
  /** Noise through a moving band. */
  function band(freq, q = 1.2) {
    let low = 0, mid = 0;
    return (t, u) => {
      const f = 2 * Math.sin((Math.PI * Math.min(9000, freq(u))) / RATE / 1), high = noise() - low - mid / q;
      mid += f * high;
      low += f * mid;
      return mid;
    };
  }
  const swell = (u, peak) => (u < peak ? (u / peak) ** 2 : ((1 - u) / (1 - peak)) ** 1.6);

  const fx = {
    whoosh(at, length, gain, from, to, { peak = 0.65, pan = [-0.5, 0.5], q = 1.1 } = {}) {
      const air = band((u) => from * (to / from) ** u, q), body = band((u) => 0.35 * from * (to / from) ** u, q);
      add(at, length, gain, (t, u) => (air(t, u) + 0.7 * body(t, u)) * swell(u, peak), { pan: (u) => pan[0] + (pan[1] - pan[0]) * u, room: 0.22 });
    },
    boom(at, gain, { from = 150, to = 36, length = 1.1 } = {}) {
      let phase = 0;
      add(at, length, gain, (t) => {
        phase += (TAU * (to + (from - to) * Math.exp(-t * 17))) / RATE;
        return Math.tanh(1.7 * Math.sin(phase)) * Math.exp(-t * 4.4);
      }, { room: 0.12 });
      const snapNoise = band(() => 1500, 0.8);
      add(at, 0.09, gain * 0.55, (t) => snapNoise() * Math.exp(-t * 60), { room: 0.4 });
    },
    shot(at, gain) {
      const crack = band((u) => 5200 - 3000 * u, 0.7), tail = band((u) => 900 * (1 - 0.75 * u), 0.8);
      add(at, 0.16, gain * 1.25, (t) => Math.tanh(3.2 * crack(t, t / 0.16)) * Math.exp(-t * 36), { room: 0.6 });
      add(at, 1.2, gain * 0.62, (t, u) => tail(t, u) * Math.exp(-t * 5.2), { room: 0.7 });
      fx.boom(at, gain * 0.95, { from: 230, to: 42, length: 0.8 });
    },
    crackle(at, length, gain, count = 26) {
      for (let i = 0; i < count; i++) {
        const when = at + length * (i / count) ** 0.8 + rand() * 0.012, f = 2400 + 5200 * rand();
        add(when, 0.05, gain * (0.4 + 0.6 * rand()), (t) => (noise() * 0.5 + Math.sin(TAU * f * t)) * Math.exp(-t * 130), { pan: noise() * 0.8, room: 0.35 });
      }
    },
    shatter(at, gain) {
      const wash = band((u) => 7600 - 2600 * u, 0.9);
      add(at, 0.75, gain * 0.62, (t) => wash(t, t / 0.75) * Math.exp(-t * 7), { room: 0.5 });
      for (let i = 0; i < 74; i++) {
        const late = 0.95 * rand() ** 2.1, f = 1900 + 6900 * rand(), g = f * (1.47 + 0.3 * rand()), fall = 22 + 46 * rand();
        add(at + late, 0.24, gain * 0.24 * (0.35 + 0.65 * rand()) * (1 - 0.55 * late),
          (t) => (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * g * t)) * Math.exp(-t * fall), { pan: noise() * 0.95, room: 0.4 });
      }
    },
    /** Heavy metal: partials without a common base, so it is a strike and no note. */
    metal(at, gain, base = 190, fall = 5.5) {
      for (const [ratio, level, faster] of [[1, 1, 1], [1.83, 0.72, 1.25], [2.71, 0.6, 1.6], [4.13, 0.42, 2.1], [5.87, 0.3, 2.9], [8.21, 0.2, 4]])
        add(at, 1.2, gain * 0.3 * level, (t) => Math.sin(TAU * base * ratio * t) * Math.exp(-t * fall * faster), { pan: (ratio % 1) - 0.5, room: 0.42 });
      const strike = band(() => 3300, 1);
      add(at, 0.06, gain * 0.5, (t) => strike() * Math.exp(-t * 80), { room: 0.4 });
    },
    blip(at, gain, f = 1800, length = 0.05, pan = 0) {
      add(at, length, gain, (t, u) => Math.sin(TAU * f * t) * Math.min(1, t * 500) * (1 - u) ** 1.5, { pan, room: 0.3 });
    },
    hum(at, length, gain, f, { rise = 1, shake = 0, peak = 0.3 } = {}) {
      let phase = 0;
      const air = band(() => f * 5, 2);
      add(at, length, gain, (t, u) => {
        phase += (TAU * f * rise ** u * (1 + shake * Math.sin(TAU * 27 * t))) / RATE;
        const wave = Math.sin(phase) + 0.45 * Math.sin(phase * 2.01) + 0.28 * Math.sin(phase * 3.02) + 0.12 * Math.sin(phase * 5.03);
        return (wave * 0.6 + air() * 0.35) * Math.min(1, u / peak, (1 - u) / 0.25);
      }, { room: 0.2 });
    },
    /** Building something out of light: fast grains that climb. */
    scan(at, length, gain, from, to) {
      let phase = 0;
      const air = band((u) => 2 * from * (to / from) ** u, 1.6);
      add(at, length, gain, (t, u) => {
        phase += (TAU * from * (to / from) ** u) / RATE;
        const grain = Math.max(0, Math.sin(TAU * 41 * t)) ** 3;
        return (Math.sin(phase + 1.8 * Math.sin(phase * 0.501)) * 0.55 + air(t, u) * 0.8) * (0.25 + 0.75 * grain) * swell(u, 0.8);
      }, { pan: (u) => 0.4 * Math.sin(u * 9), room: 0.35 });
    },
    sparkle(at, length, gain, count = 16) {
      for (let i = 0; i < count; i++) fx.blip(at + length * rand(), gain * (0.3 + 0.7 * rand()), 4200 + 5600 * rand(), 0.09, noise() * 0.9);
    },
    off(at, gain) {
      let phase = 0;
      add(at, 0.44, gain, (t, u) => {
        phase += (TAU * (2600 * Math.exp(-u * 5) + 45)) / RATE;
        return (Math.sin(phase) * 0.6 + noise() * 0.16 * (1 - u)) * (1 - u) ** 0.7;
      }, { room: 0.25 });
      fx.boom(at + 0.2, gain * 0.7, { from: 120, to: 40, length: 0.4 });
      fx.blip(at + 0.42, gain * 0.7, 6200, 0.05);
    },
  };

  function finish() {
    // Small room: four combs and two allpasses per side.
    for (const side of [0, 1]) {
      const input = wet[side], sum = new Float32Array(n);
      for (const [delay, back] of [[1557, 0.78], [1617, 0.77], [1491, 0.79], [1422, 0.8]].map(([d, b]) => [d + side * 23, b])) {
        const line = new Float32Array(delay);
        let soft = 0;
        for (let i = 0, k = 0; i < n; i++, k = (k + 1) % delay) {
          const y = line[k];
          soft = y * 0.72 + soft * 0.28;
          line[k] = input[i] + soft * back;
          sum[i] += y * 0.3;
        }
      }
      for (const delay of [225 + side * 11, 556 + side * 13]) {
        const line = new Float32Array(delay);
        for (let i = 0, k = 0; i < n; i++, k = (k + 1) % delay) {
          const y = line[k], x = sum[i];
          line[k] = x + y * 0.5;
          sum[i] = y - x * 0.5;
        }
      }
      for (let i = 0; i < n; i++) dry[side][i] += sum[i];
    }
    const data = Buffer.alloc(n * 8);
    for (let i = 0; i < n; i++) {
      // The last 60 ms fade out, so the cut to the next part is silent.
      const fade = Math.min(1, (n - i) / (0.06 * RATE));
      for (const side of [0, 1]) data.writeFloatLE(Math.tanh(dry[side][i] * 0.9) * fade, i * 8 + side * 4);
    }
    return data;
  }
  return { ...fx, finish };
}

const SCORES = {
  scope: {
    intro(m) {
      m.hum(0, 1.95, 0.09, 62, { rise: 1.25 });
      m.whoosh(0.02, 0.5, 0.3, 420, 1500, { pan: [-0.8, 0.2] });
      m.whoosh(0.46, 0.46, 0.3, 1300, 520, { pan: [0.2, 0.8] });
      m.whoosh(1.0, 0.5, 0.34, 600, 1900, { pan: [0.7, 0] });
      for (const [at, f] of [[0.42, 1500], [0.8, 1500], [1.08, 1500], [1.28, 1500], [1.42, 1500], [1.52, 1500]]) m.blip(at, 0.13, f, 0.045);
      m.blip(1.6, 0.3, 2350, 0.07);
      m.blip(1.69, 0.3, 2350, 0.1);
      m.metal(1.6, 0.16, 640, 14);
      m.whoosh(1.76, 0.3, 0.62, 500, 4200, { peak: 0.85, pan: [0, 0] });
      m.shot(2.02, 0.95);
      m.crackle(2.05, 0.24, 0.16);
      m.shatter(2.3, 0.85);
      m.boom(2.3, 0.72);
      m.boom(2.72, 0.6, { from: 110 });
      m.metal(2.72, 0.62, 176);
      m.sparkle(2.95, 0.8, 0.045);
      m.whoosh(3.02, 0.5, 0.2, 900, 3200);
      m.sparkle(3.6, 0.5, 0.03, 8);
      m.whoosh(4.36, 0.56, 0.55, 3000, 420, { peak: 0.8, pan: [0, 0] });
      m.metal(4.91, 0.2, 520, 22);
    },
    outro(m) {
      m.whoosh(0.02, 0.4, 0.3, 700, 2600, { peak: 0.8, pan: [0, 0] });
      m.blip(0.2, 0.2, 2350, 0.06);
      m.shot(0.44, 0.95);
      m.crackle(0.48, 0.38, 0.16, 36);
      m.shatter(0.86, 0.85);
      m.boom(0.86, 0.62);
      m.whoosh(1.38, 0.38, 0.42, 420, 2300, { peak: 0.9 });
      m.boom(1.72, 0.66, { from: 115 });
      m.metal(1.72, 0.66, 164);
      m.sparkle(1.95, 0.9, 0.045);
      m.whoosh(2.2, 0.55, 0.18, 900, 3200);
      m.sparkle(3.1, 0.6, 0.026, 8);
      m.whoosh(4.24, 0.56, 0.5, 3000, 380, { peak: 0.85, pan: [0, 0] });
      m.metal(4.79, 0.2, 480, 22);
    },
  },
  holo: {
    intro(m) {
      m.boom(0.06, 0.42, { from: 90, to: 38, length: 0.9 });
      m.hum(0.05, 2.3, 0.12, 74, { rise: 1.35, shake: 0.004 });
      m.scan(0.42, 0.64, 0.42, 240, 1500);
      for (let i = 0; i < 9; i++) m.blip(0.74 + i * 0.05, 0.1, 1500 + 170 * ((i * 5) % 9), 0.05, Math.sin(i * 0.9));
      m.scan(1.06, 0.56, 0.4, 420, 2600);
      m.boom(1.62, 0.66, { from: 130 });
      m.metal(1.62, 0.5, 208);
      m.whoosh(1.78, 0.78, 0.72, 380, 2400, { peak: 0.6, pan: [-0.9, 0.9] });
      m.scan(2.36, 0.5, 0.44, 380, 3000);
      m.boom(2.86, 0.6, { from: 125 });
      m.metal(2.86, 0.52, 182);
      m.sparkle(2.95, 0.9, 0.045);
      m.whoosh(2.9, 0.45, 0.18, 900, 3400);
      m.hum(2.6, 1.95, 0.07, 88, { shake: 0.003 });
      m.blip(3.44, 0.08, 1900, 0.06);
      m.off(4.5, 0.5);
    },
    outro(m) {
      m.whoosh(0.03, 0.62, 0.5, 2300, 420, { peak: 0.4, pan: [0, 0] });
      m.boom(0.3, 0.4, { from: 90, to: 38, length: 0.9 });
      m.hum(0.25, 2.1, 0.12, 74, { rise: 1.3, shake: 0.004 });
      m.scan(0.64, 0.48, 0.36, 260, 1700);
      for (let i = 0; i < 9; i++) m.blip(0.68 + i * 0.04, 0.09, 1500 + 170 * ((i * 5) % 9), 0.05, Math.sin(i * 0.9));
      m.metal(1.3, 0.3, 230, 9);
      m.whoosh(1.38, 0.74, 0.7, 420, 3000, { peak: 0.9, pan: [0.8, 0] });
      m.boom(2.12, 0.78, { from: 160 });
      m.scan(2.08, 0.5, 0.36, 380, 2700);
      m.metal(2.58, 0.56, 172);
      m.boom(2.58, 0.34, { from: 110 });
      m.scan(2.38, 0.42, 0.3, 520, 3100);
      m.metal(2.8, 0.34, 236, 7);
      m.sparkle(2.85, 0.9, 0.045);
      m.hum(2.3, 2.15, 0.07, 88, { shake: 0.003 });
      m.off(4.4, 0.5);
    },
  },
  flash: {
    intro(m) {
      m.whoosh(0, 0.24, 0.55, 700, 3600, { peak: 0.8, pan: [-0.7, -0.1] });
      m.whoosh(0.08, 0.26, 0.5, 900, 3900, { peak: 0.8, pan: [0.7, 0.1] });
      for (const [at, gain, pan] of [[0.16, 0.34, 200], [0.24, 0.38, 168], [0.32, 0.45, 188]]) m.boom(at, gain, { from: pan, to: 46, length: 0.26 });
      m.metal(0.4, 0.34, 330, 12);
      m.whoosh(0.5, 0.3, 0.7, 520, 4200, { peak: 0.5, pan: [0, 0] });
      m.boom(0.8, 0.95, { from: 170 });
      m.metal(0.8, 0.72, 176);
      m.boom(0.95, 0.42, { from: 120, length: 0.5 });
      m.metal(0.95, 0.3, 262, 9);
      m.sparkle(1.05, 0.7, 0.045);
      m.whoosh(1.0, 0.34, 0.18, 1100, 3600);
      m.whoosh(2.12, 0.44, 0.7, 3600, 480, { peak: 0.6, pan: [-0.5, 0.5] });
    },
    outro(m) {
      m.whoosh(0.03, 0.24, 0.62, 1500, 6200, { peak: 0.75, pan: [-0.9, 0.9], q: 2 });
      m.metal(0.2, 0.42, 720, 9);
      m.whoosh(0.28, 0.42, 0.66, 420, 3000, { peak: 0.75, pan: [0, 0] });
      m.boom(0.64, 0.95, { from: 170 });
      m.metal(0.64, 0.7, 164);
      m.boom(0.79, 0.4, { from: 120, length: 0.5 });
      m.metal(0.79, 0.28, 246, 9);
      m.sparkle(0.95, 0.9, 0.045);
      m.whoosh(0.86, 0.36, 0.18, 1100, 3600);
      m.sparkle(1.7, 0.6, 0.026, 8);
      m.whoosh(2.7, 0.46, 0.66, 3600, 420, { peak: 0.6, pan: [0.5, -0.5] });
    },
  },
  map: {
    // A point of light, the flight along the way, the pull up to the whole map, the fall into the first frame.
    intro(m) {
      m.boom(0.1, 0.34, { from: 70, to: 32, length: 1.1 });
      m.blip(0.12, 0.16, 1760, 0.12);
      m.hum(0.05, 2.2, 0.13, 55, { rise: 1.55, shake: 0.003 });
      m.scan(0.3, 1.95, 0.2, 180, 1150);
      // The cells lock in around the light, quicker and quicker.
      for (let i = 0, at = 0.34; at < 2.2; i++, at += 0.155 - i * 0.005) m.blip(at, 0.05 + i * 0.003, [520, 660, 780, 990][i % 4], 0.035, i % 2 ? 0.45 : -0.45);
      m.whoosh(0.78, 0.6, 0.24, 380, 1500, { pan: [-0.7, 0.5] });
      m.whoosh(1.38, 0.6, 0.28, 520, 1900, { pan: [0.7, -0.4] });
      m.boom(2.3, 0.66, { from: 104, to: 36, length: 0.8 });
      m.metal(2.3, 0.26, 523, 9);
      m.whoosh(2.26, 0.74, 0.46, 2300, 260, { peak: 0.2, pan: [0, 0] });
      m.metal(2.72, 0.5, 196);
      m.sparkle(2.94, 0.8, 0.045);
      m.blip(3.6, 0.12, 1320, 0.06);
      m.blip(3.69, 0.14, 1760, 0.09);
      m.sparkle(3.7, 0.45, 0.026, 7);
      m.whoosh(4.12, 0.8, 0.62, 260, 3400, { peak: 0.9, pan: [0, 0] });
      m.boom(4.86, 0.5, { from: 92, to: 34, length: 0.14 });
    },
    // Out of the last frame, the map rises, the brand lands, everything sinks.
    outro(m) {
      m.whoosh(0.02, 0.72, 0.56, 3200, 300, { peak: 0.16, pan: [0, 0] });
      m.boom(0.1, 0.5, { from: 88, to: 34, length: 0.9 });
      for (let i = 0; i < 11; i++) m.blip(0.2 + i * 0.062, 0.05, 420 + i * 62, 0.035, i % 2 ? 0.5 : -0.5);
      m.hum(0.5, 1.9, 0.1, 65.4, { rise: 1.25, shake: 0.003 });
      m.scan(0.85, 1.25, 0.15, 300, 1250);
      m.whoosh(1.96, 0.44, 0.38, 420, 2400, { peak: 0.9 });
      m.boom(2.4, 0.66, { from: 112 });
      m.metal(2.4, 0.64, 164);
      m.sparkle(2.66, 0.9, 0.045);
      m.whoosh(2.8, 0.5, 0.16, 900, 3000);
      m.sparkle(3.5, 0.5, 0.026, 8);
      m.whoosh(4.24, 0.7, 0.5, 2600, 160, { peak: 0.5, pan: [0, 0] });
      m.boom(4.42, 0.3, { from: 62, to: 28, length: 0.5 });
    },
  },
  team: {
    // Back through the letters, the logo cuts the name in two and lands, the line-up follows, the logo opens.
    intro(m) {
      m.whoosh(0.02, 0.86, 0.6, 3000, 300, { peak: 0.22, pan: [0, 0] });
      m.boom(0.06, 0.4, { from: 84, to: 34, length: 0.9 });
      m.hum(0.1, 1.3, 0.12, 62, { rise: 1.5, shake: 0.003, peak: 0.8 });
      m.whoosh(1.0, 0.4, 0.66, 420, 4200, { peak: 0.9, pan: [0.5, 0] });
      m.boom(1.36, 0.95, { from: 165 });
      m.metal(1.36, 0.78, 158, 4.6);
      m.shatter(1.37, 0.34);
      m.whoosh(1.38, 0.34, 0.42, 2600, 700, { peak: 0.25, pan: [-0.9, 0.9] });
      m.whoosh(1.76, 0.4, 0.44, 700, 2600, { peak: 0.5, pan: [0.2, -0.6] });
      m.boom(2.02, 0.5, { from: 118, length: 0.7 });
      m.metal(2.02, 0.28, 262, 8);
      for (const [at, f] of [[2.24, 1180], [2.38, 1480], [2.5, 1760]]) m.blip(at, 0.11, f, 0.06, f / 2000 - 0.7);
      m.whoosh(2.34, 0.75, 0.16, 1000, 3600, { pan: [-0.6, 0.4] });
      m.sparkle(2.5, 0.9, 0.045);
      m.sparkle(3.15, 0.4, 0.03, 7);
      m.whoosh(4.3, 0.66, 0.62, 300, 3600, { peak: 0.88, pan: [-0.3, 0] });
      m.boom(4.82, 0.5, { from: 92, to: 34, length: 0.17 });
    },
  },
};

const ffmpeg = (args) => {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", ...args], { encoding: "utf8" });
  if (run.status) throw new Error(run.stderr.slice(-800));
  return run.stderr;
};
const wanted = process.argv.slice(2);
const work = await mkdtemp(path.join(os.tmpdir(), "tecmon-titles-"));
try {
  for (const look of Object.keys(SCORES)) {
    if (!TITLE_LOOKS[look]) throw new Error("Unknown look " + look);
    if (wanted.length && !wanted.includes(look)) continue;
    for (const kind of Object.keys(SCORES[look])) {
      const m = mixer(titleSeconds(look, kind));
      SCORES[look][kind](m);
      const raw = path.join(work, look + kind + ".f32"), input = ["-f", "f32le", "-ar", String(RATE), "-ac", "2", "-i", raw];
      await writeFile(raw, m.finish());
      const level = Number(/I:\s+(-?[\d.]+) LUFS/.exec(ffmpeg([...input, "-af", "ebur128=framelog=quiet", "-f", "null", "-"]))[1]);
      // Same loudness as the first look, peaks stay below -1 dB.
      ffmpeg(["-y", ...input, "-af", `volume=${(-16.4 - level).toFixed(2)}dB,alimiter=limit=0.84:level=0:attack=2:release=60`,
        "-c:a", "aac", "-b:a", "192k", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", path.join(target, `${look}-${kind}.m4a`)]);
      console.log(`${look}-${kind}.m4a  ${level} LUFS before level match`);
    }
  }
} finally {
  await rm(work, { recursive: true, force: true });
}
