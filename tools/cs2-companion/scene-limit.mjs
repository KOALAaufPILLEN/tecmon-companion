/**
 * Wie viele Szenen ein Auftrag haben darf (`scenes-100-v1`, Nutzerfrage 01.01.2027: „warum so wenig szenen ?“). Eigene Intro-Szenen
 * zählen mit, weil CS2 sie einzeln aufnimmt. Die Webseite prüft dieselbe Zahl (`lib/demoReplay/sceneLimit.ts`), beide nur gemeinsam
 * ändern; eine neue Zahl braucht eine neue Capability, damit ältere Companions nie zu viel bekommen.
 */
export const SCENES_CAPABILITY = "scenes-100-v1";
export const SCENE_LIMIT = 100;
/** Größter Auftrag in Zeichen: 100 Szenen mit Eingabespur, Schüssen und Karte. */
export const CAPTURE_BYTES = 2_000_000;
