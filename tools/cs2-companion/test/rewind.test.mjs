import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFile, writeFile, readdir, mkdtemp } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { cyberHud } from "../cyber-hud.mjs";
import { shortScene } from "../input-overlay.mjs";
import { badgeSeconds, validateJob } from "../job.mjs";
import { badgeOpen, badgeTexts, badgeTimes, isAdmin, profileBadgeIds, rowBadges, visibleBadges } from "../public/rewind/badges.js";
import { verifyBrandingPack, verifyMotionPack, sha256 } from "../branding-assets.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";
import { readRewindFiles } from "../rewind-renderer.mjs";
import { planRewind, rewindCuts, renderRewind } from "../rewind.mjs";
import { videoTags, videoText, killTime } from "../public/rewind/video-text.js";

test("YouTube text stays English across both aspect ratios and uses decimal points", async () => {
  const bundle = await readRewindFiles();
  assert.ok(bundle.has("video-text.js"));
  assert.equal(videoText.matchOutro, "YOUR MATCH. YOUR MOMENTS.");
  assert.equal(videoText.clipOutro, "YOUR GAME. YOUR MOMENTS.");
  assert.equal(killTime(5.6875 - 2), "IN 3.69s");
  assert.equal(videoText.scene, "SCENE");
  assert.equal(videoText.nextPlayer, "NEXT PLAYER");
  assert.equal(videoText.mouse, "MOUSE");
  for (const file of ["intro.js", "outro.js", "overlay.js", "short.js", "short-layout.js", "panel.js"]) {
    assert.doesNotMatch(bundle.get(file).toString(), /DEIN MATCH|DEINE MOMENTE|SZENE |"STRG"|"MAUS"|"BLICK"/);
  }
});

const job = {
  format: "tecmon-cs2-job",
  version: 1,
  title: "Highlights",
  map: "de_dust2",
  tickRate: 64,
  branding: { enabled: true, intro: true, outro: true },
  sequences: [
    { startTick: 128, endTick: 192, playerName: "A", steamId: "76561198000000000" },
    {
      startTick: 176,
      endTick: 304,
      playerName: "Player%{text}",
      badges: ["ace", "deadeye", "trade"],
      steamId: "76561198000000001",
      kills: [
        [192, 1, 1],
        [288, 2, 0],
      ],
    },
    { startTick: 280, endTick: 312, playerName: "Other", steamId: "76561198000000002", deathcam: "Opfer" },
  ],
};

test("top right: tags only name what the scene has shown, beside the logo and without a copyright line", () => {
  const kills = [[1, 1, 1], [2, 2, 0], [3, 3, 1], [4, 4, 0]];
  assert.deepEqual(videoTags("DUST II", kills, 0.5), { fixed: ["#CS2", "#DUST2"], moment: "", at: null });
  assert.equal(videoTags("DUST II", kills, 1).moment, "#HEADSHOT");
  assert.equal(videoTags("DUST II", kills, 2.5).moment, "#DOUBLEKILL");
  assert.deepEqual([videoTags("NUKE", kills, 9).moment, videoTags("NUKE", kills, 9).at], ["#QUADKILL", 4]);
  assert.equal(videoTags("NUKE", [[1, 1, 0]], 2).moment, "", "a plain single kill earns no tag");
  assert.equal(videoTags("NUKE", [[1, 5, 0]], 2).moment, "#ACE");
  // Nothing from a map name can leave the tag or the filter text.
  assert.deepEqual(videoTags("a'b:c,\\d%{x} <i>", []).fixed, ["#CS2", "#ABCDXI"]);
  assert.deepEqual(videoTags(undefined).fixed, ["#CS2"]);
  const graph = cyberHud({ width: 1920, height: 1080, fps: 60, playerFile: "p.txt", mapFile: "m.txt", sceneFile: "s.txt", playerLength: 5, map: "DUST II" });
  assert.match(graph, /text='#CS2 #DUST2'/);
  // User request 02.01.2027: no copyright at the top right, in neither renderer. Logo and address artwork stay.
  const overlay = readFileSync(new URL("../public/rewind/overlay.js", import.meta.url), "utf8");
  const words = readFileSync(new URL("../public/rewind/video-text.js", import.meta.url), "utf8");
  for (const text of [graph, overlay, words]) assert.doesNotMatch(text, /\u00a9|\\u00a9|copyright/i);
  assert.match(overlay, /c\.drawImage\(logo, -213, -3, 49, 49\)/);
  assert.match(graph, /\[topUrl\]/);
});

