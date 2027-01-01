/**
 * Lineups üben (Nutzerentscheid 20.12.2026, „Lineups üben und Kaufzeit-Tipps“, alles wie empfohlen).
 *
 * Die Webseite schickt mit `lineup-practice-v1` nur Zahlen und feste Kennungen (`cleanLineupJob()`); der Companion
 * schreibt daraus eigene cfg-Dateien für einen eigenen Übungsserver: `setpos`/`setang` an den Abwurfpunkt eines
 * Pro-Lineups, dazu drei Tasten (zum Lineup, nächstes Lineup, letzte Granate nochmal). Der Spieler lädt sie selbst
 * mit `exec tecmon_practice` oder startet CS2 über den Steam-Link mit `+map … +exec tecmon_practice`.
 *
 * Grenzen: nur eigene Dateien (`LINEUP_FILES`) im CS2-cfg-Ordner, kein freier Text in Befehlen, kein `say` (Tasten
 * bleiben nach dem Üben belegt, auf offiziellen Servern lehnt CS2 die Cheat-Befehle ab, ein `say` würde dort aber
 * schreiben). Keine Eingaben an das Spiel, kein Zugriff auf den Spielprozess.
 *
 * Für die Kaufzeit-Blase lädt der Companion höchstens einmal am Tag die wiederkehrenden Pro-Lineups von der festen
 * Adresse `PRO_LINEUPS_URL` (nur Zahlen, streng geprüft, im Profil zwischengespeichert) und fehlende Radarbilder
 * nur aus der festen Liste `WEB_RADARS` (Größe und SHA-256 fest). Bilder zu den Lineups (Aufnahmen im Übungsserver,
 * `LINEUP_SHOTS`) lädt er nur, solange die Karte „Lineups üben“ offen ist, und nur die Dateien dieser Liste.
 */
import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, unlink, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { cleanLaunchOptions, CHAT_LAUNCH_OPTIONS } from "./chat-translate.mjs";
import { radarFile } from "./radars.mjs";
import { LINEUP_SHOTS } from "./lineup-shots.mjs";
import { ATLAS_COUNTS, atlasJob, createAtlas } from "./lineup-atlas.mjs";
import { t } from "./speech.mjs";

export const LINEUP_PRACTICE_CAPABILITY = "lineup-practice-v1";
/** Karten mit Pro-Lineups auf der Webseite und eigenem Radarbild; nur diese nimmt der Companion an. */
export const LINEUP_MAPS = ["de_mirage", "de_dust2", "de_inferno", "de_ancient", "de_anubis", "de_nuke", "de_overpass", "de_train", "de_vertigo", "de_cache", "de_cbble"];
export const LINEUP_KINDS = ["smoke", "flash", "molotov", "he"];
export const MAX_LINEUPS = 10;
/** Tasten für den Übungsserver, in dieser Reihenfolge; Tasten des Chat-Übersetzers werden übersprungen. */
export const PRACTICE_KEYS = ["F5", "F6", "F7", "F8", "F9", "F10", "F11"];
export const PRACTICE_EXEC = "exec tecmon_practice";
export const LINEUP_FILES = ["tecmon_practice.cfg", "tecmon_practice_server.cfg", ...Array.from({ length: MAX_LINEUPS }, (_, i) => `tecmon_lineup_${i + 1}.cfg`)];
const PLACE = /^[A-Za-z0-9]{1,32}$/;
const LIMIT = 16384;

/* ---------- Auftrag der Webseite prüfen ---------- */

const num = (v, min, max) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);

