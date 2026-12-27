/**
 * Echte Songs für Highlight-Videos: eine kleine feste Auswahl freier Titel (CC BY 4.0) und eigene Dateien des Nutzers.
 *
 * Freie Titel kommen nur aus diesem Repository (fester Commit, Größe und SHA-256) und erst, wenn sie gewählt sind.
 * Eigene Songs schickt der Browser über die verbundene Bridge; sie bleiben auf diesem PC. Ausgewertet wird lokal
 * (`song-beats.mjs`), es gibt keine Abfrage bei Musikdiensten.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { runTool } from "./managed-installation.mjs";
import { pcmFrom, SONG_RATE } from "./song-beats.mjs";

export const SONG_CAPABILITY = "video-songs-v1";
/** Fester Stand der Dateien unter `assets/video-songs-v1`; neue Songs brauchen neue Namen und einen neuen Stand. */
const ROOT =
  "https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/df45657e2f08eecb65726d71922bb91a2f2f1192/assets/video-songs-v1/";
const song = (title, bytes, sha256) => Object.freeze({ title, artist: "Kevin MacLeod", bytes, sha256 });

/** Nur anhängen: Die Webseite (`lib/videoSongs.ts`) kennt dieselben Kennungen und Quellenangaben. */
export const VIDEO_SONGS = Object.freeze({
  exhilarate: song("Exhilarate", 3023631, "60db86ae76bafa2c0965fbf3c615a1a6910fdb6346c6cf71fbdb3a07766dadc8"),
  "blown-away": song("Blown Away", 4702284, "8d33aaee77c77cdaf7f9dc3c61a85f6263a06019f7ccb209cc8092ac1362dbc6"),
  "furious-freak": song("Furious Freak", 3823396, "c36259f30554b107bfb6b922a4e8c940e4e9e7b06798cf591769bf84fd2b275d"),
  neolith: song("Neolith", 3299756, "d63e8bd656a718b773910bd00d39b7a7ce5509f958500b41fc08adaf79a1c077"),
  "club-diver": song("Club Diver", 3011190, "a9f579feb78d1fe786fbd5b39d7902aed73ae4ba0374aebcb4cc2161f650c58d"),
  "raving-energy": song("Raving Energy (faster)", 5277815, "e9ff595b2a18cedbf225b762e44ed40aeb2e3260b520bccb5361ee59032aeb7f"),
  mta: song("MTA", 3702861, "18b2a1807f6e77c60106e10928568f60847e32b7997b8d5dff907b167ef16441"),
  voltaic: song("Voltaic", 4144776, "2d908f7f82b1057e630ed05366c46272e463cc3f9b38521f96fff62eb05efb79"),
});

export const SONG_MAX_BYTES = 25 * 1024 * 1024;
export const SONG_MIN_SECONDS = 20;
export const SONG_MAX_SECONDS = 600;
/** So viele eigene Songs bleiben gemerkt; der am längsten nicht benutzte fällt weg. */
export const SONG_KEEP = 8;
const LEVELS = ["low", "normal", "high"];
const OWN_ID = /^[0-9a-f]{64}$/;

/** Aus dem Auftrag nur Quelle, Kennung und Lautstärke; alles andere heißt „ohne Song“. */
export function cleanSong(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { source, id } = value;
  if (typeof id !== "string") return null;
  if (source === "catalog" ? !Object.hasOwn(VIDEO_SONGS, id) : source !== "own" || !OWN_ID.test(id)) return null;
  return { source, id, level: LEVELS.includes(value.level) ? value.level : "normal" };
}

/** Tonformat aus den ersten Bytes, nie aus Dateiname oder Angabe der Webseite. */
export function songFormat(bytes) {
  const head = bytes.toString("latin1", 0, 12);
  if (head.startsWith("ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe6) === 0xe2)) return { ext: "mp3", demuxer: "mp3" };
  if (head.slice(4, 8) === "ftyp") return { ext: "m4a", demuxer: "mov" };
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WAVE") return { ext: "wav", demuxer: "wav" };
  if (head.startsWith("OggS")) return { ext: "ogg", demuxer: "ogg" };
  if (head.startsWith("fLaC")) return { ext: "flac", demuxer: "flac" };
  return null;
}
const OWN_FILE = /^([0-9a-f]{64})\.(mp3|m4a|wav|ogg|flac)$/;
const DEMUXER = { mp3: "mp3", m4a: "mov", wav: "wav", ogg: "ogg", flac: "flac" };
/** Meldungen, die so an die Webseite dürfen; Fehler von FFmpeg nennen dagegen lokale Pfade. */
class SongError extends Error {}
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Eingabe für FFmpeg: Format fest, nur die lokale Datei, keine Netzadressen aus dem Inhalt. */
export const songInput = ({ file, demuxer }) => ["-protocol_whitelist", "file,pipe", "-f", demuxer, "-i", file];

/** Auswertung in einem eigenen Thread, damit Figur und Webseite in der Zeit weiter Antworten bekommen. */
function analyzeInWorker(pcm) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./song-beats.mjs", import.meta.url), {
      workerData: { tecmonSong: pcm },
      transferList: [pcm.buffer],
    });
    const timer = setTimeout(() => finish(reject, new Error("Der Song ließ sich nicht rechtzeitig auswerten.")), 60000);
    function finish(done, value) {
      clearTimeout(timer);
      void worker.terminate();
      done(value);
    }
    worker.once("message", (value) => finish(resolve, value));
    worker.once("error", (error) => finish(reject, error));
  });
}