test("profile badges allow only known local artwork with three stable display positions", async () => {
  const withBadges = (badges) => validateJob({ ...job, sequences: [{ ...job.sequences[0], badges }] }).sequences[0];
  assert.ok((await readRewindFiles()).has("badges.js"));
  assert.equal(profileBadgeIds.length, 18);
  assert.deepEqual(visibleBadges(undefined), []);
  assert.equal(withBadges([]).badges, undefined);
  const known = withBadges(["trade", "admin", "verified", "admin", "ace", "banned"]);
  assert.deepEqual(known.badges, ["banned", "admin", "verified", "ace", "trade"]);
  assert.deepEqual(visibleBadges(known.badges), ["banned", "admin", "verified"]);
  for (const bad of [false, null, "admin", ["unknown"], ["__proto__"], ["https://example.com"],
    [{}], ["verified", 0], Array(19).fill("ace")]) assert.throws(() => withBadges(bad), /Auftrag/);
});

test("animated badges arrive in order and streak badges wait for the matching kill", () => {
  const kills = [[1, 1, 0], [1.6, 2, 1], [2.2, 3, 0], [2.8, 4, 0], [3.4, 5, 1]];
  const row = badgeTimes(["ace", "admin", "verified"], kills);
  // TecMon Admin gets its own tab above the plate, so it never takes a slot in the row.
  assert.equal(isAdmin(["ace", "admin"]), true);
  assert.deepEqual(rowBadges(["admin", "verified"]), ["verified"]);
  assert.deepEqual(row.map((b) => b.id), ["verified", "ace"]);
  assert.ok(row[0].at < 1, "roles arrive right after the strip unfolds");
  assert.equal(row[1].stamp, true);
  assert.ok(Math.abs(row[1].at - 3.45) < 1e-9, "ACE stamps in at the fifth kill");
  // Without the streak in this scene the badge simply joins the row.
  const plain = badgeTimes(["quad"], [[1, 1, 0], [2, 2, 0]]);
  assert.equal(plain[0].stamp, false);
  assert.ok(plain[0].at < 1);
});