/** Ein Lineup mit Haltung prüfen; ungültig = null. Gleicher Aufbau wie `PracticeLineup` der Webseite. */
export function cleanLineup(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (!LINEUP_KINDS.includes(raw.kind) || (raw.side !== "t" && raw.side !== "ct")) return null;
  if (!Array.isArray(raw.from) || raw.from.length !== 3 || !Array.isArray(raw.to) || raw.to.length !== 2 || !Array.isArray(raw.aim) || raw.aim.length !== 2) return null;
  const from = raw.from.map((v) => num(v, -LIMIT, LIMIT));
  const to = raw.to.map((v) => num(v, -LIMIT, LIMIT));
  const pitch = num(raw.aim[0], -90, 90), yaw = num(raw.aim[1], -360, 360);
  if (from.includes(null) || to.includes(null) || pitch === null || yaw === null) return null;
  if (![null, "left", "right", "both"].includes(raw.click ?? null)) return null;
  for (const key of ["jump", "duck", "walk"]) if (raw[key] !== undefined && typeof raw[key] !== "boolean") return null;
  const move = raw.move ?? [];
  if (!Array.isArray(move) || move.length > 4 || !move.every((k) => ["w", "a", "s", "d"].includes(k)) || new Set(move).size !== move.length) return null;
  const out = {
    kind: raw.kind,
    side: raw.side,
    from: from.map(Math.round),
    aim: [Math.round(pitch * 10) / 10, Math.round(yaw * 10) / 10],
    to: to.map(Math.round),
    jump: raw.jump === true,
    duck: raw.duck === true,
    click: raw.click ?? null,
    move: ["w", "a", "s", "d"].filter((k) => move.includes(k)),
    walk: raw.walk === true,
  };
  if (raw.moving === true) out.moving = true;
  if (raw.air === true && !out.jump) out.air = true;
  if (typeof raw.place === "string" && PLACE.test(raw.place)) out.place = raw.place;
  if (typeof raw.target === "string" && PLACE.test(raw.target)) out.target = raw.target;
  return out;
}

// Diese gerundete Demoposition liegt auf Dust II im Kistenstapel. Das gilt auch
// für ältere Übungslisten und den Pro-Index der Webseite.
function practiceSpot(map, lineup) {
  if (!lineup) return false;
  const [x, y, z] = lineup.from;
  return !(map === "de_dust2" && x === -492 && y === -228 && z === 0);
}

/** Auftrag `{ version: 1, map, lineups }` prüfen; ungültige Lineups fallen weg, ohne gültiges = Fehler. */
export function cleanLineupJob(raw) {
  if (!raw || typeof raw !== "object" || raw.version !== 1) throw new Error("Unbekanntes Lineup-Format.");
  if (!LINEUP_MAPS.includes(raw.map)) throw new Error("Für diese Karte gibt es keine Lineups zum Üben.");
  if (!Array.isArray(raw.lineups)) throw new Error("Keine Lineups im Auftrag.");
  const lineups = raw.lineups.slice(0, MAX_LINEUPS).map(cleanLineup).filter(l => practiceSpot(raw.map, l));
  if (!lineups.length) throw new Error("Keine gültigen Lineups im Auftrag.");
  return { version: 1, map: raw.map, lineups };
}

/* ---------- Tasten und cfg-Dateien ---------- */

/** Drei freie Tasten: Standard F5/F6/F7, belegte Chat-Tasten werden übersprungen. */
export function practiceKeys(chatKeys = {}) {
  const taken = new Set([chatKeys?.all, chatKeys?.team].filter((k) => PRACTICE_KEYS.includes(k)));
  const free = PRACTICE_KEYS.filter((k) => !taken.has(k));
  return { jump: free[0], next: free[1], rethrow: free[2] };
}

const KIND_WORD = { smoke: "Smoke", flash: "Flash", he: "HE" };
const kindWord = (l) => (l.kind === "molotov" ? (l.side === "ct" ? "Brandgranate" : "Molotov") : KIND_WORD[l.kind]);
const GIVE = { smoke: "weapon_smokegrenade", flash: "weapon_flashbang", he: "weapon_hegrenade" };
const giveName = (l) => (l.kind === "molotov" ? (l.side === "ct" ? "weapon_incgrenade" : "weapon_molotov") : GIVE[l.kind]);
export const MOVE_WORD = { w: "nach vorn laufen (W)", s: "rückwärts laufen (S)", a: "nach links laufen (A)", d: "nach rechts laufen (D)", aw: "schräg vorn links (W + A)", dw: "schräg vorn rechts (W + D)", as: "schräg hinten links (S + A)", ds: "schräg hinten rechts (S + D)" };

