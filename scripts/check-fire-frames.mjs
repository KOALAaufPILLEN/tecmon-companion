/**
 * Frame-für-Frame-Test des Schussschutzes: Rund um jeden Schuss gleicht das Bild genau dem ruhigen Look desselben Modus
 * (Farben, Kamera, Rand laufen durch), alles andere ist dort verschwunden. Nur FFmpeg und Node, keine Demo,
 * keine Musik, keine Installation. Optional THEMES als Datei mit Designs.
 * node scripts/check-fire-frames.mjs [ffmpeg] [Designs.json]
 * `CHECK_ONLY=barbeat,cuts` prüft nur diese Fälle, etwa nach einer Korrektur.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EDIT_FX, editGraph, planEdit } from "../tools/cs2-companion/video-edit.mjs";
import { shortZones } from "../tools/cs2-companion/short-stage.mjs";

const ffmpeg = process.argv[2] || process.env.FFMPEG || "ffmpeg";
const themes = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], "utf8")) : [];
// Ab FFmpeg 7 heißt die Option für Filter aus einer Datei anders.
const major = Number(/version n?(\d+)/.exec(execFileSync(ffmpeg, ["-version"], { encoding: "utf8", windowsHide: true }))?.[1] ?? 7);
const fromFile = major >= 7 ? "-/filter_complex" : "-filter_complex_script";
const scratch = mkdtempSync(join(tmpdir(), "tecmon-frames-"));
const file = join(scratch, "check.ffgraph");
const cases = [
  ...Object.keys(EDIT_FX).slice(87).map((id) => ({ id, fx: [id] })),
  ...themes,
  { id: "cuts", fx: ["wipe", "flash", "shift", "whip", "bars", "push", "red", "motes", "imprint", "miniature"] },
  { id: "reverse", fx: ["replay", "fibre", "rings", "glitch"] },
  { id: "close", fx: ["press", "reedglass", "tide", "heart", "hall", "silence", "spot"] },
];
const only = (process.env.CHECK_ONLY ?? "").split(",").filter(Boolean);
if (only.length) cases.splice(0, cases.length, ...cases.filter((x) => only.includes(x.id)));
let checked = 0, renders = 0;
const reference = new Map();
function render(job, edit, calm = false) {
  const { plan, parts, width, height, fps } = job;
  const graph = editGraph(plan, parts, { edit, width, height, calm }).graph;
  // Das Testbild belegt im Short die komplette vorgesehene Fläche vor
  // composeShort(). Radar und Kopfzeile müssen sich exakt gleich verhalten.
  writeFileSync(file, graph + ";[a]anullsink");
  const args = ["-nostdin", "-v", "error", "-f", "lavfi", "-i",
    `testsrc2=s=${width}x${height}:r=${fps}:d=3[out0];sine=f=430:r=48000:d=3[out1]`,
    "-filter_complex_threads", "3", fromFile, file, "-map", "[v]", "-f", "framemd5", "-"];
  const data = execFileSync(ffmpeg, args, { encoding: "utf8", windowsHide: true });
  const result = data.split("\n").filter((line) => line.startsWith("0,")).map((l) => l.split(",").at(-1).trim());
  assert.equal(result.length, plan.parts[0].frames, edit.fx?.join("+"));
  return result;
}
function check({ id, fx, slow = "some" }, short, fps) {
  const edit = { style: "mix", slow, fx };
  const parts = [{ scene: 0, duration: 3, ...(short ? { zones: shortZones(true, true) } : {}) }];
  const fire = id === "close" ? [0.047, 0.1875, 1.24, 1.31, 2.95] : [0.68, 1.31, 1.47];
  const scenes = [{ kills: [{ t: 1.31, count: 1, finale: true }], outside: [], fire }];
  const plan = planEdit({ parts, scenes, fps, edit });
  const p = plan.parts[0];
  const job = { parts, plan, fps, width: short ? 1080 : 320, height: short ? 1920 : 180 };
  const key = JSON.stringify([short, fps, fx, p.segments, p.hits, p.echoes]);
  if (!reference.has(key)) reference.set(key, render(job, edit, true));
  const baseline = reference.get(key), frames = render(job, edit);
  let protectedCount = 0, changes = 0;
  for (let i = 0; i < frames.length; ++i) {
    if (p.protectedFrames.some(([a, b]) => i >= a && i <= b)) {
      assert.equal(frames[i], baseline[i], `${id} ${fps}fps (short=${short}) Bild ${i}`);
      protectedCount++;
    } else if (frames[i] !== baseline[i]) changes++;
  }
  assert.ok(protectedCount > 0, id);
  renders++;
  checked += protectedCount;
  console.log(id, short ? "Short" : "Quer", fps, protectedCount, changes);
}
try {
  for (const fx of cases) check(fx, false, 30);
  for (const fx of cases.slice(-3)) check(fx, false, 60);
  for (const fx of cases.filter((x) => x.fx.length === 1 || ["cuts", "close", "reverse"].includes(x.id))) check(fx, true, 30);
  console.log({ renders, checked });
} finally {
  rmSync(file, { force: true });
  rmSync(scratch, { recursive: true, force: true });
}