test("a badge earned in a scene waits for its moment, earlier ones are there from the start (badge-times-v1)", async () => {
  const kills = [[1, 3, 0], [5, 4, 0]];
  const at = { blind: 4 };
  const row = badgeTimes(["verified", "triple", "blind"], kills, at);
  assert.deepEqual(row.map((b) => [b.id, b.stamp]), [["verified", false], ["blind", true], ["triple", false]]);
  assert.ok(Math.abs(row[1].at - 4.05) < 1e-9 && row[0].at < 1 && row[2].at < 1);
  // Nothing earned yet: the strip stays shut and does not give the badge away.
  assert.equal(badgeOpen(["blind"], 3.5, kills, at), 0);
  assert.ok(badgeOpen(["blind"], 4.05, kills, at) === 1);
  assert.equal(badgeOpen(["blind"], 3.5, kills, at, true), 0);
  assert.equal(badgeOpen(["verified", "blind"], 1, kills, at), 1);
  assert.equal(badgeOpen(["admin"], 9, kills, {}), 0);
  assert.deepEqual(badgeTexts(["blind", "trade"], at), [[0, "TRADE"], [4, "BLINDED   /   TRADE"]]);
  assert.deepEqual(badgeTexts(["blind"], at), [[4, "BLINDED"]]);
  assert.deepEqual(badgeTexts(["blind"], null), [[0, "BLINDED"]]);

  const mark = (badgeAt, badges = ["blind", "trade"]) =>
    validateJob({ ...job, sequences: [{ ...job.sequences[1], badges, badgeAt }] }).sequences[0];
  assert.deepEqual(mark([["blind", 192]]).badgeAt, [["blind", 192]]);
  assert.deepEqual(mark([]).badgeAt, []);
  assert.equal(mark(undefined).badgeAt, undefined);
  assert.deepEqual(badgeSeconds(mark([["blind", 192]]), 64), { blind: 0.25 });
  for (const bad of [false, {}, [["ace", 192]], [["blind", 1]], [["blind", 305]], [["blind", 192.5]], [["blind", 192, 1]],
    [["blind", 192], ["blind", 193]], ["blind"]]) assert.throws(() => mark(bad), /Auftrag/);
  const size = { width: 1920, height: 1080, fps: 60 };
  const names = { playerFile: "player.txt", mapFile: "map.txt", profileBadges: ["blind"], badgeAt: at };
  for (const graph of [cyberHud({ ...size, ...names, sceneFile: "n.txt", playerLength: 6 }), shortScene({ source: size, fps: 60, ...names })])
    assert.match(graph, /text='BLINDED'[^,]*enable='gte\(t,4\.0+\)'/);
});

test("FFmpeg fallback only prints built-in profile badge labels", () => {
  const size = { width: 1920, height: 1080, fps: 60 };
  const names = { playerFile: "player.txt", mapFile: "map.txt", profileBadges: ["trade", "ace", "ignored"] };
  for (const graph of [
    cyberHud({ ...size, ...names, sceneFile: "name.txt", playerLength: 10 }),
    shortScene({ source: size, fps: 60, ...names }),
  ]) {
    assert.match(graph, /ACE +\/ +TRADE/);
    assert.doesNotMatch(graph, /ignored|undefined|NaN/);
  }
});

test("Rewind packs only checked assets, no footage, tracks or demo jobs", async () => {
  const bundle = await readRewindFiles();
  const names = await readdir(new URL("../public/rewind/", import.meta.url));
  assert.deepEqual(names.sort(), [...bundle.keys(), "THREE-LICENSE.txt"].sort());
  for (const [file, bytes] of bundle) {
    assert.match(file, /\.(js|webp|m4a|bin)$/);
    if (file.endsWith(".js"))
      assert.doesNotMatch(bytes.toString(), /track\.json|demo\.mp4|file:\/\/\/C:/i);
  }
  for (const name of ["intro.m4a", "outro.m4a", "mesh.bin", "three.module.min.js", "face-wink.webp"])
    assert.ok(bundle.get(name)?.length > 1000);
});

test("Rewind selects a multikill from this job, keeps overlapping cuts and elapsed tick times", () => {
  const { featured, scenes, intro, outro } = planRewind(
    job,
    [1, 2, 0.5].map((duration) => ({ info: { duration } })),
    60,
  );
  assert.equal(featured.index, 1);
  assert.deepEqual(featured.kills, [
    [0.25, 1, 1],
    [1.75, 2, 0],
  ]);
  assert.equal(featured.focus, 1.9);
  assert.ok(intro && outro);
  const cuts = rewindCuts(scenes, 60);
  assert.equal(cuts.duration, 3.5);
  assert.match(cuts.graph, /\[2:v\]trim=end_frame=30/);
  assert.match(cuts.graph, /\[2:a\]apad,atrim=end_sample=24000/);
  assert.doesNotMatch(cuts.graph, /xfade|acrossfade/);
});