/** Wurfart in Worten, wie auf der Webseite (`poseLabels()`): „Sprungwurf, Linksklick“. */
export function techniqueText(l) {
  const out = [];
  const move = l.move?.length ? MOVE_WORD[[...l.move].sort().join("")] : null;
  if (l.jump) out.push(t("Sprungwurf"));
  else if (l.air) out.push(t("in der Luft ohne erfasste Sprungtaste"));
  if (move) out.push(l.walk ? t("{move}, gehend", { move: t(move) }) : t(move));
  else if (l.moving) out.push(t("im Laufen"));
  if (!l.jump && !l.air && !move && !l.moving) out.push(t("stehend"));
  if (l.duck) out.push(t("geduckt"));
  if (l.click === "left") out.push(t("Linksklick"));
  else if (l.click === "right") out.push(t("Rechtsklick"));
  else if (l.click === "both") out.push(t("Links + Rechts"));
  return out.join(", ");
}

/** Für die CS2-Konsole nur einfache Zeichen (Umlaute umschreiben, sonst nur Buchstaben, Ziffern, Satzzeichen). */
const consoleText = (text) =>
  text.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss").replace(/[^A-Za-z0-9 ,.()+=/:_-]/g, "");
const angle = (v) => (Math.round(v * 10) / 10).toFixed(1);

/** Einstellungen für den eigenen Übungsserver. Auf offiziellen Servern lehnt CS2 diese Befehle ab. */
export function practiceServerCfg() {
  return [
    "// TecMon Companion: Einstellungen fuer deinen eigenen Uebungsserver (Lineups ueben). Wird ueberschrieben.",
    "// Wirkt nur auf einem eigenen Server; offizielle Server lehnen diese Befehle ab.",
    "sv_cheats 1",
    "bot_kick",
    "mp_warmup_end",
    "mp_freezetime 0",
    "mp_roundtime 60",
    "mp_roundtime_defuse 60",
    "mp_roundtime_hostage 60",
    "mp_buy_anywhere 1",
    "mp_buytime 9999",
    "mp_startmoney 60000",
    "mp_maxmoney 60000",
    "mp_ignore_round_win_conditions 1",
    "mp_respawn_on_death_t 1",
    "mp_respawn_on_death_ct 1",
    "sv_infinite_ammo 1",
    "ammo_grenade_limit_total 5",
    "sv_grenade_trajectory_prac_pipreview 1",
    "sv_grenade_trajectory_prac_trailtime 8",
    "",
  ].join("\n");
}

/** Einstieg: Server einstellen und die drei Tasten auf das erste Lineup legen. */
export function practiceCfg(job, keys) {
  const count = job?.lineups?.length || 0;
  const head = `// TecMon Companion: Lineups ueben${count ? ` auf ${job.map}` : ""}. Einmal in der Konsole: ${PRACTICE_EXEC}\n`;
  if (!count) return `${head}echo "TecMon: Keine Lineups. Auf tecmon.online oder im Companion Lineups waehlen."\n`;
  return head
    + "exec tecmon_practice_server\n"
    + `bind "${keys.jump}" "exec tecmon_lineup_1"\n`
    + `bind "${keys.next}" "exec tecmon_lineup_1"\n`
    + `bind "${keys.rethrow}" "sv_rethrow_last_grenade"\n`
    + `echo "TecMon: ${count} Lineups auf ${job.map}. ${keys.jump} = zum Lineup, ${keys.next} = weiter, ${keys.rethrow} = letzte Granate nochmal."\n`;
}

/** Ein Lineup: Granate geben, an den Abwurf stellen, Blick setzen, Tasten weiterschalten, Wurfart in die Konsole. */
export function lineupCfg(job, index, keys) {
  const l = job.lineups[index], count = job.lineups.length, n = index + 1, next = (index + 1) % count + 1;
  const route = [l.place ? `von ${l.place}` : "", l.target ? `nach ${l.target}` : ""].filter(Boolean).join(" ");
  const info = consoleText(`TecMon Lineup ${n}/${count} (${job.map}): ${kindWord(l)} ${l.side.toUpperCase()}${route ? `, ${route}` : ""}. ${techniqueText(l)}.`);
  return [
    `// TecMon Companion: Lineup ${n} von ${count} auf ${job.map}. Wird ueberschrieben.`,
    "exec tecmon_practice_server",
    `give ${giveName(l)}`,
    `use ${giveName(l)}`,
    `setpos ${l.from[0]} ${l.from[1]} ${l.from[2] + 1}`,
    `setang ${angle(l.aim[0])} ${angle(l.aim[1])} 0`,
    `bind "${keys.jump}" "exec tecmon_lineup_${n}"`,
    `bind "${keys.next}" "exec tecmon_lineup_${next}"`,
    `echo "${info}"`,
    "",
  ].join("\n");
}

