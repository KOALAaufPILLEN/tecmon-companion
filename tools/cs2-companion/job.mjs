import { cleanEdit, cleanSceneEdit, cleanSceneFx } from "./video-edit.mjs";
import { cleanTitles, MAP_TITLE, TEAM_TITLE, cleanTeam } from "./title-looks.mjs";
import { cleanTitleMap } from "./title-map.mjs";
import { cleanMusic, cleanTrack } from "./video-music.mjs";
import { shareCode } from "./share-code.mjs";
import { SCENE_LIMIT } from "./scene-limit.mjs";
import { profileBadgeIds } from "./public/rewind/badges.js";
import { videoText } from "./public/rewind/video-text.js";
import { filterId } from "./video-filters.mjs";
import { cleanOthers, cleanSkins } from "./skin-swap.mjs";
import { cleanAgents, cleanChicken, cleanChickenLook } from "./agent-swap.mjs";
import { cleanEnemies, enemyTakes, MAX_ENEMY_TAKES } from "./enemy-view.mjs";
import { cinemaTakes, cleanCinema, MAX_CINEMA, MAX_HERO, safeShortHero } from "./cinema-shots.mjs";
import { cleanMoments } from "./demo-moments.mjs";
import { cleanDemos } from "./multi-demo.mjs";
import { cleanInputs, SHORT_GAMEPLAY_SECONDS } from "./input-overlay.mjs";
/** Versioned, data-only exchange format. Never accept game commands or paths here. */
export function validateJob(value) {
  const fail = () => {
    throw new Error("Ungültiger TecMon-Auftrag. Bitte erneut auf der Webseite exportieren.");
  };
  if (!value || value.format !== "tecmon-cs2-job" || value.version !== 1) fail();
  if (!Number.isFinite(value.tickRate) || value.tickRate < 16 || value.tickRate > 128) fail();
  if (!Array.isArray(value.sequences) || !value.sequences.length || value.sequences.length > SCENE_LIMIT)
    fail();
  const text = (v, max) =>
    typeof v === "string" ? v.replace(/[\x00-\x1f<>]/g, "").slice(0, max) : "";
  const style = value.branding ?? {};
  if (!style || typeof style !== "object" || Array.isArray(style)) fail();
  for (const field of ["enabled", "intro", "outro"])
    if (style[field] !== undefined && typeof style[field] !== "boolean") fail();
  // Mehrere Demos in einem Video (multi-demo-v1): jede Szene nennt ihre Demo.
  const demos = cleanDemos(value.demos, fail);
  const edit = cleanEdit(style.edit);
  // Die Holo-Karte zeigt den Boden einer einzigen Demo.
  const map = demos ? null : cleanTitleMap(style.map);
  // Das Team-Intro braucht einen Namen; das Logo ist eine Kennung aus der festen Liste.
  const team = cleanTeam(style.team);
  const titles = cleanTitles(style.titles, map, team);
  const music = cleanMusic(style.music);
  const branding = {
    // Alte Aufträge dürfen die Felder noch enthalten, die Videoteile sind jetzt fest.
    enabled: true,
    intro: true,
    outro: true,
    subtitle: text(style.subtitle, 100),
    // Video-Stil aus dem geprüften Paket: "a" (Neon-Raster) oder "b" (Hologramm). Unbekannt = "a".
    style: style.style === "b" ? "b" : "a",
    // Filter für Intro, Titel, Spielerwechsel und Outro (video-filter-v1); unbekannt = keiner.
    ...(filterId(style.filter) ? { filter: style.filter } : {}),
    // Edit-Stil (video-edit-v1): Zeitlupe und Effekte auf Treffern; unbekannt = normaler Schnitt.
    ...(edit ? { edit } : {}),
    // Aussehen von Intro und Outro (title-looks-v1), einzeln gewählt; unbekannt = Rewind. Weglassen geht nicht.
    ...(titles ? { titles } : {}),
    // Holo-Karte (title-looks-v2): Boden, Weg und Plätze der Kills aus der Demo, nur ganze Zahlen.
    ...(titles && Object.values(titles).includes(MAP_TITLE) ? { map } : {}),
    // Team-Intro (title-looks-v3): Teamname, Logo-Kennung und wahlweise der Gegner.
    ...(titles?.intro === TEAM_TITLE ? { team } : {}),
    // Musik (video-music-v1): nur die Kennung eines Titels aus dem festen Katalog; unbekannt = ohne Musik.
    ...(music ? { music } : {}),
  };
  // X-Ray (Gegner durch Waende) ist Standard; nur ein ausdrueckliches false schaltet es ab.
  if (value.xray !== undefined && typeof value.xray !== "boolean") fail();
  const xray = value.xray !== false;
  // YouTube Short (shorts-v1): Hochkant-Video 1080 × 1920; braucht das Branding (Schrift, Logo).
  if (value.short !== undefined && typeof value.short !== "boolean") fail();
  const short = value.short === true;
  let ticks = 0;
  const sequences = value.sequences.map((s) => {
    if (
      !s ||
      !Number.isSafeInteger(s.startTick) ||
      !Number.isSafeInteger(s.endTick) ||
      s.startTick < 0 ||
      s.endTick <= s.startTick ||
      s.endTick > 100_000_000
    )
      fail();
    if (typeof s.steamId !== "string" || !/^\d{17}$/.test(s.steamId)) fail();
    const account = BigInt(s.steamId) - 76561197960265728n;
    if (account < 1n || account > 4294967295n) fail();
    // spec_player-Wert des Spielers (Controller-Index, 1-64). Optional: ältere Webseiten senden ihn nicht.
    if (s.slot !== undefined && (!Number.isSafeInteger(s.slot) || s.slot < 1 || s.slot > 64)) fail();
    if (demos ? !(Number.isSafeInteger(s.demo) && s.demo >= 0 && s.demo < demos.length) : s.demo !== undefined) fail();
    ticks += s.endTick - s.startTick;
    // Das Video darf beliebig lang sein; eine einzelne Szene über 20 Minuten gibt es in keinem Match.
    if ((s.endTick - s.startTick) / value.tickRate > 1200) fail();
    const cuts = cameraCuts(s.cuts, s.startTick, s.endTick, fail);
    const kills = killMarks(s.kills, s.startTick, s.endTick, fail);
    // Nur aufsteigende Ticks der aufgenommenen Spieler. Keine Namen oder Waffendaten.
    const fire = s.fire === undefined ? [] : s.fire;
    if (!Array.isArray(fire) || fire.length > 2048 || fire.some((t, i) =>
      !Number.isSafeInteger(t) || t < s.startTick || t > s.endTick || (i > 0 && t <= fire[i - 1]))) fail();
    // Only the website's fixed badge keys. No user-provided artwork, labels or URLs.
    if (s.badges !== undefined && (!Array.isArray(s.badges) || s.badges.length > profileBadgeIds.length ||
        s.badges.some((id) => !profileBadgeIds.includes(id)))) fail();
    const badges = profileBadgeIds.filter((id) => s.badges?.includes(id));
    const badgeAt = badgeMarks(s.badgeAt, badges, s.startTick, s.endTick, fail);
    const skins = cleanSkins(s.skins, fail);
    const agents = cleanAgents(s.agents, fail);
    const others = cleanOthers(s.others, s.steamId, fail, cleanAgents);
    const chicken = cleanChicken(s.chicken, fail);
    const chickenLook = cleanChickenLook(s.chickenLook, fail);
    if (chickenLook && chicken === undefined) fail();
    if (s.keepStickers !== undefined && typeof s.keepStickers !== "boolean") fail();
    const fx = edit?.style === "mix" ? cleanSceneFx(s.fx) : [];
    const cut = cleanSceneEdit(s.edit);
    const track = music && cleanTrack(s.track);
    // Eingaben nur aus dem Auftrag, nie aus lokalen Tastatur- oder Mausereignissen.
    const inputs = cleanInputs(s.inputs, s.startTick, s.endTick, fail);
    const deathcam = text(s.deathcam, 32).trim();
    // Gegner-Sicht (enemy-view-v1): nur neben der eigenen Sicht, nie in einer Deathcam.
    const enemies = cleanEnemies(s.enemies, { steamId: s.steamId, slot: s.slot, kills }, fail);
    // Im Short ist nur das stehende Heldenbild nach der Schussfolge erlaubt.
    const cinema = cleanCinema(s.cinema, { startTick: s.startTick, endTick: s.endTick, tickRate: value.tickRate, cuts, deathcam }, fail);
    // Was die Demo über den Moment verrät (demo-moments-v1): nur Zahlen für die Effekte, nie eine Anzeige.
    const moments = cleanMoments(s.moments, { startTick: s.startTick, endTick: s.endTick, kills }, fail);
    return {
      ...(demos ? { demo: s.demo } : {}),
      startTick: s.startTick,
      endTick: s.endTick,
      steamId: s.steamId,
      playerName: text(s.playerName, 64) || videoText.player,
      ...(s.slot === undefined ? {} : { slot: s.slot }),
      ...(cuts.length ? { cuts } : {}),
      // Filter nur für das Gameplay dieser Szene (video-filter-v1); unbekannt = keiner.
      ...(filterId(s.filter) ? { filter: s.filter } : {}),
      // Mehrfach-Kill-Anzeige (kill-badge-v1): [Tick, Kill-Nummer in der Runde, Kopfschuss 0/1].
      ...(kills.length ? { kills } : {}),
      ...(fire.length ? { fire: [...fire] } : {}),
      // Eigene Effekte dieser Szene (video-edit-v8): nur bekannte Kennungen, nur im Effekt-Modus.
      ...(fx.length ? { fx } : {}),
      // Eigener Schnitt dieser Szene (video-edit-v9): Zeitlupe und Effekte statt der Wahl fürs ganze Video.
      ...(cut ? { edit: cut } : {}),
      // Eigener Titel dieser Szene (video-music-v2), nur wenn das Video Musik hat.
      ...(track && track !== music.track ? { track } : {}),
      ...(badges.length ? { badges } : {}),
      // Erst in dieser Szene verdient (badge-times-v1): [Kennung, Tick]. Fehlt das Feld, warten nur Serien auf ihren Kill.
      ...(badges.length && badgeAt ? { badgeAt } : {}),
      // Deathcam (deathcam-label-v1): Name des Sterbenden für „DEATHCAM: Name“ oben im Video.
      ...(deathcam ? { deathcam } : {}),
      // Skin-Tausch (skin-swap-v1): nur Zahlen, Waffe aus SKIN_WEAPONS.
      ...(skins.length ? { skins } : {}),
      // Agenten-Tausch (agent-swap-v1): nur Nummern aus AGENTS, je Seite.
      ...(agents ? { agents } : {}),
      // Skins und Agenten weiterer Spieler der Szene (skin-others-v1).
      ...(others.length ? { others } : {}),
      // Huhn-Modus (chicken-v1): Größe des Huhns für diesen Spieler.
      ...(chicken !== undefined ? { chicken } : {}),
      // Huhn-Rasse und Farbe (chicken-breed-v1).
      ...(chickenLook ? { chickenLook } : {}),
      // Original-Sticker der getauschten Waffen behalten (skin-stickers-v1).
      ...(s.keepStickers === true && skins.length ? { keepStickers: true } : {}),
      // Tasten, Mausweg und Waffenplatz je Messpunkt (input-overlay-v1).
      ...(inputs && !deathcam ? { inputs } : {}),
      // Getötete Gegner, deren Sicht kurz mit ins Bild kommt (enemy-view-v1).
      ...(enemies.length && !deathcam ? { enemies } : {}),
      // Außenkamera aus geprüften Zahlen (cinema-shot-v1).
      ...(cinema && (!short || (!demos && !cuts.length && safeShortHero(cinema, kills, fire, value.tickRate))) ? { cinema } : {}),
      ...(moments && !deathcam ? { moments } : {}),
    };
  });
  if (demos?.some((_, i) => !sequences.some((s) => s.demo === i))) fail();
  if (sequences.reduce((sum, s) => sum + (s.enemies?.length ?? 0), 0) > MAX_ENEMY_TAKES) fail();
  if (sequences.filter((s) => s.cinema).length > MAX_CINEMA) fail();
  if (sequences.filter((s) => s.cinema?.shot === "hero").length > (short ? 1 : MAX_HERO)) fail();
  if (short && ticks / value.tickRate > SHORT_GAMEPLAY_SECONDS)
    throw new Error("Ein YouTube Short darf inklusive Intro und Outro höchstens 3 Minuten lang sein. Bitte höchstens 2:50 Spielszenen auswählen.");
  return {
    format: "tecmon-cs2-job",
    version: 1,
    title: text(value.title, 100) || "Highlights",
    map: demos ? demos[0].map : text(value.map, 64),
    tickRate: value.tickRate,
    ...(demos ? { demos } : {}),
    ...(demos || value.shareCode === undefined ? {} : { shareCode: shareCode(value.shareCode) }),
    sequences,
    branding,
    xray,
    ...(short ? { short: true } : {}),
  };
}

