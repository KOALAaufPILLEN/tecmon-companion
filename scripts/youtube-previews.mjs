/**
 * Baut aus vielen kurzen Beispielen ein YouTube-Video, im Querformat und als Short:
 * `node scripts/youtube-previews.mjs <Plan.json> <Ausgabeordner> [Quer|Short] [ffmpeg] [Browser]`
 *
 * Plan: { id, title, subtitle, fps, music?, volume?, cover?, small?, clips: [{ id, label, hint, file, from?, seconds?, short?: { file?, from?, seconds?, tall? } }] }
 * Jedes Beispiel beginnt auf einer ganzen Sekunde, damit die Webseite im eingebetteten Video genau dorthin springen kann.
 * Heraus kommen `<id>-quer.mp4`, `<id>-short.mp4`, `<id>-bild.jpg` und `<id>-<format>.json` mit Anfang und Ende je Beispiel.
 * Quellen nur aus der bereinigten Szene des Betreibers: kein HUD, keine Namen, kein Chat, kein Killfeed. Hochladen macht der Betreiber.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CEILING } from "../tools/cs2-companion/video-sounds.mjs";

const run = (exe, args) => promisify(execFile)(exe, args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true });
const [planFile, out, formats = "Quer,Short", ffmpeg = "ffmpeg", browser = findBrowser()] = process.argv.slice(2);
if (!planFile || !out) throw new Error("Aufruf: node scripts/youtube-previews.mjs <Plan.json> <Ausgabeordner> [Quer|Short] [ffmpeg] [Browser]");
const app = fileURLToPath(new URL("../tools/cs2-companion/", import.meta.url));
const plan = JSON.parse(await readFile(planFile, "utf8"));
const fps = plan.fps ?? 30;
/** YouTube nimmt Shorts bis drei Minuten. */
const SHORT_MAX = 180;
/** Hochformat: Kopf mit Namen, darunter das ganze Bild, unten dieselbe Stelle groß. */
const TALL = { width: 1080, height: 1920, full: 330, close: 938 };

function findBrowser() {
  for (const root of [process.env["ProgramFiles(x86)"], process.env.ProgramFiles]) {
    const edge = root && path.join(root, "Microsoft", "Edge", "Application", "msedge.exe");
    if (edge && existsSync(edge)) return edge;
  }
  return "/opt/pw-browsers/chromium";
}
async function duration(file) {
  const { stderr } = await promisify(execFile)(ffmpeg, ["-hide_banner", "-i", file], { windowsHide: true }).catch((error) => error);
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr);
  if (!m) throw new Error("Nicht lesbar: " + file);
  return { seconds: +m[1] * 3600 + +m[2] * 60 + +m[3], audio: /Audio:/.test(stderr) };
}
async function inParallel(limit, list, task) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < list.length) { const i = next++; results[i] = await task(list[i], i); }
  }));
  return results;
}

const work = await mkdtemp(path.join(os.tmpdir(), "tecmon-youtube-"));
await mkdir(out, { recursive: true });
const pack = JSON.parse(await readFile(path.join(app, "branding", "TecMon-Branding-v3.json"), "utf8"));
await writeFile(path.join(work, "font.ttf"), Buffer.from((pack.files ?? pack)["font.ttf"], "base64"));
for (const name of ["wordmark.png", "address.png"]) await copyFile(path.join(app, "public", name), path.join(work, name));

