/**
 * Edit-Stil für Highlight-Videos: Zeitlupe und Bildeffekte auf den Treffern, im harten Stil dazu knappere Szenen.
 *
 * Der Plan rechnet nur mit Zahlen (Dauer, Kill-Zeiten) und baut daraus feste FFmpeg-Filter. Kills werden nie
 * weggeschnitten; gekürzt wird nur Vor- und Nachlauf. Mit Musik (video-music.mjs) rücken die Kills zusätzlich auf Schläge.
 */
import { enemyChains, enemyWindows, placeIn } from "./enemy-view.mjs";
import { sceneMoments } from "./demo-moments.mjs";
import { LAYERS, SHOT_BEFORE, SHOT_AFTER, KILL_FREE, FIRE_FREE, peak } from "./video-layers.mjs";
import { TONES, toneChain } from "./video-tones.mjs";
import { cinemaChains, cinemaPieces, cinemaShots, cinemaVolume, insertCinema } from "./cinema-shots.mjs";
import { composeShort, gameEye, shortEnemies } from "./short-stage.mjs";
import { alignParts, beatClock, songSpans } from "./video-music.mjs";

export const EDIT_CAPABILITY = "video-edit-v1";
/** Weitere Stile (Nutzerwunsch 29.12.2026: „ein wenig mehr Auswahl“); ältere Companions kennen nur die ersten drei. */
export const EDIT_V2_CAPABILITY = "video-edit-v2";
/** Eigener Effekt-Modus (Nutzerwunsch 31.12.2026: „mehrere effekte … unseren eigenen effekt modus kreieren“). */
export const EDIT_V3_CAPABILITY = "video-edit-v3";
/** Zweite Hälfte der Bausteine ab `blockbuster`: Stimmung, Übergänge, Tiefe, geteilte Bilder (Nutzerwunsch 01.01.2027). */
export const EDIT_V4_CAPABILITY = "video-edit-v4";
export const EDIT_V5_CAPABILITY = "video-edit-v5";
export const EDIT_V6_CAPABILITY = "video-edit-v6";
/** Frühere Effekte wieder da, neu gerechnet (Nutzerwunsch 02.01.2027: „wir hatten früher noch andere, schau dass diese wieder reinkommen“). */
export const EDIT_V7_CAPABILITY = "video-edit-v7";
/** Regie: eigene Effekte je Szene (Nutzerwunsch 02.01.2027: „für jedes Ace vorgefertigte Effekte … nicht jeder Kill dann gleich“). */
export const EDIT_V8_CAPABILITY = "video-edit-v8";
/** Eigener Schnitt je Szene statt des Schnitts fürs ganze Video. */
export const EDIT_V9_CAPABILITY = "video-edit-v9";

/**
 * Stile und Zeitlupen-Stufen; nur anhängen, die Webseite kennt dieselben Kennungen.
 * `looks` färbt nur die Zeitlupe, `grade` die ganze Szene. `colour`: Farbe nur nach Treffern. `split`: Farbversatz am
 * Schnitt. `tunnel`: dunkler Rand um die Bildmitte nach Treffern. `rush`: Tempo zwischen zwei Zeitlupen einer Szene.
 * `run`: Grundtempo der ganzen Szene; jeder Kill läuft trotzdem normal oder in Zeitlupe. `depth`: Faktor auf das Zeitlupentempo. `trick`: eigener Schnitt auf den Kills
 * (`replay` zurückspulen und noch einmal zeigen, `freeze` Standbild, `stutter` Treffer dreimal). `inset`: zweites Bild aus
 * der Bildmitte (`lens` Lupe, `split` drei Bildstreifen).
 *
 * Auf dem Schuss liegt nichts (Nutzer 31.12.2026: „die ziehen es etwas ins lächerliche“): kein Blitz, kein Wackeln, kein
 * Farbversatz, nichts Gemaltes. Mündungsfeuer und Treffer kommen allein aus CS2. `flash` und `split` gelten nur am Szenenschnitt.
 */
export const EDIT_STYLES = Object.freeze({
  clean: { punch: 0.035, flash: 0.1, bars: false, push: 0, looks: [], vignette: false, blur: false, tight: false },
  cinema: { punch: 0.05, flash: 0.22, bars: true, push: 0.07, looks: ["teal"], vignette: true, blur: false, tight: false },
  hard: { punch: 0.045, flash: 0.2, bars: true, push: 0.1, looks: ["teal"], vignette: true, blur: true, tight: true },
  // Ab hier video-edit-v2.
  quick: { punch: 0.05, flash: 0.12, bars: false, push: 0, looks: [], vignette: false, blur: true, tight: true },
  neon: { punch: 0.045, flash: 0.16, bars: false, push: 0.07, looks: ["pink", "cyan"], vignette: true, blur: false, tight: false, grade: "neon", split: 7 },
  mono: { punch: 0.05, flash: 0.2, bars: true, push: 0.07, looks: [], vignette: true, blur: false, tight: false, grade: "mono", colour: true },
  retro: { punch: 0.03, flash: 0, bars: false, push: 0.05, looks: [], vignette: true, blur: false, tight: false, grade: "retro", split: 5 },
  gold: { punch: 0.045, flash: 0.16, bars: true, push: 0.07, looks: ["amber"], vignette: true, blur: false, tight: false, grade: "gold" },
  focus: { punch: 0.045, flash: 0.08, bars: false, push: 0.2, looks: [], vignette: false, blur: false, tight: false, grade: "crisp", tunnel: true },
  // Eigener Schnitt statt nur anderer Farben (Nutzerwunsch 29.12.2026: „die unterschiedliche Sachen machen“).
  tempo: { punch: 0.045, flash: 0.1, bars: false, push: 0.06, looks: [], vignette: false, blur: true, tight: false, rush: 2.4, run: 2.4, calm: 0.45, depth: 0.8, streak: true },
  replay: { punch: 0.04, flash: 0.1, bars: false, push: 0.12, looks: [], vignette: false, blur: false, tight: false, trick: "replay" },
  comic: { punch: 0.05, flash: 0, bars: false, push: 0, looks: [], vignette: false, blur: false, tight: false, trick: "freeze", inset: "comic" },
  stutter: { punch: 0.02, flash: 0, bars: false, push: 0.05, looks: [], vignette: false, blur: false, tight: true, trick: "stutter" },
  lens: { punch: 0.02, flash: 0.08, bars: false, push: 0, looks: [], vignette: false, blur: false, tight: false, inset: "lens" },
  split: { punch: 0.05, flash: 0.12, bars: false, push: 0, looks: [], vignette: false, blur: false, tight: false, inset: "split" },
});
/** Kennung des eigenen Effekt-Modus; steht nicht in `EDIT_STYLES`, weil er sich aus `EDIT_FX` zusammensetzt. */
export const MIX_STYLE = "mix";
/**
 * Bausteine des eigenen Modus, in fester Reihenfolge; nur anhängen, die Webseite kennt dieselben Kennungen. Aus einer Gruppe
 * (`one`) gilt höchstens einer, weil sich zwei Farblooks oder zwei Schnitte auf demselben Treffer gegenseitig aufheben.
 */
export const EDIT_FX = Object.freeze({
  teal: { one: "colour", looks: ["teal"] },
  neon: { one: "colour", looks: ["pink", "cyan"], grade: "neon" },
  mono: { one: "colour", grade: "mono", colour: true },
  retro: { one: "colour", grade: "retro" },
  gold: { one: "colour", looks: ["amber"], grade: "gold" },
  crisp: { one: "colour", grade: "crisp" },
  film: { one: "colour", grade: "film" },
  red: { one: "colour", grade: "red" },
  replay: { one: "moment", trick: "replay" },
  comic: { one: "moment", trick: "freeze", inset: "comic" },
  stutter: { one: "moment", trick: "stutter" },
  poster: { one: "moment", trick: "freeze", hold: { after: 0.55, length: 0.8 }, duo: true },
  lens: { one: "window", inset: "lens" },
  split: { one: "window", inset: "split" },
  push: { punch: 0.045, push: 0.12 },
  bars: { bars: true },
  dark: { vignette: true },
  tunnel: { tunnel: true },
  tempo: { rush: 2.4, run: 2.4, calm: 0.45, depth: 0.8, streak: true },
  tight: { tight: true },
  wipe: { blur: true },
  flash: { flash: 0.2 },
  shift: { split: 7 },
  // Ideen der früheren Kinoeffekte, so umgebaut, dass auf dem Schuss nichts liegt (Nutzerwunsch 31.12.2026: „welche der alten effekte wir nutzen können“).
  glow: { inset: "glow" },
  soft: { inset: "soft" },
  drain: { drain: true },
  tilt: { tilt: 0.075 },
  whip: { whip: 0.17 },
  long: { stretch: 1.7 },
  // Ab hier `video-edit-v4`; die Bilder dazu stehen in `video-layers.mjs`.
  blockbuster: { one: "colour", layer: "blockbuster" },
  midnight: { one: "colour", layer: "midnight" },
  noir: { one: "colour", layer: "noir" },
  steel: { one: "colour", layer: "steel" },
  cyber: { one: "colour", layer: "cyber" },
  dusk: { one: "colour", layer: "dusk" },
  celluloid: { one: "colour", layer: "celluloid" },
  bleach: { one: "colour", layer: "bleach" },
  cctv: { one: "colour", layer: "cctv" },
  twotone: { one: "colour", layer: "twotone" },
  fever: { one: "colour", layer: "fever" },
  spot: { one: "colour", layer: "spot" },
  club: { one: "colour", layer: "club" },
  photo: { one: "moment", trick: "freeze", hold: { after: 0.3, length: 1 }, layer: "photo" },
  mirror: { one: "window", layer: "mirror" },
  wall: { one: "window", layer: "wall" },
  slices: { one: "window", layer: "slices" },
  embers: { one: "mood", layer: "embers" },
  snow: { one: "mood", layer: "snow" },
  rain: { one: "mood", layer: "rain" },
  haze: { one: "mood", layer: "haze" },
  leak: { one: "mood", layer: "leak" },
  rays: { one: "mood", layer: "rays" },
  iris: { one: "cut", layer: "iris" },
  shade: { one: "cut", layer: "shade" },
  tube: { one: "cut", layer: "tube" },
  ink: { one: "cut", layer: "ink" },
  burn: { one: "cut", layer: "burn" },
  tiles: { one: "cut", layer: "tiles" },
  slip: { one: "cut", layer: "slip" },
  sketch: { one: "cut", layer: "sketch" },
  focuspull: { one: "cut", layer: "focuspull" },
  through: { one: "cut", layer: "through" },
  spin: { one: "cut", layer: "spin" },
  glitch: { one: "cut", layer: "glitch" },
  dip: { one: "cut", layer: "dip" },
  tease: { tease: true, layer: "tease" },
  inhale: { inhale: true },
  surge: { surge: true },
  ramp: { ramp: true },
  steps: { layer: "steps" },
  slide: { layer: "slide" },
  breathe: { layer: "breathe" },
  fisheye: { layer: "fisheye" },
  prism: { layer: "prism" },
  heart: { layer: "heart" },
  narrow: { layer: "narrow" },
  silence: { layer: "silence" },
  hall: { layer: "hall" },
  pencil: { layer: "pencil" },
  neonline: { layer: "neonline" },
  scan: { layer: "scan" },
  crt: { layer: "crt" },
  inkrim: { layer: "inkrim" },
  rack: { layer: "rack" },
  drop: { layer: "drop" },
  beatcut: { layer: "beatcut" },
  onbeat: { layer: "onbeat" },
  // Ab video-edit-v5. Pro Gruppe bleibt eine Bildidee aktiv.
  diopter: { one: "optics", layer: "diopter" },
  miniature: { one: "optics", layer: "miniature" },
  reedglass: { one: "optics", layer: "reedglass" },
  undertow: { one: "optics", layer: "undertow" },
  puddle: { one: "optics", layer: "puddle" },
  origami: { one: "optics", layer: "origami" },
  porthole: { one: "optics", layer: "porthole" },
  contact: { one: "optics", layer: "contact" },
  anvil: { one: "optics", layer: "anvil" },
  raindrop: { one: "optics", layer: "raindrop" },
  chronicle: { one: "memory", layer: "chronicle" },
  tide: { one: "memory", layer: "tide" },
  traces: { one: "memory", layer: "traces" },
  shadows: { one: "memory", layer: "shadows" },
  rings: { one: "memory", layer: "rings" },
  imprint: { one: "memory", layer: "imprint" },
  crescent: { one: "memory", layer: "crescent" },
  accordion: { one: "memory", layer: "accordion" },
  timedial: { one: "memory", layer: "timedial" },
  exposure: { one: "memory", layer: "exposure" },
  press: { one: "texture", layer: "press" },
  inlay: { one: "texture", layer: "inlay" },
  strata: { one: "texture", layer: "strata" },
  fibre: { one: "texture", layer: "fibre" },
  clay: { one: "texture", layer: "clay" },
  stencil: { one: "texture", layer: "stencil" },
  motes: { one: "texture", layer: "motes" },
  confetti: { one: "texture", layer: "confetti" },
  frost: { one: "texture", layer: "frost" },
  linen: { one: "texture", layer: "linen" },
  // Ab video-edit-v6: Soundeffekte und Schnitt im Takt, alles frei kombinierbar.
  impact: { layer: "impact" },
  braam: { layer: "braam" },
  riser: { layer: "riser" },
  subdrop: { layer: "subdrop" },
  suction: { layer: "suction" },
  whoosh: { layer: "whoosh" },
  clockwork: { layer: "clockwork" },
  retrigger: { layer: "retrigger" },
  pump: { layer: "pump" },
  rebound: { layer: "rebound" },
  barbeat: { layer: "barbeat" },
  multiply: { layer: "multiply" },
  vivid: { one: "colour", layer: "vivid" },
  reframe: { layer: "reframe" },
  burst: { layer: "burst" },
  // Ab video-edit-v7: frühere Effekte, neu gerechnet und mit Schutz rund um jeden Schuss.
  worlds: { one: "colour", layer: "worlds" },
  thaw: { one: "colour", layer: "thaw" },
  echo: { one: "window", layer: "echo" },
  panel: { one: "window", layer: "panel" },
  blinds: { one: "cut", layer: "blinds" },
  clock: { one: "cut", layer: "clock" },
  blocks: { one: "cut", layer: "blocks" },
  ghost: { one: "memory", layer: "ghost" },
  paint: { one: "texture", layer: "paint" },
  print: { one: "texture", layer: "print" },
  finder: { layer: "finder" },
});
/** Schnitt ohne Edit-Stil, etwa nur mit Musik: kein Effekt, keine Zeitlupe. Nie aus einem Auftrag wählbar. */
export const PLAIN_EDIT = Object.freeze({ style: "", slow: "off" });
const PLAIN = Object.freeze({ punch: 0, flash: 0, bars: false, push: 0, looks: [], vignette: false, blur: false, tight: false });
export const SLOW_LEVELS = Object.freeze(["off", "few", "some", "all"]);

