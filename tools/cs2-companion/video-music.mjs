/**
 * Musik für CS2-Videos (`video-music-v1`, Nutzerentscheid 31.12.2026): 22 eigene, mit KI erstellte Instrumentals.
 *
 * Aus dem Auftrag kommt nur die Kennung eines Titels. Takt und Drop stehen fest im Katalog, die Tonspur kommt erst bei
 * Auswahl von einer festen Adresse und zählt nur mit passender Größe und Prüfsumme. Das Video richtet sich nach der Musik:
 * `layMusic()` legt den zweiten Drop auf den ersten Kill, `alignParts()` die weiteren Kills auf gemessene Akzente oder Schläge,
 * `mixMusic()` mischt mit dem Spielton. Regeln dazu in `docs/video-music.md`.
 */
import path from "node:path";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { MUSIC_COMMIT, MUSIC_TRACKS } from "./video-music-tracks.mjs";
import { CEILING } from "./video-sounds.mjs";

export { MUSIC_TRACKS };
export const MUSIC_CAPABILITY = "video-music-v1";
/** Lautstärke der Musik gegen den Spielton; nur anhängen, die Webseite kennt dieselben Kennungen. */
export const MUSIC_LEVELS = Object.freeze(["low", "normal", "high"]);
const ROOT = `https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/${MUSIC_COMMIT}/assets/video-music-v1/`;

/** Eigener Titel je Szene (`sequences[].track`), für Videos mit mehreren Themen. */
export const MUSIC_V2_CAPABILITY = "video-music-v2";
/** So oft darf der Titel in einem Video höchstens wechseln; darüber läuft der Haupttitel durch. */
export const MAX_SONGS = 24;

/** Aus dem Auftrag nur bekannte Titel; alles andere heißt „ohne Musik“. */
export function cleanMusic(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.track !== "string" || !Object.hasOwn(MUSIC_TRACKS, value.track)) return null;
  return { track: value.track, level: MUSIC_LEVELS.includes(value.level) ? value.level : "normal" };
}

/** Kennung eines Titels aus dem festen Katalog, sonst `null`. */
export const cleanTrack = (id) => (typeof id === "string" && Object.hasOwn(MUSIC_TRACKS, id) ? id : null);

/**
 * Abschnitte des Videos mit je einem Titel: `{ track, first, end }`, Teile von `first` bis vor `end`. Intro und Outro gehören zu keinem,
 * ein Spielerwechsel noch zum Titel davor. `music.scenes` nennt den Titel je Szene, ohne ihn läuft einer durch.
 */
