/**
 * Rundentipps aus der offiziellen CS2 Game State Integration (GSI).
 *
 * Grundsätze:
 * - Ausgewertet werden nur die eigenen Daten des Spielers, die CS2 ohnehin schickt.
 *   Zuschauer-, GOTV- und Demo-Daten anderer Spieler werden ignoriert.
 * - Keine Gegnerinfos, keine Eingaben an das Spiel. Bomben-Timer nur aus phase_countdowns
 *   (Nutzerentscheid 18.11.2026). Die offizielle
 *   Schaden-Vorschau der Bombe (player_state.health_c4_preview, seit CS2-Update 17.11.2026)
 *   gehört zum eigenen Spieler und wird genutzt.
 * - Tipps erscheinen nur in ruhigen Momenten: vor allem in der Kaufzeit zu Rundenbeginn,
 *   außerdem am Rundenende, nach dem eigenen Tod, in der Aufwärmphase, zur Halbzeit und
 *   am Matchende. Sobald die Runde läuft und du lebst, ist der Companion still. Einzige
 *   Ausnahme sind die Live-Anzeigen (buyLive, bombLive, roundLive, ammoLive): stehende Werte
 *   je Phase, die sich ändern, aber keine neuen Tipps auslösen.
 */

import { SPRAY_PATTERNS } from "./spray-patterns.mjs";
import { MAP_SPOTS, radarPoint, nearestSpot } from "./map-spots.mjs";
import { techniqueText } from "./lineup-practice.mjs";
import { decimal, germanSpeech, joinList, t } from "./speech.mjs";

/** Hinweis beim Einschalten der Bomben-Anzeige (Bomben-Timer gelten bei FACEIT und in Turnieren oft als unerlaubt). */
export const BOMB_NOTICE =
  "Bomben-Timer und Defuse-Check kommen aus Valves offizieller Game State Integration und lösen keinen VAC-Bann aus. " +
  "FACEIT und viele Turniere verbieten solche Hilfen aber. Spielst du FACEIT oder ein Turnier, lass diese Anzeige ausgeschaltet.";

/** Einzeln abschaltbare Funktionen (Optionen im Companion). defaultOff: aus, bis man sie selbst einschaltet (in CS2 derzeit keine). */
export const FEATURES = [
  { id: "economy", label: "Wirtschaft und Kaufempfehlung", categories: ["economy"] },
  { id: "buy", label: "Kauf-Check (Helm, Rüstung, Kit, Geld übrig)", categories: ["buy"] },
  { id: "map", label: "Map-Karte mit Callouts", categories: ["map"] },
  { id: "spray", label: "Spray-Muster beim Waffenkauf", categories: ["weapon"] },
  { id: "history", label: "Tipps aus deinen TecMon-Matches", categories: ["history"] },
  { id: "team", label: "Spielstand und Momentum (Serien, Timeout, Rundenenden)", categories: ["team"] },
  { id: "death", label: "Tipps nach deinem Tod", categories: ["death"] },
  { id: "bomb", label: "Bombe: Auswertung der Explosion nach der Runde (Schaden-Vorschau aus GSI)", categories: ["bomb"] },
  /* Live-Anzeigen: stehende Werte je Phase, ändern sich in derselben Sprechblase, keine neuen Tipps. */
  { id: "buyLive", label: "Live in der Kaufzeit: Geld, Ausrüstung, Rüstung/Kit und Restzeit", categories: ["buy-live"] },
  {
    id: "bombLive",
    label: "Live nach dem Plant: Bomben-Timer, Defuse-Check und HP nach der Explosion an deiner Stelle",
    categories: ["bomb-live"],
    /* Seit 23.11.2026 standardmäßig an (Nutzerentscheid: in CS2 alles an außer Fadenkreuz-Overlay); der Hinweis bleibt sichtbar. */
    notice: BOMB_NOTICE,
  },
  { id: "roundLive", label: "Live: Kills, Kopfschüsse und Schaden kurz nach einem Kill, Rundenbilanz am Rundenende", categories: ["round-live"] },
  { id: "ammoLive", label: "Live: Hinweis bei fast leerem Magazin", categories: ["ammo-live"] },
  { id: "habits", label: "Gewohnheiten (Nachladen, Flashes, Feuer, Schaden)", categories: ["habit"] },
  { id: "mindset", label: "Kopf und Lob (Tilt, Pausen, starke Runden)", categories: ["mindset", "praise"] },
  { id: "summary", label: "Aufwärmen, Halbzeit- und Match-Bilanz", categories: ["summary", "warmup"] },
  /* Nutzerentscheid 20.12.2026: zwei häufige Pro-Lineups je Kaufzeit (zählt zum BRIEFING_LIMIT), Liste von tecmon.online. */
  { id: "lineups", label: "Pro-Lineups in der Kaufzeit (zwei Granaten mit Karte, zum Üben)", categories: ["lineup"] },
  /* Nutzerwunsch 29.12.2026: je Kaufzeit eine Standard-Smoke mit Bild, nur mit geladenem Granaten-Paket der Karte. */
  { id: "grenades", label: "Standard-Smokes in der Kaufzeit (mit Bild aus dem Granaten-Paket der Karte)", categories: ["grenade"] },
  /* Anzeige statt Tipp-Art: Tipps derselben Runde in einer größeren Sprechblase sammeln. */
  { id: "stack", label: "Mehrere Tipps zusammen in einer großen Sprechblase", categories: [] },
];
export const DEFAULT_OFF = new Set(FEATURES.filter((f) => f.defaultOff).map((f) => f.id));
const FEATURE_OF = Object.fromEntries(FEATURES.flatMap((f) => f.categories.map((c) => [c, f.id])));

/** So lange (Sekunden) darf das Bild der Standard-Smoke nach Rundenstart stehen bleiben (Nutzerwunsch 30.12.2026); 0 = verschwindet sofort. */
export const GRENADE_HOLDS = [0, 5, 10, 15, 20, 30];
export const GRENADE_HOLD_DEFAULT = 15;

/** Alternative Routen, wenn du an einem Spot oft stirbst. */
export const ALTERNATIVES = {
  de_dust2: { "Long A": "Short", "Long Doors": "Short oder Mid", "Outside Long": "Mid zu Short", "Upper Tunnels": "Mid zu B", "Lower Tunnels": "Long A", Mid: "Long A oder Tunnels", Short: "Long A" },
  de_mirage: { "A-Ramp": "Palace", Palace: "A-Ramp oder Mid zu Connector", "Top-Mid": "Apartments zu B", Apartments: "Mid zu Short", Underpass: "Apartments", Short: "Apartments" },
  de_inferno: { Banana: "Apartments zu A", Apartments: "Mid zu Short", Mid: "Banana", Short: "Apartments" },
  de_ancient: { "A Main": "Mid zu Donut", Mid: "A Main", "B Ramp": "Mid zu Cave", Cave: "B Ramp" },
  de_cbble: { "Long A": "Mid zu A Ramp", "B Halls": "Long A", Drop: "B Main", "B Main": "Drop", Courtyard: "Crypt zu B Halls" },
};

export const LINEUP_WORD = { smoke: "Smoke", flash: "Flash", he: "HE-Granate" };
/* Untere Ebene (eigenes Radarbild, das die Blase nicht zeigt): Standorte darunter bekommen keinen Strich. */
const LOWER_BELOW = { de_nuke: -495, de_vertigo: 11700 };
/** Ort eines Radarpunkts für die Lineup-Tipps: nächster Callout, Bombenplatz oder Spawn der Hauptebene. */
function lineupPlace(spots, point) {
  if (!spots || !point) return "";
  let best = null;
  let distance = 0.09;
  for (const spot of spots.spots) {
    if (spot.lower) continue;
    const d = Math.hypot(spot.x - point.x, spot.y - point.y);
    if (d <= distance) {
      best = spot;
      distance = d;
    }
  }
  if (!best) return "";
  return best.kind === "site" ? t("Bombenplatz {place}", { place: best.label }) : best.kind === "spawn" ? t("{side}-Spawn", { side: best.label }) : best.label;
}

/** Anzeigenamen für Karten ohne Eintrag in MAP_SPOTS (interner Name weicht stark ab). */
const MAP_NAMES = { de_cbble: "Cobblestone", de_dust2: "Dust2" };
const mapTitle = (mapName) =>
  MAP_SPOTS[mapName]?.name || MAP_NAMES[mapName] || String(mapName).replace(/^(de|cs|ar)_/, "");

/** Spielmodi mit Wirtschaft und festen Halbzeiten. */
const HALF = { competitive: 12, premier: 12, scrimcomp2v2: 8 };
const OVERTIME_HALF = 3;
const OVERTIME_MONEY = 12500;
const FULL_BUY = { T: 4300, CT: 4800 };
/* Abstand zwischen zwei Tipps; Bilder brauchen länger. Die Kaufzeit dauert etwa 15 bis 20 Sekunden. */
const MIN_GAP = 4500;
const VISUAL_GAP = 8000;
const BRIEFING_LIMIT = 3;
const SESSION_GAP = 30 * 60 * 1000;
const LONG_SESSION = 2 * 60 * 60 * 1000;

export const GRENADES = {
  weapon_flashbang: "Flash",
  weapon_smokegrenade: "Smoke",
  weapon_hegrenade: "HE-Granate",
  weapon_molotov: "Molotov",
  weapon_incgrenade: "Brandgranate",
};