/** Kills des Szenen-Spielers für die Anzeige im Video: nur Zahlen, aufsteigend, höchstens 10. */
export const MAX_KILLS = 10;
/** Sekunden ab Szenenbeginn, zu denen eine Badge verdient wird; null ohne badge-times-v1. */
export const badgeSeconds = (sequence, tickRate, last = Infinity) => sequence.badgeAt
  ? Object.fromEntries(sequence.badgeAt.map(([id, tick]) => [id, Math.min(last, (tick - sequence.startTick) / tickRate)]))
  : null;

/** Capability: Badges erscheinen erst ab ihrem Moment in der Szene. */
export const BADGE_TIMES_CAPABILITY = "badge-times-v1";
function badgeMarks(value, badges, startTick, endTick, fail) {
  if (value === undefined) return null;
  if (!Array.isArray(value) || value.length > badges.length) fail();
  const seen = new Set();
  return value.map((mark) => {
    if (!Array.isArray(mark) || mark.length !== 2) fail();
    const [id, tick] = mark;
    if (!badges.includes(id) || seen.has(id)) fail();
    if (!Number.isSafeInteger(tick) || tick < startTick || tick > endTick) fail();
    seen.add(id);
    return [id, tick];
  });
}

function killMarks(value, startTick, endTick, fail) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_KILLS) fail();
  let last = -1;
  return value.map((k) => {
    if (!Array.isArray(k) || k.length !== 3) fail();
    const [tick, n, hs] = k;
    if (!Number.isSafeInteger(tick) || tick < startTick || tick > endTick || tick < last) fail();
    if (!Number.isSafeInteger(n) || n < 1 || n > 10 || (hs !== 0 && hs !== 1)) fail();
    last = tick;
    return [tick, n, hs];
  });
}

