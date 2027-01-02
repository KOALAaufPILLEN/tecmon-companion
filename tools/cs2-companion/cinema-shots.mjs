/**
 * Kinofahrten (Nutzerwunsch 31.12.2026: „cinema shots … das wir die demo auch auslesen können und dementsprechend mehr mit der
 * camera arbeiten könnten“): Zu ausgewählten Momenten nimmt CS2 dieselben Ticks noch einmal mit einer Außenkamera auf, mit
 * vielen Bildern je Sekunde und ohne HUD. Im Schnitt ersetzt diese Aufnahme kurz das Spielbild und läuft in Zeitlupe.
 *
 * Den Weg der Kamera rechnet die Webseite aus der Demo und prüft ihn gegen die Karte. Aus dem Auftrag kommen nur Zahlen.
 * Auf dem Bild liegt nichts Gemaltes: nur Kamera, Zeitlupe, Schärfe und Farben. Fehlt die Aufnahme, bleibt der normale Schnitt.
 */
import { filterGraph, filterId } from "./video-filters.mjs";

export const CINEMA_CAPABILITY = "cinema-shot-v1";
/** Weitere Arten ab `bullet` (Nutzerwunsch 31.12.2026: „sind alle drin die wir hatten ? … pack welche dazu die fehlen“). */
export const CINEMA_MORE_CAPABILITY = "cinema-shot-v2";
/** Nur das Heldenbild darf im oberen Spielfenster eines Shorts stehen. */
export const SHORT_HERO_CAPABILITY = "cinema-hero-short-v1";
/** Je Auftrag; eine Fahrt kostet einen Demo-Sprung mit Vorlauf und viele Bilder. */
export const MAX_CINEMA = 8;
/** Heldenbilder je Auftrag: Jedes braucht zwei Aufnahmen, eine davon ohne Spieler. */
export const MAX_HERO = 2;
const MAX_KEYS = 64;
const COORD = 65536;
/**
 * Ticks, die über das gezeigte Stück hinaus aufgenommen werden, und der Vorlauf der Kamera (Sekunden). Vorn ist es mehr: Beim Start
 * der Aufnahme hängt CS2 kurz, dabei gehen die ersten Bilder verloren.
 */
const LEAD = 16;
const EDGE = 8;
/** So viel darf einer Aufnahme vorn fehlen (Sekunden), ohne dass die Fahrt ausfällt. */
export const CINEMA_SLACK = 0.18;
const AHEAD = 1;

/**
 * `fps` der Aufnahme, `dof` (Schärfentiefe: nah unscharf, nah scharf, fern scharf, fern unscharf), `look` (Kontrast, Helligkeit,
 * Sättigung, Gamma, Schärfe), `seconds` (kürzestes und längstes Stück im Spiel). Tempo: `run` ohne Treffer, `hit` ab einem
 * Treffer für `hold` Sekunden, `end` nach dem letzten Treffer, `land` im letzten Teil (ab `turn`) einer Fahrt ohne Treffer.
 */
