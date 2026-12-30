// Filter-Vorschauen der Webseite aus einer echten CS2-Szene des Nutzers (Nutzerwunsch 29.12.2026).
// Der Ausschnitt ist vorher zugeschnitten: ohne HUD, ohne Namen, Chat und Killfeed, ohne Ton.
import path from "node:path";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { FILTER_IDS, filterGraph } from "../tools/cs2-companion/video-filters.mjs";

const [ffmpeg, website, source, only] = process.argv.slice(2);
if (!ffmpeg || !website || !source) throw Error("node scripts/generate-filter-preview-videos.mjs <ffmpeg.exe> <Website-Repo> <Ausschnitt.mp4> [Kennungen mit Komma]");
/** Neuer Ausschnitt oder geänderter Filter = neuer Ordner: die Dateien sind auf der Webseite dauerhaft gecacht. */
const FOLDER = "cs2-v2";
/** Bildzeitpunkt der Standbilder in Sekunden (Schuss, Himmel und Schatten im Bild). */
const STILL_AT = "1.6";
const run = promisify(execFile);
const call = (args) => run(ffmpeg, ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-threads", "1", ...args], { windowsHide: true, maxBuffer: 4e6 });
const out = path.resolve(website, "public/video-filters", FOLDER);
const encode = ["-an", "-map_metadata", "-1", "-c:v", "libx264", "-preset", "medium", "-crf", "31", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];

await mkdir(out, { recursive: true });
async function render(id) {
  const graph = filterGraph(id === "original" ? null : id, "0:v", "v", 960, 540);
  const video = path.join(out, `${id}.mp4`);
  await call(["-i", source, "-filter_complex_threads", "1", "-filter_complex", graph, "-map", "[v]", ...encode, video]);
  await call(["-i", video, "-f", "null", "-"]);
  // Standbild direkt aus der Quelle mit demselben Filter, nicht aus dem verkleinerten Clip.
  await call(["-i", source, "-filter_complex_threads", "1", "-filter_complex", graph, "-map", "[v]", "-ss", STILL_AT, "-frames:v", "1",
    "-map_metadata", "-1", "-c:v", "libwebp", "-quality", "78", path.join(out, `${id}.webp`)]);
  console.log(id);
}
// Mit Kennungen nur diese neu rechnen; die übrigen vorher unverändert in den neuen Ordner verschieben.
const queue = only ? only.split(",") : ["original", ...FILTER_IDS];
if (queue.some((id) => id !== "original" && !FILTER_IDS.includes(id))) throw Error("Unbekannter Filter");
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
  while (queue.length) await render(queue.shift());
}));
await writeFile(path.join(out, "manifest.json"), JSON.stringify({
  source: "Eigene CS2-Aufnahme des TecMon-Betreibers (Dust 2), Ausschnitt ohne HUD und Spielernamen, halbes Tempo",
  sourceSha256: createHash("sha256").update(await readFile(source)).digest("hex"),
  width: 960, height: 540, fps: 30, filters: FILTER_IDS,
}, null, 2) + "\n");
