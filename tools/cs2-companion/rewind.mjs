import path from "node:path";
import { readFile, rm } from "node:fs/promises";
import { badgeSeconds } from "./job.mjs";
import { filterGraph } from "./video-filters.mjs";
import { needsPlayerSwitch, SWITCH_SECONDS } from "./cyber-hud.mjs";
import { SHORT, SHORT_GAMEPLAY_SECONDS, TITLE_SECONDS } from "./input-overlay.mjs";
import { drawRewind, readRewindFiles, systemEdge } from "./rewind-renderer.mjs";

const locked = (source) => ({ path: source.file, sha256: source.sha256 });
const snap = (seconds, fps) => Math.max(1, Math.round(seconds * fps)) / fps;

export function planRewind(job, sources, fps) {
  const scenes = sources.map(({ info }, index) => {
    const s = job.sequences[index];
    const duration = snap(info.duration, fps);
    const kills = (s.kills || []).map(([tick, count, hs]) => [
      Math.min(duration - 1 / fps, (tick - s.startTick) / job.tickRate),
      count,
      hs,
    ]);
    const focus = kills.length ? kills.at(-1)[0] + 0.16 : duration / 2;
    return {
      index,
      duration,
      kills,
      badgeAt: badgeSeconds(s, job.tickRate, duration - 1 / fps),
      death: !!s.deathcam,
      focus: Math.max(0, Math.min(duration - 0.1, focus)),
    };
  });
  const featured = [...scenes].sort(
    (a, b) =>
      Number(a.death) - Number(b.death) ||
      b.kills.length - a.kills.length ||
      (a.kills.length ? a.duration - b.duration : b.duration - a.duration) ||
      a.index - b.index,
  )[0];
  // Kontrolliere auch die tatsächliche, auf Frames gerundete Aufnahmedauer.
  if (job.short && scenes.reduce((n, s) => n + Math.round(s.duration * fps), 0) > SHORT_GAMEPLAY_SECONDS * fps)
    throw new Error("Die aufgenommenen Szenen überschreiten das Short-Limit von 2:50. Bitte die Auswahl kürzen.");
  return { scenes, featured, intro: true, outro: true };
}

// Concatenate on the frame grid, with exactly the same number of audio samples.
// A crossfade would eat the first or last ticks of short deathcam cuts.
export function rewindCuts(parts, fps, { width, height } = {}) {
  let total = 0,
    graph = "",
    inputs = "";
  parts.forEach(({ duration, overlay }, i) => {
    const frames = Math.round(duration * fps);
    total += frames;
    graph += `[${overlay ? `${i}:v:0` : `${i}:v`}]trim=end_frame=${frames},setpts=PTS-STARTPTS,setsar=1[${overlay ? "g" : "v"}${i}];`;
    if (overlay)
      graph +=
        `[${i}:v:1]setpts=PTS-STARTPTS,scale=${width}:${height},setsar=1,format=yuva420p[h${i}];` +
        `[g${i}][h${i}]overlay=0:0:eof_action=repeat,format=yuv420p[v${i}];`;
    graph += `[${i}:a]apad,atrim=end_sample=${(frames * 48000) / fps},asetpts=N/SR/TB[a${i}];`;
    inputs += `[v${i}][a${i}]`;
  });
  return { graph: graph + inputs + `concat=n=${parts.length}:v=1:a=1[v][a]`, duration: total / fps };
}