export const CINEMA_SHOTS = Object.freeze({
  // Kranfahrt um zwei schnelle Kills.
  crane: { fps: 240, dof: [0, 14, 850, 2400], look: [1.025, 0.008, 0.9, 1.055, 0.14], seconds: [0.6, 2.4], run: 0.6, hit: 0.3, hold: 0.3, end: 0.5 },
  // Anflug aus der Höhe bis hinter die Schulter des Spielers.
  descent: { fps: 240, dof: [0, 12, 9000, 12000], look: [1.032, -0.009, 0.94, 1.015, 0.07], seconds: [1, 2], run: 1, land: 0.6 },
  // Ruhiges Porträt nach dem letzten Kill.
  portrait: { fps: 480, dof: [0, 20, 104, 300], look: [1.015, 0.009, 0.88, 1.105, 0.18], seconds: [0.3, 0.8], run: 0.3 },
  // Rundfahrt um einen einzelnen Kill: beim Treffer steht die Zeit fast, danach dreht die Kamera hinter die Schulter.
  orbit: { fps: 960, dof: [0, 20, 180, 750], look: [1.025, -0.004, 0.92, 1.045, 0.12], seconds: [0.15, 0.4], run: 0.2, hit: 0.08, hold: 0.08, end: 0.22 },
  // Ab cinema-shot-v2. Kugelflug: vom Schützen auf der Schusslinie zum Getöteten; gemalt wird keine Kugel.
  bullet: { fps: 480, dof: [0, 8, 900, 2600], look: [1.03, -0.004, 0.92, 1.03, 0.12], seconds: [0.4, 1], run: 0.25, hit: 0.2, hold: 0.12, end: 0.4 },
  // Reißschwenk vom Schützen zum Getöteten, die Kamera steht dabei neben der Schusslinie.
  pan: { fps: 240, dof: [0, 20, 900, 2600], look: [1.025, 0.004, 0.92, 1.04, 0.12], seconds: [0.5, 1.4], run: 0.6, hit: 0.4, hold: 0.25, end: 0.6 },
  // Schwindel-Zoom: Die Kamera fährt zurück, der Bildwinkel wird enger, der Spieler bleibt gleich groß.
  zoom: { fps: 240, dof: [0, 20, 6000, 9000], look: [1.02, 0.004, 0.92, 1.04, 0.12], seconds: [0.6, 1.4], run: 0.5 },
  // Mitfahrt neben dem laufenden Spieler.
  track: { fps: 240, dof: [0, 20, 320, 1200], look: [1.025, 0.004, 0.94, 1.03, 0.1], seconds: [0.6, 1.6], run: 0.6 },
  // Gegenschuss: über die Schulter des Gegners auf den Schützen.
  reverse: { fps: 240, dof: [0, 20, 3000, 6000], look: [1.02, 0.004, 0.92, 1.035, 0.12], seconds: [0.6, 1.5], run: 0.7, hit: 0.35, hold: 0.3, end: 0.6 },
  // Drohnenflug: nach dem letzten Kill hoch und weg vom Spieler.
  drone: { fps: 240, dof: [0, 20, 9000, 12000], look: [1.03, -0.006, 0.94, 1.02, 0.08], seconds: [0.8, 1.8], run: 0.8 },
  // Heldenbild: kurzes Porträt mit stehender Kamera, dann hält das Bild an und der Spieler steht frei vor weichem Hintergrund (`hero-frame.mjs`).
  hero: { fps: 240, dof: [0, 20, 130, 420], look: [1.015, 0.006, 0.94, 1.05, 0.14], seconds: [0.4, 0.8], run: 0.6, land: 0.25, turn: 0.36 },
});

/** `{ shot, keys: [[tick, x, y, z, pitch, yaw, fov], …] }`; nur für Szenen ohne eigene Kamera und ohne Deathcam. */
export function cleanCinema(value, { startTick, endTick, tickRate, cuts, deathcam }, fail) {
  if (value === undefined) return null;
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.hasOwn(CINEMA_SHOTS, value.shot)) fail();
  if (deathcam || cuts.some((c) => c.kind !== "player")) fail();
  const { keys, shot } = value;
  if (!Array.isArray(keys) || keys.length < 2 || keys.length > MAX_KEYS) fail();
  const num = (v, least, most) => typeof v === "number" && Number.isFinite(v) && v >= least && v <= most;
  let before = null;
  for (const k of keys) {
    if (!Array.isArray(k) || k.length !== 7) fail();
    const [tick, x, y, z, pitch, yaw, fov] = k;
    if (!Number.isSafeInteger(tick) || tick < startTick || tick > endTick || (before && tick <= before[0])) fail();
    if (![x, y, z].every((v) => num(v, -COORD, COORD)) || !num(pitch, -89, 89) || !num(yaw, -3600, 3600) || !num(fov, 15, 105)) fail();
    // Der Winkel läuft über 360 Grad hinaus weiter; auch der Reißschwenk hat dafür genug Punkte.
    if (before && Math.abs(yaw - before[5]) > 90) fail();
    before = k;
  }
  const seconds = (keys.at(-1)[0] - keys[0][0]) / tickRate;
  const [least, most] = CINEMA_SHOTS[shot].seconds;
  if (seconds < least - 0.02 || seconds > most + 0.02) fail();
  return { shot, keys: keys.map((k) => k.map((v, i) => (i ? Math.round(v * 1000) / 1000 : v))) };
}

/** Die stehende Kamera braucht eine ruhige Lücke nach dem letzten Kill, auch bei Fehlschüssen. */
export function safeShortHero(cinema, kills, fire, tickRate) {
  if (cinema?.shot !== "hero" || !kills.length || tickRate !== 64) return false;
  const { keys } = cinema, start = keys[0][0], end = keys.at(-1)[0];
  return start >= kills.at(-1)[0] + 24 && fire.every((tick) => tick <= start - 12 || tick > end + 16)
    && keys.every((key) => key.slice(1).every((n, i) => n === keys[0][i + 1]));
}

/** Zusätzliche Aufnahmen; ihre Nummern folgen nach den Szenen und den `before` Gegner-Sichten. */
export function cinemaTakes(job, before = 0) {
  const takes = [];
  job.sequences.forEach((s, scene) => {
    if (!s.cinema || (job.short && s.cinema.shot !== "hero")) return;
    const { shot, keys } = s.cinema;
    takes.push({
      shot, keys, scene, fps: CINEMA_SHOTS[shot].fps, dof: CINEMA_SHOTS[shot].dof,
      number: job.sequences.length + before + takes.length + 1,
      startTick: Math.max(1, keys[0][0] - LEAD), endTick: keys.at(-1)[0] + EDGE,
    });
    // Dasselbe noch einmal ohne Spieler; aus dem Unterschied entsteht die freigestellte Figur.
    if (shot === "hero") takes.push({ ...takes.at(-1), number: takes.at(-1).number + 1, fps: 60, plate: true });
  });
  return takes;
}