/** Konsolenzeile für den Start ohne Steam-Link (CS2 läuft schon). */
export const consoleStart = (map) => `map ${map}; ${PRACTICE_EXEC}`;

/** Steam-Link: CS2 mit den Startoptionen des Chat-Übersetzers, Wettkampf-Regeln, Karte und Übungs-cfg starten. */
export function practiceLaunchUrl(map, options = CHAT_LAUNCH_OPTIONS) {
  if (!LINEUP_MAPS.includes(map)) throw new Error("Unbekannte Karte.");
  const extra = `+game_type 0 +game_mode 1 +map ${map} +exec tecmon_practice`;
  let line;
  // Eigene Startoptionen behalten; sind sie zu lang oder ungültig, nur die Standardoptionen des Chat-Übersetzers.
  try { line = cleanLaunchOptions(`${options} ${extra}`); } catch { line = cleanLaunchOptions(`${CHAT_LAUNCH_OPTIONS} ${extra}`); }
  return `steam://run/730//${encodeURIComponent(line)}/`;
}

/* ---------- Pro-Lineups und Radarbilder von tecmon.online ---------- */

export const PRO_LINEUPS_URL = "https://tecmon.online/api/stats/pro?lineups=1";
export const PRO_LINEUPS_MAX_BYTES = 512 * 1024;
export const PRO_REFRESH_MS = 24 * 3600 * 1000;
export const PRO_RETRY_MS = 3600 * 1000;
export const FETCH_TIMEOUT_MS = 15000;
const PRO_PER_MAP = 40;
export const RADAR_BASE = "https://tecmon.online/companion/radar/";
/** Radarbilder der Webseite (512², aus `scripts/companion-radars.mjs` im Repo `tecmon`); nur diese Dateien, nur mit diesem Hash. */
export const WEB_RADARS = {
  de_mirage: { bytes: 19992, sha256: "a35e51cd287e20e7839ce1247429ef9e48a9b304da3a95504e1ca02203777b4d" },
  de_dust2: { bytes: 24055, sha256: "a1f0d265770e5784874d5fe759176ecd54e91c66f0586667b25c8fe50cd55190" },
  de_inferno: { bytes: 18114, sha256: "067d11fcd534a002ab05858e6868ad0508db16914e87f3c6fe9de3e9a45870f7" },
  de_ancient: { bytes: 13999, sha256: "31d712db7855a65219068def13cc91b7751b16989e33a460bd7b4322f3063a0b" },
  de_anubis: { bytes: 26400, sha256: "05b3bb11a6bbbcd7934dc23660827c2f4395c1f2942f43aac9190f7559440d55" },
  de_nuke: { bytes: 14454, sha256: "e40f8302dfd6479aa43d8267a0ef6d30fb107e6caea93d9bf430c7119c0310d6" },
  de_overpass: { bytes: 33034, sha256: "c0083224bba9d89873434f35c7b226b4cd13efa89b61da3671b60f49b2e72c9d" },
  de_train: { bytes: 17715, sha256: "ba1f5206c0deca00b73f538c191618a64c3755322d304a0e1e0d9af5f175e453" },
  de_vertigo: { bytes: 17614, sha256: "b991340a64f798cf655f7a9f02f431653d35e487466c4ef7ddfc8f9812791512" },
  de_cache: { bytes: 16622, sha256: "8ab922905f69082688e81d6708845970428911f4618321aa4552516d32805c37" },
  de_cbble: { bytes: 28683, sha256: "a095e0dbe4543ecc7b968e8e48e4d46c36777be2e531fc78a44ff5615fc2eb80" },
};
export const radarUrl = (map) => `${RADAR_BASE}${map}-v1.png`;