/** Bekannte Bausteine ohne Dubletten in Katalogreihenfolge; je Gruppe gilt der zuerst genannte. */
function cleanFx(value) {
  const wanted = Array.isArray(value) ? value.slice(0, 200).filter((id) => typeof id === "string" && Object.hasOwn(EDIT_FX, id)) : [];
  const first = (id) => !EDIT_FX[id].one || wanted.find((other) => EDIT_FX[other].one === EDIT_FX[id].one) === id;
  return Object.keys(EDIT_FX).filter((id) => wanted.includes(id) && first(id));
}

/** So viele Wechsel kann ein Durchlauf höchstens haben. */
export const MAX_TURNS = 6;
/** Durchlauf (`video-edit-v6`): je Eintrag die Effekte, die in dieser Szene dazukommen. Leere und unbekannte Einträge fallen weg. */
const cleanTurns = (value) => (Array.isArray(value) ? value.slice(0, MAX_TURNS).map(cleanFx).filter((fx) => fx.length) : []);
/** Eigene Effekte einer Szene (`video-edit-v8`). Welche Art Kill das ist, entscheidet die Webseite, hier zählen nur bekannte Kennungen. */
export const cleanSceneFx = (value) => cleanFx(value);
/**
 * Eigener Schnitt einer Szene (`video-edit-v9`): Zeitlupe und Effekte ersetzen hier alles, was fürs ganze Video gilt. So bekommt jede
 * Map, jeder Abschnitt oder eine einzelne Szene ihr eigenes Thema. Ohne Effekte läuft die Szene im normalen Schnitt.
 */
export const cleanSceneEdit = (value) => value && typeof value === "object" && !Array.isArray(value)
  ? { style: MIX_STYLE, slow: SLOW_LEVELS.includes(value.slow) ? value.slow : "off", fx: cleanFx(value.fx) } : null;
/** Der Schnitt samt den eigenen Effekten der Szenen. Einzelne Effekte (`fx`) gelten nur im Effekt-Modus, eigene Schnitte (`edit`) immer. */
export function jobEdit(job) {
  const edit = job.branding?.edit ?? null;
  const cuts = job.sequences.some((s) => s.edit) && { cuts: job.sequences.map((s) => s.edit ?? null) };
  const own = edit?.style === MIX_STYLE && job.sequences.some((s) => s.fx?.length) && { own: job.sequences.map((s) => s.fx ?? []) };
  return cuts || own ? { ...(edit ?? PLAIN_EDIT), ...own, ...cuts } : edit;
}
/** Derselbe Schnitt ohne Zeitlupe, auch in den Szenen mit eigenem Schnitt; `null`, wenn er keine hat. */
export function withoutSlow(edit) {
  if (edit.slow === "off" && !edit.cuts?.some((cut) => cut && cut.slow !== "off")) return null;
  return { ...edit, slow: "off", ...(edit.cuts ? { cuts: edit.cuts.map((cut) => cut && { ...cut, slow: "off" }) } : {}) };
}
/**
 * Der Schnitt einer Szene: Hat sie einen eigenen, gilt nur der. Sonst zählen zuerst ihre eigenen Effekte, dann der Durchlauf, dann die Grundmischung. Der Durchlauf wechselt von
 * Szene zu Szene und fängt danach von vorn an. Haben zwei davon eine Farbe oder ein Zusatzbild, gewinnt der frühere.
 */
export function sceneEdit(edit, scene) {
  const { turns, own, cuts, ...base } = edit;
  if (scene === undefined) return base;
  if (cuts?.[scene]) return cuts[scene];
  const turn = turns?.length ? turns[scene % turns.length] : [];
  return turn.length || own?.[scene]?.length ? { ...base, fx: cleanFx([...(own?.[scene] ?? []), ...turn, ...base.fx]) } : base;
}

/** Aus dem Auftrag nur bekannte Kennungen; alles andere heißt „ohne Edit-Stil“. */
export function cleanEdit(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const slow = SLOW_LEVELS.includes(value.slow) ? value.slow : "off";
  if (value.style === MIX_STYLE) {
    const fx = cleanFx(value.fx), turns = cleanTurns(value.turns);
    return fx.length || turns.length || slow !== "off" ? { style: MIX_STYLE, slow, fx, ...(turns.length ? { turns } : {}) } : null;
  }
  return Object.hasOwn(EDIT_STYLES, value.style) ? { style: value.style, slow } : null;
}

/** Werte eines Schnitts: fertiger Stil oder die zusammengelegten Bausteine des eigenen Modus. */
function styleOf(edit) {
  if (edit.style !== MIX_STYLE) return EDIT_STYLES[edit.style] ?? null;
  const parts = cleanFx(edit.fx).map((id) => EDIT_FX[id]);
  return { ...PLAIN, ...Object.assign({}, ...parts), inset: Object.keys(INSETS).filter((kind) => parts.some((p) => p.inset === kind)), layers: Object.keys(LAYERS).filter((kind) => parts.some((p) => p.layer === kind)) };
}
const hasInset = (style, name) => [style?.inset ?? []].flat().includes(name);

/** Folgen Kills eines Spielers so dicht (Sekunden) aufeinander, sind sie eine Serie. */
const SERIES = 5;
/** So weit können zwei Kills derselben Runde höchstens auseinanderliegen (Rundenzeit plus Bombe). */
const ROUND = 160;

/**
 * Wo Zeitlupe hingehört (Nutzerwunsch 29.12.2026: „nur am Ende der Szene … oder wenn mehrere Kills nacheinander kommen“).
 * Der Demo-Manager legt für fast jeden Kill eine eigene Szene an, deshalb zählt der ganze Spielzug: `finale` ist der letzte
 * von mehreren Kills einer Runde und der letzte Kill im Video, `series` der letzte Kill einer schnellen Serie.
 */
function highlights(job) {
  const all = job.sequences.flatMap((s, scene) => (s.kills || []).map(([tick, count], i) => ({ steamId: s.steamId, demo: s.demo, tick, count, key: `${scene}:${i}` })));
  const finale = new Set(all.length ? [all.at(-1).key] : []);
  const series = new Set();
  // Ticks verschiedener Demos haben nichts miteinander zu tun.
  const player = (k) => `${k.demo ?? 0}:${k.steamId}`;
  for (const who of new Set(all.map(player))) {
    const own = all.filter((k) => player(k) === who).sort((a, b) => a.tick - b.tick);
    const gap = (a, b) => (b.tick - a.tick) / job.tickRate;
    const sameRound = (a, b) => Boolean(a && b) && b.count > a.count && gap(a, b) <= ROUND;
    const quick = (a, b) => sameRound(a, b) && gap(a, b) <= SERIES;
    own.forEach((k, i) => {
      if (sameRound(own[i - 1], k) && !sameRound(k, own[i + 1])) finale.add(k.key);
      if (quick(own[i - 1], k) && !quick(k, own[i + 1])) series.add(k.key);
    });
  }
  return { finale, series };
}

/**
 * Kills je Szene in Sekunden ab Szenenbeginn. Der Vorlauf bleibt ganz, wenn vor dem ersten Kill eine eigene Kamera
 * läuft (Spieler-Intro, Kamerafahrt) oder die Szene eine Deathcam ist.
 */
export function editScenes(job) {
  const { finale, series } = highlights(job);
  const moments = sceneMoments(job);
  return job.sequences.map((s, scene) => ({
    ...(s.fire?.length ? { fire: s.fire.map((t) => (t - s.startTick) / job.tickRate) } : {}),
    kills: (s.kills || []).map(([tick, count], i) => ({
      t: (tick - s.startTick) / job.tickRate, count, series: series.has(`${scene}:${i}`), finale: finale.has(`${scene}:${i}`), ...moments[scene].kills[i],
    })),
    // Aus der Demo: seit wann der Spieler allein ist und wie viel Leben er noch hat.
    ...(moments[scene].alone ? { alone: moments[scene].alone } : {}),
    ...(moments[scene].hp ? { hp: moments[scene].hp } : {}),
    // Beginn jeder Außenkamera: dort steht in der Bildmitte der Spieler selbst, nicht mehr der Gegner.
    outside: (s.cuts || []).filter((c) => c.kind !== "player").map((c) => (c.tick - s.startTick) / job.tickRate),
    keepHead: Boolean(s.deathcam) || (s.cuts || []).some((c) => c.kind !== "player" && c.tick < (s.kills?.[0]?.[0] ?? Infinity)),
  }));
}

/** Zeitlupe direkt ab dem Treffer: [Sekunden der Aufnahme, Tempo]. */
const SLOW = [[0.3, 0.34], [0.14, 0.55], [0.14, 0.8]];
const SLOW_FINAL = [[0.42, 0.32], [0.16, 0.5], [0.16, 0.8]];
/** Fallen zwei Kills so dicht (Sekunden), läuft eine Zeitlupe über beide (Nutzerwunsch 29.12.2026), höchstens über drei. */
const PAIR = 1.2;
const PAIR_MAX = 3;
/** Tempo zwischen zwei Zeitlupen derselben Szene, wenn der Stil nichts anderes sagt. */
const RUSH = 1.6;
const length = (steps) => steps.reduce((sum, [seconds]) => sum + seconds, 0);

