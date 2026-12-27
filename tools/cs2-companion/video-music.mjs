/**
 * TecMon-Musik für CS2-Videos (video-music-v1): Jedes Stück wird hier aus Zahlen berechnet, es gibt keine
 * Audiodateien, Samples oder fremden Aufnahmen. Dadurch stehen Schläge, Aufbau und Höhepunkt genau dort, wo im
 * Video Kills und Schnitte liegen, und niemand außer TecMon hat Rechte daran.
 *
 * Läuft unverändert im Companion (Node) und auf der Webseite (Hörprobe im Browser): keine Importe, kein Zugriff auf
 * Dateien oder Netz. Beide Repositories halten dieselbe Datei (docs/video-music.md im Companion), die Tests prüfen ihre Prüfsumme.
 */

/** Nur anhängen: Die Kennungen stehen in Aufträgen und im Browser gemerkten Stilen. */
export const MUSIC_TRACKS = Object.freeze({
  dnb: Object.freeze({ label: "Drum & Bass", hint: "schnell und treibend", bpm: 174 }),
  phonk: Object.freeze({ label: "Phonk", hint: "hart, mit Cowbell", bpm: 156 }),
  synthwave: Object.freeze({ label: "Synthwave", hint: "Neon und Achtziger", bpm: 118 }),
  trap: Object.freeze({ label: "Trap", hint: "schwerer Bass, viel Platz", bpm: 146 }),
});
export const MUSIC_LEVELS = Object.freeze(["low", "normal", "high"]);
export const MUSIC_RATE = 48000;
export const MAX_SEED = 9999;
/** So lange klingt der Schlussakkord nach dem Ende der letzten Szene aus. */
export const MUSIC_TAIL = 2.4;
/** Höchste Tempoänderung zwischen zwei Treffpunkten; die Tonhöhe bleibt dabei gleich. */
export const MAX_STRETCH = 0.05;

/** `{ track, level, seed }` aus einem Auftrag oder Speicher; Unbekanntes ergibt null. */
export function cleanMusic(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (typeof value.track !== "string" || !Object.hasOwn(MUSIC_TRACKS, value.track)) return null;
  return {
    track: value.track,
    level: MUSIC_LEVELS.includes(value.level) ? value.level : "normal",
    seed: Number.isSafeInteger(value.seed) && value.seed >= 0 && value.seed <= MAX_SEED ? value.seed : 0,
  };
}

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Treffpunkte wählen: möglichst viele Kills (und nebenbei Schnitte) auf ganze Schläge legen, ohne dass das Tempo
 * zwischen zwei Punkten mehr als MAX_STRETCH abweicht. Dynamische Programmierung über alle Punkte.
 */
function pickAnchors(points, beat) {
  const best = points.map((p) => ({ score: p.weight, from: -1 }));
  for (let j = 1; j < points.length; j++)
    for (let i = 0; i < j; i++) {
      const length = points[j].t - points[i].t;
      const n = Math.round(length / beat);
      if (n < 1) continue;
      const stretch = Math.abs(length / (n * beat) - 1);
      if (stretch > MAX_STRETCH) continue;
      const score = best[i].score + points[j].weight - 4 * stretch;
      if (score > best[j].score) best[j] = { score, from: i };
    }
  const chain = [];
  if (!points.length) return { chain, score: 0 };
  let at = best.reduce((top, b, i) => (b.score > best[top].score ? i : top), 0);
  const { score } = best[at];
  while (at >= 0) {
    chain.unshift(points[at].t);
    at = best[at].from;
  }
  return { chain, score };
}

/**
 * Aufbau des Stücks für ein Video. `scenes` = Szenen auf der Zeitachse des fertigen Videos in Sekunden,
 * `kills` = `[Sekunde, Kill-Nummer in der Runde]`. Ergebnis: Schläge, Abschnitte (`break`, `build`, `drop`), Kills.
 */
