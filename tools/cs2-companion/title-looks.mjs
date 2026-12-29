// Auswählbare Intros und Outros der Highlight-Videos (title-looks-v1).
// Gewählt wird nur das Aussehen. Intro, Outro, TecMon-Logo und Webadresse gehören zu jedem Video.
import { TITLE_SECONDS } from "./input-overlay.mjs";

/** Capability für die Webseite: `branding.titles = { intro, outro }` mit Kennungen aus TITLE_LOOKS. */
export const TITLES_CAPABILITY = "title-looks-v1";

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
});
export const DEFAULT_TITLE = "rewind";

const known = (id) => typeof id === "string" && Object.hasOwn(TITLE_LOOKS, id) ? id : DEFAULT_TITLE;

/** Nur bekannte Kennungen aus dem Auftrag, nie Pfade oder Text. Ohne eigene Wahl null, dann bleibt alles wie bisher. */
export function cleanTitles(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const titles = { intro: known(value.intro), outro: known(value.outro) };
  return titles.intro === DEFAULT_TITLE && titles.outro === DEFAULT_TITLE ? null : titles;
}
export const titleLook = (branding, kind) => known(branding?.titles?.[kind]);
export const titleSeconds = (look, kind) => TITLE_LOOKS[known(look)][kind];
/** Feste Tondatei im geprüften Paket. */
export const titleSound = (look, kind) => (known(look) === DEFAULT_TITLE ? "" : known(look) + "-") + kind + ".m4a";