/**
 * Lage einer Aufnahme in der Datei ihrer Szene (Sekunden). CS2 verliert am Rand jeder Aufnahme Bilder (gemessen 31.12.2026: 17 bis
 * 62 ms), meist am Anfang, manchmal auch am Ende. Darum zählt beides zuerst vom Ende. `heard(from)` verbessert das um den Versatz, den
 * die Tonspuren beider Aufnahmen zeigen (`soundShift()`), sonst liegt der Schuss im Bild neben dem Ton. Gezeigt wird nur, was die Datei
 * wirklich enthält: Reicht sie nicht, beginnt die Fahrt später oder endet früher, nie mit einem Standbild.
 */
export function cinemaWindow(take, scene, tickRate, duration, sceneDuration = Infinity, heard = () => null) {
  const lost = Math.min(0.1, Math.max(0, (scene.endTick - scene.startTick) / tickRate - sceneDuration));
  const at = (tick) => (tick - scene.startTick) / tickRate - lost;
  const plain = Math.max(at(take.startTick), at(take.endTick) - duration), shift = heard(Math.max(0, plain));
  const from = shift === null ? plain : Math.max(0, plain) + shift, to = shift === null ? at(take.endTick) : from + duration;
  return { from, to, window: { shot: take.shot, from: Math.max(0, at(take.keys[0][0]), from), to: Math.min(to, at(take.keys.at(-1)[0])) } };
}

/** Abschnitt für das Kameraskript; die Kamera steht schon im Vorlauf an ihrem ersten Punkt. */
export const cinemaSegment = (take, tickRate) => ({
  scene: take.number, from: Math.max(0, take.startTick - Math.round(AHEAD * tickRate)), to: take.endTick + EDGE, kind: "cine", keys: take.keys,
});

/** Zustand von CS2 für eine Kinofahrt bzw. (`null`) wieder für eine normale Szene. */
export const cinemaCommands = (take) => take
  ? ["cl_drawhud 0", "r_drawviewmodel 0", "r_dof_override 1",
      ...["near_blurry", "near_crisp", "far_crisp", "far_blurry"].map((name, i) => `r_dof_override_${name} ${take.dof[i]}`)]
  : ["cl_drawhud 1", "r_drawviewmodel 1", "r_dof_override 0"];

/** Ab hier (Sekunden der Szene) steht ein Heldenbild still. */
export const heroMoment = ({ from, to }) => from + (to - from) * CINEMA_SHOTS.hero.turn;

/** So viel früher als der Kill-Tick ist der Schuss zu hören, wenn er nicht gemessen wurde (Sekunden). */
const EARLY = 0.07;

/**
 * Abschnitte `{ from, to, speed, tag: "cine" }` für das gezeigte Stück. Nie langsamer, als echte Bilder da sind.
 * `shot` nennt den Beginn eines Treffers: ab dort klingt der Schuss in normalem Tempo.
 */
export function cinemaPieces({ shot, from, to }, kills, fps) {
  const spec = CINEMA_SHOTS[shot];
  const least = fps / spec.fps;
  const out = [];
  let x = from;
  const add = (end, speed, mark = false) => {
    end = Math.min(to, end);
    if (end <= x + 1e-6) return;
    out.push({ from: x, to: end, speed: Math.max(least, speed), tag: "cine", ...(mark ? { shot: x } : {}) });
    x = end;
  };
  const hits = spec.hit ? kills.map((k) => (k.tick === undefined ? k.t - EARLY : k.t)).filter((t) => t >= from - EARLY && t < to).map((t) => Math.max(from, t)).sort((a, b) => a - b) : [];
  hits.forEach((t, i) => {
    add(t, spec.run);
    add(Math.min(t + spec.hold, hits[i + 1] ?? Infinity), spec.hit, true);
  });
  if (spec.land) add(from + (to - from) * (spec.turn ?? 0.6), spec.run);
  add(to, hits.length ? spec.end : (spec.land ?? spec.run));
  return out;
}

/** Fenster einer Fahrt in den Zeitplan einer Szene setzen; `pieces` läuft dort lückenlos vorwärts. */
export function insertCinema(pieces, window, inside) {
  const { from, to } = window;
  const before = pieces.filter((p) => p.from < from - 1e-9).map((p) => ({ ...p, to: Math.min(p.to, from) }));
  const after = pieces.filter((p) => p.to > to + 1e-9).map((p) => ({ ...p, from: Math.max(p.from, to) }));
  return [...before, ...inside, ...after];
}