/**
 * Kameraschnitte innerhalb einer Szene: "free" springt auf einen festen Punkt
 * (Position in Spieleinheiten, Blick in Grad), "player" zurueck in die
 * Egoansicht des Szenen-Spielers. Nur Zahlen, keine Befehle.
 */
export const MAX_CUTS = 12;
const COORD = 65536;
function cameraCuts(value, startTick, endTick, fail) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_CUTS) fail();
  const num = (v, max) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max ? v : fail());
  let last = -1;
  return value.map((c) => {
    if (!c || typeof c !== "object" || !Number.isSafeInteger(c.tick)) fail();
    if (c.tick < startTick || c.tick >= endTick || c.tick < last) fail();
    last = c.tick;
    if (c.kind === "player") return { tick: c.tick, kind: "player" };
    if (c.kind === "free") return { tick: c.tick, kind: "free", ...view(c, num) };
    if (c.kind === "follow") {
      const range = (v, min, max) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 10) / 10 : fail());
      return {
        tick: c.tick,
        kind: "follow",
        distance: range(c.distance, FOLLOW.distance[0], FOLLOW.distance[1]),
        height: range(c.height, FOLLOW.height[0], FOLLOW.height[1]),
        orbit: range(c.orbit, FOLLOW.orbit[0], FOLLOW.orbit[1]),
        // Startwinkel um den Spieler (180 = von vorn, Spieler-Intro); fehlt bei älteren Webseiten.
        angle: c.angle === undefined ? 0 : range(c.angle, FOLLOW.angle[0], FOLLOW.angle[1]),
      };
    }
    if (c.kind !== "path" || !Array.isArray(c.keys) || c.keys.length < 2 || c.keys.length > MAX_KEYS) fail();
    let previous = c.tick - 1;
    const keys = c.keys.map((k) => {
      if (!k || typeof k !== "object" || !Number.isSafeInteger(k.tick) || k.tick <= previous || k.tick > endTick) fail();
      previous = k.tick;
      return { tick: k.tick, ...view(k, num) };
    });
    if (keys[0].tick !== c.tick) fail();
    return { tick: c.tick, kind: "path", keys };
  });
}

