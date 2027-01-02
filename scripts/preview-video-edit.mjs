/**
 * Kurze Beispielvideos der Videostile und Zeitlupen-Stufen (Nutzerwunsch 29.12.2026: „damit man zb auch sieht was du damit
 * meinst“), geschnitten mit genau dem Schnitt aus `video-edit.mjs`.
 * node scripts/preview-video-edit.mjs <Szene> <Ausgabeordner> <Kills> [Außenkamera] [ffmpeg]
 * Kills und Beginn der Außenkamera sind Sekunden ab Szenenbeginn, mit Komma getrennt. Alle Kills zählen als ein Spielzug.
 * Je Clip entstehen `<name>.mp4` (Größe der Szene, mit Ton), `web/<name>.mp4` (640 × 360, ohne Ton) und `web/<name>.webp`.
 * `fx-<name>` ist ein einzelner Baustein des eigenen Modus. `normal` ist die Szene ohne Stil. Die Webseite nutzt nur `web/` ohne `slow-*`, neue Fassung = neuer Ordner.
 * Fertige Designs der Webseite: `TECMON_DESIGNS=<Datei>` mit `[{ id, slow, fx, at?, track? }]`, je Eintrag ein Clip `design-<id>` (`at` = Sekunde des Standbilds).
 * Themen mit `turns` (Durchlauf) bekommen die Szene je Kill geteilt, damit man jeden Wechsel sieht.
 * Als Short (1080 × 1920, ohne Bilder für die Webseite): `TECMON_SHORT=1`.
 * Mit Musik aus dem eigenen Katalog: `TECMON_MUSIC=<Kennung>`; Schnitt und Effekte liegen dann auf ihrem Takt.
 * Öffentlich nur aus einer eigenen, vorher bereinigten Szene des Betreibers: ohne HUD, Namen, Chat und Killfeed.
 */
import { CEILING, soundLayers } from "../tools/cs2-companion/video-sounds.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { planEdit, editGraph, EDIT_FX, EDIT_STYLES, SLOW_LEVELS } from "../tools/cs2-companion/video-edit.mjs";
import { layMusic, mixMusic, musicInput } from "../tools/cs2-companion/video-music.mjs";
import { MUSIC_TRACKS } from "../tools/cs2-companion/video-music-tracks.mjs";
import { SHORT_FRAME, shortViews, shortZones } from "../tools/cs2-companion/short-stage.mjs";

const [scene, out, killList, outsideList = "", ffmpeg = "ffmpeg"] = process.argv.slice(2);
const numbers = (text) => text.split(",").filter(Boolean).map(Number);
if (!scene || !out || !killList || [...numbers(killList), ...numbers(outsideList)].some((x) => !Number.isFinite(x)))
  throw new Error("node scripts/preview-video-edit.mjs <Szene> <Ausgabeordner> <Kills, z. B. 1.5,2.4> [Außenkamera ab] [ffmpeg]");
