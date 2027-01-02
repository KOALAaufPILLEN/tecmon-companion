import path from "node:path";
import { readFile, rm } from "node:fs/promises";
import { badgeSeconds } from "./job.mjs";
import { sceneFilterGraph } from "./video-filters.mjs";
import { needsPlayerSwitch, SWITCH_SECONDS } from "./cyber-hud.mjs";
import { SHORT, SHORT_GAMEPLAY_SECONDS } from "./input-overlay.mjs";
import { MAP_TITLE, TEAM_TITLE, teamScene, titleLook, titleSeconds, titleSound } from "./title-looks.mjs";
import { mapStats } from "./title-map.mjs";
import { drawRewind, readRewindFiles, systemEdge } from "./rewind-renderer.mjs";
import { inParallel } from "./parallel.mjs";
import { enemyChains, enemyWindows } from "./enemy-view.mjs";
import { jobEdit, retime } from "./video-edit.mjs";
import { composeShort, enemyFields, shortEnemies, shortViews, shortZones } from "./short-stage.mjs";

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
  parts.forEach(({ duration, overlay, from, zones }, i) => {
    const shown = overlay ? "g" : "v";
    const enemies = from?.enemies ?? [];
    const frames = Math.round(duration * fps);
    const feed = from ?? { video: overlay ? `[${i}:v:0]` : `[${i}:v]`, overlay: `[${i}:v:1]`, audio: `[${i}:a]` };
    total += frames;
    // Fehlt am Ende ein Bild, steht das letzte stehen. So passen Bild und Ton auch einzeln geschnittener Teile genau.
    graph += `${feed.video}trim=end_frame=${frames},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=${fps},trim=end_frame=${frames},setsar=1[${zones ? "s" : enemies.length ? "m" : shown}${i}];`;
    if (zones) {
      // Im Short liegen hier schon alle eigenen Ansichten auf der Fläche; der Gegner kommt darunter dazu.
      if (enemies.length) graph += shortEnemies(`s${i}`, `m${i}`, zones, enemies, { fps, id: `n${i}` }).join(";") + ";";
      graph += composeShort(`${enemies.length ? "m" : "s"}${i}`, `${shown}${i}`, zones, { id: `q${i}` }).join(";") + ";";
    } else if (enemies.length) {
      // Gegner-Sicht auch im normalen Schnitt: kleines Fenster am Rand, unter dem TecMon-Overlay.
      const segments = [{ from: 0, to: frames / fps, frames, take: 0 }];
      const groups = enemyWindows({ enemies, segments, fps });
      const to = `${shown}${i}`;
      const chains = enemyChains({ enemies, groups, segments, frames, fps, width, height, from: `m${i}`, to, id: `n${i}`, retime });
      graph += (chains.length ? chains : [`[m${i}]null[${to}]`]).join(";") + ";";
    }
    if (overlay)
      graph +=
        `${feed.overlay}setpts=PTS-STARTPTS,scale=${width}:${height},setsar=1,format=yuva420p[h${i}];` +
        `[g${i}][h${i}]overlay=0:0:eof_action=repeat,format=yuv420p[v${i}];`;
    graph += `${feed.audio}apad,atrim=end_sample=${(frames * 48000) / fps},asetpts=N/SR/TB[a${i}];`;
    inputs += `[v${i}][a${i}]`;
  });
  return { graph: graph + inputs + `concat=n=${parts.length}:v=1:a=1[v][a]`, duration: total / fps };
}

