/**
 * Inhalt von bunzip2-sample.bz2, immer gleich berechnet: Text, lange Wiederholungen, etwas Zufall und alle 256 Bytewerte.
 * Gepackt mit bzip2 1.0.8, zwei Streams hintereinander: die ersten SPLIT Bytes mit -1, der Rest mit -9.
 */
export const SPLIT = 250_000;

export function sample(size = 1_450_000) {
  let seed = 1;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 8;
  };
  const out = new Uint8Array(size);
  for (let i = 0; i < 256; i++) out[i] = i;
  for (let i = 256; i < size; ) {
    const mode = next() % 16;
    const step = 1 + (next() % 9);
    const len = Math.min(size - i, 1 + (next() % (mode ? 6000 : 700)));
    for (let k = 0; k < len; k++) out[i + k] = mode === 0 ? next() : mode < 5 ? 0x2a : 0x41 + ((k * step + (k >> 5)) % 53);
    i += len;
  }
  return out;
}
