/**
 * Musik für CS2-Videos (`video-music-v1`, Nutzerentscheid 31.12.2026): 22 eigene, mit KI erstellte Instrumentals.
 *
 * Aus dem Auftrag kommt nur die Kennung eines Titels. Takt und Drop stehen fest im Katalog, die Tonspur kommt erst bei
 * Auswahl von einer festen Adresse und zählt nur mit passender Größe und Prüfsumme. Das Video richtet sich nach der Musik:
 * `alignBeats()` legt die Kills auf Schläge, `layMusic()` den Drop auf den ersten Kill, `mixMusic()` mischt mit dem Spielton.
 */
import path from "node:path";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { MUSIC_COMMIT, MUSIC_TRACKS } from "./video-music-tracks.mjs";

export { MUSIC_TRACKS };
export const MUSIC_CAPABILITY = "video-music-v1";
/** Lautstärke der Musik gegen den Spielton; nur anhängen, die Webseite kennt dieselben Kennungen. */
export const MUSIC_LEVELS = Object.freeze(["low", "normal", "high"]);
const ROOT = `https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/${MUSIC_COMMIT}/assets/video-music-v1/`;

/** Aus dem Auftrag nur bekannte Titel; alles andere heißt „ohne Musik“. */
export function cleanMusic(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.track !== "string" || !Object.hasOwn(MUSIC_TRACKS, value.track)) return null;
  return { track: value.track, level: MUSIC_LEVELS.includes(value.level) ? value.level : "normal" };
}

/** Titel laden und merken. Eine Datei zählt nur mit fester Größe und Prüfsumme, auch wenn sie schon da liegt. */
export function createMusicLibrary({ directory, userAgent = "TecMon-Companion", request = fetch, tracks = MUSIC_TRACKS }) {
  const pending = new Map();
  async function load(id) {
    const track = tracks[id];
    const name = `${id}-v1.m4a`;
    const file = path.join(directory, name);
    const good = (bytes) => bytes.length === track.bytes && createHash("sha256").update(bytes).digest("hex") === track.sha256;
    const cached = await readFile(file).catch(() => null);
    if (!cached || !good(cached)) {
      const response = await request(ROOT + name, { redirect: "error", headers: { "User-Agent": userAgent }, signal: AbortSignal.timeout(90000) });
      if (!response.ok || !response.body) throw new Error(`Musik nicht erreichbar (${response.status}).`);
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > track.bytes) throw new Error("Die Musikdatei ist größer als erwartet.");
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks);
      if (!good(bytes)) throw new Error("Die Prüfsumme der Musik stimmt nicht.");
      await mkdir(directory, { recursive: true });
      await writeFile(file + ".part", bytes, { mode: 0o600 });
      await rename(file + ".part", file);
    }
    return { ...track, id, file };
  }
  return {
    /** Geprüfte Datei samt Takt für den Endschnitt. */
    open(id) {
      if (!Object.hasOwn(tracks, id)) return Promise.reject(new Error("Unbekannter Musiktitel."));
      if (!pending.has(id)) pending.set(id, load(id).finally(() => pending.delete(id)));
      return pending.get(id);
    },
  };
}

const beatOf = (track) => 60 / track.bpm;

/** So viel darf das Tempo eines Stücks abweichen, damit ein Kill auf den Schlag fällt. Der Ton behält dabei seine Höhe. */
const SQUEEZE = [0.82, 1.28];
/** Teile ohne Szene (Spielerwechsel) vertragen mehr. */
const SQUEEZE_FREE = [0.7, 1.35];
/** Dichter aufeinanderfolgende Kills teilen sich einen Schlag. */
const TIGHT = 0.28;

/** Länge eines Abschnitts im Video. */
const lasting = (p) => p.hold ?? (p.to - p.from) / p.speed;

/** Abschnitte an den Kills teilen; `at` nennt danach je Kill den ersten Abschnitt, der mit ihm beginnt. */
function splitAt(pieces, kills) {
  const out = [];
  const marks = [];
  const open = new Set(kills.map((k) => k.t));
  for (const piece of pieces) {
    let rest = piece;
    if (!piece.back && piece.hold === undefined)
      for (const t of [...open].sort((a, b) => a - b)) {
        if (t < rest.from - 1e-9 || t >= rest.to - 1e-9) continue;
        if (t > rest.from + 1e-9) {
          out.push({ ...rest, to: t });
          rest = { ...rest, from: t };
        }
        marks.push(out.length);
        open.delete(t);
      }
    out.push(rest);
  }
  return { pieces: out, marks: marks.filter((m) => m > 0) };
}

/**
 * Kills und das Ende eines Teils auf Schläge legen. Weggeschnitten wird nichts: Jedes Stück zwischen zwei Ankern läuft nur
 * etwas schneller oder langsamer. `clock` trägt den Takt von Teil zu Teil; ab dem ersten Kill zählt er dessen Schlag als Eins.
 */