/**
 * Zeichnet und schneidet alle Teile, höchstens `slots` gleichzeitig. `prepare` bekommt vorher die fertige Liste der Teile
 * in der Reihenfolge des Videos und kann damit den Schnitt planen; `encode` findet jeden Teil über seinen Namen wieder.
 */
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
  mapOf,
  slots = 1,
  prepare = () => {},
  draw = drawRewind,
  edge = systemEdge(),
}) {
  if (!edge) throw Error("Microsoft Edge ist nicht installiert.");
  const { fps, width, height } = sources[0].info;
  const w = job.short ? SHORT.width : width;
  const h = job.short ? SHORT.height : height;
  const { scenes, featured } = planRewind(job, sources, fps);
  // Mit Edit-Stil bleibt das Overlay eine eigene Bildspur: Zoom, Farben und Balken treffen so nur das Spiel.
  // Auch Gegner-Sicht und Kinofahrt liegen unter dem Overlay.
  const separate = Boolean(jobEdit(job)) || sources.some((s) => s.enemies?.length || s.cinema);
  const switchSeconds = snap(SWITCH_SECONDS, fps);
  // Intro und Outro sind Pflicht, gewählt wird nur ihr Aussehen (title-looks-v1).
  const titles = Object.fromEntries(["intro", "outro"].map((kind) => {
    const look = titleLook(job.branding, kind);
    return [kind, { look, duration: snap(titleSeconds(look, kind), fps), sound: titleSound(look, kind) }];
  }));
  const files = await readRewindFiles();
  const base = new Map([
    ["assets/logo.webp", assets["logo.webp"]],
    ["assets/font.ttf", assets["font.ttf"]],
    ["assets/address.png", address],
    ["assets/wordmark.png", wordmark],
  ]);
  for (const [name, data] of files) {
    if (name.endsWith(".js")) base.set(name, data);
    // Töne und Team-Logos gehen nicht an jeden Teil, sondern nur an den Titel, der sie braucht.
    else if (!name.endsWith(".m4a") && !name.startsWith("teams/")) base.set("assets/" + name, data);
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
      // Mit Edit-Stil bleiben die Bilder bis zum Ende: Geht der Stil nicht, entsteht daraus der normale Schnitt.
      if (!separate) await rm(output, { force: true });
    }
  }
  const frame = (x, y) =>
    `scale=${x}:${y}:force_original_aspect_ratio=increase:flags=lanczos:out_range=full,crop=${x}:${y},setsar=1`;
  // Three still resources from locked local sources. The web renderer only
  // receives the display name and pictures, never an ID, a path or a movie.
  async function switchPlayer(index) {
    const source = sources[index], previous = sources[index - 1];
    const name = "switch-rewind-" + index;
    const nextPlayer = displayName(job.sequences[index].playerName);
    const resources = new Map(base);
    resources.set("assets/outgoing.jpg", await picture(
      name + "-last", previous, ["-sseof", "-1"], "reverse," + frame(1920, 1080),
    ));
    resources.set("assets/example.jpg", await picture(name + "-first", source, [], frame(1920, 1080)));
    resources.set("assets/spool.jpg", await picture(
      name + "-film", source, [],
      frame(480, 270) + ",tpad=stop_mode=clone:stop_duration=4,fps=8:round=up,tile=4x7",
    ));
    const duration = switchSeconds;
    await layer(name, "switch", { nextPlayer, fps, duration }, duration, resources, (stream, args) =>
      encode(name, args, `[0:v]scale=${w}:${h}:out_range=tv,setsar=1,format=yuv420p[v]`, "1:a:0", duration, [stream]),
    );
  }
  /** Karte und Spieler für das Team-Intro: nur, was im Video wirklich vorkommt. */
  const oneMap = () => {
    const maps = new Set(job.sequences.map((sequence) => mapOf(sequence)));
    return maps.size === 1 ? [...maps][0] : "";
  };
  const teamPlayers = () => [...new Set(job.sequences.filter((s) => !s.deathcam).map((s) => displayName(s.playerName)))].slice(0, 5);
  async function title(kind, clip) {
    const end = kind === "outro";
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
    const { look, duration, sound } = titles[kind];
    const ground = look === MAP_TITLE ? job.branding.map : null;
    const team = look === TEAM_TITLE ? job.branding.team : null;
    for (const [slot, id] of [["team", team?.logo], ["foe", team?.foe?.logo]]) if (id) resources.set(`assets/${slot}.svg`, files.get(`teams/${id}.svg`));
    // Im Short, bei der Holo-Karte und beim Team-Intro endet das Intro im ersten Bild des Videos.
    if (!end && (job.short || ground || team))
      resources.set("assets/start.jpg", await picture("first", sources[0], [], frame(1920, 1080)));
    const audio = await artifact("rewind-" + kind + ".m4a", files.get(sound));
    const scene = {
      look,
      focus: clip.focus,
      duration: clip.duration,
      fps,
      subtitle: job.branding.subtitle || (/^(highlights|team-highlights)$/i.test(job.title) ? "" : job.title),
      ...(ground ? { ground: { ...ground, floor: [...Buffer.from(ground.floor, "base64")] }, ...(end ? { stats: mapStats(ground) } : {}) } : {}),
      ...(team ? { team: { ...teamScene(team), map: oneMap(), players: teamPlayers() } } : {}),
    };
    await layer("rewind-" + kind, kind, scene, duration, resources, (stream, args) =>
      encode(
        "rewind-" + kind,
        [...args, "-i", audio],
        `[0:v]scale=${w}:${h}:out_range=tv,setsar=1,format=yuv420p[v]`,
        "1:a:0",
        duration,
        [stream, audio],
      ),
    );
  }

  const trackOf = (sequence) => !sequence.deathcam && sequence.inputs ? { ...sequence.inputs, tickRate: job.tickRate } : null;
  // Eine Aufteilung für das ganze Video: Hat eine Szene keine Gegner-Sicht, steht dort die Nahaufnahme.
  const duo = Boolean(job.short) && sources.some((s) => s.enemies?.length);
  const zonesOf = (index) => (job.short ? shortZones(duo, Boolean(trackOf(job.sequences[index]))) : null);

  let finished = 0;
  async function overlay({ index, duration, kills, badgeAt }) {
    const sequence = job.sequences[index],
      source = sources[index];
    const enemies = source.enemies ?? [];
    const cinema = source.cinema ?? null;
    const zones = zonesOf(index);
    const name = "scene-rewind-" + index;
    const scene = {
      meta: {
        ...(duo ? { duo, enemies: enemyFields(enemies, zones).map((field, k) => ({ ...field, to: Math.min(field.to, duration + 1), name: displayName(enemies[k].playerName) })) } : {}),
        actor: displayName(sequence.playerName),
        badges: sequence.badges ?? [],
        badgeAt,
        map: mapOf(sequence),
        scene: index + 1,
        total: scenes.length,
        duration,
        kills,
        death: sequence.deathcam ? displayName(sequence.deathcam) : "",
      },
      track: trackOf(sequence),
      opacity: 0.42,
    };
    const look = (from, to, width, height) => sceneFilterGraph(sequence, job.tickRate, from, to, width, height);
    const game =
      `[0:v]setpts=PTS-STARTPTS,${zones ? "" : `scale=${w}:${h},`}setsar=1,fps=${fps}[game0];` +
      (zones ? shortViews("game0", "game", zones, { look }).join(";") : look("game0", "game", w, h)) +
      ";";
    const graph = separate ? game + "[game]format=yuv420p[v]" : game +
      (zones ? composeShort("game", "placed", zones).join(";") + ";" : "") +
      `[1:v]scale=${w}:${h},format=yuva420p[overlay];[${zones ? "placed" : "game"}][overlay]overlay=0:0:eof_action=repeat,format=yuv420p[v]`;
    await layer(name, "hud", scene, duration, base, (stream, args) =>
      encode(name, ["-i", source.file, ...args, ...enemies.flatMap((e) => ["-i", e.file]), ...(cinema ? ["-i", cinema.file] : [])], graph,
        source.info.audio ? "0:a:0" : `${2 + enemies.length + (cinema ? 1 : 0)}:a:0`, duration,
        [locked(source), stream, ...[...enemies, ...(cinema ? [cinema] : [])].map(locked)], separate ? "1:v" : null,
        enemies.map(({ t, from, view }, k) => ({ t, from, view, filter: sequence.filter, input: `[${2 + k}:v:0]` })),
        cinema && { shot: cinema.shot, filter: cinema.filter, from: cinema.from, to: cinema.to, input: `[${2 + enemies.length}:v:0]` }),
    );
    progress(`TecMon-Overlay für Szene ${++finished} von ${scenes.length} fertig …`);
  }

  const last = scenes.at(-1);
  const steps = [
    { name: "rewind-intro", kind: "rewind-intro", duration: titles.intro.duration, run: () => title("intro", featured) },
    ...scenes.flatMap((scene) => [
      ...(needsPlayerSwitch(job, scene.index)
        ? [{ name: "switch-rewind-" + scene.index, kind: "switch-rewind", duration: switchSeconds, run: () => switchPlayer(scene.index) }]
        : []),
      { name: "scene-rewind-" + scene.index, kind: "scene-rewind", duration: scene.duration, scene: scene.index, ...(separate ? { overlay: true, ...(job.short ? { zones: zonesOf(scene.index) } : {}) } : {}), run: () => overlay(scene) },
    ]),
    { name: "rewind-outro", kind: "rewind-outro", duration: titles.outro.duration, run: () => title("outro", last) },
  ];
  await prepare(steps.map(({ run, ...part }) => part));
  progress(`TecMon-Overlay für Szenen und Titel: bis zu ${Math.min(slots, steps.length)} gleichzeitig …`);
  // Lange Teile zuerst, damit am Ende nicht alle auf einen einzelnen warten.
  await inParallel(slots, [...steps].sort((a, b) => b.duration - a.duration), (step) => step.run());
}