test("Shorts reserve both titles and refuse overlong gameplay instead of cutting it", () => {
  const optedOut = { ...job, branding: { enabled: false, intro: false, outro: false } };
  for (const short of [true, false]) {
    const plan = planRewind({ ...optedOut, short }, [{ info: { duration: 170 } }], 30);
    assert.deepEqual([plan.intro, plan.outro], [true, true]);
    assert.equal(plan.scenes[0].duration, 170);
  }
  for (const duration of [170 + 1 / 30, 171, 180]) {
    assert.throws(() => planRewind({ ...job, short: true }, [{ info: { duration } }], 30), /2:50/);
  }
});

test("Rewind uses locked frames and source files, first and last scene, isolated data and identical timing", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "tm-rewind-"));
  const assets = verifyBrandingPack(
    await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)),
  );
  const paths = job.sequences.map((s, i) => path.join(directory, sequenceFile(s, i)));
  for (const file of paths) await writeFile(file, "mock-source");
  const plans = [],
    pictures = [],
    durations = [];
  let order = "";
  const image = Buffer.alloc(64, 0xff);
  image[1] = 0xd8;
  const draw = async ({ plan, resources, output }) => {
    plans.push(plan);
    assert.doesNotMatch(JSON.stringify(plan), /765611|sequence-.*mp4/);
    assert.ok(resources.get("assets/address.png"));
    assert.equal(resources.has("assets/start.jpg"), plan.kind === "intro");
    assert.equal(resources.has("assets/spool.jpg"), plan.kind !== "hud");
    await writeFile(output, "checked");
    return { path: output, sha256: sha256("checked") };
  };
  const file = await renderBranding({
    job: { ...job, short: true },
    directory,
    assets,
    slots: 3,
    rewind: (options) => renderRewind({ ...options, edge: "fixture", draw }),
    probe: async (_, file) => ({
      width: 1920,
      height: 1080,
      duration: [1, 2, 0.5][paths.indexOf(file)],
      fps: 60,
      audio: false,
    }),
    progress: (message) => assert.doesNotMatch(message, /nicht verfügbar/),
    execute: async ({ args, files, cwd }) => {
      for (const item of files) assert.equal(sha256(await readFile(item.path)), item.sha256);
      const output = args.at(-1);
      if (output.endsWith(".jpg")) {
        assert.equal(files.length, 1);
        pictures.push(paths.indexOf(files[0].path));
        return writeFile(output, image);
      }
      if (args.includes("concat")) {
        order = await readFile(path.join(cwd, args[args.indexOf("-i") + 1]), "utf8");
        assert.deepEqual(files.slice(1).map((f) => path.basename(f.path)), order.match(/cut-[\d-]+\.mov/g));
        assert.equal(args[args.indexOf("-c:v") + 1], "copy");
        return writeFile(output, "mp4");
      }
      const graph = await readFile(path.join(cwd, args[args.indexOf("-/filter_complex") + 1]), "utf8");
      assert.doesNotMatch(graph, /Player|Opfer|765611/);
      assert.ok(files.some((f) => f.path.endsWith(".frames")));
      if (graph.includes("overlay=")) assert.match(graph, /crop=1080:(856|972),/);
      else assert.ok(files.some((f) => f.path.endsWith(".m4a")));
      assert.ok(args.includes("pcm_s16le"), "Ton erst am Ende komprimieren");
      durations.push(Number(args[args.indexOf("-t") + 1]));
      await writeFile(output, "mp4");
    },
  });
  assert.equal(await readFile(file, "utf8"), "mp4");
  assert.deepEqual(pictures.sort(), [0, 1, 1, 2, 2]);
  const place = (p) => (p.kind === "intro" ? 0 : p.kind === "outro" ? 9 : p.scene.meta.scene);
  plans.sort((a, b) => place(a) - place(b));
  assert.deepEqual(
    plans.map((p) => p.kind),
    ["intro", "hud", "hud", "hud", "outro"],
  );
  assert.deepEqual(
    plans.map((p) => p.frames),
    [300, 60, 120, 30, 300],
  );
  assert.deepEqual(plans[2].scene.meta.badges, ["ace", "deadeye", "trade"]);
  assert.deepEqual(plans[3].scene.meta.badges, []);
  assert.equal(plans[3].scene.meta.death, "Opfer");
  assert.equal(plans[3].scene.track, null);
  assert.deepEqual(durations.sort(), [0.5, 1, 2, 5, 5]);
  assert.deepEqual(order.split("\n"), [0, 1, 2, 3, 4].map((i) => `file 'cut-0-${i}.mov'`), "Reihenfolge des Videos, egal was zuerst fertig war");
  assert.deepEqual(await readdir(path.join(directory, "branding-work")), []);
});