export function songSpans(parts, music) {
  const final = parts.findLastIndex((p) => p.scene !== undefined) + 1;
  if (!music || !final) return [];
  const spans = [];
  parts.slice(0, final).forEach(({ scene }, i) => {
    if (scene === undefined) return;
    const track = music.scenes?.[scene] ?? music;
    if (spans.length && spans.at(-1).track.id === track.id) return;
    if (spans.length) spans.at(-1).end = i;
    spans.push({ track, first: i, end: final });
  });
  return spans.length > MAX_SONGS ? [{ track: music, first: spans[0].first, end: final }] : spans;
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
/** Vor dem Ende des Titels zurückspringen, sonst klingt der Schluss mitten im Video aus. */
const CLOSING = 1;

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

/** Stelle, an der ein langer Titel zurückspringt: ganze Sätze ab dem zweiten Drop, zurück zum ersten. */
function loopOf(track) {
  const bar = 4 * beatOf(track);
  const drop = dropOf(track);
  const bars = Math.max(1, Math.floor(((track.loopEnd ?? track.seconds - CLOSING) - drop) / bar + 1e-6));
  // Vier Takte sind ein Satz; dort klingt der Sprung zurück wie Absicht. Zwischen beiden Drops liegen immer ganze Takte.
  const last = drop + (bars >= 4 ? bars - (bars % 4) : bars) * bar;
  return { bar, last, back: drop - Math.round((drop - track.drop) / bar) * bar };
}

/** Der Drop für den ersten Kill: der zweite, denn dort sind die Titel am stärksten. */
const dropOf = (track) => track.hits?.[0] ?? track.drop;

/** Gemessene Akzente in Sekunden nach dem ersten Kill, auch in späteren Durchgängen eines langen Videos. */
function accentsOf(track, until) {
  const { last, back } = loopOf(track);
  const out = [];
  for (let shift = 0; shift < until; shift += last - back)
    out.push(...(track.hits ?? []).filter((t) => t < last - 1e-6).map((t) => shift + t - dropOf(track)));
  return out;
}

/** So nah am halben Schlag (Sekunden) ersetzt ein Akzent diesen Schlag; weiter weg ist er ein eigenes Ziel. */
const SAME = 0.03;
/** Preis eines Akzents: So viel mehr Tempoänderung darf er kosten als ein gewöhnlicher Schlag. */
const ACCENT = -5;

/**
 * Kills und das Ende jedes Teils auf die Musik legen, für alle Teile zusammen. Weggeschnitten wird nichts: Jedes Stück zwischen
 * zwei Ankern läuft nur etwas schneller oder langsamer. Der allererste Kill bleibt, wo er ist; auf ihn fällt der Drop, und ab
 * ihm zählt der Takt. Alle weiteren Kills nehmen am liebsten einen gemessenen Akzent, sonst einen Schlag. Teile enden auf
 * Schlägen. `items`: `{ pieces, kills, scene }` je Teil, `start` der Beginn des ersten in Sekunden.
 */
export function alignParts({ items, start, clock }) {
  const half = clock.beat / 2;
  const jobs = items.map(({ pieces: input, kills, scene }) => {
    const { pieces, marks } = scene ? splitAt(input, kills) : { pieces: input, marks: [] };
    const sums = [0];
    const locked = [0];
    for (const p of pieces) {
      sums.push(sums.at(-1) + lasting(p));
      locked.push(locked.at(-1) + (p.natural ? lasting(p) : 0));
    }
    const anchors = [];
    for (const mark of marks) if (sums[mark] - (anchors.length ? sums[anchors.at(-1)] : 0) >= TIGHT) anchors.push(mark);
    if (anchors.length && sums.at(-1) - sums[anchors.at(-1)] < TIGHT) anchors.pop();
    anchors.push(pieces.length);
    return { pieces, sums, locked, anchors, bounds: scene ? SQUEEZE : SQUEEZE_FREE, loose: false };
  });
  const lead = jobs.findIndex((job) => job.anchors.length > 1);

  /** Erreichbare Ziele mit ihrem Preis. Vor dem ersten Kill zählt der Takt ab `start`, Akzente gibt es dort noch nicht. */
  function targets(at, size, [least, most], phase, locked, end) {
    const from = at + size * least, to = at + size * most;
    const accents = locked && !end ? clock.accents.map((t) => phase + t).filter((t) => t >= from && t <= to) : [];
    const out = accents.map((t) => ({ at: t, price: ACCENT, accent: true }));
    for (let k = Math.ceil((from - phase) / half - 1e-6); phase + k * half <= to + 1e-6; k++) {
      const step = ((k % 8) + 8) % 8;
      const beat = phase + k * half;
      // Ganze Schläge klingen besser als halbe, die Eins eines Takts am besten.
      if (!accents.some((t) => Math.abs(t - beat) <= SAME)) out.push({ at: beat, price: step % 2 ? (end ? 0.6 : 1.4) : step === 0 ? -0.35 : 0 });
    }
    return out;
  }

  /** Bester Weg durch alle Teile; hat ein Teil kein erreichbares Ziel, seine Nummer. */
  function solve() {
    let states = [{ at: start, cost: 0, phase: start, goal: null, before: null }];
    for (const [i, { sums, locked, anchors, bounds, loose }] of jobs.entries()) {
      let from = 0;
      for (const [k, anchor] of anchors.entries()) {
        const size = sums[anchor] - sums[from];
        const movable = Math.max(0, size - (locked[anchor] - locked[from]));
        const room = bounds.map((factor) => 1 + (factor - 1) * movable / Math.max(1e-9, size));
        const end = k === anchors.length - 1;
        const first = i === lead && k === 0;
        const next = new Map();
        for (const s of states) {
          let goals;
          // Auf dem Bildraster, damit das Bild des ersten Kills und der Drop auf dieselbe Stelle fallen.
          if (first) goals = [{ at: Math.round((s.at + size) * clock.fps) / clock.fps, price: 0, accent: clock.accents.length > 0 }];
          else if (end && loose) goals = [{ at: s.at + size, price: 0 }];
          else goals = targets(s.at, size, room, s.phase, lead >= 0 && (i > lead || (i === lead && k > 0)), end);
          for (const goal of goals) {
            const off = size > 0 ? (goal.at - s.at) / size - 1 : 0;
            const cost = s.cost + (off * 10) ** 2 * Math.min(2, Math.max(0.5, size)) + goal.price;
            const phase = first ? goal.at : s.phase;
            const key = `${Math.round(phase * 1e4)}:${Math.round(goal.at * 1e4)}`;
            if (!next.has(key) || next.get(key).cost > cost) next.set(key, { at: goal.at, cost, phase, goal, before: s });
          }
        }
        if (!next.size) return { stuck: i };
        states = [...next.values()];
        from = anchor;
      }
    }
    const path = [];
    for (let s = states.reduce((a, b) => (b.cost < a.cost ? b : a)); s.goal; s = s.before) path.unshift(s.goal);
    return { path };
  }

  let found = solve();
  // Unerreichbare Anker fallen einzeln weg, der dichteste zuerst; zuletzt behält der Teil einfach sein Tempo.
  while (found.stuck !== undefined) {
    const job = jobs[found.stuck];
    const { anchors, sums } = job;
    const fixed = found.stuck === lead ? 1 : 0;
    if (anchors.length - 1 > fixed) {
      const gaps = anchors.slice(0, -1).map((a, i) => (i < fixed ? Infinity : sums[a] - (i ? sums[anchors[i - 1]] : 0)));
      anchors.splice(gaps.indexOf(Math.min(...gaps)), 1);
    } else job.loose = true;
    found = solve();
  }

  let at = start;
  let step = 0;
  return jobs.map(({ pieces, sums, anchors, locked }) => {
    const out = [];
    const begin = at;
    let from = 0;
    let accents = 0;
    for (const anchor of anchors) {
      const goal = found.path[step++];
      const fixed = locked[anchor] - locked[from];
      const flex = sums[anchor] - sums[from] - fixed;
      const factor = flex < 1e-6 ? 1 : Math.max(0.7, Math.min(1.35, (goal.at - at - fixed) / flex));
      for (const p of pieces.slice(from, anchor)) {
        const last = out.at(-1);
        if (p.natural && last?.natural && Math.abs(last.to - p.from) < 1e-6) last.to = p.to;
        else out.push(p.natural ? { ...p } : p.hold === undefined ? { ...p, speed: p.speed / factor } : { ...p, hold: p.hold * factor });
      }
      if (goal.accent) accents++;
      from = anchor;
      at = goal.at;
    }
    return { pieces: out, start: begin, on: anchors.length - 1, accents };
  });
}

/** Takt und Akzente eines Titels für ein Video mit `fps` Bildern je Sekunde. */
export const beatClock = (track, fps = 60) => ({ beat: beatOf(track), fps, accents: accentsOf(track, 600) });

/** So lange darf es nach dem Intro höchstens still bleiben, damit der Drop genau auf dem ersten Kill liegt. */
const LATEST = 0.5;
/** So weit vor der Eins springt ein langer Titel zurück. */
const EARLY = 0.02;

/**
 * Welche Stelle des Titels wann läuft: `{ at, from, to }` in Sekunden (Video, Titel, Titel). Vor `after`, dem Ende des
 * Intros, läuft keine Musik (Nutzerwunsch 31.12.2026). Der zweite Drop fällt auf `first`; läuft bis dahin mehr Video als der
 * Titel vor dem Drop hat, setzt er ganze Takte früher ein. Lange Videos springen am Satzende zum ersten Drop zurück. `duration`
 * ist hier das Ende der letzten Szene, im Outro läuft keine Musik.
 */
export function layMusic({ track, first, duration, after = 0 }) {
  const { bar, last, back } = loopOf(track);
  let begin = first - dropOf(track);
  while (begin > after + LATEST) begin -= bar;
  const pieces = [];
  let at = Math.max(after, begin);
  let from = at - begin;
  // Beginnt die Musik weit hinten im Titel, startet sie dort schon im zweiten Durchgang.
  while (from >= last) from -= last - back;
  // Der Sprung liegt etwas vor der Eins, damit ihr Anschlag aus der Blende heraus ist.
  let edge = last - EARLY;
  while (from >= edge) edge += EARLY;
  while (at < duration) {
    const size = Math.min(edge - from, duration - at);
    pieces.push({ at, from, to: from + size });
    at += size;
    from = back - (last - edge);
    edge = last - EARLY;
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
 * vor dem Einsatz der Musik behält der Videoton seine volle Lautstärke. Die Musik endet mit ihrem letzten Stück, also vor dem
 * Outro (Nutzer, 31.12.2026: „warum ist die Musik auch im Outro?“); während sie ausblendet, kommt der Spielton zurück.
 */
export function mixMusic({ track, pieces, ...rest }) {
  return mixSongs({ songs: [{ track, pieces }], ...rest });
}
/** Dieselbe Mischung mit mehreren Titeln nacheinander. Jeder Titel ist ein Eingang, in der Reihenfolge von `songFiles()`. */
export function mixSongs({ songs, level, duration, hits, titles = [] }) {
  const [music, low, high] = MIX[level] ?? MIX.normal;
  // Steigt kurz vor dem Kill an und fällt danach langsamer wieder ab.
  const focus = hits.map((t) => `between(t,${n(t - 0.7)},${n(t + 1.8)})*if(lt(t,${n(t)}),exp(-18*(t-${n(t)})*(t-${n(t)})),exp(-2.4*max(0,t-${n(t + 0.25)})))`);
  const open = songs[0].pieces[0].at;
  // Ende des letzten Titelteils vor dem Einsatz, also des Intros.
  const quiet = Math.max(0, ...titles.map(({ to }) => to).filter((to) => to <= open + 1e-6));
  const own = titles.filter(({ to }) => to > quiet).map(({ from, to }) => `0.75*between(t,${n(from)},${n(to)})`);
  const near = `min(1,${[...focus, ...own].join("+") || "0"})`;
  const duck = `min(1,${focus.join("+") || "0"})`;
  const close = (pieces) => pieces.at(-1).at + pieces.at(-1).to - pieces.at(-1).from;
  const end = Math.min(duration, close(songs.at(-1).pieces));
  const outro = duration - end > 0.01;
  // Vor einem Outro kürzer ausblenden und erst nach dem letzten Kill damit anfangen, wenn danach genug Zeit bleibt.
  const out = Math.max(songs.at(-1).pieces[0].at, outro ? Math.min(end - 0.4, Math.max(end - 1.6, (hits.at(-1) ?? 0) + 0.15)) : end - 2.4);
  const base = `${low}+${n(high - low)}*${near}*gte(t,${n(quiet)})+${n(1 - low)}*lt(t,${n(quiet)})`;
  const back = `min(1,max(0,(t-${n(out)})/${n(end - out)}))`;
  const game = outro ? `(${base})*(1-${back})+${back}` : base;
  const inputs = songFiles(songs);
  const uses = inputs.map(() => []);
  let next = 0;
  const cuts = [], beds = [];
  songs.forEach(({ track, pieces }, at) => {
    const names = pieces.map(() => next++);
    uses[inputs.findIndex((t) => t.id === track.id)].push(...names);
    // Am Rücksprung überlappen die Stücke nicht; 12 ms Blende reichen, weil beide Seiten auf der Eins liegen.
    pieces.forEach((p, i) => {
      const size = p.to - p.from;
      cuts.push(`[m${names[i]}]atrim=start=${n(p.from)}:end=${n(p.to)},asetpts=PTS-STARTPTS,${i ? "afade=t=in:d=0.006," : ""}afade=t=out:st=${n(Math.max(0, size - 0.006))}:d=0.006,` +
        `apad=whole_len=${Math.round(size * 48000)},atrim=end_sample=${Math.round(size * 48000)}[p${names[i]}]`);
    });
    const start = pieces[0].at, final = at === songs.length - 1, stop = final ? end : close(pieces);
    // Vor dem nächsten Titel blendet dieser kurz aus, aber erst nach seinem letzten Kill.
    const last = hits.filter((t) => t >= start && t < stop).at(-1) ?? 0;
    const fade = final ? out : Math.max(start, Math.min(stop - 0.25, Math.max(stop - 1, last + 0.15)));
    const gain = music * Math.min(4, Math.max(0.25, TARGET / (track.level || TARGET)));
    beds.push(`${names.map((i) => `[p${i}]`).join("")}concat=n=${pieces.length}:v=0:a=1,afade=t=in:d=${pieces[0].from > 0 ? 0.25 : 0.05}` +
      `${start > 0 ? `,adelay=${Math.round(start * 1000)}:all=1` : ""},afade=t=out:st=${n(fade)}:d=${n(stop - fade)},asetpts=N/SR/TB,asetnsamples=n=512,` +
      `volume='${n(gain)}*(1-0.24*${duck})':eval=frame,apad${songs.length > 1 ? `[s${at}]` : "[music]"}`);
  });
  return [
    `[0:a]asetpts=N/SR/TB,aresample=48000,aformat=channel_layouts=stereo,highpass=f=55,asetnsamples=n=512,volume='${game}':eval=frame[game]`,
    ...uses.map((names, i) => `[${i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,asplit=${names.length}${names.map((name) => `[m${name}]`).join("")}`),
    ...cuts,
    ...beds,
    ...(songs.length > 1 ? [`${songs.map((_, i) => `[s${i}]`).join("")}amix=inputs=${songs.length}:duration=longest:normalize=0[music]`] : []),
    `[game][music]amix=inputs=2:duration=first:normalize=0,${CEILING}[mix]`,
  ].join(";");
}
/** Jeder Titel einmal, in der Reihenfolge, in der er zuerst läuft. */
export const songFiles = (songs) => songs.map(({ track }) => track).filter((track, i, all) => all.findIndex((t) => t.id === track.id) === i);

/** Eingabe für FFmpeg: Format fest, nur die lokale Datei, keine Netzadressen aus dem Inhalt. */
export const musicInput = ({ file }) => ["-protocol_whitelist", "file,pipe", "-f", "mov", "-i", file];