const SOUNDS = Object.keys(soundLayers);
const run = promisify(execFile);
const probe = JSON.parse((await run(ffmpeg.replace(/ffmpeg(\.exe)?$/, "ffprobe$1"), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_frames,duration", "-of", "json", scene])).stdout).streams[0];
const { width, height } = probe, duration = Number(probe.duration), fps = 60;
const times = numbers(killList);
// `TECMON_MOMENTS=<Datei>`: was sonst aus der Demo kommt (Weg des Gegners im Bild, allein, Leben), siehe `scripts/preview-moments.json`.
const moments = process.env.TECMON_MOMENTS ? JSON.parse(await readFile(process.env.TECMON_MOMENTS, "utf8")) : {};
const kills = times.map((t, i) => ({ t, count: i + 1, series: i > 0 && i === times.length - 1, finale: i === times.length - 1, ...moments.kills?.[i] }));
const scenes = [{ kills, fire: moments.fire ?? times, outside: numbers(outsideList), keepHead: false, ...(moments.alone ? { alone: moments.alone } : {}), ...(moments.hp ? { hp: moments.hp } : {}) }];
/** Dieselbe Aufnahme, je Kill eine eigene Szene: so wie der Demo-Manager Highlights schneidet. */
const borders = [0, ...times.slice(1).map((t, i) => times[i] + Math.min((t - times[i]) / 2, 2.2)), duration];
const takes = times.map((_, i) => {
  const from = borders[i], to = borders[i + 1], within = (t) => t >= from && t < to, move = (t) => t - from;
  const { aim, ...kill } = kills[i], life = moments.hp?.findLast((h) => h.t <= from);
  return { from, duration: to - from, scene: {
    kills: [{ ...kill, t: move(kill.t), ...(aim ? { aim: aim.filter((p) => within(p.t)).map((p) => ({ ...p, t: move(p.t) })) } : {}) }],
    fire: scenes[0].fire.filter(within).map(move), outside: scenes[0].outside.filter(within).map(move), keepHead: false,
    ...(moments.alone && moments.alone.t < to ? { alone: { ...moments.alone, t: Math.max(0, move(moments.alone.t)) } } : {}),
    ...(moments.hp ? { hp: [...(life ? [{ ...life, t: 0 }] : []), ...moments.hp.filter((h) => within(h.t) && h !== life).map((h) => ({ ...h, t: move(h.t) }))] } : {}),
  } };
});
/** Ein Titel aus dem eigenen Katalog: für alle Clips aus `TECMON_MUSIC`, sonst der vorgeschlagene Titel eines Designs. */
const song = (track) => {
  if (!track) return null;
  if (!Object.hasOwn(MUSIC_TRACKS, track)) throw new Error(`Unbekannter Titel ${track}`);
  return { id: track, ...MUSIC_TRACKS[track], file: fileURLToPath(new URL(`../assets/video-music-v1/${track}-v1.m4a`, import.meta.url)) };
};
const everywhere = process.env.TECMON_MUSIC || null;
/** Clips mit Ton auf der Webseite: fertige Designs und alles, was man nur hört. */
const audible = (name) => name.startsWith("design-") || SOUNDS.some((id) => name === `fx-${id}`);
await mkdir(path.join(out, "web"), { recursive: true });
const zones = process.env.TECMON_SHORT ? shortZones(false, false) : null;

const quiet = ["-hide_banner", "-loglevel", "error", "-nostdin", "-y"];
/** Sekunde des fertigen Clips, in der man den Stil im Standbild am besten erkennt; sonst kurz nach dem ersten Kill. */
const POSTER = { hard: 7.4, mono: 1.2, replay: 7.92, stutter: 4.2, split: 2.1, focus: 2.4, tempo: 1,
  "fx-mono": 1.2, "fx-replay": 7.92, "fx-stutter": 4.2, "fx-split": 2.1, "fx-tunnel": 2.4, "fx-tempo": 1, "fx-wipe": 0.04, "fx-flash": 0.04, "fx-shift": 0.04,
  "fx-red": 6.9, "fx-poster": 8.7, "fx-soft": 2.4, "fx-drain": 1, "fx-tilt": 2.9, "fx-whip": 0.05, "fx-long": 2.4,
  "fx-club": 3, "fx-rack": 1.2, "fx-drop": 0.9, "fx-beatcut": 3.6, "fx-onbeat": 3.2,
  // Bei Zeitbildern zeigt ein Standbild aus der Bewegung die Verzögerung.
  ...Object.fromEntries(Object.keys(EDIT_FX).slice(87).map((id) =>
    [`fx-${id}`, EDIT_FX[id].one === "memory" ? Math.min(duration - 0.12, times.at(-1) + 1.05) : Math.min(0.72, times[0] / 2)])),
  // Ab `video-edit-v4`: Übergänge gleich am Anfang, Stimmungen und Zusatzbilder in der Zeitlupe.
  "fx-twotone": 3, "fx-dusk": 3, "fx-noir": 3, "fx-spot": 3, "fx-photo": 8.3, "fx-tease": 0.2, "fx-heart": 6.25, "fx-narrow": 6.25, "fx-scan": 7.95, "fx-slices": 7.7, "fx-inkrim": 6.5, "fx-shade": 0.08, "fx-fisheye": 8.9, "fx-prism": 8.9, "fx-breathe": 6.6, "fx-pencil": 6.3,
  ...Object.fromEntries(["mirror", "wall", "embers", "snow", "rain", "haze", "leak", "rays", "steps", "slide",
    "neonline", "crt"].map((id) => [`fx-${id}`, 4.3])),
  ...Object.fromEntries(["iris", "tube", "ink", "burn", "tiles", "slip", "sketch", "focuspull", "through", "spin", "glitch", "dip"].map((id) => [`fx-${id}`, 0.13])),
  // Ab `video-edit-v6`: Bilder im Takt; bei reinen Tönen zeigt das Standbild den Kill, um den es geht.
  ...Object.fromEntries(SOUNDS.map((id) => [`fx-${id}`, 3])), "fx-multiply": 6.4, "fx-vivid": 3, "fx-reframe": 3.6, "fx-burst": 2.1, "fx-barbeat": 6.3, "fx-pump": 5.55, "fx-rebound": 2.05,
  // Bewegte Bilder: der Moment, in dem man den Effekt am deutlichsten sieht.
  "fx-accordion": 2.3, "fx-chronicle": 4.15, "fx-crescent": 7.45, "fx-exposure": 7.5, "fx-imprint": 4.15, "fx-rings": 7.8, "fx-shadows": 4.3, "fx-tide": 4.15,
  "fx-timedial": 7.8, "fx-traces": 4.15, "fx-contact": 6,
  // Ab `video-edit-v7`.
  "fx-worlds": 7, "fx-thaw": 2.3, "fx-echo": 8, "fx-panel": 8.2, "fx-blinds": 0.16, "fx-clock": 0.16, "fx-blocks": 0.16, "fx-ghost": 2.05, "fx-paint": 4.5, "fx-print": 4.5, "fx-finder": 4.5 };

async function clip(name, edit, track = null) {
  const music = song(everywhere ?? track);
  let file = scene, length = duration;
  if (edit) {
    const cuts = edit.turns?.length ? takes : [{ from: 0, duration, scene: scenes[0] }];
    const parts = cuts.map((cut, i) => ({ kind: "gameplay", scene: i, duration: cut.duration, ...(zones ? { zones, from: { video: `[stage${i}]`, audio: `[${i}:a]` } } : {}) }));
    const plan = planEdit({ parts, scenes: cuts.map((cut) => cut.scene), fps, edit, music });
    length = plan.duration;
    file = path.join(out, `${name}.mp4`);
    const script = path.join(out, `${name}.txt`);
    const graph = editGraph(plan, parts, { edit, width: zones ? SHORT_FRAME.width : width, height: zones ? SHORT_FRAME.height : height }).graph + `;\n[a]${CEILING}[top]`;
    await writeFile(script, zones ? [...cuts.flatMap((_, i) => [`[${i}:v]scale=1920:1080:flags=bicubic,setsar=1[big${i}]`, ...shortViews(`big${i}`, `stage${i}`, zones)]), graph].join(";\n") : graph);
    await run(ffmpeg, [...quiet, ...cuts.flatMap((cut) => [...(cuts.length > 1 ? ["-ss", String(cut.from), "-t", String(cut.duration)] : []), "-i", scene]), "-filter_complex_script", script, "-map", "[v]", "-map", "[top]", "-c:v", "libx264", "-preset", "fast", "-crf", "20",
      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", file]);
    if (music) {
      const hits = plan.parts.flatMap((p) => p.hits.map((h) => h.t)), silent = path.join(out, `${name}-spielton.mp4`);
      await rename(file, silent);
      await writeFile(script, mixMusic({ track: music, level: "normal", pieces: layMusic({ track: music, first: hits[0] ?? 0, duration: length }), duration: length, hits }));
      await run(ffmpeg, [...quiet, "-i", silent, ...musicInput(music), "-filter_complex_script", script, "-map", "0:v", "-map", "[mix]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", file]);
      await rm(silent);
    }
    await rm(script);
  }
  if (zones) return `${name} ${length.toFixed(2)} s`;
  const web = path.join(out, "web", name);
  await run(ffmpeg, [...quiet, "-i", file, ...(audible(name) ? ["-af", CEILING, "-c:a", "aac", "-b:a", "96k", "-ar", "48000"] : ["-an"]), "-vf", "scale=640:-2:flags=lanczos,fps=30", "-c:v", "libx264", "-preset", "slow", "-crf", "31", "-pix_fmt", "yuv420p",
    "-map_metadata", "-1", "-movflags", "+faststart", `${web}.mp4`]);
  await run(ffmpeg, [...quiet, "-ss", String(POSTER[name] ?? kills[0].t + 0.25), "-i", file, "-frames:v", "1", "-vf", "scale=480:-2:flags=lanczos", "-c:v", "libwebp", "-quality", "82", `${web}.webp`]);
  return `${name} ${length.toFixed(2)} s`;
}
const only = (process.env.TECMON_ONLY ?? "").split(",").filter(Boolean);
const designs = process.env.TECMON_DESIGNS ? JSON.parse(await readFile(process.env.TECMON_DESIGNS, "utf8")) : [];
for (const d of designs) if (d.at !== undefined) POSTER[`design-${d.id}`] = d.at;
const jobs = [
  ["normal", null],
  ...Object.keys(EDIT_STYLES).map((style) => [style, { style, slow: "some" }]),
  ...Object.keys(EDIT_FX).map((id) => [`fx-${id}`, { style: "mix", slow: "some", fx: [id] }]),
  ...designs.map(({ id, slow, fx, turns, track }) => [`design-${id}`, { style: "mix", slow, fx, ...(turns?.length ? { turns } : {}) }, track]),
  ...SLOW_LEVELS.map((slow) => [`slow-${slow}`, { style: "clean", slow }]),
].filter(([name]) => !only.length || only.some((start) => name.startsWith(start)));
await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.cpus().length)) }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) console.log(await clip(...job));
}));