/** Position in Spieleinheiten und Blick in Grad, auf zwei Nachkommastellen. */
function view(c, num) {
  return {
    x: Math.round(num(c.x, COORD) * 100) / 100,
    y: Math.round(num(c.y, COORD) * 100) / 100,
    z: Math.round(num(c.z, COORD) * 100) / 100,
    pitch: Math.round(num(c.pitch, 89) * 100) / 100,
    yaw: Math.round(num(c.yaw, 360) * 100) / 100,
  };
}

/**
 * Kamerafahrten ("path") und Verfolger-Kamera ("follow") steuert das
 * TecMon-Skript in HLAE.
 */
export const MAX_KEYS = 8;
export const FOLLOW = { distance: [40, 800], height: [-200, 400], orbit: [-180, 180], angle: [-180, 180] };
export const scriptedCut = (c) => c.kind === "path" || c.kind === "follow";
export const needsScript = (job) => job.sequences.some((s) => s.cinema || (s.cuts || []).some(scriptedCut));

/** Feste Kamerapunkte eines Auftrags (Startpunkt jeder Kamerafahrt) mit eigener ID. */
export function jobCameras(job, newId) {
  const list = [];
  job.sequences.forEach((s, i) =>
    (s.cuts || []).forEach((c, j) => {
      // Eine Kamerafahrt beginnt am ersten Wegpunkt.
      const p = c.kind === "free" ? c : c.kind === "path" ? c.keys[0] : null;
      if (!p) return;
      list.push({ sequence: i, tick: c.tick, id: newId(), name: `TecMon ${i + 1}.${j + 1}`, x: p.x, y: p.y, z: p.z, pitch: p.pitch, yaw: p.yaw });
    }),
  );
  return list;
}

