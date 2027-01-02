// Auswählbare Intros und Outros der Highlight-Videos (title-looks-v1, „Holo-Karte“ ab title-looks-v2).
// Gewählt wird nur das Aussehen. Intro, Outro, TecMon-Logo und Webadresse gehören zu jedem Video.
import { TITLE_SECONDS } from "./input-overlay.mjs";
import { TITLE_TEAMS } from "./title-teams.mjs";

/** Capability für die Webseite: `branding.titles = { intro, outro }` mit Kennungen aus TITLE_LOOKS. */
export const TITLES_CAPABILITY = "title-looks-v1";
/** Look „Holo-Karte“ (`map`) und die Kartendaten dazu in `branding.map` (title-map.mjs). */
export const TITLES_V2_CAPABILITY = "title-looks-v2";
/** Intro „Team“ (`team`) und die Angaben dazu in `branding.team`. */
export const TITLES_V3_CAPABILITY = "title-looks-v3";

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
  // Nur als Intro: Am Ende bleibt es beim gewählten Outro, sonst beim bisherigen.
  team: Object.freeze({ intro: 5 }),
});
export const DEFAULT_TITLE = "rewind";

const known = (id) => typeof id === "string" && Object.hasOwn(TITLE_LOOKS, id) ? id : DEFAULT_TITLE;

/** Looks, die ohne geprüfte Kartendaten nicht gehen. */
export const MAP_TITLE = "map";
/** Look, der einen geprüften Teamnamen braucht. */
export const TEAM_TITLE = "team";
/** Farbe für Teams ohne bekanntes Logo. */
const TEAM_TONE = "#ffc85a";

/** Ein Name als reiner Text: keine Steuerzeichen, keine Zeichen für die Schreibrichtung, höchstens 24 Zeichen. */
function teamName(value) {
  if (typeof value !== "string" || value.length > 200) return "";
  const plain = value.normalize("NFKC").replace(/[\p{C}\p{Z}]+/gu, " ").trim();
  return [...plain.toUpperCase()].slice(0, 24).join("").trim();
}
function oneTeam(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const name = teamName(value.name);
  if (!/[\p{L}\p{N}]/u.test(name)) return null;
  // Das Logo ist nur eine Kennung aus der festen Liste, nie eine Adresse oder ein Pfad.
  const logo = typeof value.logo === "string" && Object.hasOwn(TITLE_TEAMS, value.logo) ? value.logo : null;
  return { name, ...(logo ? { logo } : {}) };
}
/** Team und wahlweise der Gegner für das Team-Intro (title-looks-v3); ohne brauchbaren Namen null. */
export function cleanTeam(value) {
  const team = oneTeam(value);
  const foe = team && oneTeam(value.foe);
  return team && { ...team, ...(foe && foe.name !== team.name ? { foe } : {}) };
}
/** Was das Zeichenmodul braucht: Farbe, hellste Stelle und Rand des Logos kommen aus der festen Liste. */
export function teamScene(team) {
  const known = TITLE_TEAMS[team.logo], foe = team.foe;
  return {
    name: team.name, logo: Boolean(known), tone: known?.tone ?? TEAM_TONE,
    ...(known ? { hold: known.hold, rim: Boolean(known.rim) } : {}),
    ...(foe ? { foe: { name: foe.name, logo: Boolean(foe.logo), rim: Boolean(TITLE_TEAMS[foe.logo]?.rim) } } : {}),
  };
}

/**
 * Nur bekannte Kennungen aus dem Auftrag, nie Pfade oder Text. Ohne eigene Wahl null, dann bleibt alles wie bisher.
 * Fehlen für die Holo-Karte die Daten aus der Demo oder für das Team-Intro der Name, steht dort der bisherige Look.
 */
export function cleanTitles(value, map = null, team = null) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const look = (kind) => {
    const id = known(value[kind]);
    return (id === MAP_TITLE && !map) || (id === TEAM_TITLE && !team) || !TITLE_LOOKS[id][kind] ? DEFAULT_TITLE : id;
  };
  const titles = { intro: look("intro"), outro: look("outro") };
  return titles.intro === DEFAULT_TITLE && titles.outro === DEFAULT_TITLE ? null : titles;
}
export const titleLook = (branding, kind) => known(branding?.titles?.[kind]);
export const titleSeconds = (look, kind) => TITLE_LOOKS[known(look)][kind];
/** Feste Tondatei im geprüften Paket. */
export const titleSound = (look, kind) => (known(look) === DEFAULT_TITLE ? "" : known(look) + "-") + kind + ".m4a";