export function planMusic({ track, seed = 0, scenes }) {
  const style = MUSIC_TRACKS[track];
  if (!style || !Array.isArray(scenes) || !scenes.length) throw new Error("Für die Musik fehlen Stil oder Szenen.");
  const start = scenes[0].start;
  const end = scenes.at(-1).end;
  if (!(end > start) || !Number.isFinite(end - start)) throw new Error("Für die Musik fehlt die Länge der Szenen.");
  const kills = scenes
    .flatMap((s) => s.kills || [])
    .filter(([t]) => t >= start && t < end)
    .map(([t, n]) => ({ t, n }))
    .sort((a, b) => a.t - b.t);
  // Schnitte zählen weniger als Kills; ohne Kills tragen die Schnitte den Takt.
  const cuts = scenes.slice(1).map((s) => ({ t: s.start, weight: 0.3 }));
  const points = [...kills.map((k) => ({ t: k.t, weight: k.n >= 3 ? 1.5 : 1 })), ...cuts].sort((a, b) => a.t - b.t);
  // Grundtempo des Stils leicht anpassen, wenn dadurch mehr Kills auf Schläge fallen.
  let beat = 60 / style.bpm;
  let anchors = [];
  let top = -1;
  for (const percent of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
    const length = 60 / (style.bpm * (1 + percent / 100));
    const pick = pickAnchors(points, length);
    const score = pick.score - Math.abs(percent) * 0.02;
    if (score > top + 1e-9) [beat, anchors, top] = [length, pick.chain, score];
  }
  if (!anchors.length) anchors.push(start);

  const beats = [];
  for (let t = anchors[0] - beat; t >= start - beat * 0.5; t -= beat) beats.unshift(t);
  for (let i = 0; i < anchors.length; i++) {
    beats.push(anchors[i]);
    if (i + 1 === anchors.length) break;
    const n = Math.round((anchors[i + 1] - anchors[i]) / beat);
    for (let k = 1; k < n; k++) beats.push(anchors[i] + ((anchors[i + 1] - anchors[i]) * k) / n);
  }
  for (let t = beats.at(-1) + beat; t < end - 0.05; t += beat) beats.push(t);
  const total = beats.length;

  // Der Abschnitt mit voller Energie beginnt auf einem Kill und trägt bis kurz nach dem letzten dicht folgenden.
  const nearest = (t) => {
    let low = 0;
    let high = total - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (beats[middle] < t) low = middle + 1;
      else high = middle;
    }
    return low > 0 && t - beats[low - 1] < beats[low] - t ? low - 1 : low;
  };
  const marks = kills.length ? kills.map((k) => nearest(k.t)) : [Math.min(8, total - 1)];
  const near = Math.round(9 / beat);
  const sections = [];
  const add = (type, from, to) => {
    if (to > from) sections.push({ type, from, to });
  };
  const lead = (from, to) => {
    // Vor dem Höhepunkt acht Schläge Aufbau, davor ruhig; kurze Reste gehören zum Aufbau.
    const build = to - from < 12 ? from : to - 8;
    add("break", from, build);
    add("build", build, to);
  };
  lead(0, marks[0]);
  let from = marks[0];
  for (let i = 0; i < marks.length; i++) {
    const next = marks[i + 1];
    if (next !== undefined && next - marks[i] <= near) continue;
    const limit = next ?? total;
    // Auf volle Takte auslaufen lassen; bleibt danach kaum etwas übrig, durchspielen.
    let to = from + Math.ceil((marks[i] + 8 - from) / 4) * 4;
    if (next === undefined && limit - to < 16) to = limit;
    to = Math.min(to, next === undefined ? limit : limit - 4);
    add("drop", from, to);
    if (next === undefined) add("break", to, limit);
    else lead(to, next);
    from = next;
  }
  const tolerance = 0.03;
  return {
    track,
    seed,
    start,
    end,
    beat,
    beats,
    sections,
    kills,
    /** Kills, die auf einem Schlag liegen (30 ms genau, unter der Hörschwelle für „daneben“). */
    onBeat: kills.filter((k) => Math.abs(beats[nearest(k.t)] - k.t) <= tolerance).length,
  };
}

// ---------------------------------------------------------------- Klangerzeugung

const TAU = Math.PI * 2;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
/** Sägezahn ohne harte Kante (PolyBLEP), damit hohe Töne nicht klirren. */
function saw(phase, step) {
  let v = 2 * phase - 1;
  if (phase < step) {
    const x = phase / step;
    v -= x + x - x * x - 1;
  } else if (phase > 1 - step) {
    const x = (phase - 1) / step;
    v -= x * x + x + x + 1;
  }
  return v;
}
/** Zustandsvariabler Filter; liefert Tief-, Band- und Hochpass zugleich. */
class Filter {
  constructor(rate) {
    this.rate = rate;
    this.a = 0;
    this.b = 0;
    this.low = 0;
    this.band = 0;
    this.high = 0;
  }
  set(cutoff, resonance = 0.8) {
    const g = Math.tan((Math.PI * Math.min(cutoff, this.rate * 0.45)) / this.rate);
    this.k = 1 / resonance;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
    return this;
  }
  run(x) {
    const v3 = x - this.b;
    const v1 = this.a1 * this.a + this.a2 * v3;
    const v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.low = v2;
    this.band = v1;
    this.high = x - this.k * v1 - v2;
    return v2;
  }
}