/**
 * Zeitlupen einer Szene als Blöcke `{ start, end, kills, steps }`. `few` nur das Ende eines Spielzugs, `some` dazu schnelle
 * Kill-Serien, `all` jeder Kill mit genug Platz. Dicht aufeinanderfolgende Kills teilen sich einen Block. `weight` (Demo) dehnt
 * die Zeitlupe des besonderen Kills und strafft die übrigen; wo Zeitlupe läuft, ändert es nie.
 */
function slowBlocks(kills, duration, level, stretch = 1) {
  if (level === "off") return [];
  const near = (i) => i > 0 && kills[i].t - kills[i - 1].t <= PAIR;
  const picked = kills.map((k, i) => k.finale || (level !== "few" && (k.series || near(i) || (i + 1 < kills.length && near(i + 1)))) || level === "all");
  const groups = [];
  kills.forEach((_, i) => {
    if (!picked[i]) return;
    const open = groups.at(-1);
    if (open && open.at(-1) === i - 1 && near(i)) open.push(i);
    else groups.push([i]);
  });
  const blocks = [];
  for (const group of groups) {
    const own = group.slice(-PAIR_MAX);
    const last = own.at(-1);
    const steps = [];
    for (const i of own.slice(0, -1)) {
      // Zwischen den Treffern etwas flotter, sonst zieht sich die Pause.
      const gap = kills[i + 1].t - kills[i].t;
      steps.push([gap * 0.5, 0.32], [gap * 0.35, 0.36 + 0.4 * Math.min(1, gap / PAIR)], [gap * 0.15, 0.32]);
    }
    const tail = (kills[last].finale || kills[last].series ? SLOW_FINAL : SLOW).map(([seconds, speed]) => [seconds * stretch * (kills[last].weight ?? 1), speed]);
    // Bis zum nächsten Kill bleibt Luft, damit dieser wieder in normalem Tempo fällt.
    const room = (last === kills.length - 1 ? duration - 0.05 : kills[last + 1].t - 0.18) - kills[last].t;
    if (room < 0.35 && own.length < 2) continue;
    const scale = Math.min(1, Math.max(0, room) / length(tail));
    if (scale > 0) steps.push(...tail.map(([seconds, speed]) => [seconds * scale, speed]));
    blocks.push({ start: kills[own[0]].t, end: kills[own[0]].t + length(steps), last: kills[last].t, kills: own, steps });
  }
  return blocks;
}

/** So lange vor und nach einem Kill ohne Zeitlupe bleibt das normale Tempo. */
const CALM = 0.35;

/** Stück ohne Zeitlupe; `speed` > 1 spult Leerlauf vor, aber nie durch einen Kill, und bremst vor dem nächsten Treffer ab. `open`: danach kommt kein Treffer mehr. */
function between(from, to, speed, kills, { calm = CALM, open = false } = {}) {
  const out = [];
  let x = from;
  const add = (end, tempo, tag) => {
    if (end <= x + 1e-9) return;
    const before = out.at(-1);
    // Gleiches Tempo bleibt ein Stück; jede Naht wäre im Ton hörbar.
    if (before && before.speed === tempo && before.tag === tag) before.to = end;
    else out.push({ from: x, to: end, speed: tempo, tag });
    x = end;
  };
  const rush = (end) => {
    if (speed <= 1 || end - x < 0.5) return add(end, 1);
    const ramp = 1 + (speed - 1) / 2;
    add(x + 0.12, ramp, "rush");
    add(end - 0.14, speed, "rush");
    add(end, ramp, "rush");
  };
  for (const { t } of kills) {
    if (t <= from || t >= to) continue;
    rush(Math.max(x, t - calm));
    add(Math.min(to, t + calm), 1);
  }
  rush(open ? to : Math.max(x, to - calm));
  add(to, 1);
  return out;
}

/** So viel früher als die Zeitlupe kann der hörbare Schuss höchstens liegen (Sekunden im Video). */
const LEAD = 0.13;
/** Wiederholung („Rückspulen“): so viel nach dem Kill zeigen, so weit vor ihn zurück. */
const REPLAY = { after: 0.6, before: 0.4, least: 0.3 };
/** „Stakkato“: Länge eines Schlags in Sekunden und der Zoom je Schlag. Höchstens drei, wie bei den Blitzen. */
const BEAT = { length: 0.2, zoom: [0, 0.16, 0.34] };
/** Standbild kurz nach dem Schuss und seine Länge im Video. */
const HOLD = { after: 0.06, length: 0.45, gap: 0.6 };

/**
 * Kein Schuss wird gerafft: Schnelle und normale Stellen laufen rund um jeden Schuss im Originaltempo, auch die Musik biegt sie nicht.
 * Eine Zeitlupe bleibt dagegen ganz (Nutzer 01.01.2027: „warum sind es jetzt im thema so wenig effekte“): Der Kill selbst fällt in
 * normalem Tempo, alles danach darf langsam laufen. Benachbarte Bereiche werden zusammengefasst, damit der Ton einer Salve keine
 * zusätzlichen Schnittkanten bekommt.
 */
function keepFireSpeed(pieces, shots, kills) {
  const ranges = [];
  for (const t of [...shots].sort((a, b) => a - b)) {
    const [before, after] = kills.includes(t) ? KILL_FREE : FIRE_FREE;
    const prev = ranges.at(-1);
    if (prev && t - before - prev[1] < 0.18) prev[1] = Math.max(prev[1], t + after);
    else ranges.push([t - before, t + after]);
  }
  if (ranges.length > 32) ranges.splice(0, ranges.length, [ranges[0][0], ranges.at(-1)[1]]);
  const out = [];
  for (const p of pieces) {
    // Separate Zusatzaufnahmen, Standbilder, Rückläufe und Zeitlupen haben eigene Uhren.
    if (p.hold !== undefined || p.back || p.tag === "cine" || p.speed < 1) { out.push(p); continue; }
    let from = p.from;
    for (const [a, b] of ranges) {
      if (b <= from || a >= p.to) continue;
      if (a - from > 1e-6) out.push({ ...p, from, to: a });
      const start = Math.max(a, from), to = Math.min(b, p.to);
      const prev = out.at(-1);
      if (prev?.natural && Math.abs(prev.to - start) < 1e-6) prev.to = to;
      else out.push({ from: start, to, speed: 1, natural: true });
      from = to;
    }
    if (p.to - from > 1e-6) out.push({ ...p, from });
  }
  return out;
}

/** Abschnitte `{ from, to, speed }` in Spielreihenfolge des fertigen Videos; `back` läuft rückwärts, `hold` steht still. */
function schedule({ cinema = null, ...input }) {
  if (!cinema) return play(input);
  // Während einer Kinofahrt gibt sie das Tempo vor; Wiederholung, Stakkato und Standbild passen nicht dazu.
  const pieces = play({ ...input, style: { ...input.style, trick: undefined }, skip: cinema });
  return insertCinema(pieces, cinema, cinemaPieces(cinema, input.kills, input.fps));
}
function play({ from, to, kills: shots, level, style, duration, lead, fps, skip = null }) {
  // Zeitlupe und Standbild beginnen erst mit dem Treffer: Der Knall kurz davor (`onShots()`) bleibt in vollem Tempo und damit kräftig.
  const kills = shots.map((k) => ({ ...k, t: k.tick ?? k.t }));
  const blocks = slowBlocks(kills, duration, level, style.stretch).filter((b) => b.end > from && b.start < to && !(skip && b.start >= skip.from - 0.1 && b.start < skip.to));
  let out = [];
  let x = from;
  const slow = (block, at, end = block.end) => {
    let t = block.start;
    for (const [seconds, speed] of block.steps) {
      const a = Math.max(t, at), b = Math.min(t + seconds, end, to);
      if (b > a + 1e-9) out.push({ from: a, to: b, speed: Math.max(0.2, speed * (style.depth ?? 1)), tag: "slow" });
      t += seconds;
    }
  };
  // Ohne Zeitlupe wirken Wiederholung und Stakkato trotzdem, nur in normalem Tempo.
  const marks = blocks.length || !style.trick ? blocks : kills.filter((k) => k.finale || k.series).map((k) => ({ start: k.t, end: k.t, last: k.t, steps: [] }));
  marks.forEach((block, i) => {
    out.push(...between(x, block.start, i ? (style.rush ?? RUSH) : lead ? (style.run ?? 1) : 1, kills, style));
    x = Math.min(to, block.end);
    const after = Math.min(REPLAY.after, to - 0.05 - block.last);
    if (style.trick === "replay" && i === marks.length - 1 && after >= REPLAY.least) {
      const begin = Math.max(from, block.start - REPLAY.before);
      const turn = block.last + after;
      out.push({ from: block.start, to: turn, speed: 1 });
      out.push({ from: begin, to: turn, speed: 3.2, back: true, tag: "back" });
      if (block.start > begin) out.push({ from: begin, to: block.start, speed: 0.8, tag: "again" });
      slow(block, block.start);
      return;
    }
    if (style.trick === "stutter" && to - block.last > BEAT.length * 2) {
      slow(block, block.start, block.last);
      BEAT.zoom.slice(0, -1).forEach((zoom) => out.push({ from: block.last, to: block.last + BEAT.length, speed: 1, tag: "beat", zoom }));
      out.push({ from: block.last, to: block.last + BEAT.length, speed: 1, tag: "beat", zoom: BEAT.zoom.at(-1) });
      slow(block, block.last + BEAT.length);
      x = Math.max(x, block.last + BEAT.length);
      return;
    }
    slow(block, block.start);
  });
  // Ohne Zeitlupe bleibt vor dem ersten Kill eine eigene Kamera in normalem Tempo.
  if (!marks.length && !lead && kills.length) {
    out.push(...between(x, kills[0].t, 1, []));
    x = kills[0].t;
  }
  out.push(...between(x, to, kills.length ? (style.run ?? 1) : 1, kills, { ...style, open: true }));
  if (style.inhale) for (const k of marks.map((m) => kills.find((kill) => kill.t >= m.start - 1e-6))) out = k ? reshape(out, k.t - 0.95, k.t - 0.2, INHALE, "inhale") : out;
  // Anlauf: kurz vor dem Treffer wird es schnell, der Schuss selbst läuft normal, danach greift die Zeitlupe.
  if (style.ramp) for (const k of kills.filter((k, i) => i === 0 || k.t - kills[i - 1].t > 1.6)) {
    // Mit Angaben aus der Demo endet der Anlauf, sobald die Maus zum Gegner zieht: Der Flick selbst bleibt lesbar.
    const end = k.t - Math.max(0.17, Math.min(0.5, (k.flick ?? 0) + 0.04));
    out = reshape(out, end - 0.78, end, RAMP, "ramp");
  }
  if (style.surge && kills.length) {
    // Freie Strecken: nie durch einen Kill, nie in eine eigene Kamera vor dem ersten Kill.
    const stops = [lead ? from - 0.45 : kills[0].t, ...kills.map((k) => k.t), to + 0.45];
    stops.slice(1).forEach((stop, i) => (out = reshape(out, stops[i] + (i && i < stops.length ? 0.5 : 0.45), stop - 0.45, SURGE, "rush", 1)));
  }
  if (style.trick === "freeze") {
    const { after, length: still } = style.hold ?? HOLD;
    let before = -Infinity;
    for (const [i, { t, finale, series }] of kills.entries()) {
      const at = Math.round((t + after) * fps) / fps;
      if (t - before < HOLD.gap || at + 2 / fps >= to) continue;
      // Das Plakat kommt erst nach dem Schuss, nur am Ende eines Spielzugs und nie knapp vor dem nächsten Kill.
      if (style.hold && (!(finale || series) || kills[i + 1]?.t < at + 0.3)) continue;
      before = t;
      out = out.flatMap((p) =>
        at >= p.from && at < p.to
          ? [{ ...p, to: at }, { from: at, to: Math.min(p.to, at + 1 / fps), hold: still, tag: "hold" }, { ...p, from: at + 1 / fps }].filter((q) => q.to - q.from > 1e-9)
          : [p],
      );
    }
  }
  // Vorgriff: ein kurzer Blick auf den letzten Kill, endet vor dem Schuss. Danach beginnt die Szene von vorn.
  const last = kills.at(-1)?.t - 0.1;
  if (style.tease && lead && !skip && last - TEASE - from > 1.2) out.unshift({ from: last - TEASE, to: last, speed: 0.6, tag: "tease" });
  return out;
}

