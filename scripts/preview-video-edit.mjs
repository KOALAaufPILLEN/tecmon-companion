/**
 * Vorschaubilder der Videostile, mit genau den Filtern aus `video-edit.mjs` gerechnet: ein Moment kurz nach einem Treffer
 * in Zeitlupe, „Schwarz-Weiß“ kurz davor, „Rückspulen“ und „Tempo“ im jeweiligen Zeitfenster. node scripts/preview-video-edit.mjs <Bild> <Ausgabeordner> [ffmpeg] [Breite] [Sekunde] [Oberkante 0–1]
 * Öffentliche Bilder nur aus dem Testbild der Webseite (public/marketing/generated/card-cs-v2.webp), nie aus Aufnahmen.
 */
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { editEffects, EDIT_STYLES } from "../tools/cs2-companion/video-edit.mjs";

const [image, out, ffmpeg = "ffmpeg", size = "480", moment = "", top = "0.5"] = process.argv.slice(2);
if (!image || !out) throw new Error("node scripts/preview-video-edit.mjs <Bild> <Ausgabeordner> [ffmpeg] [Breite] [Sekunde] [Oberkante 0–1]");
await mkdir(out, { recursive: true });
const fps = 60, width = 1920, height = 1080;
const hit = { t: 1, count: 2, slow: 1.6 };
const all = [{ t: 0.9, duration: 2 }];
/** Was der jeweilige Stil im Schnitt macht, als Zeitfenster um den gezeigten Moment. */
const MOMENT = {
  tempo: { hits: [], rushes: all }, replay: { hits: [], backs: all }, comic: { hits: [hit], slows: [], holds: all },
  stutter: { hits: [hit], slows: [], beats: [{ ...all[0], zoom: 0.34 }] }, lens: { hits: [{ ...hit, t: 0.6 }] }, split: { hits: [{ ...hit, t: 0.5 }] },
};
for (const style of Object.keys(EDIT_STYLES)) {
  // „Hart“ wechselt die Farben; Rot unterscheidet sich im kleinen Bild am besten von „Schwarz-Weiß“.
  const part = { duration: 4, ...(MOMENT[style] ?? { hits: [hit] }) };
  const { filters, bars, inset } = editEffects({ part, style, fps, width, height, index: style === "hard" ? 1 : 0 });
  const at = Number(moment) || (EDIT_STYLES[style].colour ? 0.6 : 1.12);
  // Ein stehendes Bild als kurzes Video, damit Zeitformeln wie im echten Schnitt laufen.
  const strip = bars && at >= 1 && `drawbox=x=0:y=0:w=iw:h=${bars.height}:c=black:t=fill,drawbox=x=0:y=ih-${bars.height}:w=iw:h=${bars.height}:c=black:t=fill`;
  const before = [
    `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}:(iw-ow)/2:(ih-oh)*${Number(top)},setsar=1,format=yuv420p`, filters, strip,
  ].filter(Boolean).join(",");
  const graph = [`[0:v]${before}[e]`, ...(inset ? inset("e", "f", "z", fps) : []), `[${inset ? "f" : "e"}]select='gte(t,${at})',scale=${Number(size)}:-2:flags=lanczos[v]`].join(";");
  execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-loop", "1", "-framerate", String(fps), "-t", "4", "-i", image,
    "-filter_complex", graph, "-map", "[v]", "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", path.join(out, `${style}.webp`)]);
}