export function alignBeats({ pieces: input, kills, start, clock, scene }) {
  const beat = clock.beat;
  const half = beat / 2;
  const { pieces, marks } = scene ? splitAt(input, kills) : { pieces: input, marks: [] };
  const lengths = pieces.map(lasting);
  const time = (index) => lengths.slice(0, index).reduce((a, b) => a + b, 0);
  let anchors = [];
  for (const mark of marks) if (time(mark) - (anchors.length ? time(anchors.at(-1)) : 0) >= TIGHT) anchors.push(mark);
  if (anchors.length && time(pieces.length) - time(anchors.at(-1)) < TIGHT) anchors.pop();
  anchors.push(pieces.length);
  const [least, most] = scene ? SQUEEZE : SQUEEZE_FREE;
  const grid = (k) => clock.phase + k * half;

  /** Bester Weg über die Schläge; `null`, wenn ein Anker keinen erreichbaren Schlag hat. */
  function solve(list) {
    // Der allererste Kill legt fest, welcher Schlag die Eins ist; alle weiteren zählen von ihm aus (`base`).
    let states = [{ at: start, cost: 0, path: [], base: clock.locked || list.length < 2 ? 0 : null }];
    let before = 0;
    for (const [i, anchor] of list.entries()) {
      const size = time(anchor) - time(before);
      const end = i === list.length - 1;
      const next = new Map();
      for (const s of states)
        for (let k = Math.ceil((s.at + size * least - clock.phase) / half - 1e-6); grid(k) <= s.at + size * most + 1e-6; k++) {
          const off = (grid(k) - s.at) / size - 1;
          // Ganze Schläge klingen besser als halbe, die Eins eines Takts am besten.
          const base = s.base ?? k;
          const step = (((s.base === null ? k : k - base) % 8) + 8) % 8;
          const key = `${base}:${k}`;
          const cost = s.cost + (off * 10) ** 2 * Math.min(2, Math.max(0.5, size)) + (step % 2 ? (end ? 0.6 : 1.4) : step === 0 ? -0.35 : 0);
          if (!next.has(key) || next.get(key).cost > cost) next.set(key, { at: grid(k), cost, path: [...s.path, k], base });
        }
      if (!next.size) return null;
      states = [...next.values()];
      before = anchor;
    }
    return states.reduce((a, b) => (b.cost < a.cost ? b : a)).path;
  }

  let list = anchors;
  let path = solve(list);
  // Unerreichbare Anker fallen einzeln weg, das Ende zuletzt; so bleibt jeder andere Kill auf dem Schlag.
  while (!path && list.length > 1) {
    const gaps = list.slice(0, -1).map((a, i) => time(a) - (i ? time(list[i - 1]) : 0));
    list = list.toSpliced(gaps.indexOf(Math.min(...gaps)), 1);
    path = solve(list);
  }
  if (!path) return { pieces, on: 0 };
  const out = [];
  let from = 0;
  let at = start;
  list.forEach((anchor, i) => {
    const factor = (grid(path[i]) - at) / (time(anchor) - time(from));
    for (const p of pieces.slice(from, anchor)) out.push(p.hold === undefined ? { ...p, speed: p.speed / factor } : { ...p, hold: p.hold * factor });
    from = anchor;
    at = grid(path[i]);
  });
  if (list.length > 1 && !clock.locked) {
    clock.phase = grid(path[0]);
    clock.locked = true;
  }
  return { pieces: out, on: list.length - 1 };
}

/** Neuer Takt für ein Video; die Eins liegt zunächst am Beginn der ersten Szene (`phase`). */
export const beatClock = (track) => ({ beat: beatOf(track), phase: 0, locked: false });

/** So lange darf es nach dem Intro höchstens still bleiben, damit der erste Drop genau auf dem ersten Kill liegt. */
const LATEST = 0.5;
/** Vor dem Ende des Titels zurückspringen, sonst klingt der Schluss mitten im Video aus. */
const CLOSING = 1;

/**
 * Welche Stelle des Titels wann läuft: `{ at, from, to }` in Sekunden (Video, Titel, Titel). Vor `after`, dem Ende des
 * Intros, läuft keine Musik (Nutzerwunsch 31.12.2026). Der Drop fällt auf `first`, liegt der zu weit hinten, dann ganze
 * Takte davor. Lange Videos springen auf einer Eins hinter den Drop zurück.
 */