/* Beschreibung passend zum Einschlagmuster aus spray-patterns.mjs: Muster nach links heißt Maus nach rechts. */
export const SPRAY = {
  weapon_ak47:
    "AK-47: Schuss 1 bis 9 steigen steil, also Maus kräftig nach unten ziehen. Danach wandert das Muster nach links (Maus nach rechts), ab etwa Schuss 17 nach rechts (Maus nach links). Auf Distanz lieber Bursts von 3 bis 5 Kugeln.",
  weapon_m4a1:
    "M4A4: Die ersten 10 Schuss steigen gleichmäßig, Maus stetig nach unten. Danach zieht es nach links (Maus nach rechts) und ab etwa Schuss 20 wieder nach rechts.",
  weapon_m4a1_silencer:
    "M4A1-S: Steigt in den ersten 10 Schuss, dann leicht nach links (Maus etwas nach rechts). Nur 20 Schuss, also ruhig und kontrolliert, nicht wild sprayen.",
  weapon_galilar:
    "Galil AR: Steigt bis etwa Schuss 10 leicht nach rechts, dann nach links und ab Schuss 20 wieder nach rechts. Kurze Bursts treffen besser als lange Sprays.",
  weapon_famas:
    "FAMAS: Steigt bis etwa Schuss 12, danach pendelt es nach rechts. Bursts und kurze Sprays auf mittlere Distanz.",
  weapon_aug:
    "AUG: Mit Zoom auf Distanz sehr genau. Ohne Zoom steigt es wie ein normales Gewehr, Maus nach unten ziehen.",
  weapon_sg556:
    "SG 553: Mit Zoom auf Distanz sehr genau. Ohne Zoom steigt es wie ein normales Gewehr, Maus nach unten ziehen.",
  weapon_mac10:
    "MAC-10: Steigt bis etwa Schuss 13 mit Zug nach rechts (Maus nach links), dann nach links. Auf kurze Distanz im Laufen stark, auf Distanz schwach.",
  weapon_mp9:
    "MP9: Zieht in den ersten 13 Schuss deutlich nach rechts oben (Maus nach links unten), danach nach links. Stark auf kurze Distanz.",
  weapon_ump45:
    "UMP-45: Steigt bis etwa Schuss 10, danach nach rechts (Maus nach links). Auf mittlere Distanz lieber Bursts.",
  weapon_awp:
    "AWP: Nach dem Schuss nicht stehen bleiben. Position wechseln oder hinter Deckung, bevor du wieder peekst.",
  weapon_deagle:
    "Desert Eagle: Zwischen den Schüssen kurz warten, bis das Fadenkreuz wieder ruhig ist. Spammen trifft selten.",
  weapon_p90:
    "P90: 50 Schuss und hohe Feuerrate. Auf kurze Distanz auch aus der Bewegung stark, auf Distanz nur in kurzen Bursts.",
  weapon_ssg08:
    "SSG 08: Ein Kopftreffer reicht auch gegen Helm. Nutze die hohe Laufgeschwindigkeit für schnelle Peeks und geh danach sofort zurück in Deckung.",
  weapon_negev:
    "Negev: Die ersten Schüsse streuen stark, im Dauerfeuer wird sie sehr genau. Gut, um einen Engpass zu sperren.",
};

function sprayText(name) {
  if (SPRAY[name]) return t(SPRAY[name]);
  const pattern = SPRAY_PATTERNS[name];
  return pattern
    ? t("{weapon}: So landet ein Spray ohne Ausgleich. Zieh die Maus entgegen dem Muster und stoppe nach 5 bis 10 Schuss.", { weapon: pattern.label })
    : "";
}

function sprayVisual(name) {
  const pattern = SPRAY_PATTERNS[name];
  return pattern ? { type: "spray", label: pattern.label, points: pattern.points } : null;
}


export const MAP_TIPS = {
  de_mirage: {
    T: [
      "Mirage: Eine Window-Smoke von T-Spawn öffnet Mid für dein Team.",
      "Mirage: Für A sind Smokes auf CT, Jungle und Stairs Standard. Danach über Ramp und Palace gleichzeitig rein.",
      "Mirage: Mid-Kontrolle macht Splits über Connector nach A oder über Short nach B möglich.",
    ],
    CT: [
      "Mirage: Eine frühe Molotov in Apps bremst B-Rushes.",
      "Mirage: Über Connector und Jungle rotierst du am schnellsten zwischen Mid und A.",
      "Mirage: Kein Spieler sollte Mid allein ohne Hilfe halten. Sprich Rotationen mit deinem Team ab.",
    ],
  },
  de_inferno: {
    T: [
      "Inferno: Banana-Kontrolle ist der Schlüssel für B. Molotovs auf Car und Logs drängen den CT zurück.",
      "Inferno: Für A helfen Smokes auf Library, Arch und Pit, dann Apartments und Short gleichzeitig.",
      "Inferno: Ein langsamer Default mit Infos aus Banana und Apartments verunsichert die CTs.",
    ],
    CT: [
      "Inferno: Banana früh mit Molotov und HE verzögern, das kauft Zeit für Rotationen.",
      "Inferno: Auf B die CT- und Coffins-Smokes der Ts erwarten. Nach dem Plant gemeinsam retaken.",
      "Inferno: Bei Druck über Apartments rotiert Arch schnell nach A.",
    ],
  },
  de_dust2: {
    T: [
      "Dust2: Eine Flash über die Long-Doors hilft gegen den CT auf Long.",
      "Dust2: B-Exec aus Tunnels: Smoke auf Door, Flash über die Wand, dann zügig rein.",
      "Dust2: Mid-Kontrolle über Xbox öffnet Short-A und Splits nach B.",
    ],
    CT: [
      "Dust2: Long-A am besten mit Crossfire von Pit und Car spielen.",
      "Dust2: Auf B auf Schritte in Tunnels achten und früh Utility in den Ausgang werfen.",
      "Dust2: Mid-Doors sind die schnellste Rotation, aber gefährlich ohne Smoke.",
    ],
  },
  de_nuke: {
    T: [
      "Nuke: Hut- und Heaven-Kontrolle entscheiden A. Erst Heaven flashen, dann Hut peeken.",
      "Nuke: Ramp ist der direkte Weg nach B. Utility am Ramp-Eingang klärt die Ecken.",
      "Nuke: Outside-Smokes öffnen den Weg über Secret.",
    ],
    CT: [
      "Nuke: Über Vents rotierst du am schnellsten zwischen A und B.",
      "Nuke: Outside früh mit Utility verzögern, sonst kommen die Ts über Secret.",
      "Nuke: Halte Ramp nicht allein. Ein Trade aus dem Hintergrund rettet die Runde.",
    ],
  },
  de_ancient: {
    T: [
      "Ancient: Mid-Kontrolle öffnet beide Bombenplätze.",
      "Ancient: Für A lohnt sich Utility auf die typischen CT-Positionen vor dem Main-Push.",
    ],
    CT: [
      "Ancient: Auf A Main früh Utility werfen, die Ts kommen dort oft schnell.",
      "Ancient: Mid nicht kampflos abgeben. Von dort kommen Splits auf beide Plätze.",
    ],
  },
  de_anubis: {
    T: [
      "Anubis: Mid-Kontrolle über die Kanäle öffnet Splits auf A und B.",
      "Anubis: Auf B erst die typischen CT-Positionen smoken und flashen, dann gemeinsam über Main rein.",
    ],
    CT: [
      "Anubis: Mid nicht kampflos abgeben, sonst kommen Splits auf beide Plätze.",
      "Anubis: B Main früh mit Molotov verzögern und erst mit Unterstützung peeken.",
    ],
  },
  de_cbble: {
    T: [
      "Cobblestone: Courtyard und Long A früh mit Smokes zumachen, dann gemeinsam über Long auf A.",
      "Cobblestone: Für B über Crypt und B Halls kommen und Drop gleichzeitig mit Flash öffnen.",
      "Cobblestone: B Halls hat jetzt einen Weg Richtung A. Splits über Halls und Long verunsichern die CTs.",
    ],
    CT: [
      "Cobblestone: B ist groß und offen. Drop und B Main mit Molotov verzögern und auf Hilfe über Connector warten.",
      "Cobblestone: Long A früh mit Utility verzögern, sonst stehen die Ts schnell auf A.",
      "Cobblestone: Die Wege zwischen den Plätzen sind lang. Früh rotieren, sobald Infos kommen.",
    ],
  },
  de_vertigo: {
    T: [
      "Vertigo: Wer A Ramp kontrolliert, drängt die CTs zurück. Smokes auf die CT-Positionen am Ende der Ramp.",
      "Vertigo: Auf B erst die Treppe mit Utility klären, dann geschlossen hoch.",
    ],
    CT: [
      "Vertigo: A Ramp früh mit HE und Molotov verzögern.",
      "Vertigo: Die Wege zwischen A und B sind kurz. Utility für den späten Push aufheben.",
    ],
  },
};

export const GENERIC_TIPS = {
  T: [
    "Spielt mit Default: Erst Infos sammeln, spät entscheiden und dann gemeinsam auf einen Platz.",
    "Nach dem Plant: Crossfire-Positionen einnehmen statt allein auf der Bombe zu sitzen.",
    "Entry nie ohne Flash und Trade. Der zweite Spieler muss direkt nachkommen.",
  ],
  CT: [
    "Nicht allein peeken. Spiel so, dass ein Mitspieler deinen Tod sofort traden kann.",
    "Utility früh einsetzen, um Pushes zu verzögern. Zeit ist auf CT-Seite dein Vorteil.",
    "Beim Retake gemeinsam rein und vorher Utility koordinieren.",
  ],
};

const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const dollars = (value) => t("{amount} $", { amount: number(value) });

/** Verlustbonus der nächsten Niederlage in CS2 (1.400 $ bis 3.400 $). */
export function nextLossBonus(losses) {
  return 1400 + 500 * Math.min(Math.max(0, number(losses)), 4);
}

/** Rundenart aus Rundennummer (0-basiert) und Halbzeitlänge. */
export function roundKind(round, half) {
  const regulation = half * 2;
  if (round === 0 || round === half) return "pistol";
  if (round === half - 1 || round === regulation - 1) return "last-of-half";
  if (round >= regulation) {
    const step = (round - regulation) % (OVERTIME_HALF * 2);
    if (step === 0) return "overtime-start";
    if (step === OVERTIME_HALF - 1 || step === OVERTIME_HALF * 2 - 1) return "last-of-half";
  }
  return "normal";
}

function ownLosses(map, side) {
  const team = map?.[side === "CT" ? "team_ct" : "team_t"];
  if (team && Number.isFinite(Number(team.consecutive_round_losses)))
    return number(team.consecutive_round_losses);
  const wins = map?.round_wins;
  if (!wins || typeof wins !== "object") return 0;
  let losses = 0;
  const keys = Object.keys(wins)
    .map(Number)
    .filter(Number.isFinite)
    .sort((a, b) => b - a);
  for (const key of keys) {
    if (String(wins[key]).startsWith(side === "CT" ? "ct_" : "t_")) break;
    losses++;
  }
  return losses;
}