export async function renderRewind({
  job,
  sources,
  work,
  assets,
  address,
  wordmark,
  execute,
  ffmpeg,
  launcher,
  artifact,
  encode,
  progress,
  displayName,
  map,
  draw = drawRewind,
  edge = systemEdge(),
}) {
  if (!edge) throw Error("Microsoft Edge ist nicht installiert.");
  const { fps, width, height } = sources[0].info;
  const w = job.short ? SHORT.width : width;
  const h = job.short ? SHORT.height : height;
  const { scenes, featured } = planRewind(job, sources, fps);
  const files = await readRewindFiles();
  const base = new Map([
    ["assets/logo.webp", assets["logo.webp"]],
    ["assets/font.ttf", assets["font.ttf"]],
    ["assets/address.png", address],
    ["assets/wordmark.png", wordmark],
  ]);
  for (const [name, data] of files) {
    if (name.endsWith(".js")) base.set(name, data);
    else if (!name.endsWith(".m4a")) base.set("assets/" + name, data);
  }

  // Security boundary: FFmpeg sees only locked sources from this job, fixed filters
  // and generated filenames. Edge gets JPEGs, never the source video or a path.
  async function picture(label, source, seek, filter) {
    const output = path.join(work, "rewind-" + label + ".jpg");
    await execute({
      launcher,
      exe: ffmpeg,
      cwd: work,
      files: [locked(source)],
      args: [
        "-nostdin",
        "-v",
        "error",
        "-n",
        ...seek,
        "-i",
        source.file,
        "-map",
        "0:v:0",
        "-vf",
        filter + ",format=yuvj420p",
        "-frames:v",
        "1",
        "-color_range",
        "pc",
        "-q:v",
        "2",
        output,
      ],
    });
    const data = await readFile(output);
    if (data.length < 24 || data.length > 16 * 1024 * 1024 || data.readUInt16BE() !== 0xffd8)
      throw Error("Fehlendes Szenenbild im Rewind-Filmstreifen.");
    return data;
  }
  async function layer(name, kind, scene, duration, resources, render) {
    const hud = kind === "hud";
    const rate = hud && duration > 60 ? 30 : fps;
    const plan = {
      kind,
      scene,
      fps: rate,
      frames: Math.ceil(duration * rate - 1e-6),
      width: Math.min(w, 1920),
      height: Math.min(h, job.short ? 1920 : 1080),
    };
    const output = path.join(work, name + ".frames");
    try {
      const file = await draw({ edge, plan, resources, output });
      const args = [
        "-f",
        "image2pipe",
        "-framerate",
        String(rate),
        "-vcodec",
        hud ? "png" : "mjpeg",
        "-i",
        path.basename(output),
      ];
      await render(file, args);
    } finally {
      await rm(output, { force: true });
    }
  }
  const frame = (x, y) =>
    `scale=${x}:${y}:force_original_aspect_ratio=increase:flags=lanczos:out_range=full,crop=${x}:${y},setsar=1`;
  // Three still resources from locked local sources. The web renderer only
  // receives the display name and pictures, never an ID, a path or a movie.
  async function switchPlayer(index) {
    if (!needsPlayerSwitch(job, index)) return;
    const source = sources[index], previous = sources[index - 1];
    const name = "switch-rewind-" + index;
    const nextPlayer = displayName(job.sequences[index].playerName);
    progress(`Spielerwechsel zu ${nextPlayer} …`);
    const resources = new Map(base);
    resources.set("assets/outgoing.jpg", await picture(
      name + "-last", previous, ["-sseof", "-1"], "reverse," + frame(1920, 1080),
    ));
    resources.set("assets/example.jpg", await picture(name + "-first", source, [], frame(1920, 1080)));
    resources.set("assets/spool.jpg", await picture(
      name + "-film", source, [],
      frame(480, 270) + ",tpad=stop_mode=clone:stop_duration=4,fps=8:round=up,tile=4x7",
    ));
    const duration = snap(SWITCH_SECONDS, fps);
    await layer(name, "switch", { nextPlayer, fps, duration }, duration, resources, (stream, args) =>
      encode(name, args, `[0:v]scale=${w}:${h}:out_range=tv,setsar=1,format=yuv420p[v]`, "1:a:0", duration, [stream]),
    );
  }
  async function title(kind, clip) {
    const end = kind === "outro";
    progress(
      end
        ? "TecMon-Outro mit dem letzten Bild der Aufnahme …"
        : `TecMon-Intro mit Filmstreifen aus Szene ${clip.index + 1} …`,
    );
    const source = sources[clip.index];
    const resources = new Map(base);
    const start = Math.max(0, end ? clip.duration - 7 : clip.focus - 5.75);
    resources.set(
      "assets/spool.jpg",
      await picture(
        kind + "-film",
        source,
        ["-ss", start.toFixed(5)],
        "fps=4:round=up," + frame(1024, 576) + ",tpad=stop_mode=clone:stop=28,tile=4x7",
      ),
    );
    resources.set(
      "assets/example.jpg",
      await picture(
        kind + "-still",
        source,
        end ? ["-sseof", "-1"] : ["-ss", clip.focus.toFixed(5)],
        (end ? "reverse," : "") + frame(1920, 1080),
      ),
    );
    if (!end && job.short)
      resources.set("assets/start.jpg", await picture("first", sources[0], [], frame(1920, 1080)));
    const audio = await artifact("rewind-" + kind + ".m4a", files.get(kind + ".m4a"));
    const scene = {
      focus: clip.focus,
      duration: clip.duration,
      fps,
      subtitle: job.branding.subtitle || (/^(highlights|team-highlights)$/i.test(job.title) ? "" : job.title),
    };
    await layer("rewind-" + kind, kind, scene, TITLE_SECONDS, resources, (stream, args) =>
      encode(
        "rewind-" + kind,
        [...args, "-i", audio],
        `[0:v]scale=${w}:${h}:out_range=tv,setsar=1,format=yuv420p[v]`,
        "1:a:0",
        TITLE_SECONDS,
        [stream, audio],
      ),
    );
  }

  await title("intro", featured);
  for (const { index, duration, kills, badgeAt } of scenes) {
    await switchPlayer(index);
    const sequence = job.sequences[index],
      source = sources[index];
    const name = "scene-rewind-" + index;
    progress(`TecMon-Overlay für Szene ${index + 1} von ${scenes.length} …`);
    const scene = {
      meta: {
        actor: displayName(sequence.playerName),
        badges: sequence.badges ?? [],
        badgeAt,
        map,
        scene: index + 1,
        total: scenes.length,
        duration,
        kills,
        death: sequence.deathcam ? displayName(sequence.deathcam) : "",
      },
      track: !sequence.deathcam && sequence.inputs ? { ...sequence.inputs, tickRate: job.tickRate } : null,
      opacity: 0.42,
    };
    const fit = job.short
      ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`
      : `scale=${w}:${h}`;
    // Mit Edit-Stil bleibt das Overlay eine eigene Bildspur: Zoom, Farben und Balken treffen so nur das Spiel.
    const separate = Boolean(job.branding.edit);
    const game =
      `[0:v]setpts=PTS-STARTPTS,${fit},setsar=1,fps=${fps}[game0];` +
      filterGraph(sequence.filter, "game0", "game", w, h) +
      ";";
    const graph = separate ? game + "[game]format=yuv420p[v]" : game +
      `[1:v]scale=${w}:${h},format=yuva420p[overlay];[game][overlay]overlay=0:0:eof_action=repeat,format=yuv420p[v]`;
    await layer(name, "hud", scene, duration, base, (stream, args) =>
      encode(name, ["-i", source.file, ...args], graph, source.info.audio ? "0:a:0" : "2:a:0", duration, [
        locked(source),
        stream,
      ], separate ? "1:v" : null),
    );
  }
  await title("outro", scenes.at(-1));
}
