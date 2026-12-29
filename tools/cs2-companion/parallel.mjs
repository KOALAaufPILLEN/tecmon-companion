import { availableParallelism, totalmem } from "node:os";

/** Höchstens so viele Szenen gleichzeitig. Mehr hilft kaum, weil sich Grafikkarte und Festplatte sonst drängeln. */
const MAX_SLOTS = 6;
/** Je Szene rechnen vier Threads sinnvoll, dazu kommen Zeichenfenster und FFmpeg mit zusammen gut 2 GB. */
const THREADS_PER_SLOT = 4;
const MEMORY_PER_SLOT = 2.5 * 1024 ** 3;

/** Wie viele Szenen dieser PC beim Schneiden gleichzeitig schafft (mindestens eine). */
export function workSlots({ threads = availableParallelism(), memory = totalmem() } = {}) {
  return Math.max(1, Math.min(MAX_SLOTS, Math.floor(threads / THREADS_PER_SLOT), Math.floor(memory / MEMORY_PER_SLOT)));
}

/**
 * Arbeitet `items` mit höchstens `limit` gleichzeitig ab, Ergebnisse in der Reihenfolge der Liste.
 * Nach einem Fehler startet nichts Neues mehr. Gemeldet wird er erst, wenn alles Laufende beendet ist, damit kein
 * Prozess mehr in einen Ordner schreibt, den der Aufrufer danach aufräumt oder anders benutzt.
 */
export async function inParallel(limit, items, work) {
  const results = new Array(items.length);
  let next = 0;
  let failed = null;
  const worker = async () => {
    while (next < items.length && !failed) {
      const i = next++;
      try {
        results[i] = await work(items[i], i);
      } catch (error) {
        failed ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, limit), items.length) }, worker));
  if (failed) throw failed.error;
  return results;
}