/** Alle Instrumente; jedes liefert eine oder zwei Spuren (links, rechts). */
function instruments(rate) {
  const make = (seconds) => new Float32Array(Math.max(1, Math.round(seconds * rate)));
  const noise = random(77);
  const fade = (data, seconds = 0.006) => {
    const n = Math.min(data.length, Math.round(seconds * rate));
    for (let i = 0; i < n; i++) data[data.length - 1 - i] *= i / n;
    return data;
  };
  return {
    kick({ top = 170, base = 48, decay = 0.2, drive = 1.6, click = 0.35 }) {
      const out = make(decay * 2.2);
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        phase += (base + (top - base) * Math.exp(-t / 0.022)) / rate;
        const body = Math.sin(TAU * phase) * Math.exp(-((t / decay) ** 1.6) * 1.8);
        out[i] = Math.tanh((body + (noise() * 2 - 1) * click * Math.exp(-t / 0.0025)) * drive) / Math.tanh(drive);
      }
      return [fade(out)];
    },
    snare({ tone = 190, decay = 0.13, body = 0.6, bright = 1500 }) {
      const out = make(decay * 3);
      const filter = new Filter(rate).set(bright, 0.7);
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        phase += (tone * (1 + 0.6 * Math.exp(-t / 0.012))) / rate;
        filter.run(noise() * 2 - 1);
        out[i] = Math.tanh(1.7 * (Math.sin(TAU * phase) * body * Math.exp(-t / (decay * 0.5)) + filter.high * 0.6 * Math.exp(-t / (decay * 0.8))));
      }
      return [fade(out)];
    },
    clap({ decay = 0.16 }) {
      return [0, 1].map(() => {
        const out = make(decay * 3);
        const filter = new Filter(rate).set(1500, 1.1);
        for (let i = 0; i < out.length; i++) {
          const t = i / rate;
          filter.run(noise() * 2 - 1);
          const burst = t < 0.03 ? Math.exp(-(t % 0.01) / 0.004) : Math.exp(-(t - 0.03) / (decay * 0.6));
          out[i] = Math.tanh((filter.band * 1.5 + filter.high * 0.25) * burst * 1.6);
        }
        return fade(out);
      });
    },
    hat({ decay = 0.035, cutoff = 8500 }) {
      const out = make(decay * 4);
      const filter = new Filter(rate).set(cutoff, 0.9);
      const metal = [3170, 4210, 5410, 6730, 8120].map((f) => f / rate);
      for (let i = 0; i < out.length; i++) {
        let x = (noise() * 2 - 1) * 0.8;
        for (const f of metal) x += ((i * f) % 1 < 0.5 ? 1 : -1) * 0.12;
        filter.run(x);
        out[i] = filter.high * Math.exp(-i / rate / decay) * 0.7;
      }
      return [fade(out)];
    },
    crash({ decay = 0.8 }) {
      return [0, 1].map(() => {
        const out = make(decay * 3);
        const filter = new Filter(rate).set(4200, 0.7);
        for (let i = 0; i < out.length; i++) {
          filter.run(noise() * 2 - 1);
          out[i] = filter.high * Math.exp(-i / rate / decay) * 0.5;
        }
        return fade(out, 0.05);
      });
    },
    /** Tiefer Einschlag für Kills und den Beginn eines Höhepunkts. */
    impact({ length = 0.9 }) {
      const out = make(length);
      const filter = new Filter(rate).set(900, 0.7);
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        phase += (36 + 60 * Math.exp(-t / 0.06)) / rate;
        const thump = Math.sin(TAU * phase) * Math.exp(-t / (length * 0.3));
        out[i] = Math.tanh(1.4 * thump + filter.run(noise() * 2 - 1) * Math.exp(-t / 0.07) * 0.9);
      }
      return [fade(out, 0.03)];
    },
    riser({ length }) {
      return [0, 1].map((side) => {
        const out = make(length);
        const filter = new Filter(rate);
        let phase = side * 0.37;
        for (let i = 0; i < out.length; i++) {
          const p = i / out.length;
          if (i % 32 === 0) filter.set(350 + 7500 * p * p, 2.2);
          const step = (hz(45 + 24 * p) * (side ? 1.004 : 0.997)) / rate;
          phase = (phase + step) % 1;
          filter.run((noise() * 2 - 1) * 0.7 + saw(phase, step) * 0.35);
          out[i] = filter.band * p ** 1.7 * 0.8;
        }
        return fade(out, 0.012);
      });
    },
    /** Rollender Bass aus drei leicht verstimmten Sägezähnen plus Sinus. */
    reese({ note, length, open = 900 }) {
      const f = hz(note);
      return [-1, 1].map((side) => {
        const out = make(length);
        const filter = new Filter(rate);
        const steps = [1, 1 + 0.0065 * side, 1 - 0.0052 * side].map((d) => (f * 2 * d) / rate);
        const phases = [0.1, 0.45, 0.8];
        let sub = 0;
        for (let i = 0; i < out.length; i++) {
          const t = i / rate;
          if (i % 32 === 0) filter.set(open * (0.55 + 0.45 * Math.sin(TAU * t * 2.9 - 1.2)) + 160, 1.3);
          let x = 0;
          for (let k = 0; k < 3; k++) {
            phases[k] = (phases[k] + steps[k]) % 1;
            x += saw(phases[k], steps[k]);
          }
          sub += f / rate;
          const edge = Math.min(1, t / 0.004, (length - t) / 0.012);
          out[i] = Math.tanh(filter.run(x * 0.42) * 1.6 + Math.sin(TAU * sub) * 0.75) * edge * 0.8;
        }
        return out;
      });
    },
    /** 808-Bass: Sinus mit Sättigung, damit er auch auf kleinen Lautsprechern hörbar bleibt. */
    sub({ note, length, drive = 2.4 }) {
      const out = make(length);
      const f = hz(note);
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        phase += (f * (1 + 0.9 * Math.exp(-t / 0.018))) / rate;
        const edge = Math.min(1, t / 0.002, (length - t) / 0.02);
        const s = Math.sin(TAU * phase);
        out[i] = Math.tanh((s + 0.18 * Math.sin(2 * TAU * phase)) * drive * Math.exp(-t / (length * 1.1))) * edge * 0.8;
      }
      return [out];
    },
    pulse({ note, length, open = 1500 }) {
      const out = make(length);
      const filter = new Filter(rate);
      const step = hz(note) / rate;
      let phase = 0;
      let wide = 0.3;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        if (i % 16 === 0) filter.set(170 + open * Math.exp(-t / 0.07), 1.6);
        phase = (phase + step) % 1;
        wide = (wide + step * 1.006) % 1;
        const edge = Math.min(1, t / 0.002, (length - t) / 0.01);
        out[i] = Math.tanh(filter.run(saw(phase, step) * 0.6 + saw(wide, step) * 0.5) * 1.5) * edge * 0.8;
      }
      return [out];
    },
    /** Breite Akkorde: fünf verstimmte Sägezähne je Ton, links und rechts verschieden. */
    chord({ notes, length, open = 2200, attack = 0.02, release = 0.25, rise = 0 }) {
      return [0, 1].map((side) => {
        const out = make(length + release);
        const filter = new Filter(rate);
        const voices = notes.flatMap((note, n) =>
          [-0.0075, -0.003, 0.0004, 0.0042, 0.0083].map((d, k) => ({
            step: (hz(note) * (1 + d * (side ? 1 : -0.93))) / rate,
            phase: ((n * 5 + k) * 0.377 + side * 0.21) % 1,
          })),
        );
        const level = 0.42 / Math.sqrt(voices.length);
        for (let i = 0; i < out.length; i++) {
          const t = i / rate;
          if (i % 32 === 0) filter.set(open * (1 + rise * Math.min(1, t / length)), 0.75);
          let x = 0;
          for (const v of voices) {
            v.phase += v.step;
            if (v.phase >= 1) v.phase -= 1;
            x += saw(v.phase, v.step);
          }
          const edge = Math.min(1, t / attack) * (t > length ? Math.max(0, 1 - (t - length) / release) ** 2 : 1);
          out[i] = filter.run(x * level) * edge;
        }
        return out;
      });
    },
    pluck({ note, open = 4200, decay = 0.16 }) {
      return [0, 1].map((side) => {
        const out = make(decay * 4);
        const filter = new Filter(rate);
        const steps = [1, side ? 1.0045 : 0.9958].map((d) => (hz(note) * d) / rate);
        const phases = [0, 0.4];
        for (let i = 0; i < out.length; i++) {
          const t = i / rate;
          if (i % 16 === 0) filter.set(260 + open * Math.exp(-t / (decay * 0.5)), 1.2);
          let x = 0;
          for (let k = 0; k < 2; k++) {
            phases[k] = (phases[k] + steps[k]) % 1;
            x += saw(phases[k], steps[k]);
          }
          out[i] = filter.run(x * 0.4) * Math.min(1, t / 0.002) * Math.exp(-t / decay);
        }
        return fade(out, 0.02);
      });
    },
    bell({ note, decay = 0.55 }) {
      const out = make(decay * 3.2);
      const f = hz(note);
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        const mod = Math.sin(TAU * f * 3.5 * t) * 1.7 * Math.exp(-t / (decay * 0.3));
        out[i] = (Math.sin(TAU * f * t + mod) * 0.6 + Math.sin(TAU * f * 2.003 * t) * 0.16) * Math.min(1, t / 0.002) * Math.exp(-t / decay);
      }
      return [fade(out, 0.03)];
    },
    cowbell({ note, decay = 0.2 }) {
      const out = make(decay * 3.4);
      const filter = new Filter(rate).set(Math.min(6000, hz(note) * 2.4), 1.4);
      const steps = [hz(note) / rate, (hz(note) * 1.4983) / rate];
      const phases = [0, 0.3];
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        let x = 0;
        for (let k = 0; k < 2; k++) {
          phases[k] = (phases[k] + steps[k]) % 1;
          // Rechteck aus zwei Sägezähnen, damit auch hier nichts klirrt.
          x += saw(phases[k], steps[k]) - saw((phases[k] + 0.5) % 1, steps[k]);
        }
        filter.run(x * 0.4);
        const edge = 0.65 * Math.exp(-t / (decay * 0.2)) + 0.5 * Math.exp(-t / decay);
        out[i] = Math.tanh((filter.band * 0.9 + filter.low * 0.45) * edge * 2.1) * 0.75;
      }
      return [fade(out, 0.02)];
    },
  };
}