function grenadesOf(player) {
  const names = [];
  for (const weapon of Object.values(player?.weapons || {})) {
    const label = GRENADES[weapon?.name];
    if (!label) continue;
    const count = Math.max(1, number(weapon.ammo_reserve));
    for (let i = 0; i < count; i++) names.push(t(label));
  }
  return names;
}

function list(items) {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) || 0) + 1);
  const parts = [...counts].map(([name, count]) => (count > 1 ? `${count} × ${name}` : name));
  return joinList(parts);
}

function activeWeapon(player) {
  return Object.values(player?.weapons || {}).find(
    (weapon) => weapon?.state === "active" || weapon?.state === "reloading",
  );
}

function primaryWeapon(player) {
  return Object.values(player?.weapons || {}).find((weapon) =>
    ["Rifle", "SniperRifle", "Submachine Gun", "Machine Gun", "Shotgun"].includes(weapon?.type),
  );
}

export const HABIT_KEYS = [
  "matches", "rounds", "kills", "deaths", "openingKills", "openingDeaths", "tradedDeaths",
  "shots", "hits", "shotsMoving", "headHits", "unusedNades", "flashes", "enemiesFlashed",
  "teamFlashed", "clutchPlayed", "clutchWon", "roundsAfterLoss", "killsAfterLoss",
  "roundsAfterWin", "killsAfterWin", "damage", "utilityDamage", "teamDamage", "grenades",
  "selfFlashed", "flashAssists", "bombRounds", "bombLost", "plants", "soloPlants", "multi3",
  "tKills", "tDeaths", "ctKills", "ctDeaths", "tAlive", "tAlone", "ctAlive", "ctAlone",
];

function sumHabits(list) {
  const valid = list.filter((h) => h && h.matches > 0);
  if (!valid.length) return null;
  return Object.fromEntries(HABIT_KEYS.map((k) => [k, valid.reduce((s, h) => s + number(h[k]), 0)]));
}

const WEAPON_LABELS = {
  ak47: "AK-47", m4a1: "M4A4", m4a1_silencer: "M4A1-S", awp: "AWP", galilar: "Galil AR", famas: "FAMAS",
  aug: "AUG", sg556: "SG 553", ssg08: "SSG 08", deagle: "Desert Eagle", usp_silencer: "USP-S",
  glock: "Glock-18", mac10: "MAC-10", mp9: "MP9", ump45: "UMP-45", p250: "P250", mp7: "MP7", p90: "P90",
};
const weaponLabel = (name) => WEAPON_LABELS[name] || name.toUpperCase();

function sumWeapons(list) {
  const out = {};
  for (const weapons of list) {
    if (!weapons) continue;
    for (const [name, w] of Object.entries(weapons)) {
      const sum = (out[name] ??= [0, 0, 0, 0]);
      for (let i = 0; i < 4; i++) sum[i] += number(w?.[i]);
    }
  }
  return Object.keys(out).length ? out : null;
}

const share = (part, total) => Math.round((part / total) * 100);

/**
 * Tipps aus eigenen, gemessenen Summen. Schwächen zuerst, danach Lob. Jede Regel braucht
 * genug Daten, damit ein einzelnes schlechtes Match keinen Tipp auslöst.
 */
export function habitAdvice(h, scope, side = "", weapons = null) {
  const tips = [];
  const openings = h.openingKills + h.openingDeaths;
  const rounds = Math.max(1, h.rounds);
  const kd = (kills, deaths) => (deaths ? kills / deaths : kills);
  const sideKd = { T: kd(h.tKills, h.tDeaths), CT: kd(h.ctKills, h.ctDeaths) };
  const other = side === "CT" ? "T" : "CT";
  const fmt = (v) => decimal(v, 2);
  /* Seitenbezogen zuerst, weil sie genau zur gerade beginnenden Hälfte passen. */
  if ((side === "T" || side === "CT") && h[`${side.toLowerCase()}Deaths`] >= 20 && h[`${other.toLowerCase()}Deaths`] >= 20) {
    if (sideKd[side] < 0.8 && sideKd[other] >= 1)
      tips.push({ key: `side-${side}`, text: t("{scope} liegt deine K/D als {side} bei {kd}, als {other} bei {otherKd}. Spiel diese Hälfte mehr mit deinem Team und such dir Positionen, in denen du getradet wirst.", { scope, side, kd: fmt(sideKd[side]), other, otherKd: fmt(sideKd[other]) }) });
    else if (sideKd[side] >= 1.2 && sideKd[side] > sideKd[other])
      tips.push({ key: `side-${side}`, text: t("{scope} ist {side} deine stärkere Seite (K/D {kd}). Übernimm Verantwortung und fordere die wichtigen Positionen.", { scope, side, kd: fmt(sideKd[side]) }) });
  }
  if (side === "T" && h.tAlive >= 2000 && h.tAlone / h.tAlive >= 0.4 && h.deaths >= 20 && h.tradedDeaths / h.deaths < 0.3)
    tips.push({ key: "lurk", text: t("{scope} warst du als T {n} % deiner Zeit ohne Mitspieler in der Nähe und wurdest selten getradet. Als Lurker gezielt Infos holen und Timings mit dem Team absprechen, sonst lieber beim Team bleiben.", { scope, n: share(h.tAlone, h.tAlive) }) });
  if (side === "T" && h.bombRounds >= 10 && h.bombLost / h.bombRounds >= 0.3)
    tips.push({ key: "bomb", text: t("{scope} bist du in {n} von {all} Runden mit der Bombe gestorben, ohne zu planten. Mit der Bombe nicht als Erster peeken, sondern hinter dem Team bleiben.", { scope, n: h.bombLost, all: h.bombRounds }) });
  if (side === "T" && h.plants >= 8 && h.soloPlants / h.plants >= 0.5)
    tips.push({ key: "soloplant", text: t("{scope} hast du {n} von {all} Bomben ohne Mitspieler in der Nähe gelegt. Warte kurz auf Deckung, bevor du plantest.", { scope, n: h.soloPlants, all: h.plants }) });
  if (side === "CT" && weapons) {
    const acc = (w) => (w && w[2] >= 150 ? w[3] / w[2] : null);
    const m4 = acc(weapons.m4a1);
    const m4s = acc(weapons.m4a1_silencer);
    if (m4 !== null && m4s !== null && Math.abs(m4 - m4s) >= 0.05) {
      const [best, worse, a, b] = m4s > m4 ? ["M4A1-S", "M4A4", m4s, m4] : ["M4A4", "M4A1-S", m4, m4s];
      tips.push({ key: "m4", text: t("{scope} triffst du mit der {best} {n} % deiner Schüsse, mit der {worse} nur {m} %. Kauf dir lieber die {best}.", { scope, best, n: Math.round(a * 100), worse, m: Math.round(b * 100) }) });
    }
  }
  if (openings >= 10 && h.openingDeaths / openings >= 0.6)
    tips.push({ key: "opening", text: t("{scope} hast du {n} von {all} Eröffnungsduellen verloren. Geh zum Rundenstart nicht allein als Erster rein, sondern mit Flash oder zu zweit.", { scope, n: h.openingDeaths, all: openings }) });
  if (h.deaths >= 30 && h.tradedDeaths / h.deaths < 0.2)
    tips.push({ key: "trade", text: t("{scope} wurden nur {n} % deiner Tode getradet. Bleib näher an deinem Team, damit ein Mitspieler sofort nachziehen kann.", { scope, n: share(h.tradedDeaths, h.deaths) }) });
  if (h.shots >= 300 && h.shotsMoving / h.shots >= 0.3)
    tips.push({ key: "moving", text: t("{scope} kamen {n} % deiner Schüsse aus der Bewegung. Vor dem Schuss kurz stoppen (Counter-Strafe), dann treffen Gewehre deutlich besser.", { scope, n: share(h.shotsMoving, h.shots) }) });
  if (h.hits >= 200 && h.headHits / h.hits < 0.15)
    tips.push({ key: "head", text: t("{scope} gingen nur {n} % deiner Treffer an den Kopf. Halte das Fadenkreuz auf Kopfhöhe an den Ecken, wo Gegner auftauchen.", { scope, n: share(h.headHits, h.hits) }) });
  if (weapons?.awp && weapons.awp[2] >= 40 && weapons.awp[3] / weapons.awp[2] < 0.3)
    tips.push({ key: "awp", text: t("{scope} trifft nur jeder {n}. AWP-Schuss. Lass den Gegner in dein Fadenkreuz laufen, statt hinterherzuflicken, und schieß erst, wenn das Visier ruhig ist.", { scope, n: Math.max(2, Math.round(weapons.awp[2] / Math.max(1, weapons.awp[3]))) }) });
  if (h.deaths >= 20 && h.unusedNades / h.deaths >= 0.6)
    tips.push({ key: "nades", text: t("{scope} hattest du beim Tod im Schnitt {n} ungenutzte Granaten dabei. Wirf sie, bevor du in einen Kampf gehst.", { scope, n: decimal(h.unusedNades / h.deaths) }) });
  if (h.rounds >= 60 && h.grenades / rounds < 0.8)
    tips.push({ key: "utility", text: t("{scope} hast du im Schnitt nur {n} Granaten pro Runde geworfen. Kauf in jeder Full-Buy-Runde Flash und Smoke und setz sie für dein Team ein.", { scope, n: decimal(h.grenades / rounds) }) });
  if (h.flashes >= 10 && h.teamFlashed > h.enemiesFlashed)
    tips.push({ key: "teamflash", text: t("{scope} haben deine Flashes öfter Mitspieler ({team}) als Gegner ({enemies}) geblendet. Sag sie vorher an und wirf sie so, dass dein Team nicht hineinschaut.", { scope, team: h.teamFlashed, enemies: h.enemiesFlashed }) });
  if (h.flashes >= 15 && h.selfFlashed / h.flashes >= 0.3)
    tips.push({ key: "selfflash", text: t("{scope} hast du dich {n}× mit deinen eigenen Flashes geblendet. Wirf sie über eine Kante oder dreh dich kurz weg, bevor sie zündet.", { scope, n: h.selfFlashed }) });
  if (h.rounds >= 40 && h.teamDamage / rounds >= 5)
    tips.push({ key: "teamdamage", text: t("{scope} hast du im Schnitt {n} Schaden pro Runde an Mitspielern gemacht. Achte auf deine Schusslinie und wirf Molotovs nicht in Positionen deines Teams.", { scope, n: Math.round(h.teamDamage / rounds) }) });
  if (h.roundsAfterLoss >= 20 && h.roundsAfterWin >= 20) {
    const afterLoss = h.killsAfterLoss / h.roundsAfterLoss;
    const afterWin = h.killsAfterWin / h.roundsAfterWin;
    if (afterWin >= 0.5 && afterLoss < afterWin * 0.7)
      tips.push({ key: "tilt", text: t("{scope} machst du nach verlorenen Runden weniger Kills ({loss} statt {win} pro Runde). Nach einer Niederlage kurz durchatmen und die nächste Runde ruhig angehen.", { scope, loss: decimal(afterLoss), win: decimal(afterWin) }) });
  }
  /* Lob zum Schluss. */
  if (h.clutchPlayed >= 8 && h.clutchWon / h.clutchPlayed >= 0.35)
    tips.push({ key: "clutch", text: t("{scope} hast du {n} von {all} Clutches gewonnen. Wenn du als Letzter übrig bist, bleib ruhig. Das kannst du.", { scope, n: h.clutchWon, all: h.clutchPlayed }) });
  if (openings >= 10 && h.openingKills / openings >= 0.6)
    tips.push({ key: "entry", text: t("{scope} hast du {n} von {all} Eröffnungsduellen gewonnen. Als Entry bist du stark, nimm die ersten Duelle mit Selbstvertrauen.", { scope, n: h.openingKills, all: openings }) });
  if (h.flashes >= 15 && h.flashAssists >= 8)
    tips.push({ key: "flashassist", text: t("{scope} haben deine Flashes {n} Kills vorbereitet. Gute Support-Arbeit, sag deine Flashes weiter an.", { scope, n: h.flashAssists }) });
  if (h.rounds >= 60 && h.damage / rounds >= 90)
    tips.push({ key: "adr", text: t("{scope} machst du {n} Schaden pro Runde. Das ist stark, bleib bei deinem Spiel.", { scope, n: Math.round(h.damage / rounds) }) });
  if (h.multi3 >= 6)
    tips.push({ key: "multi", text: t("{scope} hattest du {n} Runden mit drei oder mehr Kills. Du kannst Runden allein drehen, such dir dafür aber gute Trades.", { scope, n: h.multi3 }) });
  if (weapons) {
    const best = Object.entries(weapons)
      .filter(([, w]) => w[0] >= 20 && w[1] / w[0] >= 0.55)
      .sort((a, b) => b[1][0] - a[1][0])[0];
    if (best)
      tips.push({ key: "weaponpraise", text: t("{scope} sind {n} % deiner Kills mit der {weapon} Headshots. Deine Zielhöhe passt.", { scope, n: share(best[1][1], best[1][0]), weapon: weaponLabel(best[0]) }) });
  }
  return tips;
}

