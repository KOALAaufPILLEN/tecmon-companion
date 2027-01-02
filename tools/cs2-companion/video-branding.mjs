import path from "node:path";
import { readFile, writeFile, mkdir, mkdtemp, rm, rename, lstat, realpath } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { sha256, BRANDING_FILES, MOTION_FILES, WORDMARK_SHA256, ADDRESS_SHA256 } from "./branding-assets.mjs";
import { renderRewind, rewindCuts } from "./rewind.mjs";
import { editGraph, editScenes, jobEdit, planEdit, PLAIN_EDIT, withoutSlow } from "./video-edit.mjs";
import { layMusic, mixSongs, musicInput, songFiles, songSpans } from "./video-music.mjs";
import { CEILING } from "./video-sounds.mjs";
import { onShots, soundShift } from "./shot-onset.mjs";
import { badgeSeconds, validateJob } from "./job.mjs";
import { jobMaps, sceneMap } from "./multi-demo.mjs";
import { videoText } from "./public/rewind/video-text.js";
import { runTool } from "./managed-installation.mjs";
import { enemyTakes } from "./enemy-view.mjs";
import { CINEMA_SHOTS, cinemaTakes, cinemaWindow, heroMoment } from "./cinema-shots.mjs";
import { heroFilm } from "./hero-frame.mjs";
import { inParallel, workSlots } from "./parallel.mjs";
import { sceneFilterGraph, withFilter } from "./video-filters.mjs";
import { landscapeInputs, renderInputPanel, shortScene, SHORT, SHORT_GAMEPLAY_SECONDS, SHORT_MAX_SECONDS, TITLE_SECONDS } from "./input-overlay.mjs";
import { cyberHud, needsPlayerSwitch, playerSwitch, SWITCH_SECONDS, MOTION_STYLES, crossfadeGraph, keyColor, unmixGreen } from "./cyber-hud.mjs";
/** Farbraum-Kennzeichnung: Alle Umrechnungen hier laufen nach BT.601 (Standard von FFmpeg);
 * ohne Kennzeichnung nimmt YouTube bei HD BT.709 an und das Bild wirkt blasser. */
const COLOR_TAGS = ["-colorspace", "smpte170m", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];

/** Länge von intro.mp4 aus dem Video-Paket (5,78 s), knapp darunter geschnitten. */