test("team video preserves all three scenes and adds one transition except on a deathcam", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "tm-team-"));
  const assets = verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)));
  const motion = verifyMotionPack(await readFile(new URL("../branding/TecMon-Motion-v4.json", import.meta.url)));
  const [a, b] = job.sequences;
  const sequences = [a, b, { ...b, startTick: 320, endTick: 448, kills: [] }];
  for (const [i, s] of sequences.entries()) {
    await writeFile(path.join(directory, sequenceFile(s, i)), "mock-source");
  }
  const draw = async ({ output, plan, resources }) => {
    if (plan.kind === "switch") {
      assert.equal(plan.frames, 33);
      assert.equal(plan.scene.nextPlayer, "Player text");
      assert.doesNotMatch(JSON.stringify(plan), /765611|sequence-.*mp4/);
      for (const name of ["outgoing.jpg", "example.jpg", "spool.jpg", "address.png", "logo.webp"])
        assert.ok(resources.has("assets/" + name));
    }
    await writeFile(output, "checked");
    return { path: output, sha256: sha256("checked") };
  };
  for (const deathcam of ["", "Alpha"]) {
    const parts = new Map(), stills = [];
    let order = [];
    await renderBranding({
      job: {
        ...job, branding: { intro: false, outro: false },
        sequences: [a, { ...b, deathcam }, sequences[2]],
      },
      directory, assets, motion,
      rewind: (options) => renderRewind({ ...options, edge: "fixture", draw }),
      probe: async () => ({ width: 1280, height: 720, duration: 0.6, fps: 30, audio: false }),
      progress: (message) => assert.doesNotMatch(message, /nicht verfügbar/),
      execute: async ({ args, files, cwd }) => {
        const output = args.at(-1);
        if (args.includes("concat")) {
          order = (await readFile(path.join(cwd, args[args.indexOf("-i") + 1]), "utf8")).match(/cut-[\d-]+\.mov/g);
          return writeFile(output, "mp4");
        }
        if (output.endsWith(".jpg")) {
          assert.equal(files.length, 1);
          assert.equal(files[0].sha256, sha256("mock-source"));
          stills.push(path.basename(files[0].path));
          const jpeg = Buffer.alloc(64, 0xff);
          jpeg[1] = 0xd8;
          return writeFile(output, jpeg);
        }
        if (files.some((f) => f.path.endsWith("switch-rewind-1.frames"))) {
          assert.ok(!files.some((f) => /cyber-stinger|motion-switch/.test(f.path)));
          const graph = await readFile(path.join(cwd, args[args.indexOf("-/filter_complex") + 1]), "utf8");
          assert.match(graph, /\[1:a:0\]apad/, "silence keeps the original game sound on its own timeline");
        }
        parts.set(path.basename(output), Number(args[args.indexOf("-t") + 1]));
        await writeFile(output, "mp4");
      },
    });
    const transition = deathcam ? [] : [sequenceFile(a, 0), sequenceFile(b, 1), sequenceFile(b, 1)];
    const opener = deathcam ? sequenceFile(a, 0) : sequenceFile(b, 1);
    const last = sequenceFile(sequences[2], 2);
    assert.deepEqual(stills.sort(), [opener, opener, ...transition, last, last].sort());
    assert.deepEqual(order.map((name) => parts.get(name)), deathcam ? [5, 0.6, 0.6, 0.6, 5] : [5, 0.6, 1.1, 0.6, 0.6, 5]);
  }
});