function halfIndex(round, half) {
  return round < half * 2 ? Math.floor(round / half) : 2 + Math.floor((round - half * 2) / OVERTIME_HALF);
}

export function createGameTips({
  now = () => Date.now(),
  radarPath = () => "",
  enabled = (id) => !DEFAULT_OFF.has(id),
  insights = () => null,
  /* Persönlichkeit: Einstieg vor dem Tipp je nach Modus; Standard lässt den Text unverändert. */
  flavor = (_category, text) => text,
  /* Häufigste Pro-Lineups einer Karte und Seite ("t"/"ct"), häufigste zuerst (lineup-practice.mjs). */
  lineups = () => [],
  /* Granaten-Pakete (grenade-packs.mjs): fertige Karten einer Seite, Vorbereiten beim Kartenwechsel, Größe eines noch nicht geladenen Pakets. */
  grenades = { cards: () => [], prepare: () => {}, offer: () => 0 },
  /* Sekunden, die das Bild der Standard-Smoke nach Rundenstart stehen bleibt (eine Zahl aus GRENADE_HOLDS). */
  grenadeHold = () => GRENADE_HOLD_DEFAULT,
  /* Sprache der Tipps (speech.mjs); Standard Deutsch. */
  speech = germanSpeech,
} = {}) {
  let tipId = 0;
  let current = null;
  const history = [];
  let queue = [];
  let lastShown = 0;
  let gap = MIN_GAP;
  let lastSeen = 0;
  let sessionStart = 0;
  let longSessionShown = false;
  let match = null;
  let last = null;
  let quiet = false;
  /* Stehende Live-Anzeige (z. B. Bomben-Vorschau): wird aktualisiert, löst keinen neuen Tipp aus. */
  let live = null;
  /* Zuletzt gezeigtes Smoke-Bild dieser Runde: { id, round, live } (live = Zeitpunkt des Rundenstarts, vorher 0). */
  let photo = null;
  /* Karten, für die der Hinweis auf das Granaten-Paket in dieser Sitzung schon zu sehen war. */
  const offered = new Set();

  function newMatch(map) {
    return {
      name: map.name,
      mode: map.mode,
      ownSeen: false,
      lastOwn: null,
      lowHpSince: 0,
      deadThisRound: false,
      deathTipCount: 0,
      utilityDeaths: 0,
      awpDeaths: 0,
      earlyReloads: 0,
      lastReload: "",
      fullFlashes: 0,
      burns: 0,
      noKillDeaths: 0,
      kills: 0,
      headshots: 0,
      damage: 0,
      rounds: 0,
      sprayShown: new Set(),
      liveSince: 0,
      earlyDeaths: 0,
      mapShown: new Set(),
      briefed: 0,
      freezeSince: 0,
      buyChecked: -1,
      mvps: 0,
      streakShown: "",
      endShown: new Set(),
      mapTip: 0,
      lineupTip: 0,
      grenadeTip: { t: 0, ct: 0 },
      mapLater: false,
      started: false,
      economy: "",
      flags: new Set(),
    };
  }

  const allowed = (category) => enabled(FEATURE_OF[category] || category) !== false;

  function push(text, { priority = 1, category = "info", round = 0, visual = null, offer = "" } = {}) {
    if (!text || !allowed(category)) return;
    queue.push({ text, priority, category, round, visual, offer, queuedAt: now() });
  }

  function publish(entry) {
    if (entry.offer) offered.add(entry.offer);
    /* Die Anleitung zu einer Smoke bleibt kurz: ohne Einstieg der Persönlichkeit. */
    current = { id: ++tipId, text: entry.category === "grenade" ? entry.text : flavor(entry.category, entry.text), category: entry.category, round: entry.round, at: now() };
    if (entry.visual) current.visual = entry.visual;
    if (entry.visual?.type === "photo") photo = { id: current.id, round: entry.round, live: 0 };
    /* Bilder brauchen länger zum Lesen als ein Satz. */
    gap = entry.visual ? VISUAL_GAP : MIN_GAP;
    history.unshift(current);
    history.length = Math.min(history.length, 12);
    lastShown = current.at;
  }

  function once(flag, text, options) {
    if (match.flags.has(flag)) return;
    match.flags.add(flag);
    push(text, options);
  }

  function economyTip(map, own, round, half) {
    const side = own.team;
    const money = number(own.state?.money);
    const kind = roundKind(round, half);
    const scores = { CT: number(map.team_ct?.score), T: number(map.team_t?.score) };
    const enemy = side === "CT" ? "T" : "CT";
    const winAt = half + 1;
    if (round < half * 2 && (scores[side] === half || scores[enemy] === half)) {
      const ours = scores[side] === half;
      const theirs = scores[enemy] === half;
      return {
        key: `match-point-${round}`,
        text:
          ours && theirs
            ? t("Beide Teams brauchen nur noch eine Runde. Alles ausgeben, Sparen bringt nichts mehr.")
            : ours
              ? t("Matchball für euch, noch eine Runde bis {n}. Volle Ausrüstung, aber nicht überhastet spielen.", { n: winAt })
              : t("Matchball für den Gegner. Alles ausgeben, Sparen bringt jetzt nichts mehr."),
      };
    }
    if (kind === "pistol")
      return {
        key: `pistol-${round}`,
        text:
          side === "CT"
            ? t("Pistolenrunde: Mit 800 $ wirkt Kevlar oder ein Defuse-Kit mit einer Granate oft mehr als eine bessere Pistole.")
            : t("Pistolenrunde: Kevlar (650 $) oder Flash und Smoke kaufen und gemeinsam mit dem Team pushen."),
      };
    if (kind === "overtime-start")
      return {
        key: `ot-${round}`,
        text: t("Verlängerung: Ihr startet mit {money}. Full Buy mit kompletter Utility, Sparen lohnt sich nicht.", { money: dollars(OVERTIME_MONEY) }),
      };
    if (kind === "last-of-half" && money >= 1000)
      return {
        key: `last-${round}`,
        text: t("Letzte Runde vor dem Seitenwechsel: Deine {money} verfallen danach. Gib alles aus.", { money: dollars(money) }),
      };
    const full = FULL_BUY[side] || FULL_BUY.T;
    const bonus = nextLossBonus(ownLosses(map, side));
    if (money >= full + 4000)
      return {
        key: "rich",
        text: t("Du hast {money}: Full Buy und danach genug übrig, um einem Mitspieler eine Waffe zu kaufen.", { money: dollars(money) }),
      };
    if (money >= full) return { key: "full", text: "" };
    if (money + bonus >= full)
      return {
        key: "eco",
        text: t("Eco empfohlen ({money}). Selbst bei einer Niederlage hast du nächste Runde mindestens {next} für einen Full Buy.", { money: dollars(money), next: dollars(money + bonus) }),
      };
    return {
      key: "tight",
      text: t("Knapp bei Kasse: {money}, Verlustbonus bei Niederlage {bonus}. Mit dem Team absprechen, ob ihr gemeinsam spart oder gemeinsam force-buyt.", { money: dollars(money), bonus: dollars(bonus) }),
    };
  }

  function buyCheck(own, round, half) {
    if (roundKind(round, half) === "pistol") return;
    const state = own.state || {};
    const money = number(state.money);
    const equipment = number(state.equip_value);
    if (equipment < 3000) return;
    const notes = [];
    if (!allowed("buy")) return;
    if (number(state.armor) === 0 && money >= 650)
      notes.push(t("Ohne Rüstung unterwegs, obwohl du {money} hast.", { money: dollars(money) }));
    else if (number(state.armor) < 70 && money >= 650)
      notes.push(t("Deine Weste hat nur noch {n}. Eine neue kostet 650 $ und lohnt sich.", { n: number(state.armor) }));
    else if (number(state.armor) > 0 && !state.helmet && money >= 350)
      notes.push(t("Kein Helm gekauft. Ohne Helm ist ein Kopftreffer mit dem Gewehr fast immer tödlich."));
    if (own.team === "CT" && !state.defusekit && money >= 400)
      notes.push(t("Kein Defuse-Kit (400 $). Mit Kit dauert das Entschärfen 5 statt 10 Sekunden."));
    if (money >= 5000)
      notes.push(t("Noch {money} übrig. Wirf einem Mitspieler eine Waffe, solange die Kaufzeit läuft.", { money: dollars(money) }));
    if (notes.length) publish({ text: notes.slice(0, 2).join(" "), category: "buy", round });
  }

  /** Radarkarte mit den wichtigsten Spots zu Beginn jeder Halbzeit (nur wenn das Radarbild lokal vorhanden ist). */
  function mapOverview(mapName, side, round) {
    const data = MAP_SPOTS[mapName];
    const key = `${side}-${round}`;
    if (match.mapShown.has(key)) return false;
    match.mapShown.add(key);
    const tipPool = MAP_TIPS[mapName]?.[side] || GENERIC_TIPS[side] || [];
    const extra = tipPool.length ? ` ${t(tipPool[match.mapTip++ % tipPool.length]).replace(/^[^:]+: /, "")}` : "";
    if (!data) {
      if (extra) push(extra.trim(), { priority: 2, category: "map", round });
      return true;
    }
    const hot = data[side] || [];
    const image = radarPath(mapName);
    // Ohne festgelegte Schwerpunkte nur die Callouts zeigen, nichts als „wichtig“ ausgeben.
    const intro = hot.length
      ? t("{map} als {side}: Die wichtigsten Spots sind {spots}.", { map: data.name, side, spots: list(hot) })
      : t("{map} als {side}: Auf der Karte stehen die Callouts.", { map: data.name, side });
    if (!hot.length && !image) {
      if (extra) push(extra.trim(), { priority: 2, category: "map", round });
      return true;
    }
    push(`${intro}${extra}`, {
      priority: 3,
      category: "map",
      round,
      visual: image
        ? {
            type: "map",
            map: mapName,
            image,
            side,
            spots: data.spots.filter((spot) => !spot.lower).map((spot) => ({ ...spot, hot: hot.includes(spot.label) })),
          }
        : null,
    });
    return true;
  }

  /**
   * Zwei häufige Pro-Lineups der Seite (Nutzerentscheid 20.12.2026): Granate, Ziel, Standort und Wurfart als Text, auf
   * der Karte als Strich vom Abwurf (Punkt) zur Landestelle (Ring) mit Nummer. Ohne Radarbild nur Text.
   */
  function lineupTip(mapName, side, round) {
    if (!allowed("lineup")) return false;
    const list = lineups(mapName, side === "CT" ? "ct" : "t") || [];
    if (!list.length) return false;
    const pick = [];
    for (let i = 0; i < Math.min(2, list.length); i++) pick.push(list[(match.lineupTip + i) % list.length]);
    match.lineupTip += pick.length;
    const spots = MAP_SPOTS[mapName];
    const lower = LOWER_BELOW[mapName];
    const point = (x, y) => (spots?.radar ? radarPoint(spots.radar, x, y) : null);
    const lines = [];
    const parts = pick.map((l, i) => {
      const upper = lower === undefined || l.from[2] >= lower;
      const from = upper ? point(l.from[0], l.from[1]) : null;
      const to = upper ? point(l.to[0], l.to[1]) : null;
      if (from && to) lines.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, n: String(i + 1) });
      const target = lineupPlace(spots, to), start = lineupPlace(spots, from);
      const grenade = l.kind === "molotov" ? (l.side === "ct" ? t("Brandgranate") : t("Molotov")) : t(LINEUP_WORD[l.kind]);
      const way = `${target ? ` ${t("auf {place}", { place: target })}` : ""}${start ? ` ${t("von {place}", { place: start })}` : ""}`;
      return t("{n}) {grenade}{way}: {technique} ({count}× von {players} Pros).", { n: i + 1, grenade, way, technique: techniqueText(l), count: l.count, players: l.players });
    });
    const image = lines.length ? radarPath(mapName) : "";
    push(t("Pro-Lineups als {side} auf {map}: {throws} Üben: Spiele › CS2 › Lineups üben.", { side, map: spots?.name || mapTitle(mapName), throws: parts.join(" ") }), {
      priority: 2,
      category: "lineup",
      round,
      visual: image ? { type: "map", map: mapName, image, side, lines } : null,
    });
    return true;
  }

  /**
   * Eine Standard-Smoke der Seite mit Bild (Nutzerwunsch 29.12.2026): Name, wo man steht, wohin man zielt, wie man wirft.
   * Der Reihe nach durch das Paket, je Match wieder von vorn, damit die wichtigsten Smokes zuerst kommen. Dazu der
   * Ausschnitt des Radars mit Standpunkt und Ziel; ohne Radarbild (oder auf einer unteren Etage) nur die Bilder.
   */
  function grenadeTip(mapName, side, round) {
    if (!allowed("grenade")) return false;
    const key = side === "CT" ? "ct" : "t";
    const cards = grenades.cards(mapName, key);
    if (!cards.length) {
      const bytes = offered.has(mapName) ? 0 : grenades.offer(mapName);
      if (bytes)
        push(t("Für {map} gibt es ein Granaten-Paket mit den Standard-Smokes ({size} MB). Laden: Spiele › CS2 › Granaten-Pakete.", { map: mapTitle(mapName), size: decimal(bytes / 1e6) }), { priority: 1, category: "grenade", round, offer: mapName });
      return false;
    }
    const card = cards[match.grenadeTip[key]++ % cards.length];
    const spots = MAP_SPOTS[mapName], lower = LOWER_BELOW[mapName];
    const upper = lower === undefined || card.from[2] >= lower;
    const from = spots?.radar && upper ? radarPoint(spots.radar, card.from[0], card.from[1]) : null;
    const to = spots?.radar && upper ? radarPoint(spots.radar, card.to[0], card.to[1]) : null;
    const radar = from && to ? radarPath(mapName) : "";
    push(t("{title}\nStehen: {stand}\nZielen: {aim}\nWurf: {technique}", { title: card.title, stand: card.stand, aim: card.aim, technique: card.technique }), {
      priority: 4,
      category: "grenade",
      round,
      visual: { type: "photo", map: mapName, side, image: card.image, target: card.target, ...(radar ? { radar, line: { x1: from.x, y1: from.y, x2: to.x, y2: to.y } } : {}) },
    });
    return true;
  }

  /** Tipps aus den auf TecMon ausgewerteten Matches (vom Browser an den Companion übertragen). */
  function historyTips(mapName, side, round, steamId) {
    const data = insights(steamId);
    const stats = data?.maps?.[mapName];
    const spots = MAP_SPOTS[mapName];
    if (!stats || !stats.matches) return;
    const name = mapTitle(mapName);
    const recent = stats.matches === 1 ? t("In deinen letzten {n} Match auf {map}", { n: 1, map: name }) : t("In deinen letzten {n} Matches auf {map}", { n: stats.matches, map: name });
    const sideKey = side === "CT" ? 1 : 0;
    const deaths = (stats.deaths || []).filter((d) => d[2] === sideKey || d[2] === -1);
    if (spots?.radar && deaths.length >= 6) {
      const zones = new Map();
      const marks = [];
      for (const [x, y] of deaths) {
        const point = radarPoint(spots.radar, x, y);
        if (!point) continue;
        marks.push(point);
        const spot = nearestSpot(spots.spots, point);
        if (spot) zones.set(spot.label, (zones.get(spot.label) || 0) + 1);
      }
      const [label, count] = [...zones].sort((a, b) => b[1] - a[1])[0] || [];
      if (label && count >= 5 && count / deaths.length >= 0.2) {
        const share = Math.round((count / deaths.length) * 100);
        const other = ALTERNATIVES[mapName]?.[label];
        const advice =
          side === "T"
            ? other
              ? t("Probier mal eine andere Route, zum Beispiel {place}.", { place: t(other) })
              : t("Probier mal eine andere Route oder komm dort mit Flash und einem Mitspieler.")
            : t("Spiel dort mal einen anderen Winkel, wechsle nach einem Kill die Position oder lass dich zurückfallen.");
        const image = radarPath(mapName);
        push(`${t("{scope} bist du als {side} {n}× bei {place} gestorben ({share} % deiner Tode).", { scope: recent, side, n: count, place: label, share })} ${advice}`, {
          priority: 3,
          category: "history",
          round,
          visual: image
            ? {
                type: "map",
                map: mapName,
                image,
                side,
                marks: marks.slice(0, 300),
                spots: spots.spots.map((spot) => ({ ...spot, hot: spot.label === label })),
              }
            : null,
        });
        return;
      }
    }
    const rounds = number(stats[side === "CT" ? "ctRounds" : "tRounds"]);
    const won = number(stats[side === "CT" ? "ctWon" : "tWon"]);
    if (rounds >= 30) {
      const rate = Math.round((won / rounds) * 100);
      if (rate < 45)
        push(t("{scope} gewinnst du als {side} nur {n} % der Runden. Spiel diese Hälfte bewusst mit deinem Team und nimm dir keine Solo-Peeks.", { scope: recent, side, n: rate }), { priority: 2, category: "history", round });
      else if (rate >= 58)
        push(t("{scope} gewinnst du als {side} {n} % der Runden. Das ist deine starke Seite, spiel sie selbstbewusst.", { scope: recent, side, n: rate }), { priority: 1, category: "history", round });
    }
  }

  /**
   * Gewohnheiten aus den TecMon-Matches (insights-v2): je Seitenstart höchstens ein Tipp,
   * immer ein anderer. Reicht die Map nicht für eine Aussage, zählen alle Maps zusammen.
   */
  function habitTips(mapName, side, round, steamId, priority = 2) {
    const data = insights(steamId);
    if (!data?.maps) return false;
    const name = mapTitle(mapName);
    const here = data.maps[mapName];
    let habits = here?.habits;
    let weapons = here?.weapons || null;
    let scope = habits && habits.matches >= 3 ? t("In deinen letzten {n} Matches auf {map}", { n: habits.matches, map: name }) : "";
    if (!scope) {
      habits = sumHabits(Object.values(data.maps).map((m) => m.habits));
      if (!habits || habits.matches < 3) return false;
      weapons = sumWeapons(Object.values(data.maps).map((m) => m.weapons));
      scope = t("In deinen letzten {n} ausgewerteten Matches", { n: habits.matches });
    }
    const tip = habitAdvice(habits, scope, side, weapons).find((entry) => !match.flags.has(`habit-${entry.key}`));
    if (!tip) return false;
    match.flags.add(`habit-${tip.key}`);
    push(tip.text, { priority, category: "history", round });
    return true;
  }

  /** Eigene Trefferquote mit der gerade gekauften Waffe, falls genug Schüsse ausgewertet sind. */
  function weaponNote(mapName, steamId, weaponName) {
    const data = insights(steamId);
    const key = String(weaponName || "").replace(/^weapon_/, "");
    if (!data?.maps) return "";
    const here = data.maps[mapName]?.weapons?.[key];
    const all = sumWeapons(Object.values(data.maps).map((m) => m.weapons))?.[key];
    const [w, where] = here && here[2] >= 150 ? [here, t("auf dieser Map")] : all && all[2] >= 150 ? [all, t("in deinen Matches")] : [];
    if (!w) return "";
    const values = { where, n: share(w[3], w[2]), hs: share(w[1], w[0] || 1) };
    return ` ${w[0] >= 10 ? t("Deine Trefferquote damit {where}: {n} %, {hs} % deiner Kills damit sind Headshots.", values) : t("Deine Trefferquote damit {where}: {n} %.", values)}`;
  }


  /** Serien und Rundenenden aus round_wins: Momentum, Timeout, typische Niederlagen. */
  function teamTips(map, side, round, half) {
    const wins = map.round_wins;
    if (!wins || typeof wins !== "object") return;
    const results = Object.keys(wins)
      .map(Number)
      .filter((key) => Number.isFinite(key) && key >= 1 && key <= round)
      .sort((a, b) => a - b)
      .map((key) => {
        const value = String(wins[key]);
        const played = key - 1;
        const same = (halfIndex(played, half) - halfIndex(round, half)) % 2 === 0;
        const ownSide = same ? side : side === "CT" ? "T" : "CT";
        return { value, ownSide, won: value.startsWith(ownSide === "CT" ? "ct_" : "t_") };
      });
    if (!results.length) return;
    let streak = 0;
    const lastWon = results.at(-1).won;
    for (let i = results.length - 1; i >= 0 && results[i].won === lastWon; i--) streak++;
    const key = `${lastWon ? "w" : "l"}${streak}`;
    if (streak >= 4 && match.streakShown !== key && (streak === 4 || streak % 3 === 1)) {
      match.streakShown = key;
      const team = map[side === "CT" ? "team_ct" : "team_t"];
      const timeouts = number(team?.timeouts_remaining);
      push(
        lastWon
          ? t("{n} Runden in Folge gewonnen. Tempo halten, aber nicht übermütig werden: Der Gegner hat bald genug Geld für einen Full Buy.", { n: streak })
          : [
              t("Der Gegner hat {n} Runden in Folge geholt.", { n: streak }),
              timeouts > 0 ? t("Ein taktisches Timeout (noch {n} übrig) kann den Lauf brechen.", { n: timeouts }) : "",
              t("Kurz neu sortieren und als Team einen klaren Plan spielen."),
            ].filter(Boolean).join(" "),
        { priority: 3, category: "team", round },
      );
      return;
    }
    const lost = results.filter((r) => !r.won && r.ownSide === side);
    const count = (type) => lost.filter((r) => r.value.endsWith(type)).length;
    const checks =
      side === "CT"
        ? [["bomb", 3, t("Ihr verliert als CT oft nach dem Plant. Defuse-Kit kaufen, früher rotieren und den Retake gemeinsam mit Utility starten.")]]
        : [
            ["time", 2, t("Als T ist euch schon zweimal die Zeit ausgegangen. Früher entscheiden: spätestens bei 40 Sekunden auf einen Platz gehen.")],
            ["defuse", 2, t("Nach eurem Plant wurde schon zweimal entschärft. Post-Plant-Positionen mit Crossfire halten und eine Molotov für die Bombe aufheben.")],
          ];
    for (const [type, limit, text] of checks)
      if (count(type) >= limit && !match.endShown.has(`${side}-${type}`)) {
        match.endShown.add(`${side}-${type}`);
        push(text, { priority: 2, category: "team", round });
        return;
      }
  }

  function onDeath(previous, round) {
    match.deadThisRound = true;
    const nades = grenadesOf(previous);
    const health = number(previous.state?.health);
    const weapon = activeWeapon(previous)?.name;
    const roundKills = number(previous.state?.round_kills);
    if (weapon === "weapon_awp" && roundKills === 0) match.awpDeaths++;
    if (nades.length) {
      match.utilityDeaths++;
      if (match.utilityDeaths === 1 || match.utilityDeaths % 3 === 0) {
        const repeat = match.utilityDeaths > 1 ? ` ${t("Das ist schon das {n}. Mal in dieser Partie.", { n: match.utilityDeaths })}` : "";
        push(
          t("Du bist mit {grenades} gestorben, die du nicht geworfen hast. Utility früher einsetzen hilft dem Team auch nach deinem Tod.", { grenades: list(nades) }) + repeat,
          { priority: 3, category: "death", round },
        );
        return;
      }
    }
    if (health > 0 && health <= 30 && match.lowHpSince && now() - match.lowHpSince >= 4000) {
      push(
        t("Mit {n} HP gestorben. Mit wenig Leben lieber zurückfallen, auf Infos spielen und den Peek einem Mitspieler überlassen.", { n: health }),
        { priority: 2, category: "death", round },
      );
      return;
    }
    const alive = match.liveSince ? (now() - match.liveSince) / 1000 : 0;
    if (alive > 0 && alive <= 20) {
      match.earlyDeaths++;
      if (match.earlyDeaths === 1 || match.earlyDeaths % 3 === 0) {
        push(
          `${match.earlyDeaths > 1
            ? t("Früher Tod nach {n} Sekunden (schon {times}× in dieser Partie).", { n: Math.round(alive), times: match.earlyDeaths })
            : t("Früher Tod nach {n} Sekunden.", { n: Math.round(alive) })} ${t("Nicht als Erster ohne Flash peeken: Lass dir Infos geben oder geh mit einem Mitspieler, der dich traden kann.")}`,
          { priority: 2, category: "death", round },
        );
        return;
      }
    }
    if (match.awpDeaths === 2 && weapon === "weapon_awp")
      push(
        t("Zweimal mit der AWP ohne Kill gestorben, das kostet jedes Mal 4.750 $. Spiel sie passiver oder nimm diesmal ein Gewehr."),
        { priority: 2, category: "death", round },
      );
  }

  /** Sekunden aus phase_countdowns, wenn die Phase passt; sonst null. */
  function secondsLeft(countdown, ...phases) {
    if (!countdown || !phases.includes(countdown.phase)) return null;
    const left = Number(countdown.phase_ends_in);
    return Number.isFinite(left) && left >= 0 ? Math.ceil(left) : null;
  }

  /**
   * Live-Anzeige je Phase (stehende Sprechblase, kein Tipp). Nichts davon ist dauerhaft:
   * Kaufzeit nur in der Kaufzeit, Bombe nur nach dem Plant, Kill-Zähler nur wenige Sekunden
   * nach einem Kill, Magazin nur wenn fast leer, Rundenbilanz nur am Rundenende.
   * Billig gerechnet: nur Werte aus dem aktuellen GSI-Paket, ganze Sekunden.
   */
  function liveView({ own, roundPhase, mapPhase, bomb, countdown, round, dead }) {
    if (!match || !own || mapPhase !== "live") return null;
    const state = own.state || {};
    const health = number(state.health);
    const time = now();
    if (roundPhase === "freezetime" && health > 0 && allowed("buy-live")) {
      const left = secondsLeft(countdown, "freezetime");
      if (left === 0) return null;
      const armor = number(state.armor) > 0 ? (state.helmet ? t("Rüstung mit Helm") : t("Rüstung ohne Helm")) : t("keine Rüstung");
      const kit = own.team === "CT" ? ` · ${state.defusekit ? t("Kit dabei") : t("kein Kit")}` : "";
      return {
        kind: "buy",
        round,
        heading: left !== null ? t("Kaufzeit · noch {n} s", { n: left }) : t("Kaufzeit"),
        text: `${t("Geld {money} · Ausrüstung {value}", { money: dollars(state.money), value: dollars(state.equip_value) })}\n${armor}${kit}`,
      };
    }
    if (roundPhase === "live" && !dead) {
      if (bomb === "planted" && allowed("bomb-live")) {
        const view = bombView(own, countdown, round);
        if (view) return view;
      }
      if (allowed("round-live") && match.killFlashUntil > time) {
        return { kind: "kills", round, heading: t("Diese Runde"), text: roundLine(state) };
      }
      if (allowed("ammo-live")) {
        const weapon = activeWeapon(own);
        const clip = number(weapon?.ammo_clip);
        const max = number(weapon?.ammo_clip_max);
        if (weapon && weapon.state !== "reloading" && max >= 5 && clip > 0 && clip <= Math.max(2, Math.floor(max * 0.2)))
          return {
            kind: "ammo",
            round,
            heading: t("Magazin fast leer"),
            text: t("{n} von {max} Schuss. Nachladen, sobald du sicher stehst.", { n: clip, max }),
          };
      }
      return null;
    }
    /* map.round kann am Rundenende schon weitergezählt sein: die Werte der gerade gespielten Runde nehmen. */
    if (roundPhase === "over" && allowed("round-live") && match.roundStats?.last && time - match.roundStats.at < 20000) {
      const stats = match.roundStats;
      const extra = [
        stats.flashes ? t("{n}× voll geblendet", { n: stats.flashes }) : "",
        stats.burnMs >= 1000 ? t("{n} s im Feuer", { n: Math.round(stats.burnMs / 1000) }) : "",
        stats.smokedMs >= 1000 ? t("{n} s in Smoke", { n: Math.round(stats.smokedMs / 1000) }) : "",
      ].filter(Boolean);
      return {
        kind: "round",
        round,
        heading: t("Rundenbilanz"),
        text: roundLine(stats.last || state) + (extra.length ? `\n${extra.join(" · ")}` : ""),
      };
    }
    return null;
  }

  function roundLine(state) {
    const kills = number(state.round_kills);
    const hs = number(state.round_killhs);
    const damage = number(state.round_totaldmg);
    return t("{kills} {kills:Kill|Kills} · {hs} {hs:Kopfschuss|Kopfschüsse} · {damage} Schaden", { kills, hs, damage });
  }

  /**
   * Bombe nach dem Plant: Restzeit aus phase_countdowns („bomb“/„defuse“), Defuse-Check für CT
   * (5 s mit Kit, 10 s ohne) und die offizielle Schaden-Vorschau player_state.health_c4_preview
   * (HP, die dir die Explosion an deiner jetzigen Stelle lässt). Nur eigene Daten.
   */
  function bombView(own, countdown, round) {
    const state = own.state || {};
    const health = number(state.health);
    const lines = [];
    let lethal = false;
    const raw = state.health_c4_preview;
    if (raw !== undefined && raw !== null && raw !== "" && Number.isFinite(Number(raw))) {
      const left = Math.max(0, Math.min(health, Math.round(Number(raw))));
      lethal = left === 0;
      if (lethal) match.c4LethalRound = round;
      lines.push(lethal ? t("Hier würde dich die Explosion töten ({n} HP → 0).", { n: health }) : t("Nach der Explosion hättest du hier noch {n} von {all} HP.", { n: left, all: health }));
    }
    const bombLeft = secondsLeft(countdown, "bomb", "defuse");
    if (own.team === "CT" && bombLeft !== null && countdown.phase === "bomb") {
      const need = state.defusekit ? 5 : 10;
      lines.push(
        bombLeft > need
          ? (state.defusekit ? t("Defuse mit Kit (5 s) reicht noch.") : t("Defuse ohne Kit (10 s) reicht noch."))
          : state.defusekit
            ? t("Für den Defuse ist es zu spät. Waffe retten.")
            : t("Ohne Kit zu spät für den Defuse (10 s)."),
      );
    }
    if (!lines.length && bombLeft === null) return null;
    const heading =
      bombLeft === null
        ? lethal ? t("Bombe · tödlich") : t("Bombe · Vorschau")
        : countdown.phase === "defuse"
          ? t("Entschärfen · noch {n} s", { n: bombLeft })
          : t("Bombe · noch {n} s", { n: bombLeft });
    return { kind: "c4", round, lethal, heading, text: lines.join("\n") || t("Bombe liegt.") };
  }

  function onBombDeath(previous, round) {
    match.deadThisRound = true;
    match.bombDeaths = (match.bombDeaths || 0) + 1;
    if (match.bombDeaths !== 1 && match.bombDeaths % 3 !== 0) return;
    const warned = match.c4LethalRound === round ? t("Die Vorschau hatte die Stelle als tödlich angezeigt.") : "";
    const again = match.bombDeaths > 1 ? t("Das ist schon das {n}. Mal in dieser Partie.", { n: match.bombDeaths }) : "";
    const [what, advice] =
      previous.team === "T"
        ? [t("Die eigene Bombe hat dich erwischt."), t("Nach dem Plant mit Abstand zur Bombe spielen und vor der Explosion aus dem Radius gehen.")]
        : [t("Die Explosion hat dich erwischt."), t("Reicht die Zeit nicht für den Defuse, rechtzeitig aus dem Radius gehen und die Waffe retten.")];
    const text = [what, warned, advice, again].filter(Boolean).join(" ");
    push(text, { priority: 3, category: "bomb", round });
  }

  function trackOwn(own, previous, phase, round) {
    const state = own.state || {};
    const health = number(state.health);
    /* Werte je Runde für die Live-Anzeigen (Kill-Zähler, Rundenbilanz). */
    const time = now();
    if (!match.roundStats || (match.roundStats.round !== round && phase !== "over"))
      match.roundStats = { round, flashes: 0, burnMs: 0, smokedMs: 0, at: time, last: null };
    const stats = match.roundStats;
    const step = Math.min(2500, Math.max(0, time - stats.at));
    stats.at = time;
    if (phase === "live" && health > 0) {
      if (number(state.burning) > 0) stats.burnMs += step;
      if (number(state.smoked) > 0) stats.smokedMs += step;
      if (number(state.flashed) >= 200 && number(previous?.state?.flashed) < 200) stats.flashes++;
      if (number(state.round_kills) > number(stats.last?.round_kills)) match.killFlashUntil = time + 5000;
      stats.last = { round_kills: state.round_kills, round_killhs: state.round_killhs, round_totaldmg: state.round_totaldmg };
    }
    if (health > 0 && health <= 30) {
      if (!match.lowHpSince) match.lowHpSince = now();
    } else match.lowHpSince = 0;
    if (phase !== "live") return;
    const before = previous?.state || {};
    if (number(state.flashed) >= 200 && number(before.flashed) < 200) {
      match.fullFlashes++;
      if (match.fullFlashes === 4)
        push(
          t("Du warst diese Partie schon viermal voll geblendet. Bei einer Flash umdrehen oder hinter Deckung gehen."),
          { priority: 2, category: "habit", round },
        );
    }
    if (number(state.burning) > 0 && !(number(before.burning) > 0)) {
      match.burns++;
      if (match.burns === 4)
        push(
          t("Du hast schon mehrmals im Feuer gestanden. Molotov-Flächen sofort verlassen oder umgehen, das spart viel HP."),
          { priority: 2, category: "habit", round },
        );
    }
    const weapon = activeWeapon(own);
    const prior = previous && activeWeapon(previous);
    if (
      weapon?.state === "reloading" &&
      !(prior?.state === "reloading" && prior?.name === weapon.name) &&
      number(weapon.ammo_clip_max) >= 10
    ) {
      const clip = number(weapon.ammo_clip);
      const max = number(weapon.ammo_clip_max);
      if (clip / max >= 0.6) {
        match.earlyReloads++;
        match.lastReload = `${clip}/${max}`;
        if (match.earlyReloads % 3 === 0)
          push(
            t("Du hast schon {n}× mit fast vollem Magazin nachgeladen (zuletzt {last}). In der Nachladezeit bist du wehrlos. Lade erst nach, wenn du sicher stehst.", { n: match.earlyReloads, last: match.lastReload }),
            { priority: 2, category: "habit", round },
          );
      }
    }
  }

  function roundOver(round) {
    const own = match.lastOwn;
    if (!own) return;
    const state = own.state || {};
    match.rounds++;
    match.headshots += number(state.round_killhs);
    match.damage += number(state.round_totaldmg);
    const kills = number(state.round_kills);
    const damage = number(state.round_totaldmg);
    if (kills === 0 && damage >= 100)
      push(
        t("{n} Schaden, aber kein Kill. Setz nach, wenn ein Gegner angeschlagen ist, oder gib die Info sofort weiter (zum Beispiel „einer hat 20 HP“).", { n: damage }),
        { priority: 1, category: "habit", round },
      );
    const mvps = number(own.match_stats?.mvps);
    if (mvps > match.mvps && kills < 3) push(t("MVP dieser Runde. Stark gespielt!"), { priority: 0, category: "praise", round });
    match.mvps = mvps;
    if (kills >= 3)
      push(
        kills >= 5
          ? t("ACE! Alle fünf Gegner in einer Runde. Genau so weiter.")
          : number(state.round_killhs) >= 2
            ? t("Starke Runde: {n} Kills, davon {hs} Headshots. Merk dir, was hier funktioniert hat.", { n: kills, hs: number(state.round_killhs) })
            : t("Starke Runde: {n} Kills. Merk dir, was hier funktioniert hat.", { n: kills }),
        { priority: 1, category: "praise", round },
      );
    if (match.deadThisRound && kills === 0) {
      match.noKillDeaths++;
      if (match.noKillDeaths === 4)
        push(
          t("Vier Runden in Folge ohne Kill gestorben. Kurz durchatmen: etwas passiver spielen, bei einem Mitspieler bleiben und auf Trades achten."),
          { priority: 3, category: "mindset", round },
        );
    } else match.noKillDeaths = 0;
  }

  function summary(label) {
    const stats = match.lastOwn?.match_stats || {};
    const kills = number(stats.kills);
    const deaths = number(stats.deaths);
    const kd = deaths ? kills / deaths : kills;
    const hs = kills ? Math.round((match.headshots / kills) * 100) : 0;
    const adr = match.rounds && match.damage ? Math.round(match.damage / match.rounds) : 0;
    const values = { label, kills, deaths, kd: decimal(kd, 2), hs, adr };
    const text = adr
      ? t("{label}: {kills} Kills, {deaths} Tode (K/D {kd}), Headshot-Quote {hs} %, {adr} Schaden pro Runde.", values)
      : t("{label}: {kills} Kills, {deaths} Tode (K/D {kd}), Headshot-Quote {hs} %.", values);
    return { text, kd, hs, kills };
  }

  function training({ kd, hs, kills }) {
    if (kills >= 5 && hs < 35)
      return t("Training auf TecMon: Headshot- und Flick-Übungen im Aim-Trainer, Fadenkreuz auf Kopfhöhe halten.");
    if (match.earlyReloads >= 3) return t("Achte im nächsten Match auf deine Nachlade-Momente.");
    if (match.utilityDeaths >= 3) return t("Tipp für das nächste Match: Granaten früher einsetzen.");
    if (kd < 0.8) return t("Training auf TecMon: Tracking und Crosshair-Placement verbessern.");
    return t("Training auf TecMon: Im Recoil Lab die Spray-Kontrolle weiter schärfen.");
  }

  function flush(windowOpen, freezetime) {
    if (!windowOpen || !queue.length || now() - lastShown < gap) return;
    if (freezetime && match && match.briefed >= BRIEFING_LIMIT) return;
    queue.sort((a, b) => b.priority - a.priority || a.queuedAt - b.queuedAt);
    publish(queue.shift());
    if (freezetime && match) match.briefed++;
  }

  function ingest(payload) {
    const time = now();
    if (!sessionStart || time - lastSeen > SESSION_GAP) {
      sessionStart = time;
      longSessionShown = false;
    }
    lastSeen = time;
    const map = payload?.map;
    const provider = payload?.provider;
    const player = payload?.player;
    if (!map || typeof map !== "object" || !map.name) {
      match = null;
      last = null;
      quiet = false;
      live = null;
      photo = null;
      return;
    }
    const half = HALF[map.mode];
    const round = number(map.round);
    if (!match || match.name !== map.name || (last && round < last.round)) {
      match = newMatch(map);
      queue = [];
      if (allowed("grenade")) grenades.prepare(map.name);
    }
    const own =
      player && provider?.steamid && player.steamid === provider.steamid && player.team ? player : null;
    const roundPhase = payload.round?.phase || "";
    const mapPhase = map.phase || "";
    const previous = match.lastOwn;

    if (last && last.round !== round) {
      match.deadThisRound = false;
      match.lowHpSince = 0;
    }
    if (roundPhase === "live" && last?.roundPhase !== "live") match.liveSince = time;
    else if (roundPhase !== "live") match.liveSince = 0;
    const bomb = typeof payload.round?.bomb === "string" ? payload.round.bomb : "";
    if (own) {
      match.ownSeen = true;
      const health = number(own.state?.health);
      /* Explosion: die Runde ist dann schon „over“, darum zählt das nicht als normaler Tod. */
      if (
        bomb === "exploded" &&
        previous &&
        number(previous.state?.health) > 0 &&
        health === 0 &&
        last?.round === round &&
        !match.deadThisRound
      )
        onBombDeath(previous, round);
      if (
        roundPhase === "live" &&
        previous &&
        number(previous.state?.health) > 0 &&
        health === 0 &&
        last?.round === round &&
        !match.deadThisRound
      )
        onDeath(previous, round);
      trackOwn(own, previous, roundPhase, round);
      /* Nach dem Tod bleibt der letzte lebende Stand erhalten (Granaten, Rundenkills); nur die Matchwerte laufen weiter. */
      match.lastOwn =
        health > 0 || !previous
          ? own
          : { ...previous, match_stats: own.match_stats || previous.match_stats };
    } else if (
      match.ownSeen &&
      roundPhase === "live" &&
      previous &&
      number(previous.state?.health) > 0 &&
      last?.round === round &&
      !match.deadThisRound
    ) {
      onDeath(previous, round);
    }

    if (!match.ownSeen) {
      last = { round, roundPhase, mapPhase };
      return;
    }

    const lastOwn = match.lastOwn;
    const side = lastOwn?.team;
    if (mapPhase === "warmup")
      once(
        "warmup",
        t("Aufwärmphase: Nutze die Zeit für Spray-Kontrolle an der Wand und ein paar Headshot-Flicks. Viel Erfolg!"),
        { priority: 1, category: "warmup" },
      );

    if (half && mapPhase === "live" && own) {
      if (roundPhase === "freezetime" && last?.roundPhase !== "freezetime") {
        /* Rundenbeginn: das Briefing für diese Kaufzeit zusammenstellen. Alte Tipps verfallen. */
        queue = queue.filter((entry) => ["summary", "mindset"].includes(entry.category));
        match.briefed = 0;
        match.freezeSince = time;
        const tip = economyTip(map, own, round, half);
        const show = tip.text && (!["rich", "eco", "tight"].includes(tip.key) || tip.key !== match.economy);
        match.economy = tip.key;
        const kind = roundKind(round, half);
        const firstOfSide = kind === "pistol" || kind === "overtime-start" || !match.started;
        match.started = true;
        /* Die Standard-Smoke kommt zuerst; die Callout-Karte rückt dann in die nächste Kaufzeit, die dafür ohne Smoke bleibt. */
        const overviewNow = match.mapLater;
        const smoke = !overviewNow && grenadeTip(map.name, side, round);
        match.mapLater = firstOfSide && smoke && allowed("map");
        if (firstOfSide ? !smoke : overviewNow) mapOverview(map.name, side, round);
        if (firstOfSide) {
          historyTips(map.name, side, round, own.steamid);
          habitTips(map.name, side, round, own.steamid);
        }
        if (show) push(tip.text, { priority: 2, category: "economy", round });
        teamTips(map, side, round, half);
        /* Zwischendurch eine weitere Erinnerung aus deinen Matches, jede nur einmal pro Match. */
        if (!firstOfSide && round % 4 === 2) habitTips(map.name, side, round, own.steamid, 1);
        /* Jede dritte Kaufzeit zwei Pro-Lineups der Seite, nacheinander durch die Liste. */
        if (!firstOfSide && !smoke && round % 3 === 0) lineupTip(map.name, side, round);
        if (!firstOfSide && !show && round % 3 === 1) {
          const pool = MAP_TIPS[map.name]?.[side] || GENERIC_TIPS[side];
          if (pool?.length) push(t(pool[match.mapTip++ % pool.length]), { priority: 0, category: "map", round });
        }
      }
      if (roundPhase === "freezetime") {
        const primary = primaryWeapon(own);
        if (primary && sprayText(primary.name) && !match.sprayShown.has(primary.name)) {
          match.sprayShown.add(primary.name);
          push(sprayText(primary.name) + weaponNote(map.name, own.steamid, primary.name), {
            priority: 2,
            category: "weapon",
            round,
            visual: sprayVisual(primary.name),
          });
        }
        /* Kauf-Check kurz vor Ende der Kaufzeit, solange noch gekauft werden kann. */
        const countdown = payload.phase_countdowns;
        const endsIn = countdown?.phase === "freezetime" ? Number(countdown.phase_ends_in) : NaN;
        const late = Number.isFinite(endsIn) ? endsIn <= 5 : time - match.freezeSince >= 12000;
        if (late && match.buyChecked !== round) {
          match.buyChecked = round;
          buyCheck(own, round, half);
        }
      }
      /* Runde läuft: alles, was nicht zum eigenen Tod gehört, verfällt. */
      if (roundPhase === "live" && last?.roundPhase !== "live") {
        queue = queue.filter((entry) => entry.category === "summary" || entry.category === "death");
        /* Ein Kaufzeit-Tipp, den die Figur wegen Verzögerung noch nicht gezeigt hat, verfällt jetzt. */
        if (current && current.category !== "summary" && current.category !== "death") current.expired = true;
      }
    }
    if (roundPhase === "over" && last?.roundPhase === "live") roundOver(round);
    if (mapPhase === "intermission" && last?.mapPhase !== "intermission" && half)
      push(summary(t("Halbzeit")).text, { priority: 4, category: "summary", round });
    if (mapPhase === "gameover" && last?.mapPhase !== "gameover") {
      const result = summary(t("Match vorbei"));
      push(`${result.text} ${training(result)}`, { priority: 5, category: "summary", round });
    }
    if (!longSessionShown && time - sessionStart >= LONG_SESSION) {
      longSessionShown = true;
      push(t("Du spielst seit über zwei Stunden. Eine kurze Pause nach diesem Match hilft der Konzentration."), {
        priority: 1,
        category: "mindset",
        round,
      });
    }

    queue = queue.filter((entry) => round - entry.round <= 2 && time - entry.queuedAt < 5 * 60 * 1000);
    const dead = !own || number(own.state?.health) === 0;
    const windowOpen =
      ["warmup", "intermission", "gameover"].includes(mapPhase) ||
      roundPhase === "freezetime" ||
      roundPhase === "over" ||
      (roundPhase === "live" && dead);
    flush(windowOpen, roundPhase === "freezetime" && mapPhase === "live");
    quiet = mapPhase === "live" && roundPhase === "live" && !dead;
    /* Das Smoke-Bild gehört nur zu seiner Runde: Tod, Bombe gelegt und Rundenende beenden es sofort. */
    if (photo && (photo.round !== round || mapPhase !== "live" || !["freezetime", "live"].includes(roundPhase) || (roundPhase === "live" && (dead || bomb)))) photo = null;
    if (photo && roundPhase === "live" && !photo.live) photo.live = time;
    live = liveView({ own, roundPhase, mapPhase, bomb, countdown: payload.phase_countdowns, round, dead });
    last = { round, roundPhase, mapPhase };
  }

  /**
   * Wie lange das schon gezeigte Smoke-Bild noch stehen darf (ms): in der Kaufzeit die volle Dauer, ab Rundenstart der
   * Rest. Nur für ein Bild, das die Figur bereits zeigt; der Tipp selbst verfällt wie alle anderen beim Rundenstart.
   */
  function photoHold(time) {
    const hold = grenadeHold() * 1000;
    if (!photo || !hold || !allowed("grenade") || time - lastSeen >= 20000) return null;
    const ms = photo.live ? photo.live + hold - time : hold;
    return ms > 0 ? { id: photo.id, ms } : null;
  }

  function state() {
    const time = now();
    const own = match?.lastOwn;
    return {
      connected: !!lastSeen && time - lastSeen < 20000,
      lastSeen: lastSeen || null,
      map: match?.name || null,
      mode: match?.mode || null,
      side: own?.team || null,
      /* Runde läuft und du lebst: Sprechblase ausblenden. */
      quiet: quiet && !!lastSeen && time - lastSeen < 20000,
      live: live && !!lastSeen && time - lastSeen < 20000 ? { ...live } : null,
      tip: current && !current.expired ? { ...current, age: time - current.at } : null,
      photo: photoHold(time),
      history: history.map((entry) => ({ ...entry, age: time - entry.at })),
    };
  }

  return { ingest: (payload) => speech.run(() => ingest(payload)), state };
}
