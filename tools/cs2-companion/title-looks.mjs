// Auswählbare Intros und Outros der Highlight-Videos (title-looks-v1, „Holo-Karte“ ab title-looks-v2).
// Gewählt wird nur das Aussehen. Intro, Outro, TecMon-Logo und Webadresse gehören zu jedem Video.
import { TITLE_SECONDS } from "./input-overlay.mjs";

/** Capability für die Webseite: `branding.titles = { intro, outro }` mit Kennungen aus TITLE_LOOKS. */
export const TITLES_CAPABILITY = "title-looks-v1";
/** Look „Holo-Karte“ (`map`) und die Kartendaten dazu in `branding.map` (title-map.mjs). */
export const TITLES_V2_CAPABILITY = "title-looks-v2";

/**
 * Nur anhängen: Die Webseite kennt dieselben Kennungen. Neue Looks brauchen eine neue Capability.
 * Sekunden höchstens TITLE_SECONDS, sonst stimmt das Limit für YouTube Shorts nicht mehr. Dieselben Zeiten stehen als
 * SECONDS im jeweiligen Modul unter public/rewind (geprüft in test/title-looks.test.mjs).
 */
export const TITLE_LOOKS = Object.freeze({
  rewind: Object.freeze({ intro: TITLE_SECONDS, outro: TITLE_SECONDS }),
  scope: Object.freeze({ intro: 5, outro: 5 }),
  holo: Object.freeze({ intro: 5, outro: 5 }),
  flash: Object.freeze({ intro: 2.6, outro: 3.2 }),
  map: Object.freeze({ intro: 5, outro: 5 }),
});
export const DEFAULT_TITLE = "rewind";

const known = (id) => typeof id === "string" && Object.hasOwn(TITLE_LOOKS, id) ? id : DEFAULT_TITLE;

/** Looks, die ohne geprüfte Kartendaten nicht gehen. */
export const MAP_TITLE = "map";

/**
 * Nur bekannte Kennungen aus dem Auftrag, nie Pfade oder Text. Ohne eigene Wahl null, dann bleibt alles wie bisher.
 * Fehlen für die Holo-Karte die Daten aus der Demo, steht an ihrer Stelle der bisherige Look.
 */
export function cleanTitles(value, map = null) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const look = (id) => (known(id) === MAP_TITLE && !map ? DEFAULT_TITLE : known(id));
  const titles = { intro: look(value.intro), outro: look(value.outro) };
  return titles.intro === DEFAULT_TITLE && titles.outro === DEFAULT_TITLE ? null : titles;
}
export const titleLook = (branding, kind) => known(branding?.titles?.[kind]);
export const titleSeconds = (look, kind) => TITLE_LOOKS[known(look)][kind];
/** Feste Tondatei im geprüften Paket. */
export const titleSound = (look, kind) => (known(look) === DEFAULT_TITLE ? "" : known(look) + "-") + kind + ".m4a";