/** Übersicht der Webseite (`ProLineupIndex`) prüfen: nur `poses` der bekannten Karten, nur Zahlen und feste Wörter. */
export function cleanProLineups(raw) {
  if (!raw || typeof raw !== "object" || raw.version !== 1) return null;
  const maps = {};
  const poses = raw.poses && typeof raw.poses === "object" ? raw.poses : {};
  for (const map of LINEUP_MAPS) {
    if (!Array.isArray(poses[map])) continue;
    const list = [];
    for (const item of poses[map].slice(0, PRO_PER_MAP)) {
      const l = cleanLineup(item);
      const count = num(item?.count, 1, 1e6), players = num(item?.players, 1, 1e4);
      if (!practiceSpot(map, l) || count === null || players === null || !Number.isInteger(count) || !Number.isInteger(players)) continue;
      delete l.place; delete l.target;
      list.push({ ...l, count, players });
    }
    if (list.length) maps[map] = list.sort((a, b) => b.count - a.count || b.players - a.players);
  }
  const updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt.slice(0, 40) : null;
  return { version: 1, updatedAt, maps };
}

export const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export async function readLimited(response, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw new Error("Antwort zu groß.");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function writeAtomic(file, data) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, data, { flag: "wx" });
    await rename(temporary, file);
  } finally {
    await unlink(temporary).catch(() => {});
  }
}

/* ---------- Bilder zu den Lineups ---------- */

export const SHOT_BASE = "https://tecmon.online";
export const SHOT_MAX_BYTES = 200 * 1024;
/** Nach einem Fehlversuch frühestens nach dieser Zeit erneut laden. */
export const SHOT_RETRY_MS = 10 * 60 * 1000;
export const SHOT_VIEWS = ["a", "b"];
const SHOT_PATH = /^\/callouts\/lineups\/[a-z0-9-]{1,40}\.webp$/;
/** Toleranzen wie shotFor() der Webseite (lib/callouts/lineupShots.ts). */
const SHOT_MATCH = { from: 40, z: 48, to: 200, aim: 3 };
const yawDiff = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** Aufnahme zu einem Lineup: gleiche Karte, Granate und Seite, Standpunkt und Blick fast gleich; sonst null. */
export function shotFor(map, l) {
  let best = null, bestScore = Infinity;
  for (const shot of LINEUP_SHOTS) {
    const p = shot.pose;
    if (shot.map !== map || p.kind !== l?.kind || p.side !== l?.side) continue;
    const from = Math.hypot(p.from[0] - l.from[0], p.from[1] - l.from[1]);
    const aim = Math.max(Math.abs(p.aim[0] - l.aim[0]), yawDiff(p.aim[1], l.aim[1]));
    if (from > SHOT_MATCH.from || Math.abs(p.from[2] - l.from[2]) > SHOT_MATCH.z || aim > SHOT_MATCH.aim) continue;
    if (Math.hypot(p.to[0] - l.to[0], p.to[1] - l.to[1]) > SHOT_MATCH.to) continue;
    const score = from + (Math.abs(p.aim[0] - l.aim[0]) + yawDiff(p.aim[1], l.aim[1])) * 8;
    if (score < bestScore) { best = shot; bestScore = score; }
  }
  return best;
}

/** Bildeintrag aus der festen Liste oder null (Kennung und Ansicht nur aus LINEUP_SHOTS). */
export function shotImage(id, view) {
  if (!SHOT_VIEWS.includes(view)) return null;
  const image = LINEUP_SHOTS.find((s) => s.id === id)?.images?.[view];
  if (!image || !SHOT_PATH.test(image.file) || !/^[0-9a-f]{64}$/.test(image.sha256) || image.size > SHOT_MAX_BYTES) return null;
  return image;
}

export const isWebp = (bytes) => bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP";

/* ---------- Dienst ---------- */

/**
 * @param {object} o
 * @param {string} o.dir Profilordner (Liste `lineup-practice.json`, Pro-Cache `lineup-pro.json`)
 * @param {() => string} o.cfgDir CS2-cfg-Ordner oder ""
 * @param {() => object} o.chatKeys Tasten des Chat-Übersetzers `{ all, team }`
 * @param {() => string} o.launchOptions Startoptionen des Chat-Übersetzers
 * @param {string} o.radarDir eigener Radarordner
 * @param {() => boolean} o.allowed CS2-Paket installiert und Funktion an
 */
