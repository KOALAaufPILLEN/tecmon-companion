import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { CAPTURE_BYTES, SCENE_LIMIT } from "../scene-limit.mjs";
import { validateJob } from "../job.mjs";
import { scriptPlan, scriptSource } from "../camera-script.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";
import { verifyBrandingPack, verifyMotionPack } from "../branding-assets.mjs";

const scenes = (count) => Array.from({ length: count }, (_, i) => ({
  startTick: 1000 + i * 1000, endTick: 1300 + i * 1000, slot: 1 + (i % 2), playerName: i % 2 ? "Zwei" : "Eins", steamId: `7656119800000000${i % 2}`,
}));
const job = (sequences) => ({ format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_dust2", tickRate: 64, sequences });

test("ein Auftrag nimmt genau so viele Szenen an, wie die Webseite anbietet", () => {
  assert.equal(SCENE_LIMIT, 100);
  assert.equal(validateJob(job(scenes(SCENE_LIMIT))).sequences.length, SCENE_LIMIT);
  assert.throws(() => validateJob(job(scenes(SCENE_LIMIT + 1))), /Ungültiger TecMon-Auftrag/);
  assert.throws(() => validateJob(job([])), /Ungültiger TecMon-Auftrag/);
});

test("das Kameraskript läuft auch in der letzten Szene", () => {
  const list = scenes(SCENE_LIMIT);
  list.at(-1).cuts = [{ tick: list.at(-1).startTick, kind: "follow", distance: 120, height: 20, orbit: 0 }];
  const plan = scriptPlan(validateJob(job(list)));
  assert.equal(plan.segments[0].scene, SCENE_LIMIT);
  assert.ok(scriptSource(plan).length > 0);
});

test("Webseite und Dienst lassen den größten Auftrag durch", async () => {
  const server = await readFile(new URL("../server.mjs", import.meta.url), "utf8");
  assert.match(server, /"\/bridge\/capture" \? CAPTURE_BYTES : 65536/);
  assert.match(server, /MOMENTS_CAPABILITY,SCENES_CAPABILITY,/);
  assert.ok(CAPTURE_BYTES >= 2_000_000);
});

test("100 Szenen mit Spielerwechseln werden Stück für Stück aneinandergehängt und passen durch den Sperr-Helfer", async (t) => {
  const native = await readFile(new URL("../windows/TecMon.cs", import.meta.url), "utf8");
  const limit = (name) => Number(new RegExp(`request\\.${name}\\.Length>(\\d+)`).exec(native)[1]);
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-many-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const spec = validateJob(job(scenes(SCENE_LIMIT)));
  await Promise.all(spec.sequences.map((s, i) => writeFile(path.join(dir, sequenceFile(s, i)), `source ${i}`)));
  const most = { files: 0, args: 0 };
  let blended = false, joined = 0;
  await renderBranding({
    job: spec,
    directory: dir,
    assets: verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url))),
    motion: verifyMotionPack(await readFile(new URL("../branding/TecMon-Motion-v4.json", import.meta.url))),
    probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 3, audio: true }),
    execute: async (request) => {
      for (const name of ["files", "args"]) most[name] = Math.max(most[name], request[name].length);
      if (path.basename(request.args.at(-1)) === "tecmon-highlight.mp4") {
        blended ||= !request.args.includes("concat");
        joined = (await readFile(path.join(request.cwd, request.args[request.args.indexOf("-i") + 1]), "utf8")).split("\n").length;
      }
      await writeFile(request.args.at(-1), "encoded fixture");
    },
  });
  assert.equal(joined, 2 * SCENE_LIMIT - 1 + 3, "alle Szenen, 99 Spielerwechsel, zwei Intro-Teile und das Outro");
  assert.ok(!blended, "nie alle Teile zugleich in einem FFmpeg-Lauf");
  assert.ok(most.files > 160 && most.files <= limit("files"), `${most.files} Dateien`);
  assert.ok(most.args <= limit("args"), `${most.args} Angaben`);
});