// ---------------------------------------------------------------- Komposition

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const PENTA = [0, 3, 5, 7, 10];
/** Akkordfolgen als Stufen der Molltonleiter. */
const PROGRESSIONS = [
  [0, 5, 2, 6],
  [0, 0, 5, 6],
  [0, 3, 5, 4],
  [0, 5, 3, 6],
  [0, 2, 6, 5],
];
const ROOTS = { dnb: [28, 29, 31, 27], phonk: [29, 30, 32, 28], synthwave: [33, 31, 28, 30], trap: [29, 28, 31, 26] };
const degree = (root, d) => root + 12 * Math.floor(d / 7) + MINOR[((d % 7) + 7) % 7];

/** Zweitaktiges Motiv; Wiederholung mit verändertem Schluss, damit es wie ein Thema wirkt. */
function motif(rng, density) {
  const strong = [0, 3, 6, 8, 11, 14];
  const bar = [];
  let pitch = Math.floor(rng() * 3);
  for (let step = 0; step < 16; step++) {
    const likely = strong.includes(step) ? density + 0.35 : step % 2 === 0 ? density * 0.6 : density * 0.22;
    if (step !== 0 && rng() > likely) continue;
    bar.push([step, pitch]);
    pitch = Math.max(-1, Math.min(6, pitch + [-2, -1, -1, 0, 1, 1, 2][Math.floor(rng() * 7)]));
  }
  const turn = bar.map(([step, p]) => [step + 16, step >= 8 ? Math.max(-1, Math.min(7, p + (rng() < 0.5 ? 1 : -2))) : p]);
  return [...bar, ...turn];
}