const n = (value) => Number(value.toFixed(5)).toString();

/** Farben einer Fahrt, wenn der Videostil keine eigenen hat. */
export const cinemaLook = (shot) => {
  const [contrast, brightness, saturation, gamma, sharp] = CINEMA_SHOTS[shot].look;
  return `eq=contrast=${contrast}:brightness=${brightness}:saturation=${saturation}:gamma=${gamma}:gamma_weight=0.82,unsharp=5:5:${sharp}:3:3:0`;
};

/** Filterketten von `[from]` nach `[to]`: die Fahrt liegt bildfüllend über dem Spiel, solange ihre Abschnitte laufen. */
export function cinemaChains({ cinema, segments, fps, width, height, from, to, id, retime, tint = () => "", zone = null, protectedFrames = [] }) {
  const own = segments.filter((s) => s.tag === "cine");
  if (!own.length) return [`[${from}]null[${to}]`];
  const lead = segments.slice(0, segments.indexOf(own[0])).reduce((sum, s) => sum + s.frames, 0);
  const frames = own.reduce((sum, s) => sum + s.frames, 0);
  const at = lead / fps, end = (lead + frames) / fps, half = 0.5 / fps;
  // Nach Tempoänderungen zählt das fertige Bild. Die obere Ansicht bleibt während
  // der kompletten Schusssperre stehen, auch wenn Rundung die Grenze verschiebt.
  const safe = zone ? protectedFrames.filter(([a, b]) => a < lead + frames && b >= lead)
    .map(([a, b]) => `*not(between(t,${n((a - 0.5) / fps)},${n((b + 0.5) / fps)}))`).join("") : "";
  const filter = filterId(cinema.filter);
  // Die stehende Kamera setzt den Spieler rechts der Mitte. In 9:16 das obere Fenster
  // proportional füllen und den Ausschnitt zum Spieler schieben. Das untere Bild läuft weiter.
  const fit = zone
    ? `scale=${width}:${height}:force_original_aspect_ratio=increase:force_divisible_by=2:flags=lanczos,crop=${width}:${height}:(iw-ow)*0.82:(ih-oh)/2`
    : `scale=${width}:${height}:flags=bicubic`;
  const look = [tint(`${id}y`) || (filter ? "" : cinemaLook(cinema.shot)), "format=yuv420p"].filter(Boolean).join(",");
  return [
    `${cinema.input}setpts=PTS-STARTPTS,${fit},setsar=1,settb=1/15360[${id}r]`,
    ...retime(own.map((s) => ({ ...s, from: Math.max(0.0005, s.from - cinema.from), to: s.to - cinema.from, take: 0 })), frames, { fps, input: `[${id}r]`, to: `${id}t`, id: `${id}t`, format: "format=yuv420p" }),
    ...(filter ? [filterGraph(filter, `${id}t`, `${id}l`, width, height)] : []),
    `[${id}${filter ? "l" : "t"}]${look},setpts=PTS-STARTPTS+${n(at)}/TB[${id}p]`,
    `[${from}][${id}p]overlay=${zone?.x ?? 0}:${zone?.y ?? 0}:eof_action=pass:enable='between(t,${n(at - half)},${n(end - half)})${safe}',format=yuv420p[${to}]`,
  ];
}

/** So lange klingt ein Schuss höchstens in normalem Tempo weiter (Sekunden). */
const RING = 0.9;

/**
 * Schüsse einer Fahrt in normalem Tempo: `{ at, from, to }`, `at` in Sekunden des fertigen Teils. So bleibt der Knall ein Knall,
 * während das Bild in Zeitlupe läuft. Der Ausschnitt endet vor dem nächsten Schuss, sonst wäre dieser doppelt zu hören.
 */
export function cinemaShots(segments, fps) {
  const total = segments.reduce((sum, s) => sum + s.frames, 0) / fps;
  const out = [];
  let frames = 0;
  for (const s of segments) {
    // Teilt die Musik einen Abschnitt, trägt nur sein Anfang den Schuss.
    if (s.shot !== undefined && Math.abs(s.from - s.shot) < 1 / fps) out.push({ at: frames / fps, from: s.from });
    frames += s.frames;
  }
  return out.map((s, i) => ({ ...s, to: s.from + Math.max(0.05, Math.min(RING, total - s.at, (out[i + 1]?.from ?? Infinity) - s.from - 0.01)) }));
}

/** Lautstärke des verlangsamten Tons; unter einem Viertel des Tempos ist nur noch Grollen übrig. */
export const cinemaVolume = (speed) => (speed >= 0.24 ? 0.4 : 0);