/** Vorgriff in Sekunden der Aufnahme. */
const TEASE = 0.55;
/** Luft anhalten: [Anteil, Tempo] vor dem Schuss; der Schuss selbst läuft normal. */
const INHALE = [[0.2, 0.75], [0.6, 0.42], [0.2, 0.7]];
/** Anlauf vor dem Treffer: kurz verhalten, dann durchziehen und rechtzeitig abfangen. */
const RAMP = [[0.2, 0.7], [0.15, 1.2], [0.4, 2.3], [0.15, 1.7], [0.1, 1.25]];
/** Tempowelle auf freien Strecken: anlaufen, durchziehen, abbremsen. */
const SURGE = [[0.14, 1.3], [0.18, 2], [0.36, 3], [0.18, 2], [0.14, 1.3]];
/** Ein Stück in normalem Tempo neu aufteilen. Bleibt ganz, wenn es kürzer als `least` ist oder etwas anderes dort läuft. */
function reshape(pieces, a, b, steps, tag, least = 0) {
  if (b - a < least) return pieces;
  const at = pieces.findIndex((p) => p.speed === 1 && !p.tag && p.hold === undefined && !p.back && p.from <= a + 1e-6 && p.to >= b - 1e-6);
  if (at < 0) return pieces;
  const host = pieces[at];
  let x = a;
  const inner = steps.map(([share, speed], i) => ({ from: x, to: (x = i === steps.length - 1 ? b : x + share * (b - a)), speed, tag }));
  return [...pieces.slice(0, at), { ...host, to: a }, ...inner, { ...host, from: b }, ...pieces.slice(at + 1)].filter((p) => p.to - p.from > 1e-9);
}

/** Knappe Stile („Hart“, „Schnell“): höchstens so viele Sekunden der Aufnahme vor dem ersten und nach dem letzten Kill. */
const HEAD = 2.6;
const TAIL = 2.4;

/**
 * Kompletter Plan. `parts` sind die fertigen Videoteile (`kind`, `duration`, `scene`), `scenes` liefert je Szene Kills in
 * Sekunden ab Szenenbeginn. Ergebnis je Teil: Abschnitte auf dem Bildraster und Treffer. `music` ist ein Titel mit Takt:
 * Kills liegen dann auf Akzenten oder Schlägen, Schnitte zwischen erster und letzter Szene auf Schlägen.
 */
/** Schlag ohne Musik: ruhig genug für Schnitte auf jedem Schlag. */
const QUIET_BEAT = 0.5;
/**
 * Takt je Szenenteil für Effekte, die auf der Musik liegen: `beat` Länge eines Schlags, `zero` der Drop in Sekunden ab
 * Teilbeginn (der erste Kill des Videos), `accents` die gemessenen Akzente des Titels. Ohne Musik zählt ein ruhiger Schlag ab dem
 * ersten Kill jeder Szene. `lead` ist der Teil mit dem ersten Kill: Vor ihm baut sich die Spannung auf.
 */
function rhythms(parts, clock) {
  let at = 0;
  const starts = parts.map((p) => { const t = at; at += p.duration; return t; });
  const lead = parts.findIndex((p) => p.hits.length);
  if (lead < 0) return;
  const drop = starts[lead] + parts[lead].hits[0].t;
  parts.forEach((part, i) => {
    if (i < lead || (!clock && !part.hits.length)) return;
    part.rhythm = {
      beat: clock?.beat ?? QUIET_BEAT,
      zero: clock ? drop - starts[i] : part.hits[0].t,
      accents: (clock?.accents ?? []).map((t) => drop + t - starts[i]).filter((t) => t >= 0 && t < part.duration),
      ...(i === lead ? { lead: true } : {}),
    };
  });
}

export function planEdit({ parts, scenes, fps, edit, music = null }) {
  const frame = (t) => Math.round(t * fps);
  const result = [];
  let at = 0;
  const drafts = parts.map((part) => {
    if (part.scene === undefined) return { pieces: [{ from: 0, to: part.duration, speed: 1 }], kills: [], scene: false };
    const scene = scenes[part.scene];
    const look = sceneEdit(edit, part.scene), style = styleOf(look) ?? PLAIN;
    const kills = scene.kills.filter(({ t }) => t >= 0 && t < part.duration);
    const fire = [...(scene.fire ?? []), ...kills.flatMap((k) => k.tick === undefined ? [k.t] : [k.t, k.tick])];
    const tight = style.tight && kills.length > 0;
    // Eine Kinofahrt bleibt immer ganz, auch wenn der Stil knapp schneidet.
    const cinema = scene.cinema && scene.cinema.from >= 0 && scene.cinema.to <= part.duration ? scene.cinema : null;
    const from = tight && !scene.keepHead ? Math.max(0, Math.min(kills[0].t - HEAD, cinema?.from ?? Infinity)) : 0;
    const to = tight ? Math.min(part.duration, Math.max(kills.at(-1).t + TAIL, cinema?.to ?? 0)) : part.duration;
    const draft = schedule({ cinema, from, to, kills, level: look.slow, style, duration: part.duration, lead: !scene.keepHead, fps });
    const marks = kills.flatMap((k) => k.tick === undefined ? [k.t] : [k.t, k.tick]);
    const pieces = scene.fire?.length ? keepFireSpeed(draft, fire, marks) : draft;
    return { pieces, fire, marks, kills, scene: true };
  });
  // Intro und Outro behalten ihr Tempo; alles dazwischen richtet sich gemeinsam nach der Musik, jeder Abschnitt nach seinem Titel.
  const songs = songSpans(parts, music);
  const fitted = [];
  let begin = parts.slice(0, songs[0]?.first ?? 0).reduce((sum, p) => sum + frame(p.duration), 0) / fps;
  for (const { track, first, end } of songs) {
    const fits = alignParts({ items: drafts.slice(first, end), start: begin, clock: beatClock(track, fps) });
    fits.forEach((fit, i) => { fitted[first + i] = fit; });
    begin = fits.at(-1).start + fits.at(-1).pieces.reduce((sum, p) => sum + (p.hold ?? (p.to - p.from) / p.speed), 0);
  }
  for (const [index, part] of parts.entries()) {
    const start = at / fps;
    const fit = fitted[index];
    const { kills } = drafts[index];
    const pieces = fit?.pieces ?? drafts[index].pieces;
    // Auf das Bildraster runden; Fehler dürfen sich nicht aufsummieren.
    let t = fit?.start ?? start;
    let last = at;
    let take = 0;
    const segments = [];
    for (const { from, to, speed, back = false, hold, tag, zoom, shot, natural } of pieces) {
      t += hold ?? (to - from) / speed;
      const end = Math.max(last, frame(t));
      const before = segments.at(-1);
      // Springt der Schnitt zurück oder läuft er rückwärts, beginnt ein neuer Durchgang durch die Aufnahme.
      const joined = before && !back && !before.back && Math.abs(from - before.to) < 0.5 / fps;
      if (end === last) {
        if (joined) before.to = to;
        continue;
      }
      if (before && !joined) take++;
      segments.push({ from: joined ? before.to : from, to, frames: end - last, take, back, hold: hold !== undefined, tag, zoom, ...(natural ? { natural: true } : {}), ...(shot === undefined ? {} : { shot }) });
      last = end;
    }
    /** Stelle der Aufnahme im fertigen Teil, in Sekunden; `null`, wenn der Durchgang sie nicht zeigt. */
    const place = (x, pass) => placeIn(segments, fps, x, pass);
    const outside = (part.scene !== undefined && scenes[part.scene].outside) || [];
    const { alone, hp } = (part.scene !== undefined && scenes[part.scene]) || {};
    /** Ab wann nach diesem Kill die Außenkamera zu sehen ist (Videozeit), sonst `null`. */
    const leaves = (kill, pass) => {
      const cut = outside.filter((x) => x >= kill).sort((a, b) => a - b)[0];
      return cut === undefined ? null : place(cut, pass);
    };
    // Zusammenhängende Abschnitte einer Art als Zeitfenster für die Effekte.
    const spans = [];
    let y = 0;
    for (const s of segments) {
      const open = spans.at(-1);
      if (s.tag && open?.tag === s.tag && open.take === s.take && Math.abs(open.end - y / fps) < 1e-9 && s.tag !== "beat") open.end = (y + s.frames) / fps;
      else if (s.tag) spans.push({ tag: s.tag, take: s.take, t: y / fps, end: (y + s.frames) / fps, zoom: s.zoom });
      y += s.frames;
    }
    const windows = (tag) => spans.filter((s) => s.tag === tag).map(({ t, end, zoom }) => ({ t, duration: end - t, ...(zoom === undefined ? {} : { zoom }) }));
    const slow = windows("slow");
    const passes = [...Array(take + 1).keys()];
    // Jeder Durchgang durch einen Kill ist ein Treffer; `echo` sind Wiederholungen desselben Kills.
    const shown = kills
      .flatMap((k) => passes.map((pass) => ({ t: place(k.t, pass), count: k.count, view: leaves(k.t, pass), pass, kill: k })).filter((h) => h.t !== null).map((h, i) => ({ ...h, echo: i > 0 })))
      .sort((a, b) => a.t - b.t);
    const strikes = shown.map((h, i) => {
      const span = slow.find((s) => h.t >= s.t - LEAD && h.t < s.t + s.duration);
      const end = span ? Math.min(span.t + span.duration, shown[i + 1]?.t ?? Infinity) : h.t;
      return { ...h, slow: end - h.t };
    });
    // Angaben aus der Demo gelten im Durchgang des ersten Treffers; Vorgriff und Wiederholung zeigen sie nicht.
    const main = strikes.find((h) => !h.echo)?.pass ?? 0;
    const open = segments.findIndex((s) => s.take === main);
    const begin = { from: segments[open]?.from ?? 0, t: segments.slice(0, open).reduce((sum, s) => sum + s.frames, 0) / fps };
    const spot = (x) => (x <= begin.from ? begin.t : place(x, main));
    const extras = ({ kill: { score, turn, aim }, pass }) => ({
      ...(score === undefined ? {} : { score }),
      ...(turn === undefined ? {} : { turn }),
      ...(aim ? { aim: aim.map((p) => ({ ...p, t: place(p.t, pass) })).filter((p) => p.t !== null) } : {}),
    });
    const lonely = alone && kills.length ? spot(alone.t) : null;
    const life = (hp ?? []).filter((mark, i, list) => !(list[i + 1]?.t <= begin.from)).map(({ t, value }) => ({ t: spot(t), value })).filter(({ t }) => t !== null);
    result.push({
      segments,
      protectedFrames: shotWindows(segments, drafts[index].fire ?? [], fps, drafts[index].marks),
      ...(drafts[index].fire?.length ? { sourceFire: drafts[index].fire } : {}),
      ...(lonely === null ? {} : { alone: { t: lonely, foes: alone.foes } }),
      ...(life.length ? { hp: life } : {}),
      duration: (last - at) / fps,
      frames: last - at,
      // Treffer in Sekunden ab Beginn dieses Teils im fertigen Video.
      hits: strikes.filter((h) => !h.echo).map(({ t, count, slow, view, ...h }) => ({ t, count, slow, ...(view === null ? {} : { view }), ...extras(h) })),
      echoes: strikes.filter((h) => h.echo).map(({ t, count, slow }) => ({ t, count, slow })),
      slows: slow, rushes: windows("rush"), backs: windows("back"), holds: windows("hold"), beats: windows("beat"), cines: windows("cine"), teases: windows("tease"),
    });
    at = last;
  }
  // Ohne Musik schlägt ein ruhiger Takt; mit mehreren Titeln zählt jeder Abschnitt ab seinem eigenen Drop.
  if (!songs.length) rhythms(result, null);
  songs.forEach(({ track }, i) => rhythms(result.slice(i ? songs[i].first : 0, songs[i + 1]?.first), beatClock(track, fps)));
  return { parts: result, fps, duration: at / fps, ...(music ? { onBeat: fitted.reduce((sum, f) => sum + f.on, 0), accents: fitted.reduce((sum, f) => sum + f.accents, 0) } : {}) };
}