/** Lautheit der Stile angeglichen (gemessen, siehe docs/video-music.md). */
const MASTER = { dnb: 0.8, phonk: 0.66, synthwave: 0.76, trap: 0.75 };

/** Alle Klangereignisse des Plans: Zeit, Instrument, Pegel, Lage, Hallanteil; `duck` = weicht der Bassdrum aus. */
function compose(plan) {
  const { beats, sections, track } = plan;
  const rng = random(plan.seed * 7919 + track.length * 131 + 17);
  const root = ROOTS[track][Math.floor(rng() * ROOTS[track].length)];
  const progression = PROGRESSIONS[Math.floor(rng() * PROGRESSIONS.length)];
  const theme = motif(rng, track === "trap" ? 0.34 : 0.48);
  const answer = motif(rng, track === "trap" ? 0.3 : 0.55);
  const swing = random(plan.seed + 5);
  const events = [];
  const at = (position) => {
    const i = Math.floor(position);
    const a = beats[Math.min(i, beats.length - 1)];
    const b = beats[i + 1] ?? a + plan.beat;
    // Angebrochene erste Schläge beginnen mit der ersten Szene.
    return Math.max(plan.start, a + (b - a) * (position - i) + Math.max(0, i - beats.length + 1) * plan.beat);
  };
  const play = (t, name, options, gain, { pan = 0, send = 0, duck = false } = {}) => {
    if (t >= plan.start - 0.001 && t < plan.end + 0.001) events.push({ t, name, options, gain, pan, send, duck });
  };
  // Längen auf 10 ms runden: gleiche Töne werden dann nur einmal berechnet.
  const span = (from, to) => Math.max(0.05, Math.round((Math.min(plan.end, at(to)) - at(from)) * 100) / 100);
  const chordOf = (bar) => progression[Math.floor(bar / (track === "dnb" ? 2 : 1)) % 4];
  const triad = (d, octave) => [0, 2, 4].map((k) => degree(root + 12 * octave, d + k));
  const penta = (p, octave) => root + 12 * (octave + Math.floor(p / 5)) + PENTA[((p % 5) + 5) % 5];

  const KICK = {
    dnb: { top: 210, base: 52, decay: 0.15, drive: 2 },
    phonk: { top: 190, base: 46, decay: 0.2, drive: 3.4, click: 0.5 },
    synthwave: { top: 150, base: 47, decay: 0.2, drive: 1.6 },
    trap: { top: 180, base: 44, decay: 0.2, drive: 2 },
  }[track];
  const HAT = { dnb: 2.6, phonk: 1.9, synthwave: 2.3, trap: 2.9 }[track];
  const kick = (p, gain = 0.8) => play(at(p), "kick", KICK, gain);
  const snare = (p, gain = 0.8) => {
    if (track === "dnb") play(at(p), "snare", { tone: 205, decay: 0.12, bright: 1700 }, gain * 1.1, { send: 0.12 });
    else if (track === "synthwave") {
      play(at(p), "snare", { tone: 175, decay: 0.19, bright: 1200 }, gain * 0.8, { send: 0.4 });
      play(at(p), "clap", { decay: 0.14 }, gain * 0.35, { send: 0.3 });
    } else {
      play(at(p), "clap", { decay: 0.17 }, gain * 1.15, { send: 0.18 });
      play(at(p), "snare", { tone: 185, decay: 0.09, bright: 2100 }, gain * 0.7);
    }
  };
  const hat = (p, gain, open = false) =>
    play(at(p), "hat", { decay: open ? 0.13 : 0.03, cutoff: track === "phonk" ? 7600 : 8800 }, gain * HAT * (0.86 + 0.28 * swing()), { pan: open ? -0.25 : 0.22 });

  for (const section of sections) {
    const length = section.to - section.from;
    if (section.type === "drop") {
      play(at(section.from), "crash", { decay: 0.9 }, 0.5, { send: 0.25 });
      play(at(section.from), "impact", { length: 1.1 }, 0.6);
    }
    if (section.type === "build") {
      play(at(section.from), "riser", { length: span(section.from, section.to) }, 0.55, { send: 0.2 });
      // Wirbel verdichtet sich zum Höhepunkt; der letzte halbe Schlag bleibt frei.
      for (let i = 0; i < length; i++) {
        const left = length - i;
        const parts = left > 4 ? 1 : left > 2 ? 2 : 4;
        for (let k = 0; k < parts; k++) if (left - k / parts > 0.5) snare(section.from + i + k / parts, 0.24 + 0.34 * ((i + k / parts) / length));
      }
    }
    for (let bar = 0; bar * 4 < length; bar++) {
      const p = section.from + bar * 4;
      const size = Math.min(4, length - bar * 4);
      const step = (s, action) => {
        if (s / 4 < size) action(p + s / 4);
      };
      const d = chordOf(bar);
      // Nicht unter 41 Hz: Tiefer hört man auf Kopfhörern und Laptops nichts mehr.
      const low = degree(root, d) - 12;
      const bass = low < 28 ? low + 12 : low;
      const second = Math.floor(bar / 8) % 2 === 1;
      const last = bar % 4 === 3;
      const melody = (Math.floor(bar / 4) % 2 ? answer : theme).filter(([s]) => Math.floor(s / 16) === bar % 2).map(([s, n]) => [s % 16, n]);

      if (section.type !== "drop") {
        const build = section.type === "build";
        const width = span(p, p + size);
        play(at(p), "chord", { notes: triad(d, 2), length: width, open: build ? 700 : 850, rise: build ? 3 : 0.4, attack: build ? 0.05 : 0.25, release: 0.5 }, 0.62, { send: 0.45, duck: true });
        play(at(p), "sub", { note: bass, length: width, drive: 0.9 }, 0.26);
        if (!build) {
          for (const [s, n] of melody)
            step(s, (q) => play(at(q), track === "trap" || track === "phonk" ? "bell" : "pluck", { note: penta(n, 4) }, 0.26, { pan: s % 4 < 2 ? -0.3 : 0.3, send: 0.6 }));
          for (let s = 2; s < 16; s += 4) step(s, (q) => hat(q, 0.12));
          if (bar > 0) step(0, (q) => kick(q, 0.45));
        }
        continue;
      }

      if (track === "dnb") {
        for (const s of last ? [0, 10, 13] : [0, 10]) step(s, (q) => kick(q));
        for (const s of [4, 12]) step(s, (q) => snare(q));
        for (const s of last ? [7, 9, 14, 15] : [7, 9]) step(s, (q) => snare(q, 0.17));
        for (let s = 0; s < 16; s++) step(s, (q) => hat(q, s % 4 === 2 ? 0.34 : s % 2 === 0 ? 0.24 : 0.1, second && s % 4 === 2));
        for (const [a, b, up] of bar % 2 ? [[0, 6, 0], [6, 10, 0], [10, 14, 12], [14, 16, 10]] : [[0, 10, 0], [10, 16, 0]])
          step(a, (q) => play(at(q), "reese", { note: bass + up, length: span(q, Math.min(p + b / 4, p + size)), open: second ? 2300 : 1600 }, 0.46, { duck: true }));
        if (bar % 2 === 0) play(at(p), "chord", { notes: triad(d, 3), length: span(p, p + Math.min(size, 0.75)), open: 4600, release: 0.35 }, 0.85, { send: 0.45, duck: true });
        for (const [s, n] of melody) step(s, (q) => play(at(q), "pluck", { note: penta(n, 4), open: second ? 6500 : 4600 }, 0.55, { pan: s % 4 < 2 ? -0.35 : 0.35, send: 0.45, duck: true }));
      } else if (track === "phonk") {
        for (const s of [0, 4, 8, 12]) step(s, (q) => kick(q));
        for (const s of [4, 12]) step(s, (q) => snare(q));
        if (last) for (const s of [13, 14, 15]) step(s, (q) => snare(q, 0.4));
        for (let s = 0; s < 16; s++) step(s, (q) => hat(q, s % 4 === 2 ? 0.36 : 0.13, s % 4 === 2));
        for (const [a, b, up] of [[0, 3, 0], [3, 6, 0], [6, 8, 12], [8, 11, 0], [11, 14, 0], [14, 16, last ? 10 : 7]])
          step(a, (q) => play(at(q), "sub", { note: bass + up, length: span(q, Math.min(p + b / 4, p + size)), drive: 4.2 }, 0.36, { duck: true }));
        for (const [s, n] of melody) step(s, (q) => play(at(q), "cowbell", { note: penta(n, 4) }, 0.62, { pan: s % 8 < 4 ? -0.12 : 0.12, send: 0.22 }));
        if (second) play(at(p), "chord", { notes: triad(d, 2), length: span(p, p + size), open: 2600 }, 0.6, { send: 0.3, duck: true });
      } else if (track === "synthwave") {
        for (const s of [0, 4, 8, 12]) step(s, (q) => kick(q));
        for (const s of [4, 12]) step(s, (q) => snare(q));
        if (last) for (const s of [14, 15]) step(s, (q) => snare(q, 0.4));
        for (let s = 0; s < 16; s++) step(s, (q) => hat(q, s % 4 === 2 ? 0.28 : 0.11, s % 4 === 2));
        for (let s = 0; s < 16; s++) if (s % 4 !== 0) step(s, (q) => play(at(q), "pulse", { note: bass + (s % 4 === 3 ? 12 : 0), length: span(q, Math.min(q + 0.22, p + size)) }, 0.6, { duck: true }));
        step(0, (q) => play(at(q), "pulse", { note: bass, length: span(q, Math.min(q + 0.24, p + size)) }, 0.5, { duck: true }));
        play(at(p), "chord", { notes: triad(d, 2), length: span(p, p + size), open: second ? 4200 : 3000, attack: 0.03 }, 0.62, { send: 0.35, duck: true });
        const notes = [...triad(d, 3), degree(root + 36, d + 7)];
        for (let s = 0; s < 16; s += second ? 1 : 2) step(s, (q) => play(at(q), "pluck", { note: notes[(s * (second ? 1 : 3)) % 4] + (second && s % 8 > 5 ? 12 : 0), decay: 0.13, open: 6000 }, 0.5, { pan: s % 4 < 2 ? -0.45 : 0.45, send: 0.4, duck: true }));
        for (const [s, n] of melody) if (s % 2 === 0) step(s, (q) => play(at(q), "chord", { notes: [penta(n, 4)], length: span(q, Math.min(q + 0.45, p + size)), open: 5600, release: 0.2 }, 0.42, { send: 0.5 }));
      } else {
        const kicks = last ? [0, 3, 10, 14] : bar % 2 ? [0, 6, 10] : [0, 10];
        kicks.forEach((s, i) => {
          step(s, (q) => {
            kick(q);
            const to = Math.min(p + (kicks[i + 1] ?? 16) / 4, p + size);
            play(at(q), "sub", { note: bass + (s === 14 ? 7 : 0), length: span(q, to), drive: 2.8 }, 0.42, { duck: true });
          });
        });
        step(8, (q) => snare(q, 0.95));
        for (let s = 0; s < 16; s += 2) {
          const roll = (bar % 2 === 1 && s === 6) || (last && s === 12);
          for (let k = 0; k < (roll ? 3 : 1); k++) step(s + (k * 2) / 3, (q) => hat(q, roll ? 0.18 + k * 0.05 : s % 4 === 0 ? 0.28 : 0.2));
        }
        step(14, (q) => hat(q, 0.24, true));
        for (const s of bar % 2 ? [0, 6] : [0]) step(s, (q) => play(at(q), "chord", { notes: [...triad(d, 2), degree(root + 12, d)], length: span(q, Math.min(q + (s ? 0.5 : 0.9), p + size)), open: 4200, release: 0.35 }, 0.85, { send: 0.4, duck: true }));
        for (const [s, n] of melody) step(s, (q) => play(at(q), "bell", { note: penta(n, 4) }, 0.3, { pan: s % 4 < 2 ? -0.25 : 0.25, send: 0.5 }));
      }
    }
  }
  // Jeder Kill bekommt genau auf seinem Bild einen Akzent, Serien einen größeren.
  for (const { t, n } of plan.kills) {
    play(t, "impact", { length: n >= 3 ? 1.1 : 0.6 }, n >= 3 ? 0.62 : 0.42);
    play(t, "crash", { decay: n >= 3 ? 0.9 : 0.35 }, n >= 3 ? 0.46 : 0.26, { send: 0.2 });
  }
  // Schlussschlag auf dem letzten Bild der letzten Szene, klingt in das Outro hinein.
  events.push({ t: plan.end, name: "impact", options: { length: 1.1 }, gain: 0.7, pan: 0, send: 0.2, duck: false });
  events.push({ t: plan.end, name: "crash", options: { decay: 0.7 }, gain: 0.42, pan: 0, send: 0.3, duck: false });
  events.push({ t: plan.end, name: "chord", options: { notes: triad(0, 2), length: 0.35, open: 2400, release: 1.4 }, gain: 0.62, pan: 0, send: 0.5, duck: false });
  return events.sort((a, b) => a.t - b.t);
}