export async function createLineupPractice({ dir, cfgDir = () => "", chatKeys = () => ({}), launchOptions = () => CHAT_LAUNCH_OPTIONS, radarDir, allowed = () => true, request = fetch, now = () => Date.now(), userAgent = "TecMon-Companion" } = {}) {
  const jobFile = path.join(dir, "lineup-practice.json");
  const shotDir = path.join(dir, "lineup-shots");
  const proFile = path.join(dir, "lineup-pro.json");
  let job = null, pro = null, proAt = 0, proTried = 0, proError = "", proLoading = null, cfgError = "";
  let queue = Promise.resolve();
  const serial = (fn) => { const next = queue.catch(() => {}).then(fn); queue = next; return next; };
  try { job = cleanLineupJob(JSON.parse(await readFile(jobFile, "utf8"))); } catch { job = null; }
  try {
    const saved = JSON.parse(await readFile(proFile, "utf8"));
    pro = cleanProLineups(saved?.data);
    proAt = Number.isFinite(saved?.at) ? saved.at : 0;
    if (!pro) proAt = 0;
  } catch { pro = null; }
  const keys = () => practiceKeys(chatKeys());
  const atlas = createAtlas({
    request, allowed, now, userAgent, radarUrl, radars: WEB_RADARS,
    localRadar: (map) => radarDir ? radarFile(radarDir, map) : "",
    readLimited, retryMs: SHOT_RETRY_MS, timeout: FETCH_TIMEOUT_MS,
  });

  async function writeCfgs() {
    cfgError = "";
    const folder = cfgDir();
    if (!folder || !existsSync(folder)) return false;
    try {
      const k = keys();
      await writeAtomic(path.join(folder, "tecmon_practice_server.cfg"), practiceServerCfg());
      await writeAtomic(path.join(folder, "tecmon_practice.cfg"), practiceCfg(job, k));
      const count = job?.lineups.length || 0;
      for (let i = 0; i < MAX_LINEUPS; i++) {
        const file = path.join(folder, `tecmon_lineup_${i + 1}.cfg`);
        if (i < count) await writeAtomic(file, lineupCfg(job, i, k));
        else await rm(file, { force: true });
      }
      return true;
    } catch {
      cfgError = "Die Übungs-Dateien ließen sich nicht in den CS2-Ordner schreiben.";
      return false;
    }
  }

  async function saveJob() {
    await mkdir(dir, { recursive: true });
    if (job) await writeAtomic(jobFile, JSON.stringify(job));
    else await rm(jobFile, { force: true });
  }

  /* Pro-Lineups höchstens einmal am Tag, nach Fehlern frühestens nach einer Stunde erneut. */
  function refreshPro({ force = false } = {}) {
    if (!allowed()) return Promise.resolve(false);
    if (proLoading) return proLoading;
    const t = now();
    if (!force && ((pro && t - proAt < PRO_REFRESH_MS) || t - proTried < PRO_RETRY_MS)) return Promise.resolve(false);
    proTried = t;
    proLoading = (async () => {
      try {
        const response = await request(PRO_LINEUPS_URL, { redirect: "error", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { accept: "application/json", "user-agent": userAgent } });
        if (response.status === 503) throw new Error("tecmon.online ist gerade in Wartung.");
        if (!response.ok || !response.body) throw new Error("Pro-Lineups gerade nicht erreichbar.");
        const data = cleanProLineups(JSON.parse((await readLimited(response, PRO_LINEUPS_MAX_BYTES)).toString("utf8")));
        if (!data) throw new Error("Unbekanntes Format der Pro-Lineups.");
        pro = data; proAt = now(); proError = "";
        await mkdir(dir, { recursive: true });
        // Gleicher Aufbau wie die Antwort der Webseite, damit der Neustart dieselbe Prüfung durchläuft.
        await writeAtomic(proFile, JSON.stringify({ at: proAt, data: { version: 1, updatedAt: data.updatedAt, poses: data.maps } }));
        return true;
      } catch (error) {
        proError = /Wartung|erreichbar|Format/.test(error?.message || "") ? error.message : "Pro-Lineups gerade nicht erreichbar.";
        return false;
      } finally {
        proLoading = null;
      }
    })();
    return proLoading;
  }

  /* Radarbilder: zuerst das eigene (aus CS Demo Manager kopiert oder schon geladen), sonst einmal von tecmon.online. */
  const radarTried = new Map();
  let radarLoading = null;
  function fetchRadar(map) {
    const entry = WEB_RADARS[map];
    if (!entry || radarLoading || !allowed() || now() - (radarTried.get(map) || -Infinity) < PRO_RETRY_MS) return;
    radarTried.set(map, now());
    radarLoading = (async () => {
      try {
        const response = await request(radarUrl(map), { redirect: "error", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { "user-agent": userAgent } });
        if (!response.ok || !response.body) return;
        const bytes = await readLimited(response, entry.bytes);
        if (bytes.length !== entry.bytes || digest(bytes) !== entry.sha256) return;
        if (!bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return;
        await mkdir(radarDir, { recursive: true });
        const target = path.join(radarDir, `${map}.png`);
        if (!existsSync(target)) await writeAtomic(target, bytes);
      } catch {
        /* nächster Versuch frühestens nach einer Stunde */
      } finally {
        radarLoading = null;
      }
    })();
  }

  /* Bilder: nur die Dateien aus LINEUP_SHOTS, eins nach dem anderen, nach Fehlern frühestens nach SHOT_RETRY_MS. */
  const shotTried = new Map();
  let shotLoading = null;
  const shotTarget = (id, view) => path.join(shotDir, `${id}-${view}.webp`);
  function wantedShots() {
    const out = [];
    for (const l of job?.lineups || []) {
      const shot = shotFor(job.map, l);
      if (shot) for (const view of SHOT_VIEWS) if (shotImage(shot.id, view) && !existsSync(shotTarget(shot.id, view))) out.push([shot.id, view]);
    }
    return out;
  }
  function loadShots() {
    if (shotLoading || !allowed()) return shotLoading;
    const todo = wantedShots().filter(([id, view]) => now() - (shotTried.get(`${id}-${view}`) || -Infinity) >= SHOT_RETRY_MS);
    if (!todo.length) return null;
    shotLoading = (async () => {
      for (const [id, view] of todo) {
        shotTried.set(`${id}-${view}`, now());
        const image = shotImage(id, view);
        try {
          const response = await request(`${SHOT_BASE}${image.file}`, { redirect: "error", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { "user-agent": userAgent } });
          if (!response.ok || !response.body) continue;
          const bytes = await readLimited(response, image.size);
          if (bytes.length !== image.size || digest(bytes) !== image.sha256 || !isWebp(bytes)) continue;
          await mkdir(shotDir, { recursive: true });
          await writeAtomic(shotTarget(id, view), bytes);
        } catch {
          /* nächster Versuch frühestens nach SHOT_RETRY_MS */
        }
      }
    })().finally(() => { shotLoading = null; });
    return shotLoading;
  }
  const shotReady = (id, view) => Boolean(shotImage(id, view)) && existsSync(shotTarget(id, view));

  const api = {
    atlas,
    selectThrows(map, ids) { return api.put(atlasJob(map, ids, MAX_LINEUPS)); },
    /** Für Tests: auf laufende Downloads warten. */
    async settled() { await Promise.allSettled([proLoading, radarLoading, shotLoading, queue]); },
    /** Bilder der gewählten Lineups nachladen (nur bei offener Karte aufrufen). */
    loadShots,
    /** Geprüftes Bild aus dem eigenen Ordner oder null. */
    async shotBytes(id, view) {
      const image = shotImage(id, view);
      if (!image) return null;
      try {
        const bytes = await readFile(shotTarget(id, view));
        if (bytes.length === image.size && digest(bytes) === image.sha256) return bytes;
        await rm(shotTarget(id, view), { force: true });
      } catch { /* fehlt */ }
      return null;
    },
    radarPath(map) {
      const file = radarDir ? radarFile(radarDir, map) : "";
      if (!file && radarDir) fetchRadar(map);
      return file;
    },
    /** Häufigste Pro-Lineups einer Karte und Seite ("t"/"ct"); lädt die Liste nach, wenn sie fehlt oder alt ist. */
    proLineups(map, side) {
      void refreshPro();
      return (pro?.maps?.[map] || []).filter((l) => l.side === side);
    },
    refreshPro,
    state() {
      const k = keys(), folder = cfgDir();
      return {
        map: job?.map || "",
        lineups: (job?.lineups || []).map((l) => {
          const shot = shotFor(job.map, l);
          return {
            kind: l.kind,
            side: l.side,
            place: l.place || "",
            target: l.target || "",
            technique: techniqueText(l),
            ...(shot
              ? { shot: { id: shot.id, hint: shot.hint, note: shot.note || "", views: SHOT_VIEWS.filter((v) => shotImage(shot.id, v)), ready: SHOT_VIEWS.filter((v) => shotReady(shot.id, v)) } }
              : {}),
          };
        }),
        keys: k,
        exec: PRACTICE_EXEC,
        console: job ? consoleStart(job.map) : "",
        cfgReady: Boolean(folder && existsSync(folder)),
        cfgError,
        maps: LINEUP_MAPS,
        atlasMaps: ATLAS_COUNTS,
        pro: {
          at: proAt ? new Date(proAt).toISOString() : "",
          updatedAt: pro?.updatedAt || "",
          error: proError,
          loading: Boolean(proLoading),
          maps: Object.fromEntries(LINEUP_MAPS.map((m) => [m, { t: (pro?.maps?.[m] || []).filter((l) => l.side === "t").length, ct: (pro?.maps?.[m] || []).filter((l) => l.side === "ct").length }])),
        },
      };
    },
    /** Auftrag der Webseite oder aus dem Companion übernehmen und die cfg-Dateien schreiben. */
    put(raw) {
      return serial(async () => {
        job = cleanLineupJob(raw);
        await saveJob();
        const written = await writeCfgs();
        return { ok: true, map: job.map, count: job.lineups.length, keys: keys(), written, exec: PRACTICE_EXEC };
      });
    },
    /** Lineups aus der Pro-Liste wählen: häufigste der Seite auf der Karte. */
    async pick({ map, side } = {}) {
      if (!LINEUP_MAPS.includes(map) || (side !== "t" && side !== "ct")) throw new Error("Bitte Karte und Seite wählen.");
      if (!pro?.maps?.[map]) await refreshPro({ force: !pro });
      const list = (pro?.maps?.[map] || []).filter((l) => l.side === side).slice(0, MAX_LINEUPS);
      if (!list.length) throw new Error(proError || "Für diese Karte und Seite gibt es noch keine Pro-Lineups.");
      return api.put({ version: 1, map, lineups: list.map((l) => cleanLineup(l)) });
    },
    clear() {
      return serial(async () => {
        job = null;
        await saveJob();
        const folder = cfgDir();
        if (folder && existsSync(folder)) for (const name of LINEUP_FILES) await rm(path.join(folder, name), { force: true }).catch(() => {});
        return api.state();
      });
    },
    /** Tasten geändert (Chat-Übersetzer): vorhandene Dateien neu schreiben. */
    rewrite() { return serial(async () => (job ? writeCfgs() : false)); },
    launchUrl(map = job?.map) {
      return practiceLaunchUrl(map, launchOptions());
    },
    /** CS2-Paket entfernt: eigene cfg-Dateien, Liste, Pro-Cache und Lineup-Bilder löschen. Radarbilder bleiben (gehören zu den Rundentipps). */
    remove() {
      return serial(async () => {
        job = null; pro = null; proAt = 0;
        atlas.clear();
        await rm(jobFile, { force: true });
        await rm(proFile, { force: true });
        await shotLoading?.catch(() => {});
        await rm(shotDir, { recursive: true, force: true });
        const folder = cfgDir();
        if (folder && existsSync(folder)) for (const name of LINEUP_FILES) await rm(path.join(folder, name), { force: true }).catch(() => {});
      });
    },
  };
  return api;
}