export function createSongLibrary({ directory, ffmpeg, run = runTool, request = fetch, analyze = analyzeInWorker }) {
  const own = path.join(directory, "eigene");
  const results = new Map();
  const pending = new Map();

  async function decode(source) {
    const output = path.join(directory, `ton-${process.pid}-${Date.now()}-${Math.round(performance.now() * 1000)}.f32`);
    try {
      await run(
        ffmpeg,
        ["-v", "error", "-nostdin", "-y", ...songInput(source), "-map", "0:a:0", "-t", String(SONG_MAX_SECONDS + 1),
          "-ac", "1", "-ar", String(SONG_RATE), "-f", "f32le", output],
        { timeout: 120000 },
      );
      return pcmFrom(await readFile(output));
    } finally {
      await rm(output, { force: true });
    }
  }

  async function analysis(source) {
    if (results.has(source.sha256)) return results.get(source.sha256);
    const pcm = await decode(source);
    const seconds = pcm.length / SONG_RATE;
    if (seconds < SONG_MIN_SECONDS || seconds > SONG_MAX_SECONDS)
      throw new SongError("Der Song muss zwischen 20 Sekunden und 10 Minuten lang sein.");
    const result = await analyze(pcm);
    if (!result) throw new SongError("In diesem Song ist kein Takt zu erkennen. Nimm bitte einen Song mit klarem Beat.");
    results.set(source.sha256, result);
    if (results.size > 12) results.delete(results.keys().next().value);
    return result;
  }

  async function catalogFile(id) {
    const item = VIDEO_SONGS[id];
    const file = path.join(directory, `${id}-v1.m4a`);
    const good = (bytes) => bytes.length === item.bytes && digest(bytes) === item.sha256;
    const source = { file, sha256: item.sha256, demuxer: "mov" };
    const cached = await readFile(file).catch(() => null);
    if (cached && good(cached)) return source;
    const response = await request(`${ROOT}${id}-v1.m4a`, { redirect: "error", signal: AbortSignal.timeout(60000) });
    if (!response.ok || !response.body) throw new Error(`Song nicht erreichbar (${response.status}).`);
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > item.bytes) throw new Error("Der Song ist größer als erwartet.");
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    if (!good(bytes)) throw new Error("Die Prüfsumme des Songs stimmt nicht.");
    await mkdir(directory, { recursive: true });
    await writeFile(file + ".part", bytes, { mode: 0o600 });
    await rename(file + ".part", file);
    return source;
  }

  async function ownFile(id) {
    if (!OWN_ID.test(id)) return null;
    for (const [ext, demuxer] of Object.entries(DEMUXER)) {
      const file = path.join(own, `${id}.${ext}`);
      if ((await stat(file).catch(() => null))?.isFile()) return { file, sha256: id, demuxer };
    }
    return null;
  }

  async function prune() {
    const files = [];
    for (const name of await readdir(own))
      if (OWN_FILE.test(name)) files.push({ name, time: (await stat(path.join(own, name))).mtimeMs });
    files.sort((a, b) => b.time - a.time);
    for (const { name } of files.slice(SONG_KEEP)) await unlink(path.join(own, name)).catch(() => {});
  }

  return {
    /** Liegt dieser Song für den Auftrag bereit? Freie Titel lädt erst `open()`. */
    has: async ({ source, id }) => source === "catalog" || Boolean(await ownFile(id)),
    /** Eigenen Song prüfen, merken und auswerten. Gibt nur Kennung und Messwerte zurück, nie einen Pfad. */
    async put(bytes) {
      const format = songFormat(bytes);
      if (!format) throw new Error("Bitte eine MP3-, M4A-, WAV-, OGG- oder FLAC-Datei wählen.");
      const id = digest(bytes);
      await mkdir(own, { recursive: true });
      const file = path.join(own, `${id}.${format.ext}`);
      await writeFile(file + ".part", bytes, { mode: 0o600 });
      await rename(file + ".part", file);
      let result;
      try {
        result = await analysis({ file, sha256: id, demuxer: format.demuxer });
      } catch (error) {
        await unlink(file).catch(() => {});
        throw error instanceof SongError ? error : new Error("Der Song lässt sich nicht lesen.");
      }
      await prune();
      return {
        id,
        duration: Math.round(result.duration * 10) / 10,
        bpm: Math.round(result.bpm),
        drops: result.drops.map((d) => Math.round(result.beats[d] * 10) / 10).sort((a, b) => a - b),
      };
    },
    /** Geprüfte Datei samt Auswertung für den Endschnitt. */
    async open({ source, id }) {
      let entry;
      if (source === "catalog") {
        if (!pending.has(id)) pending.set(id, catalogFile(id).finally(() => pending.delete(id)));
        entry = await pending.get(id);
      } else {
        entry = await ownFile(id);
        if (!entry || digest(await readFile(entry.file)) !== id)
          throw new Error("Der eigene Song liegt nicht mehr im Companion. Bitte auf der Webseite neu auswählen.");
        await utimes(entry.file, new Date(), new Date()).catch(() => {});
      }
      return { ...entry, analysis: await analysis(entry) };
    },
  };
}