/** Ein Hallraum mit vier Rückführungen; Zustand bleibt über die Blöcke erhalten. */
function reverb(rate) {
  const lines = [0.0297, 0.0371, 0.0411, 0.0437].map((s) => ({ data: new Float32Array(Math.round(s * 1.6 * rate)), at: 0, low: 0 }));
  const out = [0, 0];
  return (left, right) => {
    const v = lines.map((l) => {
      l.low += (l.data[l.at] - l.low) * 0.42;
      return l.low * 0.83;
    });
    const sum = (v[0] + v[1] + v[2] + v[3]) * 0.5;
    lines.forEach((l, i) => {
      l.data[l.at] = (i % 2 ? right : left) * 0.5 + v[i] - sum;
      l.at = (l.at + 1) % l.data.length;
    });
    out[0] = v[0] + v[2];
    out[1] = v[1] + v[3];
    return out;
  };
}

/**
 * Rechnet das Stück von `from` bis `to` (Sekunden im Video) in Blöcken aus. Zwischen den Blöcken gibt die Funktion die
 * Kontrolle ab, damit weder der Companion noch die Webseite währenddessen stehen bleibt.
 */
export async function* renderMusic(plan, { from = 0, to = plan.end + MUSIC_TAIL, rate = MUSIC_RATE } = {}) {
  const tools = instruments(rate);
  const cache = new Map();
  const sound = (event) => {
    const key = event.name + JSON.stringify(event.options);
    let data = cache.get(key);
    if (!data) data = tools[event.name](event.options);
    else cache.delete(key);
    // Zuletzt benutzte Klänge behalten, höchstens 400.
    cache.set(key, data);
    if (cache.size > 400) cache.delete(cache.keys().next().value);
    return data;
  };
  const events = compose(plan).filter((e) => e.t >= from - 8 && e.t < to);
  const kicks = events.filter((e) => e.name === "kick" && e.gain > 0.6).map((e) => e.t);
  const block = 2 * rate;
  // Der längste Klang (Riser über acht Schläge oder Flächen) bleibt unter 8 s.
  const size = block + 8 * rate;
  const bus = () => [new Float32Array(size), new Float32Array(size)];
  const dry = bus();
  const duck = bus();
  const wet = bus();
  const hall = reverb(rate);
  const rumble = [0, 0];
  const cut = 1 - Math.exp((-TAU * 26) / rate);
  const gain = MASTER[plan.track];
  const begin = Math.round((from - 8) * rate);
  const total = Math.round((to - from) * rate);
  let next = 0;
  let beat = -1;
  for (let at = begin; at < begin + 8 * rate + total; at += block) {
    // Vor dem ersten Ereignis gibt es nichts zu rechnen.
    while (next < events.length && events[next].t * rate < at + block) {
      const event = events[next++];
      const [left, right = left] = sound(event);
      const target = event.duck ? duck : dry;
      const offset = Math.max(0, Math.round(event.t * rate) - at);
      const l = event.gain * Math.min(1, 1 - event.pan);
      const r = event.gain * Math.min(1, 1 + event.pan);
      const n = Math.min(left.length, size - offset);
      for (let i = 0; i < n; i++) {
        target[0][offset + i] += left[i] * l;
        target[1][offset + i] += right[i] * r;
      }
      if (event.send)
        for (let i = 0; i < n; i++) {
          wet[0][offset + i] += left[i] * l * event.send;
          wet[1][offset + i] += right[i] * r * event.send;
        }
    }
    const start = begin + 8 * rate;
    const out = [new Float32Array(block), new Float32Array(block)];
    for (let i = 0; i < block; i++) {
      const t = (at + i) / rate;
      while (beat + 1 < kicks.length && kicks[beat + 1] <= t) beat++;
      const since = beat < 0 ? 1 : t - kicks[beat];
      const pump = since > 0.24 ? 1 : 0.32 + 0.68 * (since / 0.24) ** 1.4;
      const room = hall(wet[0][i], wet[1][i]);
      for (let c = 0; c < 2; c++) {
        const x = (dry[c][i] + duck[c][i] * pump + room[c] * 0.6) * gain;
        rumble[c] += (x - rumble[c]) * cut;
        out[c][i] = Math.tanh((x - rumble[c]) * 0.72) * 0.94;
      }
    }
    for (const pair of [dry, duck, wet])
      for (const data of pair) {
        data.copyWithin(0, block);
        data.fill(0, size - block);
      }
    const skip = Math.max(0, start - at);
    const stop = Math.min(block, start + total - at);
    if (skip < stop) yield [out[0].subarray(skip, stop), out[1].subarray(skip, stop)];
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Fertige WAV-Datei (16 Bit, Stereo) für FFmpeg, vom Anfang des Videos an. */
export async function musicWav(plan, options = {}) {
  const rate = options.rate ?? MUSIC_RATE;
  const from = options.from ?? 0;
  const to = options.to ?? plan.end + MUSIC_TAIL;
  const frames = Math.round((to - from) * rate);
  const bytes = new Uint8Array(44 + frames * 4);
  const view = new DataView(bytes.buffer);
  const word = (at, text) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF");
  view.setUint32(4, 36 + frames * 4, true);
  word(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  word(36, "data");
  view.setUint32(40, frames * 4, true);
  let at = 44;
  for await (const [left, right] of renderMusic(plan, { from, to, rate }))
    for (let i = 0; i < left.length; i++, at += 4) {
      view.setInt16(at, Math.round(left[i] * 32767), true);
      view.setInt16(at + 2, Math.round(right[i] * 32767), true);
    }
  return bytes;
}