const safe = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CSS = `@font-face{font-family:T;src:url(font.ttf)}*{box-sizing:border-box;margin:0}html,body{background:transparent;overflow:hidden}
body{font-family:T,sans-serif;color:#fff;position:relative}.cut{clip-path:polygon(0 0,calc(100% - 26px) 0,100% 26px,100% 100%,26px 100%,0 calc(100% - 26px))}
.edge{background:linear-gradient(100deg,#e9b949,#8b3dff 30%,#8b3dff 70%,#e9b949);padding:3px}.fill{background:#0c0716e8}
.kind{color:#e9b949;letter-spacing:.14em;text-transform:uppercase}.name{font-weight:700;line-height:1.05}.hint{color:#d9cdf2;line-height:1.25}img{display:block}`;
let shots = 0;
async function draw(file, width, height, body) {
  const n = ++shots, html = path.join(work, `karte-${n}.html`), profile = path.join(work, `profil-${n}`);
  await writeFile(html, `<!doctype html><meta charset="utf-8"><style>${CSS}body{width:${width}px;height:${height}px}</style><body>${body}`);
  await run(browser, ["--headless", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", `--user-data-dir=${profile}`,
    "--default-background-color=00000000", `--window-size=${width},${height}`, `--screenshot=${file}`, pathToFileURL(html).href]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
const count = (i) => `${plan.subtitle} ${i + 1}/${plan.clips.length}`;
// `small`: nur der Name in der Ecke, damit Logo und Adresse in Intros und Outros frei bleiben.
const wide = (clip, i) => plan.small ? `<div class="cut edge" style="position:absolute;left:36px;bottom:32px"><div class="cut fill" style="padding:12px 36px 14px 30px">
<div class="kind" style="font-size:18px">${safe(count(i))}</div><div class="name" style="font-size:40px;margin-top:4px">${safe(clip.label)}</div></div></div>` : `<div style="position:absolute;right:44px;top:36px;filter:drop-shadow(0 2px 8px #000)"><img src="wordmark.png" style="width:230px"></div>
<div class="cut edge" style="position:absolute;left:44px;bottom:44px;max-width:1000px"><div class="cut fill" style="padding:20px 44px 22px 34px">
<div class="kind" style="font-size:22px">${safe(count(i))}</div><div class="name" style="font-size:58px;margin:6px 0 8px">${safe(clip.label)}</div><div class="hint" style="font-size:27px">${safe(clip.hint)}</div></div></div>`;
const tall = (clip, i, whole) => `<div style="position:absolute;inset:0 0 auto;height:${TALL.full}px;${whole ? "background:linear-gradient(#0c0716f2 70%,#0c071600)" : "background:linear-gradient(120deg,#1a0b33,#0c0716 60%,#241044);border-bottom:4px solid #e9b949"}">
<img src="wordmark.png" style="position:absolute;right:40px;top:44px;width:190px"><div style="position:absolute;left:44px;right:44px;top:62px"><div class="kind" style="font-size:28px">${safe(count(i))}</div>
<div class="name" style="font-size:70px;margin:14px 0 12px">${safe(clip.label)}</div><div class="hint" style="font-size:33px">${safe(clip.hint)}</div></div></div>
${whole ? "" : `<div style="position:absolute;left:0;right:0;top:${TALL.close - 2}px;height:4px;background:#8b3dff"></div>`}`;

const stamp = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
async function build(format) {
  const short = format === "Short", [width, height] = short ? [TALL.width, TALL.height] : [1920, 1080];
  const parts = await inParallel(Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2))), plan.clips, async (clip, i) => {
    const use = short ? { ...clip, ...clip.short } : clip;
    const source = path.resolve(path.dirname(planFile), use.file);
    const info = await duration(source);
    const from = use.from ?? 0, seconds = use.seconds ?? Math.max(1, Math.round(info.seconds - from));
    const card = path.join(work, `${format}-${i}.png`), part = path.join(work, `${format}-${i}.mkv`);
    await draw(card, width, height, short ? tall(clip, i, use.tall) : wide(clip, i));
    const base = `[0:v]fps=${fps},trim=${from}:${from + seconds},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=2,trim=end_frame=${seconds * fps},setsar=1`;
    const full = `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${width}:${height}`;
    const close = height - TALL.close;
    const picture = short && !use.tall
      ? `${base},split[p][q];[p]scale=${width}:-2:flags=lanczos[top];[q]crop=ih*${width}/${close}:ih,scale=${width}:${close}:flags=lanczos,pad=${width}:${height}:0:${TALL.close}[low];[low][top]overlay=0:${TALL.full}[game]`
      : `${base},${full}[game]`;
    await run(ffmpeg, ["-v", "error", "-y", "-i", source, "-i", card, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
      "-filter_complex", `${picture};[1:v]format=rgba[card];[game][card]overlay=0:0:eof_action=repeat,format=yuv420p[v];` +
        (info.audio ? `[0:a]atrim=${from}:${from + seconds},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=${seconds - 0.12}:d=0.12,apad` : "[2:a]anull") + `,atrim=end_sample=${seconds * 48000}[a]`,
      "-map", "[v]", "-map", "[a]", "-frames:v", String(seconds * fps), "-r", String(fps), "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-g", String(fps), "-bf", "2",
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "pcm_s16le", part]);
    return { id: clip.id, label: clip.label, seconds, part };
  });
  let at = 0;
  const segments = parts.map(({ id, label, seconds }) => ({ id, label, start: at, end: (at += seconds) }));
  if (short && at > SHORT_MAX) throw new Error(`Short ist ${at} Sekunden lang, erlaubt sind ${SHORT_MAX}.`);
  const list = path.join(work, format + ".txt");
  await writeFile(list, parts.map(({ part }) => `file '${part.replaceAll("\\", "/")}'\n`).join(""));
  const name = path.join(out, `${plan.id}-${format.toLowerCase()}`);
  const music = plan.music && path.join(app, "..", "..", "assets", "video-music-v1", `${plan.music}-v1.m4a`);
  await run(ffmpeg, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, ...(music ? ["-stream_loop", "-1", "-i", music] : []),
    "-filter_complex", music ? `[1:a]volume=${plan.volume ?? 0.6},atrim=end=${at},afade=t=in:d=0.4,afade=t=out:st=${at - 2}:d=2[m];[0:a][m]amix=inputs=2:duration=first:normalize=0,${CEILING}[a]` : `[0:a]${CEILING}[a]`,
    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-map_metadata", "-1", "-movflags", "+faststart", name + ".mp4"]);
  await writeFile(name + ".json", JSON.stringify({ id: plan.id, format: format.toLowerCase(), seconds: at, segments }, null, 1) + "\n");
  console.log(`${path.basename(name)}.mp4 ${stamp(at)}, ${segments.length} Beispiele`);
}
try {
  const wanted = formats.split(",").filter(Boolean);
  for (const format of wanted) await build(format);
  if (wanted.includes("Quer")) {
    const cover = plan.cover ?? {}, clip = plan.clips.find((c) => c.id === cover.id) ?? plan.clips[0];
    const still = path.join(work, "bild.jpg"), card = path.join(work, "bild.png");
    await run(ffmpeg, ["-v", "error", "-y", "-ss", String(cover.at ?? 1.5), "-i", path.resolve(path.dirname(planFile), clip.file), "-frames:v", "1", "-vf", "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720", "-q:v", "2", still]);
    await draw(card, 1280, 720, `<img src="bild.jpg" style="width:1280px;height:720px"><div style="position:absolute;inset:0;background:linear-gradient(90deg,#0c0716f0,#0c0716a0 45%,#0c071600 75%)"></div>
<img src="wordmark.png" style="position:absolute;left:60px;top:54px;width:270px"><div class="name" style="position:absolute;left:60px;top:230px;width:760px;font-size:${cover.size ?? 104}px;text-shadow:0 6px 24px #000">${safe(plan.title)}</div>
<div class="cut edge" style="position:absolute;left:60px;bottom:64px"><div class="cut fill kind" style="padding:16px 40px;font-size:34px">${safe(cover.text ?? `${plan.clips.length} Beispiele`)}</div></div><div style="position:absolute;inset:0;border:6px solid #8b3dff"></div>`);
    await run(ffmpeg, ["-v", "error", "-y", "-i", card, "-q:v", "2", path.join(out, `${plan.id}-bild.jpg`)]);
  }
} finally {
  await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
