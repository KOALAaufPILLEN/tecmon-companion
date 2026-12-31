/**
 * Wann ein Abschuss in der Aufnahme wirklich zu hören ist. Der Kill-Tick der Demo ist dafür zu ungenau: In echten Aufnahmen
 * beginnt der Knall 30 bis 70 ms davor, und genau dann blitzt auch die Waffe im Bild. Liegt der Tick auf dem Schlag, klingt
 * der Schuss deshalb jedes Mal zu früh. Gemessen wird je Kill in der Tonspur der Szene, nie mit einem festen Versatz.
 */
const RATE = 48000;
/** Fenster vor dem Kill-Tick (Sekunden). Kürzer als der Abstand zweier Schüsse im Dauerfeuer, damit nur einer hineinpasst. */
export const SHOT_WINDOW = Object.freeze([-0.085, -0.015]);
const HOP = 96;
/** So viel lauter muss es werden (natürlicher Logarithmus der Leistung), sonst gilt der Anfang als nicht gefunden. */
const CLEAR = 0.9;

/** Anfang des Knalls in Sekunden vor (negativ) oder nach dem Kill bei `t`; `null`, wenn keiner klar zu hören ist. */
export function findShot(pcm, t) {
  const samples = Math.floor(pcm.length / 2);
  const start = Math.round((t + SHOT_WINDOW[0]) * RATE) - 5 * HOP;
  const hops = Math.ceil(((SHOT_WINDOW[1] - SHOT_WINDOW[0]) * RATE) / HOP) + 11;
  if (start < 1 || start + hops * HOP > samples) return null;
  // Unterschiede benachbarter Werte heben den hellen Anschlag hervor und blenden Bass und Schritte aus.
  const power = Array.from({ length: hops }, (_, h) => {
    let sum = 0;
    for (let i = start + h * HOP; i < start + (h + 1) * HOP; i++) sum += ((pcm.readInt16LE(i * 2) - pcm.readInt16LE(i * 2 - 2)) / 32768) ** 2;
    return sum / HOP;
  });
  const mean = (from, to) => power.slice(from, to).reduce((a, b) => a + b, 0) / (to - from);
  const floor = mean(0, hops) * 0.05 + 1e-9;
  let best = null;
  for (let h = 5; h + 6 <= hops; h++) {
    const rise = Math.log((mean(h, h + 5) + floor) / (mean(h - 4, h) + floor));
    const score = rise + 0.5 * Math.log((mean(h, h + 5) + floor) / (mean(0, hops) + floor));
    if (rise >= CLEAR && (!best || score > best.score)) best = { score, at: (start + h * HOP) / RATE - t };
  }
  return best && best.at;
}

const middle = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];
/** Üblicher Vorsprung des Knalls, falls in einem Video kein einziger Schuss klar zu messen ist. */
const USUAL = -0.05;

/**
 * Kills der Szenen (`editScenes()`) auf den hörbaren Schuss legen. `pcm` nennt je Szene die Tonspur (48 kHz, mono, 16 Bit) oder
 * `null`. Wo nichts klar zu hören ist, gilt der mittlere Vorsprung der übrigen Schüsse desselben Videos.
 */
export function onShots(scenes, pcm) {
  const found = scenes.map(({ kills }, i) => kills.map(({ t }) => (pcm[i] ? findShot(pcm[i], t) : null)));
  const known = found.flat().filter((v) => v !== null);
  const usual = known.length ? middle(known) : USUAL;
  return {
    measured: known.length,
    scenes: scenes.map((scene, i) => {
      let before = -Infinity;
      return { ...scene, kills: scene.kills.map((kill, k) => {
        // Reihenfolge der Kills bleibt immer erhalten.
        const t = Math.max(before + 0.001, kill.t + (found[i][k] ?? usual));
        before = t;
        return { ...kill, t, tick: kill.t };
      }) };
    }),
  };
}

/** Wie weit zwei Aufnahmen derselben Ticks auseinanderliegen dürfen (Sekunden); kürzer als der Abstand zweier Schüsse im Dauerfeuer. */
const REACH = 0.095;
/** So ähnlich müssen sich die Anschläge beider Tonspuren mindestens sein (1 = gleich). */
const ALIKE = 0.35;

/** Anschläge je 2 ms: wie viel heller und lauter es gegenüber den 8 ms davor wird. Lautstärke und Klangfarbe zählen kaum. */
function attacks(pcm) {
  const hops = Math.floor((pcm.length / 2 - 1) / HOP);
  const power = Array.from({ length: Math.max(0, hops) }, (_, h) => {
    let sum = 0;
    for (let i = 1 + h * HOP; i <= (h + 1) * HOP; i++) sum += ((pcm.readInt16LE(i * 2) - pcm.readInt16LE(i * 2 - 2)) / 32768) ** 2;
    return sum / HOP;
  });
  const floor = (power.reduce((a, b) => a + b, 0) / Math.max(1, hops)) * 0.05 + 1e-9;
  return power.map((p, h) => (h < 4 ? 0 : Math.max(0, Math.log((p + floor) / ((power[h - 4] + power[h - 3] + power[h - 2] + power[h - 1]) / 4 + floor)))));
}

/**
 * Um wie viele Sekunden eine zweite Aufnahme derselben Ticks später in der Szene liegt als bei `from` gedacht. Verglichen werden
 * die Anschläge beider Tonspuren (48 kHz, mono, 16 Bit); `null`, wenn sie nicht klar zueinander passen.
 */
export function soundShift(scene, take, from) {
  const a = attacks(scene), b = attacks(take), step = HOP / RATE;
  const base = Math.round(from / step), reach = Math.round(REACH / step);
  if (b.length < 100 || !(from >= 0)) return null;
  const alike = (lag) => {
    let ab = 0, aa = 0, bb = 0;
    // Benachbarte Werte zählen mit, damit ein Anschlag über eine Rastergrenze hinweg derselbe bleibt.
    for (let h = 5; h + 1 < b.length; h++) {
      const i = base + lag + h;
      if (i < 1 || i + 1 >= a.length) continue;
      const x = a[i - 1] + 2 * a[i] + a[i + 1], y = b[h - 1] + 2 * b[h] + b[h + 1];
      ab += x * y; aa += x * x; bb += y * y;
    }
    return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
  };
  let best = 0, lag = 0;
  const all = [];
  for (let l = -reach; l <= reach; l++) {
    const v = alike(l);
    all.push([l, v]);
    if (v > best) [best, lag] = [v, l];
  }
  // Eine zweite, fast ebenso gute Lage heißt: nicht eindeutig. Am Rand liegt die richtige Lage vermutlich außerhalb.
  const rival = Math.max(0, ...all.filter(([l]) => Math.abs(l - lag) * step > 0.012).map(([, v]) => v));
  return best >= ALIKE && best > rival * 1.1 && Math.abs(lag) < reach ? (base + lag) * step - from : null;
}