const n = (value) => Number(value.toFixed(5)).toString();

/** Zeitstempel eines Teils: stückweise gerade Kennlinie von Aufnahme- zu Videozeit. */
function clock(segments, fps) {
  const base = segments[0].from;
  let out = 0;
  let expression = "";
  let close = "";
  segments.forEach((s, i) => {
    const slope = s.frames / fps / (s.to - s.from);
    const line = `${n(out / fps)}+(T-${n(s.from - base)})*${n(slope)}`;
    if (i === segments.length - 1) expression += line;
    else (expression += `if(lt(T,${n(s.to - base)}),${line},`), (close += ")");
    out += s.frames;
  });
  return `(${expression}${close})/TB`;
}

const LOOKS = {
  teal: "colorbalance=rs=-0.14:gs=0.03:bs=0.14:rh=0.1:bh=-0.08",
  red: "colorbalance=rs=0.2:gs=-0.06:bs=-0.06:rm=0.14:gm=-0.05:bm=-0.05",
  violet: "colorbalance=rs=0.08:gs=-0.1:bs=0.2:rm=0.06:gm=-0.06:bm=0.1",
  mono: "hue=s=0.12",
  pink: "colorbalance=rs=0.05:gs=-0.02:bs=0.04:rm=0.12:gm=-0.06:bm=0.06",
  cyan: "colorbalance=rs=-0.06:gs=0.03:bs=0.05:rm=-0.14:gm=0.08:bm=0.1",
  amber: "colorbalance=rs=0.07:bs=-0.04:rm=0.1:bm=-0.1",
};
/** Farben der ganzen Szene; `px` rechnet Pixelwerte aus 1080 Zeilen auf die Bildhöhe um. */
const GRADES = {
  neon: () => "colorbalance=rs=0.02:gs=-0.03:bs=0.08:rm=0.02:gm=-0.1:bm=0.2:rh=-0.03:gh=-0.04:bh=0.12,eq=saturation=1.3:contrast=1.08",
  mono: () => "eq=contrast=1.14:gamma=0.97",
  retro: (px) =>
    `curves=r='0/0.07 0.5/0.54 1/0.97':g='0/0.05 0.5/0.5 1/0.92':b='0/0.09 0.5/0.46 1/0.82',eq=saturation=0.85:gamma=1.12:contrast=1.05,` +
    `chromashift=cbh=${px(3)}:crh=${-px(3)},drawgrid=w=0:h=${px(6)}:t=${px(2)}:c=black@0.1,noise=alls=9:allf=t`,
  gold: () => "colorbalance=rs=0.05:bs=-0.04:rm=0.08:gm=0.01:bm=-0.09:rh=0.05:gh=0.02:bh=-0.08,eq=saturation=1.08:contrast=1.04",
  crisp: () => "unsharp=5:5:0.5:5:5:0,eq=contrast=1.05",
  // Kühle Schatten, warme Lichter, weicher Kontrast und feines Korn.
  film: () => "curves=r='0/0 0.25/0.15 0.5/0.47 0.75/0.79 1/0.98':g='0/0.01 0.15/0.165 0.25/0.25 0.5/0.51 0.75/0.76 1/0.95':b='0/0.03 0.08/0.14 0.2/0.23 0.5/0.45 0.75/0.65 1/0.84',eq=saturation=0.85,noise=c0s=7:c0f=t",
  // Nur kräftiges Rot behält seine Farbe.
  red: () => "lutyuv=u=128:v='128+(val-128)*clip((val-168)/14,0,1)',eq=contrast=1.14:brightness=-0.01",
};
/** Höchstens drei Blitze je Sekunde (Schutz bei Lichtempfindlichkeit). */
const FLASH_GAP = 0.36;

/** Zusammenhängende Zeitlupen eines Teils in Sekunden. */
const slowsOf = (part) => part.slows ?? (part.hits ?? []).filter((h) => h.slow).map((h) => ({ t: h.t, duration: h.slow }));

/**
 * Bildeffekte eines Szenenteils in Videozeit; nur feste Filter und Zahlen aus dem Plan. `short`: das Spielfenster eines
 * Shorts. Dort gibt es keine Kinobalken (sie nähmen dem schmalen Fenster nur Platz) und keine Lupe, denn darunter steht
 * schon die Nahaufnahme. `close` rechnet für diese: Fahrten zielen auf das Fadenkreuz auf der Höhe `close` (Anteil).
 */
export function editEffects({ part, style: edit, fps, width, height, index, short = false, close = 0, whole = false, eye = null }) {
  const style = styleOf(typeof edit === "string" ? { style: edit } : edit);
  if (!style) return { base: "", ground: null, filters: "", bars: null, inset: null };
  const hits = [...part.hits, ...(part.echoes ?? [])].sort((a, b) => a.t - b.t)
    .map((h) => (h.aim && eye ? { ...h, aim: h.aim.map((p) => ({ t: p.t, x: p.x * eye.gain, y: p.y * eye.gain + eye.y, size: p.size * eye.gain })) } : h));
  // Auch ein vorgezogener oder wiederholter Treffer braucht ein freies Bild.
  // Nur die betroffene Schnittkante auslassen. Exponentielle Ausläufer weich bis auf null fahren.
  // perspective wertet den Bildzähler aus, andere Filter die Zeit. Ein Bild Reserve an der Grenze.
  const pad = 1 / fps;
  const head = Math.min(0.45, (hits[0]?.t ?? Infinity) - SHOT_BEFORE - pad);
  const tail = Math.min(0.3, (part.duration ?? 0) - (hits.at(-1)?.t ?? -Infinity) - SHOT_AFTER - pad);
  const cuts = head >= 0.2 ? [0] : [];
  const fadeInCut = `clip((${n(head)}-t)/0.08,0,1)`;
  const fadeOutCut = `clip((t-${n((part.duration ?? 0) - tail)})/0.08,0,1)`;
  const slow = hits.filter((h) => h.slow);
  // Zusammenhängende Zeitlupen: über zwei schnelle Kills laufen Balken, Farbe und Fahrt am Stück durch.
  const slows = slowsOf(part);
  const inside = (list, value = "1") => list.map(({ t, duration }) => `if(gte(t,${n(t)})*lt(t,${n(t + duration)}),${value},0)`).join("+") || "0";
  const pulse = (t, amount, speed) => `if(gte(t,${n(t)}),${n(amount)}*exp(${n(-speed)}*(t-${n(t)}))*${fadeInCut},0)`;
  // Nach dem Schuss fährt die Kamera weich heran statt mit einem Ruck.
  const swell = (t, amount) => `if(gte(t,${n(t)}),${n(amount * 1.7)}*(1-exp(-6*(t-${n(t)})))*exp(-2*(t-${n(t)})),0)`;
  const sum = (list) => (list.length ? list.join("+") : "0");
  const px = (value) => Math.max(1, Math.round((value * height) / 1080));
  const context = { protectedFrames: part.protectedFrames, hits, alone: part.alone ?? null, hp: part.hp ?? [], slows, holds: part.holds ?? [], teases: part.teases ?? [], rhythm: part.rhythm ?? null, duration: part.duration ?? 0, width, height, fps, px, index, short, close, toned: Boolean(style.grade || style.looks.length || style.layers?.some((id) => EDIT_FX[id]?.one === "colour")) };
  // In der unteren Ansicht eines Shorts wirkt nur, was zum ganzen Bild gehört: Farbe, Stimmung, Fahrt und Übergang.
  const layers = (style.layers ?? []).filter((id) => !close || LAYERS[id].both).map((id) => ({ ...LAYERS[id].draw(context), steady: LAYERS[id].steady }));
  const steady = layers.filter((l) => l.steady), passing = layers.filter((l) => !l.steady);
  const zoom = [
    ...layers.flatMap((l) => l.zoom ?? []),
    ...cuts.map((t) => pulse(t, style.punch * 1.6, 9)),
    ...hits.map((h) => swell(h.t, style.punch * (h.count >= 3 ? 1.3 : 1))),
    ...(style.push ? slows.map((h) => `if(between(t,${n(h.t)},${n(h.t + h.duration)}),${n(style.push)}*(t-${n(h.t)})/${n(h.duration)},0)`) : []),
    ...(part.beats ?? []).filter((b) => b.zoom).map((b) => inside([b], n(b.zoom))),
    ...(part.holds ?? []).map((h) => inside([h], "0.1")),
    // Stil „Lupe“: Im Short fährt die Nahaufnahme auf den Treffern noch einmal näher heran.
    ...(close && hasInset(style, "lens")
      ? merged(hits.map((h) => ({ t: h.t - 0.3, duration: 1.2 + h.slow }))).map(({ t, duration }) => inside([{ t, duration }], `0.24*min(1,min((t-${n(t)})/0.2,-(t-${n(t + duration)})/0.3))`))
      : []),
  ];
  // Schräglage: kippt in der Zeitlupe langsam und danach zurück, ohne zu wackeln. Der Zoom hält die Ecken gefüllt.
  const lean = style.tilt
    ? (slows.length ? slows : hits.map((h) => ({ t: h.t, duration: 0.5 }))).map(({ t, duration }, i) => {
        const end = t + duration, u = `((t-${n(t)})/${n(duration)})`;
        return { sign: (index + i) % 2 ? "-" : "+", at: `if(gte(t,${n(t)})*lt(t,${n(end)}),${n(style.tilt)}*${u}*${u}*(3-2*${u}),0)+if(gte(t,${n(end)}),${n(style.tilt)}*exp(-20*(t-${n(end)})*(t-${n(end)})),0)` };
      })
    : [];
  zoom.push(...lean.map(({ at }) => `(${at})*${n(Math.max(width / height, height / width) * 1.04)}`));
  // Reißschwenk: Die Szene schwingt vom Rand herein und am Ende in dieselbe Richtung hinaus, der Zoom deckt den Weg ab.
  // Kennt die Demo die Richtung, aus der die Maus zum Gegner gezogen hat, schwingt das Bild genauso.
  const right = (hit) => (hit?.turn ?? 0) >= 8;
  const swing = [];
  const whipIn = style.whip && cuts.length > 0;
  const whipOut = style.whip && tail >= 0.12;
  if (whipIn) swing.push([right(hits[0]) ? "-" : "+", `${n(style.whip)}*exp(-11*t)*${fadeInCut}`]);
  if (whipOut) swing.push([right(hits.at(-1)) ? "+" : "-", `${n(style.whip)}*exp(-16*max(0,${n(part.duration)}-t))*${fadeOutCut}`]);
  zoom.push(...swing.map(([, x]) => `2*${x}`));
  let lastFlash = -1;
  const flashes = cuts
    .filter((t) => (lastFlash < 0 || t - lastFlash >= FLASH_GAP ? ((lastFlash = t), true) : false))
    .map((t) => pulse(t, style.flash * 0.8, 14));
  /**
   * `base` läuft ohne Unterbrechung durch: Kamerafahrt, Farbe und dunkler Rand. `filters` sind Effekte, die rund um einen Schuss
   * verschwinden. So reißt das Thema beim Schießen nicht ab, und auf dem Schuss selbst liegt trotzdem nichts.
   */
  const base = [], filters = [];
  // `perspective` rechnet mit Bruchteilen von Pixeln, darum ruckelt die langsame Fahrt nicht.
  if (zoom.length) {
    const frames = (text) => text.replaceAll("*t)", `*on/${fps})`).replaceAll("-t)", `-on/${fps})`).replaceAll("(t-", `(on/${fps}-`).replaceAll("gte(t,", `gte(on/${fps},`).replaceAll("lt(t,", `lt(on/${fps},`).replaceAll("between(t,", `between(on/${fps},`);
    const z = frames(sum(zoom));
    // z ist der Anteil, der links und rechts zusammen wegfällt.
    const mx = `(W*(${z})/2)`;
    const top = `(H*(${z})*${n(close || 0.5)})`;
    const low = `(H*(${z})*${n(1 - (close || 0.5))})`;
    const angle = frames(lean.map(({ sign, at }) => `${sign}(${at})`).join(""));
    const shift = [...swing.map(([sign, x]) => sign + x), ...layers.flatMap((l) => (l.x ?? []).map((x) => `+(${x})`))].join("");
    const side = shift ? `+W*(${frames(shift)})` : "";
    const x = (sign) => `${side}${angle ? `${sign}H/2*(${angle})` : ""}`;
    const y = (sign) => (angle ? `${sign}W/2*(${angle})` : "");
    base.push(
      `perspective=x0='${mx}${x("+")}':y0='${top}${y("-")}':x1='W-${mx}${x("+")}':y1='${top}${y("+")}':x2='${mx}${x("-")}':y2='H-${low}${y("-")}':` +
        `x3='W-${mx}${x("-")}':y3='H-${low}${y("+")}':interpolation=linear:sense=source:eval=frame`,
    );
  }
  const whipBlur = [
    ...(whipIn ? [[0, 0.05, 34], [0.05, 0.1, 20], [0.1, 0.17, 8]] : []),
    ...(whipOut ? [[part.duration - 0.09, part.duration - 0.04, 12], [part.duration - 0.04, part.duration + 1, 30]] : []),
  ];
  for (const [from, to, sigma] of whipBlur)
    filters.push(`gblur=sigma=${px(sigma)}:sigmaV=0.5:enable='gte(t,${n(from)})*lt(t,${n(to)})'`);
  slows.forEach((h, i) => {
    if (!style.looks.length) return;
    base.push(`${LOOKS[style.looks[(index + i) % style.looks.length]]}:enable='between(t,${n(h.t)},${n(h.t + h.duration)})'`);
  });
  const during = (list) => `enable='${inside(list)}'`;
  // Beim Vorspulen zieht das Bild zur Seite weg, beim Zurückspulen sieht es aus wie ein altes Band.
  if (style.streak && part.rushes?.length) filters.push(`gblur=sigma=${px(7)}:sigmaV=0.5:${during(part.rushes)}`);
  if (part.backs?.length) {
    const on = during(part.backs);
    filters.push(`hue=s=0.2:${on}`, `chromashift=cbh=${px(8)}:crh=${-px(8)}:${on}`, `drawgrid=w=0:h=${px(8)}:t=${px(3)}:c=black@0.28:${on}`, `noise=alls=16:allf=t:${on}`, ...(close ? [] : rewindMark(px, width, height, on)));
  }
  if (style.grade) base.push(GRADES[style.grade](px));
  // Farbe kommt nach dem Treffer weich zurück, bleibt in der Zeitlupe und verblasst danach.
  if (style.colour) {
    const back = hits.map((h) => `if(gte(t,${n(h.t)}),min(1,(t-${n(h.t)})/0.3)*exp(-2*max(0,t-${n(h.t + Math.max(h.slow, 0.5))})),0)`);
    base.push(`hue=s='min(1,${sum(back)})'`);
  }
  // Vor dem Kill läuft die Farbe aus, mit dem Treffer kommt sie weich zurück.
  if (style.drain && hits.length) {
    const grey = hits.map((h) => `if(lt(t,${n(h.t)}),min(1,max(0,t+1.3-${n(h.t)})),0)+if(gte(t,${n(h.t)}),exp(-6*(t-${n(h.t)})),0)`);
    base.push(`hue=s='1-0.9*min(1,${sum(grey)})'`);
  }
  // Plakat: Das Standbild nach dem Kill wird ein Druck in Violett und Gold.
  if (style.duo && part.holds?.length) {
    const on = during(part.holds);
    filters.push(`hue=s=0:${on}`, `curves=all='0/0 0.2/0.1 0.5/0.55 0.75/0.92 1/1':${on}`, `curves=r='0/0.1 0.3/0.44 0.6/0.86 1/1':g='0/0.03 0.3/0.14 0.6/0.55 1/0.93':b='0/0.14 0.3/0.46 0.6/0.4 1/0.6':${on}`);
  }
  base.push(...steady.flatMap((l) => l.filters ?? []));
  filters.push(...passing.flatMap((l) => l.filters ?? []));
  if (style.split) {
    const shift = px(style.split);
    cuts.forEach((t) => filters.push(`chromashift=cbh=${shift}:crh=${-shift}:enable='between(t,${n(t)},${n(t + 0.12)})'`));
  }
  // Kurzer Wischer am harten Schnitt. `tmix` ginge auch, verschluckt aber die ersten Bilder.
  if (style.blur && cuts.length) filters.push("gblur=sigma=16:sigmaV=1:enable='lt(t,0.05)'", "gblur=sigma=6:sigmaV=0.6:enable='between(t,0.05,0.1)'");
  if (flashes.length) filters.push(`eq=brightness='min(0.6,${sum(flashes)})':eval=frame`);
  if (style.vignette) base.push("vignette=angle=PI/6");
  if (style.tunnel && hits.length) {
    const dark = hits.map((h) => `if(gte(t,${n(h.t)}),min(1,(t-${n(h.t)})/0.12)*exp(-3*max(0,t-${n(h.t + Math.max(h.slow, 0.35))})),0)`);
    base.push(`vignette=angle='PI/12+PI/5.5*min(1,${sum(dark)})':eval=frame`);
  }
  const insets = [style.inset ?? []].flat()
    .filter((kind) => !close && !(short && kind === "lens") && !(whole && kind === "split"))
    .map((kind) => INSETS[kind]({ hits, slows, covered: part.covered ?? [], holds: part.holds ?? [], during, width, height, px }))
    .filter(Boolean)
    .concat(passing.map((l) => l.graph).filter(Boolean));
  // Mehrere Bausteine nacheinander, etwa Comic und danach die Lupe darüber.
  const inset = stack(insets), ground = stack(steady.map((l) => l.graph).filter(Boolean));
  if (style.bars && slows.length && width > height && !short && !close) {
    // Kinobalken fahren zur Zeitlupe ein und danach wieder heraus.
    const bar = 2 * Math.round((height * 0.105) / 2);
    return { base: base.join(","), ground, filters: filters.join(","), bars: { height: bar, open: opening(slows, 0.12, 0.25) }, inset };
  }
  return { base: base.join(","), ground, filters: filters.join(","), bars: null, inset };
}