export function recordingConfig(job, demoPath, outputFolderPath, quality, cameras = []) {
  job = validateJob(job);
  return {
    demoPath,
    outputFolderPath,
    recordingSystem: "HLAE",
    recordingOutput: "video",
    encoderSoftware: "FFmpeg",
    width: quality === "1080p60" ? 1920 : 1280,
    height: quality === "1080p60" ? 1080 : 720,
    framerate: quality === "1080p60" ? 60 : 30,
    closeGameAfterRecording: true,
    concatenateSequences: true,
    ffmpegSettings: {
      audioBitrate: 192,
      constantRateFactor: 16,
      customLocationEnabled: false,
      customExecutableLocation: "",
      videoContainer: "mp4",
      videoCodec: "libx264",
      audioCodec: "aac",
      inputParameters: "",
      outputParameters: "",
    },
    sequences: [...job.sequences.map((s, i) => ({
      number: i + 1,
      startTick: s.startTick,
      endTick: s.endTick,
      showOnlyDeathNotices: false,
      deathNoticesDuration: 5,
      showXRay: job.xray,
      showAssists: true,
      playerVoicesEnabled: false,
      recordAudio: true,
      playersOptions: [
        {
          steamId: s.steamId,
          playerName: s.playerName.replace(/[";\\]/g, ""),
          showKill: true,
          highlightKill: false,
          isVoiceEnabled: false,
        },
      ],
      playerCameras: [
        // Beginnt die Szene mit einem festen Punkt, nicht vorher noch auf den Spieler schalten.
        ...(["free", "path"].includes(s.cuts?.[0]?.kind) && s.cuts[0].tick === s.startTick
          ? []
          : [{ tick: s.startTick, playerSteamId: s.steamId, playerName: s.playerName }]),
        // Die Verfolger-Kamera schaut auf den Szenen-Spieler; HUD und Name bleiben seine.
        ...(s.cuts || [])
          .filter((c) => c.kind === "player" || (c.kind === "follow" && c.tick !== s.startTick))
          .map((c) => ({ tick: c.tick, playerSteamId: s.steamId, playerName: s.playerName })),
      ],
      cameras: cameras
        .filter((c) => c.sequence === i)
        .map((c) => ({ tick: c.tick, id: c.id, name: c.name, color: "#ffd23f" })),
    })), ...enemyTakes(job).map((e) => enemySequence(job, e)), ...cinemaTakes(job, enemyTakes(job).length).map((c) => cinemaSequence(job, c))],
  };
}

/** Dieselben Ticks noch einmal mit der Außenkamera, ohne HUD und Waffe im Bild (cinema-shot-v1). Der Ton dient nur dem Abgleich mit der Szene. */
function cinemaSequence(job, take) {
  const s = job.sequences[take.scene];
  return {
    number: take.number,
    cinemaView: true,
    framerate: take.fps,
    dof: take.dof,
    ...(take.plate ? { plate: true } : {}),
    startTick: take.startTick,
    endTick: take.endTick,
    showOnlyDeathNotices: false,
    deathNoticesDuration: 5,
    // Umrisse der Spieler durch Wände wie in den normalen Szenen (Nutzer, 31.12.2026: „es fehlt … der umriss des charakters“).
    // Im Heldenbild wären die Umrisse der anderen ein Teil der Figur. Im Gegenschuss steht der Gegner groß vorn und würde ganz rot.
    showXRay: job.xray && take.shot !== "hero" && take.shot !== "reverse",
    showAssists: true,
    playerVoicesEnabled: false,
    recordAudio: !take.plate,
    playersOptions: [],
    playerCameras: [{ tick: take.startTick, playerSteamId: s.steamId, playerName: s.playerName }],
    cameras: [],
  };
}

/** Dieselben Ticks noch einmal aus der Sicht des Getöteten, ohne Ton; der Killfeed zeigt weiter den Kill des Spielers. */
function enemySequence(job, take) {
  const s = job.sequences[take.scene];
  return {
    number: take.number,
    enemyView: true,
    startTick: take.startTick,
    endTick: take.endTick,
    showOnlyDeathNotices: false,
    deathNoticesDuration: 5,
    showXRay: false,
    showAssists: true,
    playerVoicesEnabled: false,
    recordAudio: false,
    playersOptions: [{ steamId: s.steamId, playerName: s.playerName.replace(/[";\\]/g, ""), showKill: true, highlightKill: false, isVoiceEnabled: false }],
    playerCameras: [{ tick: take.startTick, playerSteamId: take.steamId, playerName: take.playerName }],
    cameras: [],
  };
}
