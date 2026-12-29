import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { verifyBrandingPack, sha256 } from "../branding-assets.mjs";
import { TITLE_SECONDS } from "../input-overlay.mjs";
import { validateJob } from "../job.mjs";
import { renderRewind } from "../rewind.mjs";
import { readRewindFiles } from "../rewind-renderer.mjs";
import { cleanTitles, titleLook, titleSeconds, titleSound, TITLE_LOOKS } from "../title-looks.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";

const job = {
  format: "tecmon-cs2-job",
  version: 1,
  title: "Highlights",
  map: "de_dust2",
  tickRate: 64,
  sequences: [{ startTick: 128, endTick: 256, playerName: "A", steamId: "76561198000000000", kills: [[192, 1, 1]] }],
};

test("title looks: only known ids, intro and outro chosen separately, never switched off", () => {
  assert.deepEqual(cleanTitles({ intro: "scope", outro: "holo" }), { intro: "scope", outro: "holo" });
  assert.deepEqual(cleanTitles({ intro: "flash" }), { intro: "flash", outro: "rewind" });
  assert.deepEqual(cleanTitles({ intro: "../x.js", outro: "flash", extra: 1 }), { intro: "rewind", outro: "flash" });
  for (const none of [undefined, null, "scope", [], ["scope"], {}, { intro: "rewind", outro: "rewind" }, { intro: "constructor", outro: 3 }])
    assert.equal(cleanTitles(none), null);
  const branding = (titles) => validateJob({ ...job, branding: { enabled: false, intro: false, outro: false, titles } }).branding;
  assert.deepEqual(branding({ intro: "holo", outro: "none" }).titles, { intro: "holo", outro: "rewind" });
  assert.equal(branding({ intro: "none" }).titles, undefined);
  assert.equal(branding({ intro: "none" }).intro, true);
  assert.equal(branding({ intro: "none" }).outro, true);
  assert.equal(titleLook({}, "intro"), "rewind");
  assert.equal(titleLook({ titles: { outro: "nope" } }, "outro"), "rewind");
});

test("title looks: length, module and sound of every look are in the checked pack", async () => {
  const files = await readRewindFiles();
  const draw = files.get("draw.js").toString();
  assert.deepEqual(Object.keys(TITLE_LOOKS), ["rewind", "scope", "holo", "flash"], "nur anhängen");
  for (const [look, seconds] of Object.entries(TITLE_LOOKS)) {
    for (const kind of ["intro", "outro"]) {
      // Shorts reservieren 2 × TITLE_SECONDS, länger darf kein Look sein. Ganze Bilder bei 30 und 60 fps.
      assert.ok(seconds[kind] >= 2 && seconds[kind] <= TITLE_SECONDS);
      assert.ok(Math.abs(seconds[kind] * 30 - Math.round(seconds[kind] * 30)) < 1e-9);
      const sound = files.get(titleSound(look, kind));
      assert.ok(sound?.length > 20_000, titleSound(look, kind));
      const head = sound.indexOf("mvhd");
      assert.ok(Math.abs(sound.readUInt32BE(head + 20) / sound.readUInt32BE(head + 16) - titleSeconds(look, kind)) < 0.06, "Ton so lang wie das Bild");
    }
    if (look === "rewind") continue;
    assert.ok(draw.includes(`${look}: "./${look}.js"`));
    const code = files.get(look + ".js").toString();
    const [, intro, outro] = /export const SECONDS = \{ intro: ([\d.]+), outro: ([\d.]+) \}/.exec(code);
    assert.deepEqual({ intro: Number(intro), outro: Number(outro) }, { ...seconds });
    assert.doesNotMatch(code, /https?:|Math\.random|Date\.now|performance\.now/, "gleiches Bild bei jedem Lauf, nichts von außen");
  }
});

test("title looks: the chosen looks, their length and their sound reach the renderer", async () => {
  const files = await readRewindFiles();
  const directory = await mkdtemp(path.join(tmpdir(), "tm-titles-"));
  const clean = validateJob({ ...job, branding: { titles: { intro: "flash", outro: "holo" } } });
  await writeFile(path.join(directory, sequenceFile(clean.sequences[0], 0)), "mock-source");
  const plans = {}, sounds = {}, lengths = {};
  await renderBranding({
    job: clean,
    directory,
    assets: verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url))),
    rewind: (options) => renderRewind({ ...options, edge: "fixture", draw: async ({ plan, output }) => {
      plans[plan.kind] = plan;
      await writeFile(output, "checked");
      return { path: output, sha256: sha256("checked") };
    } }),
    probe: async () => ({ width: 1920, height: 1080, duration: 2, fps: 60, audio: false }),
    progress: (message) => assert.doesNotMatch(message, /nicht verfügbar/),
    execute: async ({ args, files: inputs }) => {
      const output = args.at(-1);
      if (output.endsWith(".jpg")) {
        const jpeg = Buffer.alloc(64, 0xff);
        jpeg[1] = 0xd8;
        return writeFile(output, jpeg);
      }
      const sound = inputs.find((f) => /rewind-(intro|outro)\.m4a$/.test(f.path));
      if (sound) {
        const kind = /(intro|outro)\.m4a$/.exec(sound.path)[1];
        sounds[kind] = sound.sha256;
        lengths[kind] = Number(args[args.indexOf("-t") + 1]);
      }
      await writeFile(output, "mp4");
    },
  });
  assert.equal(plans.intro.scene.look, "flash");
  assert.equal(plans.outro.scene.look, "holo");
  assert.deepEqual([plans.intro.frames, plans.outro.frames], [156, 300]);
  assert.deepEqual(lengths, { intro: 2.6, outro: 5 });
  assert.deepEqual(sounds, { intro: sha256(files.get("flash-intro.m4a")), outro: sha256(files.get("holo-outro.m4a")) });
});