/** Mehrere Bilder nacheinander als ein Schritt; ohne Schritte `null`. */
const stack = (steps) => (steps.length < 2 ? steps[0] ?? null : (from, to, id, rate) =>
  steps.flatMap((step, k) => step(k ? `${id}x${k}` : from, k === steps.length - 1 ? to : `${id}x${k + 1}`, `${id}y${k}`, rate)));

/** 0 bis 1: fährt kurz vor jedem Zeitfenster auf und danach wieder zu. */
function opening(windows, before, after) {
  const open = windows.map(({ t, duration }) => {
    const a = n(t - before), b = n(t + duration + after);
    return `if(between(t,${a},${b}),min(1,min((t-${a})/${n(before + 0.06)},(${b}-t)/${n(after)})),0)`;
  });
  return `min(1,${open.join("+")})`;
}

/** Zeichen „◀◀“ in der Mitte unter der Punktetafel, frei von Radar und Killfeed. Aus Kästchen, braucht keine Schrift. */
function rewindMark(px, width, height, on) {
  const out = [];
  const size = 7, unit = px(8), left = Math.round(width / 2 - (size + 0.5) * unit), top = Math.round(height * 0.2);
  for (const arrow of [0, 1])
    for (let c = 0; c < size; c++) out.push(`drawbox=x=${left + (arrow * (size + 1) + c) * unit}:y=${top + (size - 1 - c) * unit}:w=${unit}:h=${(2 * c + 1) * unit}:c=0xefc96d:t=fill:${on}`);
  return out;
}

