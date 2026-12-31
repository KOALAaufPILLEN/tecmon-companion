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