export const visualPlayerName = (value) =>
  String(value)
    .normalize("NFKC")
    .replace(/[^\p{L}\p{M}\p{N} ._+\-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64) || videoText.player;
export function brandingTitle(job) {
  const players = [
    ...new Map(job.sequences.map((s) => [s.steamId, visualPlayerName(s.playerName)])).values(),
  ];
  return {
    title: players.length === 1 ? `${players[0]} · HIGHLIGHTS` : videoText.teamHighlights,
    players: players.join(" × "),
  };
}
export function sequenceFile(sequence, index) {
  return `sequence-${index + 1}-tick-${sequence.startTick}-to-${sequence.endTick}.mp4`;
}
/** Karten, deren interner Name nicht zum Anzeigenamen passt (de_cbble = Cobblestone). */
const MAP_LABELS = { de_dust2: "DUST II", de_cbble: "COBBLESTONE" };
const mapLabel = (value) => MAP_LABELS[value.toLowerCase()] || value.replace(/^(de|cs|ar)_/i, "").toUpperCase();
const clipText = (value, max = 100) =>
  String(value)
    .replace(/[\x00-\x1f]/g, " ")
    .slice(0, max);
/** Bis hierhin blendet der einfache Schnitt ohne Rewind weich über, darüber hängt er die Teile aneinander. */
const SOFT_SCENES = 40;
/** Nur Pfad und Prüfsumme gehen an den Sperr-Helfer. */
const lockedFile = (part) => ({ path: part.path, sha256: part.sha256 });
const fileHash = async (file) => {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
};
export async function probeVideo(exe, file) {
  const result = JSON.parse(
    await runTool(path.join(path.dirname(exe), "ffprobe.exe"), [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,width,height,r_frame_rate,duration:format=duration",
      "-of",
      "json",
      file,
    ]),
  );
  const video = result.streams?.find((s) => s.codec_type === "video");
  // AAC can outlast the final frame. Base the edit on the actual video stream.
  const duration = Number(video?.duration) > 0 ? Number(video.duration) : Number(result.format?.duration);
  if (
    !video ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > 1250 ||
    !Number.isInteger(video.width) ||
    video.width < 320 ||
    video.width > 3840 ||
    !Number.isInteger(video.height) ||
    video.height < 240 ||
    video.height > 2160
  )
    throw new Error("Ungültiges Aufnahmeformat für Branding.");
  const [a, b] = String(video.r_frame_rate).split("/").map(Number);
  const fps = a / b > 45 ? 60 : 30;
  return {
    width: video.width,
    height: video.height,
    fps,
    duration,
    audio: result.streams.some((s) => s.codec_type === "audio"),
  };
}

/** Native helper hashes open handles and denies writes/deletion until FFmpeg exits. */
export async function lockedFfmpeg({ launcher, exe, cwd, args, files }) {
  if (process.platform !== "win32")
    throw new Error("Geschütztes Video-Branding benötigt den Windows-Companion.");
  return runTool(launcher, ["--render-locked"], {
    input: JSON.stringify({ exe, cwd, args, files, timeout: 1800000 }),
    timeout: 1860000,
  });
}

export async function renderBranding({
  job,
  directory,
  assets,
  ffmpeg,
  launcher,
  progress = () => {},
  execute = lockedFfmpeg,
  probe = probeVideo,
  motion = null,
  music = null,
  rewind = execute === lockedFfmpeg ? renderRewind : null,
  slots = workSlots(),
}) {
  job = validateJob(job);
  const startedAt = Date.now();
  const workingRoot = path.join(directory, "branding-work");
  await mkdir(workingRoot, { recursive: true });
  const work = await mkdtemp(path.join(workingRoot, "render-"));
  // Same user's other processes are blocked from modifying open inputs by the native helper.
  // ACL additionally keeps other normal Windows accounts out of generated text and asset files.
  if (process.platform === "win32" && execute === lockedFfmpeg)
    await runTool(launcher, ["--private", work]);
  const artifacts = new Map();
  async function artifact(name, value) {
    const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value, "utf8");
    const file = path.join(work, name);
    await writeFile(file, bytes, { mode: 0o600, flag: "wx" });
    const item = { path: file, sha256: sha256(bytes) };
    artifacts.set(name, item);
    return name;
  }
  try {
    for (const [name, hash] of Object.entries(BRANDING_FILES)) {
      if (!Buffer.isBuffer(assets[name]) || sha256(assets[name]) !== hash)
        throw new Error("Branding-Arbeitskopie stimmt nicht mit der festen Prüfsumme überein.");
      await artifact(name, assets[name]);
    }
    // Animiertes Intro und Szenenwechsel nur aus dem geprüften Video-Paket; sonst statisch wie bisher.
    if (motion) {
      for (const [name, hash] of Object.entries(MOTION_FILES)) {
        if (!Buffer.isBuffer(motion[name]) || sha256(motion[name]) !== hash)
          throw new Error("Video-Branding stimmt nicht mit der festen Prüfsumme überein.");
        await artifact("motion-" + name, motion[name]);
      }
    }
    const directoryReal = await realpath(directory);
    const sources = await inParallel(slots, job.sequences, async (sequence, i) => {
      const file = path.join(directory, sequenceFile(sequence, i));
      if (!(await lstat(file)).isFile())
        throw new Error("Aufnahmesequenz fehlt oder ist keine reguläre Datei.");
      const relative = path.relative(directoryReal, await realpath(file));
      if (relative.startsWith("..") || path.isAbsolute(relative))
        throw new Error("Aufnahmesequenz liegt außerhalb des Auftrags.");
      return { file, sha256: await fileHash(file), info: await probe(ffmpeg, file) };
    });
    const { width: w, height: h, fps } = sources[0].info;
    for (const [i, { info }] of sources.entries()) {
      const sequence = job.sequences[i];
      const last = sequence.kills?.at(-1)?.[0];
      if (last !== undefined && (last - sequence.startTick) / job.tickRate >= info.duration)
        progress(`Szene ${i + 1} endet vor dem Bild des letzten Kills. Bitte den Nachlauf der Aufnahme verlängern.`);
    }
    // Gegner-Sichten (enemy-view-v1) sind eine Zugabe: Was fehlt oder nicht passt, bleibt weg.
    if (rewind) {
      const views = await inParallel(slots, enemyTakes(job), async (take) => {
        const file = path.join(directory, sequenceFile(take, take.number - 1));
        try {
          if (!(await lstat(file)).isFile()) return null;
          const relative = path.relative(directoryReal, await realpath(file));
          if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
          await probe(ffmpeg, file);
          const { startTick: start, cuts = [] } = job.sequences[take.scene];
          const camera = cuts.find((c) => c.kind !== "player" && c.tick > take.tick);
          return { scene: take.scene, file, sha256: await fileHash(file), playerName: take.playerName, t: (take.tick - start) / job.tickRate, from: (take.startTick - start) / job.tickRate, ...(camera ? { view: (camera.tick - start) / job.tickRate } : {}) };
        } catch {
          return null;
        }
      });
      for (const { scene, ...view } of views.filter(Boolean)) (sources[scene].enemies ??= []).push(view);
      if (views.length) progress(`Gegner-Sichten im Video: ${views.filter(Boolean).length} von ${views.length}.`);
      // Kinofahrten (cinema-shot-v1) ebenso; je Szene höchstens eine.
      const wanted = cinemaTakes(job, enemyTakes(job).length);
      const shots = await inParallel(slots, wanted.filter((take) => !take.plate), async (take) => {
        const file = path.join(directory, sequenceFile(take, take.number - 1));
        try {
          if (!(await lstat(file)).isFile()) return null;
          const relative = path.relative(directoryReal, await realpath(file));
          if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
          const { duration } = await probe(ffmpeg, file);
          const scene = job.sequences[take.scene], source = { file, sha256: await fileHash(file) };
          // Nur bei einem Treffer im Bild fällt ein Versatz zum Ton auf.
          const hit = scene.kills?.some(([tick]) => tick >= take.keys[0][0] && tick <= take.keys.at(-1)[0]);
          const [own, other] = hit ? [await soundOf(sources[take.scene], `scene-${take.number}`), await soundOf(source, `cine-${take.number}`)] : [];
          let shift = null;
          const window = cinemaWindow(take, scene, job.tickRate, duration, sources[take.scene].info.duration, (from) => (shift = own && other ? soundShift(own, other, from) : null));
          if (hit) progress(`Kinofahrt ${take.shot}: ${shift === null ? "Ton nicht eindeutig, Lage nach der Dateilänge" : `am Ton ausgerichtet (${Math.round(shift * 1000)} ms)`}.`);
          const plate = wanted.find((p) => p.plate && p.scene === take.scene);
          const hero = plate && (await heroTake(source, path.join(directory, sequenceFile(plate, plate.number - 1)), window, `hero-${take.number}`));
          if (plate) progress(hero ? "Heldenbild: Spieler freigestellt." : "Heldenbild: Der Spieler ließ sich nicht sauber freistellen, es bleibt beim ruhigen Porträt.");
          sources[take.scene].cinema = { ...(hero || source), shot: take.shot, filter: scene.filter, ...window };
          return true;
        } catch {
          return null;
        }
      });
      if (shots.length) progress(`Kinofahrten im Video: ${shots.filter(Boolean).length} von ${shots.length}.`);
    }
    if (job.short && sources.reduce((sum, s) => sum + Math.round(s.info.duration * fps), 0) > SHORT_GAMEPLAY_SECONDS * fps)
      throw new Error("Die aufgenommenen Szenen überschreiten das Short-Limit von 2:50. Bitte die Auswahl kürzen.");
    const scale = w / 1920;
    const n = (value) => Math.max(1, Math.round(value * scale));
    const text = (file, size, x, y, color = "white", extra = "") =>
      `drawtext=fontfile=font.ttf:textfile=${file}:expansion=none:fontsize=${n(size)}:fontcolor=${color}:x=${x}:y=${y}${extra}`;
    const { title, players } = brandingTitle(job);
    const style = MOTION_STYLES[job.branding.style] || MOTION_STYLES.a;
    await artifact("title.txt", clipText(title, 80));
    await artifact("players.txt", clipText(players, 110));
    await artifact(
      "subtitle.txt",
      clipText(
        job.branding.subtitle ||
          (/^(highlights|team-highlights)$/i.test(job.title) ? "" : job.title),
        100,
      ),
    );
    await artifact("map.txt", clipText(`${jobMaps(job).map(mapLabel).join(", ")} · TECMON`, 80));
    await artifact("outro.txt", videoText.matchOutro);
    const address = await readFile(new URL("./public/address.png", import.meta.url));
    if (sha256(address) !== ADDRESS_SHA256)
      throw new Error("Die Prüfsumme der TecMon-Webadresse stimmt nicht.");
    await artifact("address.png", address);
    await artifact("channel.txt", "youtube.com/@tecmononline");
    const wordmark = await readFile(new URL("./public/wordmark.png", import.meta.url));
    if (sha256(wordmark) !== WORDMARK_SHA256)
      throw new Error("Die Prüfsumme des TecMon-Schriftzugs stimmt nicht.");
    await artifact("wordmark.png", wordmark);
    await artifact("hud-mode.txt", "PLAYER POV // HIGHLIGHT");
    await artifact("switch-label.txt", videoText.nextPlayer);
    const parts = [];
    const hud2 = Boolean(motion && motion["hud-v2.png"]);
    const cutSize = { width: job.short ? SHORT.width : w, height: job.short ? SHORT.height : h };
    /** Geplanter Schnitt der Rewind-Teile: `{ list, attempts, takes, error }`, sonst null. */
    let planned = null;
    /** So viele Versuche am Anfang zeigen noch Gegner-Sichten (`cutAttempts()`). */
    let withViews = 0;
    /** Kills auf dem hörbaren Schuss, je Auftrag einmal gemessen (`heardScenes()`). */
    let heard = null;
    /** Vorsatz für Dateinamen, damit der FFmpeg-Weg nach einem Rewind-Fehler nichts Altes trifft. */
    let stage = "cut";
    /** `overlay` legt das TecMon-Overlay als zweite Bildspur daneben, damit Edit-Effekte nur das Spiel treffen. */
    async function encode(name, inputs, graph, audio, duration, files, overlay = null, enemies = [], cinema = null) {
      // Branding-Teile (Intro, Titel, Spielerwechsel, Outro) nur mit Filter, wenn er gewählt ist.
      if (job.branding.filter && !name.startsWith("scene-")) graph = withFilter(graph, job.branding.filter, cutSize.width, cutSize.height);
      const place = planned ? planned.list.findIndex((part) => part.name === name) : -1;
      if (place >= 0) {
        // Direkt aus der Aufnahme in den fertigen Schnitt: Das Bild wird so nur einmal komprimiert.
        const take = {
          inputs, files,
          // Feine Zeitbasis wie in einer Videodatei: Sonst rundet die Zeitlupe jedes Bild auf ganze Bilder der Aufnahme.
          before: graph.replace(/\[v\]$/, "[ready];[ready]settb=1/15360[game_in];"),
          part: { ...planned.list[place], from: { video: "[game_in]", overlay: `[${overlay}]`, audio: `[${audio}]`, enemies, cinema } },
        };
        planned.takes[place] = take;
        // Geht der Stil bei einem Teil nicht, entstehen danach alle Teile gemeinsam im nächsten Versuch.
        if (planned.error) return;
        try {
          take.cut = await cutPart(planned.attempts[0], take, place, 0);
        } catch (error) {
          if (planned.attempts.length < 2) throw error;
          planned.error = error;
        }
        return;
      }
      const graphName = await artifact(name + ".graph", graph);
      const output = path.join(work, name + (overlay ? ".mov" : ".mp4"));
      const required = [
        "logo.webp",
        "font.ttf",
        graphName,
        ...files.filter((f) => typeof f === "string"),
      ].map((f) => artifacts.get(f));
      const external = files.filter((f) => typeof f !== "string");
      await execute({
        launcher,
        exe: ffmpeg,
        cwd: work,
        files: [...required, ...external],
        args: [
          "-hide_banner",
          "-loglevel",
          "error",
          "-nostdin",
          "-y",
          ...inputs,
          "-f",
          "lavfi",
          "-i",
          "anullsrc=channel_layout=stereo:sample_rate=48000",
          "-/filter_complex",
          graphName,
          "-map",
          "[v]",
          "-map",
          audio,
          ...(overlay ? ["-map", overlay, "-c:v:1", "copy"] : []),
          "-t",
          duration.toFixed(6),
          overlay ? "-r:v:0" : "-r",
          String(fps),
          overlay ? "-c:v:0" : "-c:v",
          "libx264",
          "-preset",
          "fast",
          "-crf",
          "16",
          ...COLOR_TAGS,
          overlay ? "-pix_fmt:v:0" : "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-ar",
          "48000",
          "-ac",
          "2",
          "-movflags",
          "+faststart",
          output,
        ],
      });
      const kind = name === "intro-film" ? "film" : name === "intro" ? "title" : name.replace(/-\d+$/, "");
      const scene = /^scene-(?:rewind-)?(\d+)$/.exec(name);
      parts.push({ path: output, sha256: await fileHash(output), kind, duration, ...(scene ? { scene: Number(scene[1]) } : {}), ...(overlay ? { overlay: true } : {}) });
    }
    // Keep optional layer indices stable. Both verified brand assets precede silence.
    async function encodeScene(i, source, layers, graph, files, panel = null) {
      const inputs = ["-i", source.file, "-loop", "1", "-i", "logo.webp", ...layers.flat(), "-i", "wordmark.png", "-i", "address.png"];
      // In landscape mode the optional APNG follows the branding so logo indices stay fixed.
      if (panel) {
        graph = landscapeInputs(graph, 4 + layers.length, w, h, Boolean(job.sequences[i].inputs.keys));
        inputs.push("-f", "apng", "-i", panel);
        files.push(panel);
      }
      await encode(
        `scene-${i}`, inputs, graph,
        source.info.audio ? "0:a:0" : `${4 + layers.length + Number(!!panel)}:a:0`,
        source.info.duration,
        [...files, "wordmark.png", "address.png", { path: source.file, sha256: source.sha256 }],
      );
    }
    // FFmpeg-only fallback. Only the two still frames
    // are blended, so this never changes either recording's playback time.
    async function insertPlayerSwitch(i, label) {
      const sequence = job.sequences[i], source = sources[i];
      if (!needsPlayerSwitch(job, i)) return;
      const full = visualPlayerName(sequence.playerName);
      const displayName = full.length > 30 ? full.slice(0,29) + "…" : full;
      const partName = `switch-${i}`;
      progress(`Spielerwechsel zu ${displayName} …`);
      const previous=sources[i-1];
      const previousFrame=Math.max(0,previous.info.duration-1/fps);
      await encode(partName,
        ['-ss',previousFrame.toFixed(6),'-i',previous.file,'-i',source.file,'-loop','1','-i','logo.webp','-loop','1','-i','address.png'],
        playerSwitch({width:w,height:h,fps,nextFile:label,playerLength:displayName.length}), '4:a:0',SWITCH_SECONDS,
        [label,'address.png','switch-label.txt',{path:previous.file,sha256:previous.sha256},{path:source.file,sha256:source.sha256}]);
    }
    const hasDeathcam = job.sequences.some(s => s.deathcam);
    if (rewind) {
      try {
        await rewind({
          job, sources, work, assets, address, wordmark, execute, ffmpeg, launcher,
          artifact, encode, progress, displayName: visualPlayerName, mapOf: (sequence) => mapLabel(sceneMap(job, sequence)), slots,
          prepare: async (list) => (planned = { list, attempts: await cutAttempts(list), takes: [], error: null }),
        });
        const made = planned.error
          ? await cutAll(planned.takes, planned.attempts, 1, planned.error)
          : { cuts: planned.takes.map((take) => take.cut), attempt: planned.attempts[0] };
        return await finish(made, planned.list);
      } catch (error) {
        // Never mix incomplete Rewind parts into a fallback render.
        planned = null;
        stage = "plain";
        progress("Rewind nicht verfügbar. Verwende das geprüfte FFmpeg-Branding. " + error.message);
      }
    }
    async function inputFile(i, source, inputs) {
      if (!inputs) return null;
      progress(`Eingabe-Panel aus der Demo wird gezeichnet: Szene ${i + 1}/${sources.length} …`);
      return artifact(`input-${i}.apng`, renderInputPanel(inputs, { tickRate: job.tickRate, duration: source.info.duration, short: Boolean(job.short) }));
    }
    if (job.short) {
      // Eigenes Hochkant-Titelbild, auch ohne WebGL und ohne das optionale Motion-Paket.
      async function portraitTitle(end) {
        const name = end ? "outro" : "intro";
        const title = end ? "outro.txt" : "short-heading.txt";
        if (!end) await artifact(title, "HIGHLIGHTS");
        const source = end ? sources.at(-1) : sources[0];
        const graph =
          `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,` +
          `setpts=PTS-STARTPTS,fps=${fps},trim=end_frame=1,tpad=stop_mode=clone:stop=${TITLE_SECONDS*fps},` +
          "boxblur=18:1,drawbox=color=0x130823@0.83:t=fill,drawbox=x=0:y=350:w=iw:h=4:color=0xefc96d:t=fill," +
          "drawbox=x=0:y=1570:w=iw:h=4:color=0x8b4dff:t=fill[back];" +
          "[1:v]scale=495:495[logo];[back][logo]overlay=(W-w)/2:455[crest];" +
          "[2:v]scale=790:-1[mark];[crest][mark]overlay=(W-w)/2:1000[brand];" +
          "[3:v]scale=480:-1[site];[brand][site]overlay=(W-w)/2:1410," +
          `drawtext=fontfile=font.ttf:textfile=${title}:expansion=none:fontsize=58:fontcolor=white:x=(w-text_w)/2:y=1290,` +
          "fade=t=in:st=0:d=0.25,fade=t=out:st=4.75:d=0.25,format=yuv420p[v]";
        await encode(name, [...(end ? ["-sseof", "-1"] : []), "-i", source.file,
          "-i", "logo.webp", "-i", "wordmark.png", "-i", "address.png"], graph, "4:a:0", TITLE_SECONDS,
          [title, "wordmark.png", "address.png", { path: source.file, sha256: source.sha256 }]);
      }
      await portraitTitle(false);
      for (let i = 0; i < sources.length; i++) {
        const source = sources[i], sequence = job.sequences[i];
        const name = visualPlayerName(sequence.playerName);
        const label = await artifact(`name-${i}.txt`, name.length > 24 ? name.slice(0, 23) + "…" : name);
        const caption = await artifact(`caption-${i}.txt`, clipText(sequence.deathcam
          ? `${mapLabel(sceneMap(job, sequence))} · DEATHCAM · ${visualPlayerName(sequence.deathcam)}`
          : `${mapLabel(sceneMap(job, sequence))} · PLAYER POV`, 54));
        const inputs = sequence.deathcam ? null : sequence.inputs || null;
        const panel = await inputFile(i, source, inputs);
        const look = sequence.filter ? (from, to, width, height) => sceneFilterGraph(sequence, job.tickRate, from, to, width, height) : null;
        const kills = (sequence.kills || []).map(([tick, count]) => ({ t: (tick - sequence.startTick) / job.tickRate, n: count }));
        progress(`YouTube Short (9:16): Szene ${i + 1}/${sources.length} …`);
        await encodeScene(
          i, source, panel ? [["-f", "apng", "-i", panel]] : [],
          shortScene({ fps, playerFile: label, mapFile: caption, inputs, look, kills, profileBadges: sequence.badges, badgeAt: badgeSeconds(sequence, job.tickRate), tickRate: job.tickRate }),
          [label, caption, ...(panel ? [panel] : [])],
        );
      }
      await portraitTitle(true);
      return await finishParts(true);
    }
    const background = `color=c=0x0d0d16:s=${w}x${h}:r=${fps}`;
    const chrome = `drawbox=x=0:y=ih*0.85:w=iw:h=${n(5)}:color=0x8b4dff:t=fill,drawbox=x=iw*0.08:y=ih*0.92:w=iw*0.84:h=${n(2)}:color=0xefc96d:t=fill,drawbox=x=0:y=ih*0.94:w=iw*0.35:h=ih*0.06:color=0x8b4dff@0.35:t=fill`;
    if (motion) {
      progress("Animiertes TecMon-Intro wird eingefügt …");
      await encode(
        "intro-film",
        ["-i", "motion-" + style.intro],
        `[0:v]scale=${w}:${h},setsar=1,fps=${fps},tpad=stop_mode=clone:stop=${fps},format=yuv420p[v]`,
        "0:a:0",
        style.introSeconds,
        ["motion-" + style.intro],
      );
    }
    const titleSeconds = 3;
    const multiPlayer = new Set(job.sequences.map((s) => s.steamId)).size > 1;
    const showSubtitle = job.branding.subtitle || !/^(highlights|team-highlights)$/i.test(job.title);
    if (motion) {
      // FFmpeg can discard the frame rate in setpts. Restore it before padding
      // the still, otherwise every title frame can end up with the same timestamp.
      // Esport-Titelbild: Banner mit Titel, Map und Spielern über dem ersten Bild der ersten Szene,
      // danach zerspringt das Bild in Stücke und gibt das Gameplay frei.
      progress("Esport-Titelbild wird erstellt …");
      const [from, to] = style.titleText;
      const titleSize = Math.min(84, Math.max(40, Math.round(1500 / Math.max(title.length, 12))));
      const fade = `:alpha='if(lt(t,${from + 0.2}),max(0,(t-${from})/0.2),if(gt(t,${to - 0.15}),max(0,(${to}-t)/0.15),1))':enable='between(t,${from},${to})'`;
      const look = `:borderw=${n(2)}:bordercolor=black@0.6:shadowcolor=black@0.8:shadowx=${n(2)}:shadowy=${n(2)}`;
      const below = [
        ...(multiPlayer ? ["players.txt"] : []),
        ...(showSubtitle ? ["subtitle.txt"] : []),
      ];
      const graph =
        `[1:v]scale=${w}:${h},setsar=1,setpts=PTS-STARTPTS,fps=${fps},format=yuv420p,trim=end_frame=1,tpad=stop_mode=clone:stop=${Math.ceil((style.titleSeconds + 0.5) * fps)}${style.titleCover ? `,drawbox=color=0x0b1030:t=fill:enable='between(t,${style.titleCover[0]},${style.titleCover[1]})'` : ""}[bg];` +
        `[0:v]scale=1280:720,setsar=1,fps=${fps},setpts=PTS-STARTPTS,colorkey=${keyColor(style.titleKey)}:0.17:0.09,format=gbrap,geq=${unmixGreen(style.titleKey)},scale=${w}:${h}[card];` +
        `[bg][card]overlay=0:0:eof_action=pass[base];[2:v]scale=${n(428)}:-1:flags=lanczos[site];[base][site]overlay=(W-w)/2:H*0.772-h/2:eof_action=repeat:enable='between(t,${from},${to})',format=yuv420p,` +
        [
          text("map.txt", 24, "(w-text_w)/2", "h*0.415", "0x9cefff", fade + look),
          text("title.txt", titleSize, "(w-text_w)/2", `h*0.522-${n(titleSize)}/2`, "0xefc96d", fade + look),
          ...below.map((file, k) =>
            text(file, k ? 26 : 32, "(w-text_w)/2", k ? "h*0.665" : "h*0.585", "white", fade + look),
          ),
          "setsar=1",
        ].join(",") +
        "[v]";
      await encode(
        "intro",
        ["-i", "motion-" + style.title, "-i", sources[0].file, "-i", "address.png"],
        graph,
        "0:a:0",
        style.titleSeconds,
        ["motion-" + style.title, "title.txt", "players.txt", "subtitle.txt", "map.txt", "address.png", { path: sources[0].file, sha256: sources[0].sha256 }],
      );
    } else {
      progress("TecMon-Intro wird lokal erstellt …");
      const titleSize = Math.min(112, Math.max(48, Math.round(1700 / Math.max(title.length, 12))));
      const graph =
        `[0:v]scale=${w}:${h},setpts=PTS-STARTPTS,fps=${fps},trim=end_frame=1,tpad=stop_mode=clone:stop=${Math.ceil(titleSeconds*fps)},boxblur=10:1,drawbox=color=black@0.75:t=fill,${chrome}[bg];[1:v]scale=${n(450)}:${n(450)}[logo];[bg][logo]overlay=(W-w)/2:H*0.06,` +
        [
          text("title.txt", titleSize, "(w-text_w)/2", "h*0.54", "0xefc96d"),
          ...(multiPlayer ? [text("players.txt", 42, "(w-text_w)/2", "h*0.68")] : []),
          ...(showSubtitle ? [text("subtitle.txt", 32, "(w-text_w)/2", "h*0.76")] : []),
          text("map.txt", 26, "(w-text_w)/2", "h*0.86", "0xefc96d"),
          `setsar=1[base];[2:v]scale=${n(428)}:-1:flags=lanczos[site];[base][site]overlay=(W-w)/2:H*0.942-h/2:eof_action=repeat`,
          "setsar=1",
          // Mit Video-Paket blendet die Endmontage weich über, ohne Schwarzblende.
          "fade=t=in:st=0:d=0.2",
          `fade=t=out:st=${titleSeconds - 0.2}:d=0.2`,
        ].join(",") +
        "[v]";
      await encode(
        "intro",
        ["-i", sources[0].file, "-loop", "1", "-i", "logo.webp", "-i", "address.png"],
        graph,
        "3:a:0",
        titleSeconds,
        [
          "address.png",
          "title.txt",
          "players.txt",
          "subtitle.txt",
          "map.txt",
          { path: sources[0].file, sha256: sources[0].sha256 },
        ],
      );
    }
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i],
        sequence = job.sequences[i];
      const name=visualPlayerName(sequence.playerName);
      const displayName=name.length>30?name.slice(0,29)+'…':name;
      const label = await artifact(`name-${i}.txt`, displayName);
      const caption = await artifact(
        `caption-${i}.txt`,
        clipText(mapLabel(sceneMap(job, sequence)), 20),
      );
      const counter=await artifact(`counter-${i}.txt`,`${String(i+1).padStart(2,'0')}/${String(sources.length).padStart(2,'0')}`);
      await insertPlayerSwitch(i, label);
      const filter=sequence.filter?sceneFilterGraph(sequence, job.tickRate,'game0','game',w,h):null;
      // Kills als Sekunden ab Szenenbeginn (kill-badge-v1).
      // Nur mit den geprüften Bildern aus dem Video-Paket (ab Motion v4).
      const badges=Boolean(motion && motion["kill-badge.png"] && motion["kill-badge-multi.png"]);
      const kills=badges?(sequence.kills||[]).map(([tick,count,hs])=>({t:(tick-sequence.startTick)/job.tickRate,n:count,hs:hs===1})):[];
      const layers = [hud2 ? "motion-hud-v2.png" : "cyber-hud.png"];
      if (kills.length) layers.push("motion-kill-badge.png", "motion-kill-badge-multi.png");
      // Deathcam: „DEATHCAM: Name des Sterbenden“ oben (deathcam-label-v1), Name nur als gesperrte Datei.
      const deathName=sequence.deathcam?visualPlayerName(sequence.deathcam):'';
      const deathLabel=deathName.length>30?deathName.slice(0,29)+"…":deathName;
      const deathcamFile=deathName?await artifact(`deathcam-${i}.txt`,deathLabel):null;
      let graph=cyberHud({width:w,height:h,fps,playerFile:label,mapFile:caption,sceneFile:counter,playerLength:displayName.length,hud2,filter,kills,deathcamFile,profileBadges:sequence.badges,badgeAt:badgeSeconds(sequence,job.tickRate)});
      progress(`Cyberpunk-HUD mit dauerhaftem Spielername: Szene ${i + 1}/${sources.length} …`);
      await encodeScene(
        i, source, layers.map(file => ["-loop", "1", "-i", file]), graph,
        [label, caption, counter, ...(deathcamFile ? [deathcamFile] : []), ...layers, "hud-mode.txt"],
        await inputFile(i, source, sequence.deathcam ? null : sequence.inputs),
      );
    }
    if (motion) {
      // TecMon winkt und fliegt davon; Website und Kanal erscheinen, sobald nur noch das Logo steht.
      progress("Animiertes TecMon-Outro wird eingefügt …");
      const [from, to] = style.outroText;
      const fade = `:alpha='if(lt(t,${from + 0.25}),(t-${from})/0.25,if(gt(t,${to - 0.35}),max(0,(${to}-t)/0.35),1))':enable='between(t,${from},${to})'`;
      const graph =
        `[0:v]scale=${w}:${h},setsar=1,fps=${fps},tpad=stop_mode=clone:stop=${fps},format=yuv420p,` +
        [
          `setsar=1[base];[1:v]scale=${n(534)}:-1:flags=lanczos[site];[base][site]overlay=(W-w)/2:H*${style.outroY[0]}+${n(20)}-h/2:eof_action=repeat:enable='between(t,${from},${to})'`,
          text("channel.txt", 32, "(w-text_w)/2", `h*${style.outroY[1]}`, "0xefc96d", fade + ":shadowcolor=black@0.85:shadowx=2:shadowy=2"),
        ].join(",") +
        "[v]";
      await encode(
        "outro",
        ["-i", "motion-" + style.outro, "-i", "address.png"],
        graph,
        "0:a:0",
        style.outroSeconds,
        ["motion-" + style.outro, "address.png", "channel.txt"],
      );
    } else {
      progress("TecMon-Outro wird lokal erstellt …");
      const graph =
        `[0:v]${chrome}[bg];[1:v]scale=${n(350)}:${n(350)}[logo];[bg][logo]overlay=(W-w)/2:H*0.10,` +
        [
          text("outro.txt", 76, "(w-text_w)/2", "h*0.52", "0xefc96d"),
          `setsar=1[base];[2:v]scale=${n(576)}:-1:flags=lanczos[site];[base][site]overlay=(W-w)/2:H*0.69-h/2:eof_action=repeat`,
          text("channel.txt", 32, "(w-text_w)/2", "h*0.76"),
          "setsar=1",
          ...(motion ? [] : ["fade=t=in:st=0:d=0.2"]),
          "fade=t=out:st=1.8:d=0.2",
        ].join(",") +
        "[v]";
      await encode(
        "outro",
        ["-f", "lavfi", "-i", background, "-loop", "1", "-i", "logo.webp", "-i", "address.png"],
        graph,
        "3:a:0",
        2,
        ["outro.txt", "address.png", "channel.txt"],
      );
    }
    // Weiches Überblenden braucht alle Teile zugleich in einem FFmpeg-Lauf, das geht nur bis 40 Szenen.
    return await finishParts(hasDeathcam || job.sequences.length > SOFT_SCENES);
    /**
     * Heldenbild: dieselbe Aufnahme, ab `heroMoment()` mit dem angehaltenen, freigestellten Spieler. `null`, wenn das leere Bild fehlt
     * oder die Figur nicht sauber zu trennen ist.
     */
    async function heroTake(source, plate, { from, window }, name) {
      const width = Math.min(1920, w), height = 2 * Math.round((h * width) / w / 2);
      const rate = CINEMA_SHOTS.hero.fps, at = heroMoment(window) - from, count = Math.ceil((window.to - from - at) * rate) + 4;
      // Hin- und Rückweg mit derselben Farbmatrix, sonst springt beim Anhalten die Farbe.
      const still = async (file, seek, output) => {
        await execute({
          launcher, exe: ffmpeg, cwd: work, files: [file],
          args: ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", ...seek, "-i", file.path, "-frames:v", "1", "-an", "-vf", `scale=${width}:${height}:flags=bicubic:in_color_matrix=bt601:in_range=tv,format=rgb24`, "-f", "rawvideo", output],
        });
        return readFile(output);
      };
      const files = ["a.rgb", "b.rgb", "film.rgb"].map((end) => path.join(work, `${name}-${end}`)), output = path.join(work, `${name}.mp4`);
      try {
        const directoryPath = path.relative(directoryReal, await realpath(plate));
        if (directoryPath.startsWith("..") || path.isAbsolute(directoryPath) || !(await lstat(plate)).isFile()) return null;
        const frame = await still({ path: source.file, sha256: source.sha256 }, ["-ss", at.toFixed(4)], files[0]);
        const empty = await still({ path: plate, sha256: await fileHash(plate) }, ["-sseof", "-0.2"], files[1]);
        if (!(await heroFilm({ frame, plate: empty, width, height, count, file: files[2] }))) return null;
        await execute({
          launcher, exe: ffmpeg, cwd: work, files: [{ path: source.file, sha256: source.sha256 }, { path: files[2], sha256: await fileHash(files[2]) }],
          args: [
            "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-i", source.file,
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-video_size", `${width}x${height}`, "-framerate", String(rate), "-i", files[2],
            "-filter_complex", `[1:v]scale=${w}:${h}:flags=bicubic:out_color_matrix=bt601:out_range=tv,format=yuv420p,setpts=PTS-STARTPTS+${at.toFixed(5)}/TB[hero];[0:v]setpts=PTS-STARTPTS,format=yuv420p[take];[take][hero]overlay=0:0:eof_action=repeat:enable='gte(t,${(at - 0.5 / rate).toFixed(5)})',format=yuv420p[v]`,
            "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", output,
          ],
        });
        return { file: output, sha256: await fileHash(output) };
      } catch (error) {
        progress(`Heldenbild nicht möglich: ${String(error?.message || error).split("\n")[0].slice(0, 200)}`);
        return null;
      } finally {
        for (const file of files) await rm(file, { force: true }).catch(() => {});
      }
    }
    /** Tonspur einer Aufnahme (48 kHz, mono, 16 Bit) oder `null`, wenn sie keine hat. */
    async function soundOf(source, name) {
      const output = path.join(work, `${name}.pcm`);
      try {
        await execute({
          launcher, exe: ffmpeg, cwd: work, files: [{ path: source.file, sha256: source.sha256 }],
          args: ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-i", source.file, "-map", "0:a:0", "-vn", "-af", "aresample=48000:async=1:first_pts=0", "-ac", "1", "-c:a", "pcm_s16le", "-f", "s16le", output],
        });
        return await readFile(output);
      } catch {
        return null;
      } finally {
        await rm(output, { force: true });
      }
    }
    /**
     * Szenen mit ihren Kills in Sekunden. Mit Musik zählt der Moment, in dem der Schuss in der Aufnahme zu hören ist, sonst
     * der Tick der Demo. Lässt sich die Tonspur nicht lesen, entsteht das Video trotzdem.
     */
    function heardScenes() {
      if (!music) return Promise.resolve(editScenes(job));
      return (heard ??= (async () => {
        const scenes = editScenes(job);
        progress("Schüsse werden in der Tonspur gesucht …");
        const sounds = await inParallel(slots, sources, async (source, i) => {
          if (!scenes[i].kills.length) return null;
          return soundOf(source, `shots-${i}`);
        });
        const { measured, scenes: shots } = onShots(scenes, sounds);
        progress(`Schüsse in der Tonspur: ${measured} von ${scenes.reduce((sum, s) => sum + s.kills.length, 0)} Kills genau gemessen.`);
        return shots;
      })());
    }
    /** Pläne in der Reihenfolge, in der sie versucht werden; `null` ist der normale Schnitt ohne Edit-Stil. */
    async function cutAttempts(list) {
      const edit = jobEdit(job);
      // Mit Gegner-Sicht zuerst derselbe Schnitt noch einmal ohne sie (siehe `cutPart`), dann erst ein einfacherer.
      const views = sources.some((s) => s.enemies?.length);
      const shots = sources.some((s) => s.cinema);
      withViews = (views ? 1 : 0) + (shots ? 1 : 0);
      if (!edit && !music && !shots) return views ? [null, null] : [null];
      const styles = [edit ?? PLAIN_EDIT];
      const scenes = await heardScenes();
      // Zeitlupe verlängert das Video; ein Short darf dadurch nicht über drei Minuten kommen.
      const steady = job.short && edit && withoutSlow(edit);
      if (steady) styles.push(steady);
      const attempts = [];
      // Zuerst mit den Kinofahrten; scheitert das, entsteht derselbe Schnitt ohne sie.
      const cinema = [];
      if (shots) {
        try {
          const planned = scenes.map((scene, i) => (sources[i].cinema ? { ...scene, cinema: sources[i].cinema.window } : scene));
          const plan = planEdit({ parts: list, scenes: planned, fps, edit: styles[0], music });
          if (job.short && plan.duration > SHORT_MAX_SECONDS) {
            withViews--;
            progress("Mit Heldenbild wäre das Short länger als drei Minuten. Der Schnitt läuft ohne Heldenbild weiter.");
          } else cinema.push({ style: styles[0], plan });
        } catch (error) {
          withViews--;
          progress("Die Kinofahrten ließen sich nicht einplanen, das Video entsteht ohne sie. " + error.message);
        }
      }
      if (!edit && !music) return [...cinema, ...(views ? [null] : []), null];
      for (const style of styles) {
        try {
          const plan = planEdit({ parts: list, scenes, fps, edit: style, music });
          if (job.short && plan.duration > SHORT_MAX_SECONDS) progress("Dieser Schnitt wäre für ein Short länger als drei Minuten. Neuer Versuch mit einem kürzeren …");
          else attempts.push({ style, plan });
        } catch (error) {
          progress("Dieser Schnitt ließ sich nicht planen, einfacherer Versuch folgt. " + error.message);
        }
      }
      return [...cinema, ...(views ? attempts.slice(0, 1) : []), ...attempts, null];
    }
    /**
     * Ein Teil im fertigen Schnitt, mit denselben Einstellungen wie alle anderen. Der Ton bleibt unkomprimiert und genau
     * so lang wie das Bild, damit `join()` die Teile ohne Lücke aneinanderhängen kann.
     */
    async function cutPart(attempt, { inputs, files, before, part }, i, round) {
      if (round > 0 && round >= withViews && part.from.enemies?.length) part = { ...part, from: { ...part.from, enemies: [] } };
      const { graph, duration } = attempt
        ? editGraph({ parts: [attempt.plan.parts[i]], fps, duration: attempt.plan.parts[i].duration }, [part], { edit: attempt.style, ...cutSize })
        : rewindCuts([part], fps, cutSize);
      const graphName = await artifact(`${stage}-${attempt ? "edit" : "exact"}-${round}-${i}.graph`, before + graph);
      const output = path.join(work, `${stage}-${round}-${i}.mov`);
      await execute({
        launcher,
        exe: ffmpeg,
        cwd: work,
        files: ["logo.webp", "font.ttf", graphName, ...files].map((f) => (typeof f === "string" ? artifacts.get(f) : f)),
        args: [
          "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
          ...inputs,
          "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
          "-/filter_complex", graphName,
          "-map", "[v]", "-map", "[a]",
          "-t", duration.toFixed(6), "-r", String(fps),
          "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", ...COLOR_TAGS,
          "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2",
          output,
        ],
      });
      return { path: output, sha256: await fileHash(output) };
    }
    /** Alle Teile noch einmal ab Versuch `first`; der letzte Versuch meldet seinen Fehler nach außen. */
    async function cutAll(takes, attempts, first = 0, error = null) {
      for (let k = first; k < attempts.length; k++) {
        if (error) progress("Dieser Schnitt ließ sich nicht erstellen, einfacherer Versuch folgt. " + error.message);
        if (attempts[k]?.style.style) progress("Edit-Stil: Zeitlupe und Effekte auf den Kills …");
        try {
          return { cuts: await inParallel(slots, takes, (take, i) => cutPart(attempts[k], take, i, k)), attempt: attempts[k] };
        } catch (reason) {
          error = reason;
        }
      }
      throw error;
    }
    async function publish(run) {
      const partial = path.join(work, "tecmon-highlight.mp4");
      const final = path.join(directory, "tecmon-highlight.mp4");
      await run(partial);
      await rename(partial, final);
      progress(`Branding und Schnitt fertig nach ${Math.round((Date.now() - startedAt) / 1000)} Sekunden (bis zu ${slots} Szenen gleichzeitig).`);
      return final;
    }
    /** Mischung für den fertigen Schnitt: Treffer und Titelteile in Sekunden des ganzen Videos. */
    async function mixFor(attempt, list) {
      const scenes = await heardScenes();
      const cut = attempt?.plan.parts ?? list.map((part) => ({
        duration: Math.round(part.duration * fps) / fps,
        hits: part.scene === undefined ? [] : scenes[part.scene].kills.filter((k) => k.t >= 0 && k.t < part.duration),
      }));
      let duration = 0;
      const hits = [], titles = [], starts = [];
      cut.forEach((part, i) => {
        starts.push(duration);
        hits.push(...part.hits.map((h) => duration + h.t));
        if (list[i].scene === undefined) titles.push({ from: duration, to: duration + part.duration });
        duration += part.duration;
      });
      starts.push(duration);
      // Je Abschnitt ein Titel; sein Drop fällt auf den ersten Kill dieses Abschnitts.
      const songs = songSpans(list, music).map(({ track, first, end }) => {
        const after = starts[first], until = starts[end];
        return { track, pieces: layMusic({ track, first: hits.find((t) => t >= after && t < until) ?? after, duration: until, after }) };
      });
      if (songs.length > 1) progress(`Die Musik wechselt mit den Themen: ${songs.length} Abschnitte mit eigenem Titel.`);
      if (attempt) progress(`Musik im Takt: ${attempt.plan.onBeat} von ${hits.length} Kills liegen auf einem Schlag, ${attempt.plan.accents} davon auf einem Akzent des Titels.`);
      return { songs, graph: mixSongs({ songs, level: job.branding.music?.level, duration, hits, titles }) };
    }
    /** Fertige Teile aneinanderhängen: Bild unverändert übernehmen, Ton einmal am Stück komprimieren, mit Musik gemischt. */
    function finish({ cuts, attempt }, parts) {
      progress(music ? "Szenen werden bildgenau zusammengefügt und mit der Musik gemischt …" : "Szenen werden bildgenau zusammengefügt …");
      return publish(async (output) => {
        const list = await artifact(`${stage}.txt`, cuts.map((c) => `file '${path.basename(c.path)}'`).join("\n"));
        const join = (extra, files, sound) => execute({
          launcher,
          exe: ffmpeg,
          cwd: work,
          files: [artifacts.get(list), ...cuts, ...files],
          args: [
            "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
            "-f", "concat", "-safe", "1", "-i", list, ...extra,
            // Mit Musik mehr Bitrate: Bei 192k schlägt der Encoder an lauten Schüssen einzelne Werte über die Grenze hinaus.
            "-map", "0:v:0", ...sound, "-c:v", "copy", "-c:a", "aac", "-b:a", extra.length ? "320k" : "192k", "-ar", "48000", "-ac", "2",
            "-movflags", "+faststart",
            output,
          ],
        });
        if (music) {
          try {
            const { songs, graph } = await mixFor(attempt, parts);
            const graphName = await artifact(`${stage}-music.graph`, graph);
            const tracks = songFiles(songs);
            return await join(tracks.flatMap(musicInput), [artifacts.get(graphName), ...tracks.map(({ file, sha256 }) => ({ path: file, sha256 }))], ["-/filter_complex", graphName, "-map", "[mix]"]);
          } catch (error) {
            progress("Die Musik ließ sich nicht dazumischen, das Video entsteht ohne sie. " + error.message);
          }
        }
        await join([], [], ["-map", "0:a:0", "-af", `asetpts=N/SR/TB,${CEILING}`]);
      });
    }
    /** FFmpeg-Weg ohne Rewind: Hier sind die Teile schon gerendert. */
    async function finishParts(exactCuts) {
      if (exactCuts || jobEdit(job) || music) {
        const takes = parts.map((part) => ({
          inputs: ["-i", path.basename(part.path)],
          files: [lockedFile(part)],
          before: "",
          part: { ...part, from: { video: "[0:v:0]", overlay: "[0:v:1]", audio: "[0:a]" } },
        }));
        const attempts = await cutAttempts(parts);
        // Ohne Deathcam blendet der normale Schnitt weich über, das geht nur mit allen Teilen zusammen.
        if (!exactCuts) attempts.pop();
        try {
          if (attempts.length) return await finish(await cutAll(takes, attempts), parts);
        } catch (error) {
          if (exactCuts) throw error;
          progress("Dieser Schnitt ließ sich nicht erstellen, einfacherer Versuch folgt. " + error.message);
        }
      }
      if (music) progress("Dieser einfache Schnitt kommt ohne Musik aus.");
      return publish(async (output) => {
        if (motion) {
          progress("Intro, Szenen und Übergänge werden weich überblendet …");
          const { graph, duration } = crossfadeGraph(parts, fps);
          const graphName = await artifact("final.graph", graph);
          await execute({
            launcher,
            exe: ffmpeg,
            cwd: work,
            files: [artifacts.get(graphName), ...parts.map(lockedFile)],
            args: [
              "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
              ...parts.flatMap((p) => ["-i", path.basename(p.path)]),
              "-/filter_complex", graphName,
              "-map", "[v]", "-map", "[a]",
              "-t", duration.toFixed(6), "-r", String(fps),
              "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", ...COLOR_TAGS,
              "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
              "-movflags", "+faststart",
              output,
            ],
          });
          return;
        }
        const list = await artifact("parts.txt", parts.map((p) => `file '${path.basename(p.path)}'`).join("\n"));
        progress("Intro und Highlight-Szenen werden zusammengefügt …");
        await execute({
          launcher,
          exe: ffmpeg,
          cwd: work,
          files: [artifacts.get(list), ...parts.map(lockedFile)],
          args: [
            "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
            "-f", "concat", "-safe", "1", "-i", list,
            "-c", "copy", "-movflags", "+faststart",
            output,
          ],
        });
      });
    }
  } finally {
    // Only remove the freshly generated work directory underneath this job's own branding-work folder.
    if (path.dirname(work) === workingRoot) await rm(work, { recursive: true, force: true });
  }
}