export function layMusic({ track, first, duration, after = 0 }) {
  const bar = 4 * beatOf(track);
  let begin = first - track.drop;
  while (begin > after + LATEST) begin -= bar;
  const bars = Math.max(1, Math.floor(((track.loopEnd ?? track.seconds - CLOSING) - track.drop) / bar + 1e-6));
  // Vier Takte sind ein Satz; dort klingt der Sprung zurück zum Drop wie Absicht.
  const last = track.drop + (bars >= 4 ? bars - (bars % 4) : bars) * bar;
  const pieces = [];
  let at = Math.max(after, begin);
  let from = at - begin;
  // Beginnt die Musik weit hinten im Titel, startet sie dort schon im zweiten Durchgang.
  while (from >= last) from -= last - track.drop;
  while (at < duration) {
    const size = Math.min(last - from, duration - at);
    pieces.push({ at, from, to: from + size });
    at += size;
    from = track.drop;
  }
  return pieces;
}

const n = (value) => Number(value.toFixed(5)).toString();
/** Je Stufe: Musik gegen den Titel-Pegel, Spielton zwischen den Kills und auf dem Kill. */
const MIX = { low: [0.55, 0.65, 1], normal: [1, 0.42, 0.88], high: [1.3, 0.24, 0.66] };
/** Zielpegel der Musik. `level` im Katalog ist die gefühlte Lautheit ab dem Drop (EBU R128), umgerechnet auf dieselbe Skala. */
const TARGET = 0.137;

/**
 * Mischung aus fertigem Videoton (Eingang 0) und Titel (Eingang 1) nach `[mix]`. Schüsse bleiben hörbar: Auf jedem Kill
 * geht der Spielton hoch und die Musik kurz zurück. `titles` sind Teile ohne Spiel (Intro, Wechsel, Outro) mit eigenem Ton;
 * vor dem Einsatz der Musik behält der Videoton seine volle Lautstärke.
 */
export function mixMusic({ track, level, pieces, duration, hits, titles = [] }) {
  const [music, low, high] = MIX[level] ?? MIX.normal;
  const gain = music * Math.min(4, Math.max(0.25, TARGET / (track.level || TARGET)));
  // Steigt kurz vor dem Kill an und fällt danach langsamer wieder ab.
  const focus = hits.map((t) => `between(t,${n(t - 0.7)},${n(t + 1.8)})*if(lt(t,${n(t)}),exp(-18*(t-${n(t)})*(t-${n(t)})),exp(-2.4*max(0,t-${n(t + 0.25)})))`);
  const start = pieces[0].at;
  // Ende des letzten Titelteils vor dem Einsatz, also des Intros.
  const quiet = Math.max(0, ...titles.map(({ to }) => to).filter((to) => to <= start + 1e-6));
  const own = titles.filter(({ to }) => to > quiet).map(({ from, to }) => `0.75*between(t,${n(from)},${n(to)})`);
  const near = `min(1,${[...focus, ...own].join("+") || "0"})`;
  const duck = `min(1,${focus.join("+") || "0"})`;
  const names = pieces.map((_, i) => `[m${i}]`).join("");
  // Am Rücksprung überlappen die Stücke nicht; 12 ms Blende reichen, weil beide Seiten auf der Eins liegen.
  const cut = pieces.map((p, i) => {
    const size = p.to - p.from;
    return `[m${i}]atrim=start=${n(p.from)}:end=${n(p.to)},asetpts=PTS-STARTPTS,${i ? "afade=t=in:d=0.006," : ""}afade=t=out:st=${n(Math.max(0, size - 0.006))}:d=0.006,` +
      `apad=whole_len=${Math.round(size * 48000)},atrim=end_sample=${Math.round(size * 48000)}[p${i}]`;
  });
  const out = Math.max(start, duration - 2.4);
  return [
    `[0:a]asetpts=N/SR/TB,aresample=48000,aformat=channel_layouts=stereo,highpass=f=55,asetnsamples=n=512,volume='${low}+${n(high - low)}*${near}*gte(t,${n(quiet)})+${n(1 - low)}*lt(t,${n(quiet)})':eval=frame[game]`,
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,asplit=${pieces.length}${names}`,
    ...cut,
    `${pieces.map((_, i) => `[p${i}]`).join("")}concat=n=${pieces.length}:v=0:a=1,afade=t=in:d=${pieces[0].from > 0 ? 0.25 : 0.05}` +
      `${start > 0 ? `,adelay=${Math.round(start * 1000)}:all=1` : ""},afade=t=out:st=${n(out)}:d=${n(duration - out)},asetpts=N/SR/TB,asetnsamples=n=512,` +
      `volume='${n(gain)}*(1-0.24*${duck})':eval=frame,apad[music]`,
    "[game][music]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89:attack=4:release=80:level=disabled[mix]",
  ].join(";");
}

/** Eingabe für FFmpeg: Format fest, nur die lokale Datei, keine Netzadressen aus dem Inhalt. */
export const musicInput = ({ file }) => ["-protocol_whitelist", "file,pipe", "-f", "mov", "-i", file];
