/**
 * Wie viele Szenen ein Auftrag haben darf. Eigene Intro-Szenen zählen mit, weil CS2 sie einzeln aufnimmt. Die Webseite prüft dieselbe
 * Zahl (`lib/demoReplay/sceneLimit.ts`), beide nur gemeinsam ändern; eine neue Zahl braucht eine neue Capability, damit ältere
 * Companions nie zu viel bekommen.
 *
 * Seit 02.01.2027 gibt es keine Längenbegrenzung mehr (`scenes-500-v1`, Nutzerwunsch: „und das auch ohne längen begrenzung“). 500 ist nur
 * noch ein Schutz vor kaputten Aufträgen; eine Obergrenze in Minuten gibt es nicht. `scenes-100-v1` bleibt für ältere Webseiten gemeldet.
 */
export const SCENES_CAPABILITY = "scenes-100-v1";
export const SCENES_LONG_CAPABILITY = "scenes-500-v1";
export const SCENE_LIMIT = 500;
/** Größter Auftrag in Zeichen: 500 Szenen mit Eingabespur, Schüssen und Karte. */
export const CAPTURE_BYTES = 10_000_000;

/**
 * Nach wie vielen Minuten eine Aufnahme als hängengeblieben gilt. Gemessen braucht CS2 rund das Dreieinhalbfache der Spielzeit samt
 * Sprüngen; hier ist es großzügig, damit ein langes Video nie mitten in der Aufnahme aufgegeben wird.
 */
export function recordMinutes(sequences, tickRate = 64) {
  const seconds = sequences.reduce((sum, s) => sum + Math.max(0, s.endTick - s.startTick), 0) / (tickRate || 64);
  return Math.max(90, Math.ceil(30 + sequences.length / 2 + seconds / 10));
}