const even = (value) => 2 * Math.round(value / 2);
/** Fenster zusammenlegen, die sich berühren; sonst springt das zweite Bild zwischen zwei schnellen Kills. */
function merged(windows) {
  const out = [];
  for (const { t, duration } of [...windows].sort((a, b) => a.t - b.t)) {
    const open = out.at(-1);
    if (open && t <= open.t + open.duration + 0.5) open.duration = Math.max(open.duration, t + duration - open.t);
    else out.push({ t, duration });
  }
  return out;
}
/** Zweites Bild aus der Bildmitte, denn dort liegt das Fadenkreuz. Ergebnis: Filterkette von `[from]` nach `[to]`. */
const INSETS = {
  /** Leuchten: helle Stellen strahlen weich aus. Rund um jeden Schuss ist es weg, das Mündungsfeuer bleibt wie in CS2. */
  glow({ hits, px }) {
    const away = hits.map((h) => `if(gte(t,${n(h.t - 0.3)})*lt(t,${n(h.t + 0.4)}),min(1,min((t-${n(h.t - 0.3)})/0.15,(${n(h.t + 0.4)}-t)/0.25)),0)`).join("+") || "0";
    return (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}b]lutyuv=y='clip((val-120)*1.7,0,255)':u=128:v=128,gblur=sigma=${px(26)},eq=brightness='-min(1,${away})':eval=frame,format=yuv420p[${id}c]`,
      `[${id}a][${id}c]blend=c0_mode=screen:c0_opacity=0.75:c1_mode=normal:c1_opacity=1:c2_mode=normal:c2_opacity=1,format=yuv420p[${to}]`,
    ];
  },
  /** Unschärfe außen: Nach dem Treffer bleibt nur die Bildmitte scharf, wie bei offener Blende. */
  soft({ hits, slows, width, height, px }) {
    const windows = merged(slows.length ? slows : hits.map((h) => ({ t: h.t, duration: 0.8 })));
    if (!windows.length) return null;
    const on = `enable='${windows.map(({ t, duration }) => `between(t,${n(t)},${n(t + duration + 0.3)})`).join("+")}'`;
    const w = even(width / 4), h = even(height / 4);
    return (from, to, id, fps) => [
      `[${from}]split[${id}a][${id}b]`,
      `color=c=black:s=${w}x${h}:r=${fps}:d=1,trim=end_frame=1,format=gray,geq=lum='255*clip((hypot((X-W/2)/W,(Y-H/2)/H)-0.17)/0.2,0,1)',scale=${width}:${height}[${id}m]`,
      `[${id}b]gblur=sigma=${px(13)}:${on},format=yuv420p[${id}c]`,
      `[${id}c][${id}m]alphamerge,${windows.map(({ t, duration }) => `fade=t=in:st=${n(t)}:d=0.25:alpha=1:enable='between(t,${n(t - 0.1)},${n(t + duration)})',fade=t=out:st=${n(t + duration)}:d=0.3:alpha=1:enable='between(t,${n(t + duration)},${n(t + duration + 0.4)})'`).join(",")}[${id}d]`,
      `[${id}a][${id}d]overlay=0:0:${on},format=yuv420p[${to}]`,
    ];
  },
  /** Standbild als Comic: wenige Farbstufen, kräftige Farben, dunkle Umrisse und ein goldener Rahmen. */
  comic({ holds, during, px }) {
    if (!holds.length) return null;
    const on = during(holds);
    const soft = `gblur=sigma=${px(3)}:${on}`;
    return (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}a]${soft},lutyuv=y='min(235,floor(val/32)*32+30)':${on},eq=saturation=1.45:contrast=1.1:${on},format=yuv420p[${id}c]`,
      `[${id}b]format=gray,gblur=sigma=${px(2)}:${on},edgedetect=low=0.03:high=0.08:mode=wires:${on},${`dilation=${on},`.repeat(px(2))}negate=${on},format=yuv420p,lutyuv=y='min(255,val*1.09)':${on}[${id}d]`,
      // Nur die Helligkeit malnehmen; außerhalb des Standbilds geht das Bild unverändert durch.
      `[${id}c][${id}d]blend=c0_mode=multiply:c1_mode=normal:c1_opacity=1:c2_mode=normal:c2_opacity=1:${on},drawbox=x=0:y=0:w=iw:h=ih:t=${px(10)}:c=0xefc96d:${on},format=yuv420p[${to}]`,
    ];
  },
  /**
   * Lupe: fährt kurz vor dem Kill von der Seite herein und zeigt das Fadenkreuz groß, nie während der Außenkamera. Sie geht
   * 0,2 Sekunden früher hinaus als nötig, weil CS2 die Kamera in der Aufnahme ein paar Bilder vor dem Tick wechselt.
   */
  lens({ hits, height, px }) {
    const windows = merged(hits.map((h) => {
      const from = Math.max(0.2, h.t - 0.35);
      return { t: from, duration: Math.min(h.t + Math.max(h.slow, 0.8), (h.view ?? Infinity) - 0.4) - from };
    }).filter((w) => w.duration > 0.3));
    if (!windows.length) return null;
    const side = even(height * 0.4);
    const crop = even(side / 2.6);
    const line = 2 * px(3);
    const full = side + 2 * line;
    const cut = px(44);
    const open = opening(windows, 0.12, 0.2);
    // Abgeschnittene Ecken wie im TecMon-Stil: oben links und unten rechts.
    const corner = (inner) => `gte(X+Y,${cut + inner})*gte(W-1-X+H-1-Y,${cut + inner})`;
    return (from, to, id, fps) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}b]crop=${crop}:${crop},scale=${side}:${side}:flags=bicubic,unsharp=5:5:0.6:5:5:0,pad=${full}:${full}:${line}:${line}:color=0xefc96d,format=yuv420p[${id}c]`,
      `color=c=black:s=${full}x${full}:r=${fps}:d=1,trim=end_frame=1,format=gray,geq=lum='255*${corner(0)}'[${id}m]`,
      `[${id}c][${id}m]alphamerge[${id}d]`,
      `[${id}a][${id}d]overlay=x='W-(${full}+${px(150)})*(${open})':y='(H-h)/2':eval=frame:enable='gt(${open},0)',format=yuv420p[${to}]`,
    ];
  },
  /** Drei Bildstreifen mit derselben Bildmitte, jeder näher dran; sie schlagen nacheinander ein. */
  split({ hits, slows, covered, width, height, px }) {
    // Wo die Sicht eines Gegners danebensteht (enemy-view-v1), teilt sie das Bild statt der drei Streifen.
    const windows = merged(slows.length ? slows : hits.map((h) => ({ t: h.t, duration: 0.9 })))
      .filter((w) => !covered.some((c) => c.from < w.t + w.duration && c.to > w.t));
    if (!windows.length) return null;
    const line = 2 * px(3);
    const w = even(width / 3), h = height;
    const looks = [LOOKS.violet, "", LOOKS.amber];
    return (from, to, id) => {
      const chains = [`[${from}]split=4[${id}b0][${id}p0][${id}p1][${id}p2]`];
      [1.1, 1.6, 2.4].forEach((zoom, k) => {
        const cw = even(w / zoom), ch = even(h / zoom);
        const edge = k === 2 ? "" : `,drawbox=x=iw-${line}:y=0:w=${line}:h=ih:c=0xefc96d:t=fill`;
        chains.push(`[${id}p${k}]crop=${cw}:${ch},scale=${w}:${h}:flags=bicubic,setsar=1${looks[k] ? "," + looks[k] : ""}${edge},format=yuv420p[${id}s${k}]`);
        // Jeder Streifen fährt mit etwas Abstand herein, abwechselnd von beiden Seiten, und am Ende gemeinsam hinaus.
        const away = windows.map(({ t, duration }) => {
          const a = n(t + k * 0.09), b = n(t + duration);
          return `if(between(t,${a},${b}),max(0,1-(t-${a})/0.12)+max(0,1-(${b}-t)/0.1),0)`;
        }).join("+");
        const shown = windows.map(({ t, duration }) => `between(t,${n(t + k * 0.09)},${n(t + duration)})`).join("+");
        const sign = k % 2 ? "" : "-";
        chains.push(`[${id}b${k}][${id}s${k}]overlay=x=${k * w}:y='${sign}H*(${away})':eval=frame:enable='${shown}',format=yuv420p[${k === 2 ? to : `${id}b${k + 1}`}]`);
      });
      return chains;
    };
  },
};

/** Ton eines Abschnitts: Zeitlupe klingt hörbar tiefer, der Übergang zurück behält die Tonhöhe. */
function sound(speed) {
  if (Math.abs(speed - 1) < 0.004) return "";
  if (speed >= 0.75) return `,atempo=${n(speed)}`;
  return `,asetrate=${Math.round(48000 * speed)},aresample=48000`;
}

/**
 * Bild eines Teils auf den Zeitplan bringen. Jeder Durchgang (`take`) liest die Aufnahme einmal von vorn nach hinten;
 * springt der Schnitt zurück, hängen mehrere Durchgänge aneinander. Ergebnis: Ketten, die in `[to]` enden.
 */
export function retime(segments, frames, { fps, input, to, id, before = "", format }) {
  const takes = [];
  for (const s of segments) (takes[s.take] ??= []).push(s);
  const steady = (count) => `tpad=stop_mode=clone:stop=${fps},trim=end_frame=${count},setpts=PTS-STARTPTS,setsar=1`;
  const run = (list) => {
    const from = list[0].from, end = list.at(-1).to;
    const count = list.reduce((sum, s) => sum + s.frames, 0);
    // Erst ausdünnen, dann umdrehen: `reverse` hält alle Bilder im Speicher.
    if (list[0].back)
      return `trim=start=${n(from)}:end=${n(end)},setpts='(PTS-STARTPTS)*${n(count / fps / (end - from))}',fps=${fps},${steady(count)},reverse,setpts=N/${fps}/TB`;
    const untouched = list.length === 1 && from === 0 && Math.abs((end * fps) / count - 1) < 1e-3;
    const timed = untouched
      ? `trim=end_frame=${count},setpts=PTS-STARTPTS`
      : `trim=start=${n(from)}:end=${n(end)},setpts=PTS-STARTPTS,setpts='${clock(list, fps)}',fps=${fps}`;
    return `${timed},${steady(count)}`;
  };
  if (takes.length === 1) return [`${input}${before}${run(takes[0])},${format}[${to}]`];
  return [
    `${input}${before}split=${takes.length}${takes.map((_, k) => `[${id}i${k}]`).join("")}`,
    ...takes.map((list, k) => `[${id}i${k}]${run(list)},${format}[${id}o${k}]`),
    `${takes.map((_, k) => `[${id}o${k}]`).join("")}concat=n=${takes.length}:v=1:a=0,trim=end_frame=${frames},settb=expr=1/${fps},setpts=N[${to}]`,
  ];
}

/**
 * Die Markierungen liegen in Quellzeit vor. Jede Wiederholung, auch der
 * Rücklauf, hat ihren eigenen Ort in der fertigen Szene. Eine Salve bleibt
 * durchgehend sauber. Nur die beiden äußeren Ränder blenden weich aus. Ein Kill
 * (`kills`) bekommt mehr Platz als ein einfacher Schuss.
 */
export function shotWindows(segments, marks, fps, kills = marks) {
  const ranges = [];
  let at = 0;
  for (const s of segments) {
    for (const t of marks) {
      if (t < s.from - 1e-6 || t >= s.to) continue;
      const frame = at + s.frames * (s.back ? s.to - t : t - s.from) / (s.to - s.from);
      const start = s.hold ? at : frame, end = s.hold ? at + s.frames : frame;
      const [before, after] = kills.includes(t) ? KILL_FREE : FIRE_FREE;
      ranges.push([Math.max(0, Math.floor(start - before * fps) - 1), Math.ceil(end + after * fps) + 1]);
    }
    at += s.frames;
  }
  const spans = [];
  for (const [a, b] of ranges.sort((x, y) => x[0] - y[0])) {
    const prev = spans.at(-1);
    if (prev && a - prev[1] < fps * 0.3) prev[1] = Math.max(prev[1], b);
    else spans.push([a, b]);
  }
  // Keine beliebig großen Filterausdrücke aus langen Demos.
  return spans.length > 64 ? [[0, at]] : spans;
}

/** Weiße Maske kopiert alle drei Ebenen des Originals. Weicher Übergang nur
 * außerhalb der Sperrzeit. Ein 4x4-Muster spart die Auswertung je Vollbild. */
function protect(from, clean, to, spans, frames, fps, width, height, id) {
  const fade = Math.max(2, Math.round(fps * 0.12));
  const expr = spans.map(([a, b]) => `clip(min(N-(${a - fade}),${b + fade}-N)/${fade},0,1)`).join("+");
  const plane = "'255*min(1," + expr + ")'";
  return [
    `nullsrc=s=4x4:r=${fps},trim=end_frame=${frames},format=yuv420p,geq=lum=${plane}:cb=${plane}:cr=${plane},scale=${width}:${height}:flags=neighbor[${id}mask]`,
    `[${from}][${clean}][${id}mask]maskedmerge=planes=15,trim=end_frame=${frames},format=yuv420p[${to}]`,
  ];
}

/** Farbe des Stils für Gegner-Sicht und Kamerafahrt, damit beide zum Spielbild passen. `id` muss je Stelle einmalig sein. */
function tintOf(style, size) {
  const tone = (style?.layers ?? []).map((id) => (id === "spot" ? "stage" : id === "crt" ? "tube" : id)).find((id) => Object.hasOwn(TONES, id));
  return (id) => GRADES[style?.grade]?.(size.px) ?? (tone ? toneChain(tone, id, size) : "");
}

/**
 * Fertiger Graph aus dem Plan: [v] und [a], gleiche Form wie `rewindCuts()`. Jeder Teil steht für sich, darum lässt sich
 * auch ein einzelner Teil schneiden. `from` nennt dann seine Eingänge, sonst gilt die Nummer in der Liste.
 */
/** `calm` lässt alles weg, was rund um einen Schuss verschwindet: das Vergleichsbild für `scripts/check-fire-frames.mjs`. */
export function editGraph(plan, parts, { edit, width: fullWidth, height: fullHeight, calm = false }) {
  const { fps } = plan;
  const chains = [];
  let inputs = "";
  plan.parts.forEach((part, i) => {
    const { segments, frames } = part;
    // Im Durchlauf hat jede Szene ihre eigenen Effekte; Gegner-Sicht und Kamerafahrt bekommen dieselbe Farbe wie ihre Szene.
    const box = parts[i].zones?.game;
    const size = { width: box?.w ?? fullWidth, height: box?.h ?? fullHeight };
    const own = sceneEdit(edit, parts[i].scene), style = styleOf(own);
    const tint = tintOf(style, { ...size, px: (v) => Math.max(1, Math.round(v * size.height / 1080)) });
    const feed = parts[i].from ?? { video: `[${i}:v:0]`, overlay: `[${i}:v:1]`, audio: `[${i}:a]` };
    // Im Short stehen mehrere Ansichten auf der Fläche: Effekte rechnen je Ansicht mit deren Größe und bleiben darin.
    const { zones } = parts[i];
    const width = fullWidth, height = fullHeight;
    const end = parts[i].overlay ? `g${i}` : `v${i}`;
    // Flächen und Masken der Effekte laufen etwas länger als die Szene. Ohne Schuss kürzt sie sonst niemand und das Bild überholt den Ton.
    const out = style && parts[i].scene !== undefined ? `w${i}` : end;
    const spans = part.protectedFrames ?? [];
    const guard = spans.length > 0 && (style || feed.cinema || feed.enemies?.length) && parts[i].scene !== undefined && (zones || width >= height);
    
    // Gegner-Sicht: eigene Fenster nach den Farben des Stils, unter Kinobalken und TecMon-Overlay. Im Short steht sie schon
    // vor dem Schnitt auf der Fläche und braucht deshalb keine eigenen Fenster.
    const cinema = (!zones || feed.cinema?.shot === "hero") && segments.some((s) => s.tag === "cine") ? feed.cinema : null;
    const inShot = (t) => part.cines?.some((c) => t >= c.t - 0.1 && t < c.t + c.duration);
    // Ein Kill in der Kinofahrt braucht keine zweite Außensicht.
    const enemies = (feed.enemies ?? []).filter((e) => !cinema || e.t < cinema.from || e.t > cinema.to);
    const covered = enemies.length && !zones ? enemyWindows({ enemies, segments, fps, slows: part.slows }) : [];
    if (zones && enemies.length) chains.push(...shortEnemies(feed.video.slice(1, -1), `n${i}stage`, zones, enemies, { fps, id: `n${i}`, }));
    // Der FFmpeg-Ersatzweg liefert das Short schon mit Kopfzeile und Tasten im Bild: dort nur Schnitt und Tempo, keine Bildeffekte.
    const baked = fullHeight > fullWidth && !zones;
    const styled = parts[i].scene !== undefined;
    const effects =
      styled && !baked && !zones
        ? editEffects({ part: { ...part, covered, ...(cinema ? { hits: part.hits.filter((h) => !inShot(h.t)) } : {}) }, style: own, fps, width, height, index: parts[i].scene })
        : { base: "", ground: null, filters: "", bars: null, inset: null };
    if (calm) Object.assign(effects, { filters: "", inset: null });
    // Reihenfolge: durchgehender Look, Effekte, zweites Bild des Stils, freier Schuss, Gegner-Sicht, Kinofahrt, Kinobalken. Der letzte
    // Schritt schreibt nach `out`. Gegner, Kamerafahrt und Balken sind keine Effekte auf dem Schuss und bleiben deshalb stehen.
    const steps = [effects.inset && "inset", guard && !zones && "shot", covered.length && "enemy", cinema && "cinema", effects.bars && "bars"].filter(Boolean);
    const after = (step) => (steps.at(-1) === step ? out : `${step}${i}`);
    const before = (step) => (steps.indexOf(step) > 0 ? `${steps[steps.indexOf(step) - 1]}${i}` : `e${i}`);
    const label = steps.length ? `e${i}` : out;
    chains.push(...retime(segments, frames, { fps, input: zones && enemies.length ? `[n${i}stage]` : feed.video, to: `m${i}`, id: `m${i}`, format: "format=yuv420p" }));
    if (!zones) {
      if (effects.ground) chains.push(`[m${i}]${effects.base ? effects.base + "," : ""}format=yuv420p[l${i}]`, ...effects.ground(`l${i}`, `f${i}v`, `u${i}g`, fps));
      const ready = effects.ground ? `[f${i}v]` : `[m${i}]${effects.base ? effects.base + "," : ""}`;
      chains.push(guard ? `${ready}${ready.endsWith("]") ? "" : "format=yuv420p,"}split[look${i}][raw${i}]` : `${ready}${ready.endsWith("]") ? "null" : "format=yuv420p"}[look${i}]`);
    }
    if (zones) {
      // Mit dem Gegner darunter ist das Bild schon geteilt: Die eigene Sicht bleibt dann auch im Stil „Splitscreen“ ganz.
      const whole = hasInset(style, "split") && enemies.length > 0;
      const viewStyle = (zone, extra) => styled && ((from, to) => {
        const { base, ground, filters, inset } = { ...editEffects({ part, style: own, fps, width: zone.w, height: zone.h, index: parts[i].scene, whole, ...extra }), ...(calm ? { filters: "", inset: null } : {}) };
        const tag = extra.close ? "y" : "z";
        const first = `[${from}]${base ? base + "," : ""}format=yuv420p`;
        const begin = (next) => (ground ? [`${first}[${from}g]`, ...ground(`${from}g`, next, `${tag}${i}g`, fps)] : [`${first}[${next}]`]);
        if (!filters && !inset) return begin(to);
        const source = `${from}work`, target = guard ? `${from}edit` : to;
        const look = `[${source}]${filters ? filters + "," : ""}format=yuv420p`;
        const steps = inset ? [`${look}[${from}i]`, ...inset(`${from}i`, target, `${tag}${i}`, fps)] : [`${look}[${target}]`];
        if (!guard) return [...begin(source), ...steps];
        return [...begin(`${from}base`), `[${from}base]split[${source}][${from}raw]`, ...steps,
          ...protect(target, `${from}raw`, to, spans, frames, fps, zone.w, zone.h, from)];
      });
      chains.push(...composeShort(`m${i}`, label, zones, {
        id: `q${i}`,
        game: viewStyle(zones.game, { short: true, eye: gameEye(zones) }),
        view: viewStyle(zones.view, { close: zones.view.aim / zones.view.h }),
      }));
    } else chains.push(`[look${i}]${effects.filters ? effects.filters + "," : ""}format=yuv420p[${label}]`);
    if (effects.inset) chains.push(...effects.inset(before("inset"), after("inset"), `z${i}`, fps));
    if (guard && !zones) chains.push(...protect(before("shot"), `raw${i}`, after("shot"), spans, frames, fps, width, height, `guard${i}`));
    if (covered.length)
      chains.push(...enemyChains({
        enemies, groups: covered, segments, frames, fps, width, height, from: before("enemy"), to: after("enemy"), id: `n${i}`, retime,
        split: hasInset(style, "split"), side: hasInset(style, "lens") ? "left" : "right",
        tint,
      }));
    // Im Short ersetzt das Heldenbild nur das obere Spielfenster. Das TecMon-Overlay bleibt darüber.
    if (cinema)
      chains.push(...cinemaChains({
        cinema, segments, fps, ...size, zone: box, protectedFrames: spans,
        from: before("cinema"), to: after("cinema"), id: `k${i}`, retime, tint,
      }));
    if (effects.bars) {
      const { height: bar, open } = effects.bars;
      const strip = `color=c=black:s=${width}x${bar}:r=${fps}:d=${n(part.duration + 1)},format=yuv420p`;
      chains.push(`${strip}[t${i}]`, `${strip}[b${i}]`);
      chains.push(`[${before("bars")}][t${i}]overlay=x=0:y='-h+h*(${open})':eval=frame:eof_action=pass[o${i}]`);
      chains.push(`[o${i}][b${i}]overlay=x=0:y='H-h*(${open})':eval=frame:eof_action=pass,format=yuv420p[${out}]`);
    }
    if (out !== end) chains.push(`[${out}]trim=end_frame=${frames}[${end}]`);
    // Das TecMon-Overlay läuft im selben Tempo mit, liegt aber unverändert über Effekten und Kinobalken.
    if (parts[i].overlay) {
      // Im Vorgriff zeigt es noch den Stand vom Szenenanfang: kein Badge und keine Anzeige, bevor sie verdient sind.
      const calmer = segments.map((s) => (s.tag === "tease" ? { ...s, from: 0, to: 1 / fps } : s));
      chains.push(...retime(calmer, frames, { fps, input: feed.overlay, before: `fps=${fps},`, to: `h${i}`, id: `h${i}`, format: `scale=${fullWidth}:${fullHeight},format=yuva420p` }));
      chains.push(`[g${i}][h${i}]overlay=0:0:eof_action=repeat,format=yuv420p[v${i}]`);
    }
    // Jeder Tonabschnitt bekommt genau die Länge seiner Bilder.
    const samples = (f) => Math.round((f * 48000) / fps);
    const source = `${feed.audio}aresample=48000,aformat=channel_layouts=stereo,apad=pad_dur=2`;
    const shots = cinema ? cinemaShots(segments, fps) : [];
    const taps = [...(segments.length + shots.length > 1 ? segments.map((_, k) => `[s${i}_${k}]`) : []), ...shots.map((_, k) => `[r${i}_${k}]`)];
    const cuts = taps.join("");
    if (cuts) chains.push(`${source},asplit=${taps.length}${cuts}`);
    segments.forEach((s, k) => {
      // Im Standbild klingt der Schuss in normalem Tempo aus, danach geht der Ton an derselben Stelle weiter.
      const speed = s.hold || s.natural ? 1 : (s.to - s.from) / (s.frames / fps);
      const until = s.hold ? s.from + s.frames / fps : s.to;
      const size = samples(s.frames);
      const out = s.hold ? size / 48000 : 0.004;
      const fade = segments.length > 1 && !s.natural ? `,afade=t=in:d=0.002,afade=t=out:st=${n(Math.max(0, size / 48000 - out))}:d=${n(out)}` : "";
      chains.push(
        `${cuts ? `[s${i}_${k}]` : source + ","}atrim=start=${n(s.from)}:end=${n(s.back ? s.to : until + 0.05)},asetpts=PTS-STARTPTS${s.back ? ",areverse,asetpts=PTS-STARTPTS,volume=0.6" : ""}${sound(speed)}` +
          `,apad=whole_len=${size},atrim=end_sample=${size},asetpts=N/SR/TB${s.tag === "cine" && cinema ? `,volume=${cinemaVolume(speed)}` : ""}${fade}[a${i}_${k}]`,
      );
    });
    chains.push(
      segments.length > 1
        ? `${segments.map((_, k) => `[a${i}_${k}]`).join("")}concat=n=${segments.length}:v=0:a=1[${shots.length ? "u" : "a"}${i}]`
        : `[a${i}_0]anull[${shots.length ? "u" : "a"}${i}]`,
    );
    if (shots.length) {
      // Der Knall läuft in normalem Tempo über der leisen Zeitlupe, ab demselben Bild wie der Treffer.
      shots.forEach((s, k) => {
        const long = s.to - s.from;
        chains.push(`[r${i}_${k}]atrim=start=${n(s.from)}:end=${n(s.to)},asetpts=PTS-STARTPTS,afade=t=in:d=0.004,afade=t=out:st=${n(long * 0.45)}:d=${n(long * 0.55)},adelay=${Math.round(s.at * 48000)}S:all=1[w${i}_${k}]`);
      });
      chains.push(`[u${i}]${shots.map((_, k) => `[w${i}_${k}]`).join("")}amix=inputs=${shots.length + 1}:duration=first:normalize=0,atrim=end_sample=${samples(frames)},asetpts=N/SR/TB[a${i}]`);
    }
    // Ebenen mit eigenem Ton (Stille vor dem Schuss, Nachhall) liegen auf dem fertig geschnittenen Spielton der Szene.
    let heard = `a${i}`, loud = false;
    if (styled)
      for (const id of style?.layers ?? []) {
        const sound = { hits: part.hits, alone: part.alone ?? null, hp: part.hp ?? [], slows: slowsOf(part), teases: part.teases ?? [], rhythm: part.rhythm ?? null, index: i, duration: part.duration };
        const mix = LAYERS[id].audio?.({ ...sound, peak: peak(sound) });
        if (!mix) continue;
        chains.push(...mix(heard, `${heard}x`, `j${heard}`));
        heard += "x";
        loud ||= Boolean(LAYERS[id].loud);
      }
    // Alle Soundeffekte teilen sich eine Grenze am Ende: Mehrere hintereinander würden den Ton jedes Mal ein Stück verschieben.
    if (loud) {
      chains.push(`[${heard}]alimiter=limit=0.95:level=false:attack=3:release=60:latency=1,apad=whole_len=${samples(frames)},atrim=end_sample=${samples(frames)},asetpts=N/SR/TB[${heard}x]`);
      heard += "x";
    }
    inputs += `[v${i}][${heard}]`;
  });
  return {
    graph: chains.join(";") + `;${inputs}concat=n=${plan.parts.length}:v=1:a=1[v][a]`,
    duration: plan.duration,
  };
}
