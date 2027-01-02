import test from "node:test";
import { once } from "node:events";
import { createCompanion } from "../server.mjs";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {
  verifyBrandingPack,
  loadBrandingPack as loadBundledBranding,
  BRANDING_SHA256,
  BRANDING_URL,
  sha256,
  verifyMotionPack,
  loadMotionPack as loadBundledMotion,
  MOTION_SHA256,
  MOTION_URL,
} from "../branding-assets.mjs";
// Existing download tests deliberately simulate an updater without installer assets.
const loadBrandingPack = (dir, request) => loadBundledBranding(dir, request, {bundledDirectory: null});
const loadMotionPack = (dir, request) => loadBundledMotion(dir, request, {bundledDirectory: null});
import {
  renderBranding,
  brandingTitle,
  sequenceFile,
  visualPlayerName,
} from "../video-branding.mjs";
import { validateJob } from "../job.mjs";
const packed = await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url));
const motionPacked = await readFile(new URL("../branding/TecMon-Motion-v4.json", import.meta.url));
test('Installer branding and animations work offline, are cached and reject damaged bundled files', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'tecmon-bundled-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const offline = async () => { throw Error('Must not download installer artwork'); };
  assert.ok((await loadBundledBranding(dir,offline))['font.ttf']);
  assert.ok(await loadBundledMotion(dir,offline));
  assert.deepEqual(await readFile(path.join(dir,'TecMon-Branding-v3.json')),packed);
  assert.deepEqual(await readFile(path.join(dir,'TecMon-Motion-v4.json')),motionPacked);
  const broken=path.join(dir,'broken'); await mkdir(broken);
  await writeFile(path.join(broken,'TecMon-Branding-v3.json'),'broken');
  await writeFile(path.join(broken,'TecMon-Motion-v4.json'),'broken');
  for (const loader of [loadBundledBranding,loadBundledMotion]) {
    await assert.rejects(loader(path.join(dir,'fresh'),offline,{bundledDirectory:broken}),/Prüfsumme/);
  }
});
const job = {
  format: "tecmon-cs2-job",
  version: 1,
  tickRate: 64,
  map: "de_dust2",
  title: "Highlights",
  sequences: [
    { startTick: 128, endTick: 256, steamId: "76561198000000000", playerName: "❟❛❟ KOALA ❟❛❟" },
    { startTick: 500, endTick: 628, steamId: "76561198000000001", playerName: "fiLoX" },
  ],
};
test("branding assets use a pinned repository commit/hash; changed downloads or cache fail closed", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-assets-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.equal(sha256(packed), BRANDING_SHA256);
  let calls = 0;
  const assets = await loadBrandingPack(dir, async (url) => {
    calls++;
    assert.equal(url, BRANDING_URL);
    return new Response(packed);
  });
  assert.ok(assets["font.ttf"].length > 1000);
  await loadBrandingPack(dir, async () => {
    throw new Error("cache should avoid download");
  });
  assert.equal(calls, 1);
  const changed = Buffer.from(packed);
  changed[100] ^= 1;
  assert.throws(() => verifyBrandingPack(changed), /Prüfsumme/);
  await writeFile(path.join(dir, "TecMon-Branding-v3.json"), changed);
  await assert.rejects(
    loadBrandingPack(dir, async () => {
      throw new Error("must not hide changed cache");
    }),
    /Prüfsumme/,
  );
  const other = path.join(dir, "other");
  await assert.rejects(
    loadBrandingPack(other, async () => new Response(changed)),
    /Prüfsumme/,
  );
  assert.deepEqual(await readdir(other), []);
});

test("legacy jobs get branding; single/team titles use players and ignore supplied asset paths or checksums", () => {
  const clean = validateJob({
    ...job,
    branding: {
      outro: true,
      subtitle: "Clutch",
      url: "https://evil.example",
      sha256: "attacker",
      filter: "movie=private",
    },
  });
  assert.deepEqual(clean.branding, { enabled: true, intro: true, outro: true, subtitle: "Clutch", style: "a" });
  assert.equal(brandingTitle(clean).title, "TEAM HIGHLIGHTS");
  assert.equal(
    brandingTitle({ ...clean, sequences: [clean.sequences[0]] }).title,
    "KOALA · HIGHLIGHTS",
  );
  assert.equal(visualPlayerName("❟❛❟ KOALA ❟❛❟"), "KOALA");
  assert.equal(visualPlayerName("❟❛❟"), "Player");
  assert.equal(validateJob({ ...job, sequences: [{ ...job.sequences[0], playerName: "" }] }).sequences[0].playerName, "Player");
  assert.equal(visualPlayerName("Jäger"), "Jäger");
  for (const branding of [{ enabled: "yes" }, { outro: 1 }, "unsafe", []])
    assert.throws(() => validateJob({ ...job, branding }));
});

test("renderer locks/hash-checks assets, literal text, graphs and scene inputs; final list keeps player order", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-brand-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const spec = validateJob({
    ...job,
    branding: { outro: true, subtitle: "';movie=private,drawtext=%{localtime}" },
  });
  for (let i = 0; i < spec.sequences.length; i++)
    await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
  const seen = [];
  const result = await renderBranding({
    job: spec,
    directory: dir,
    assets: verifyBrandingPack(packed),
    ffmpeg: "unused",
    launcher: "unused",
    probe: async () => ({ width: 1280, height: 720, fps: 30, duration: 2, audio: false }),
    execute: async (request) => {
      for (const file of request.files)
        assert.equal(sha256(await readFile(file.path)), file.sha256);
      const index = request.args.indexOf("-/filter_complex");
      if (index !== -1) {
        const graph = await readFile(path.join(request.cwd, request.args[index + 1]), "utf8");
        assert.ok(graph.includes("expansion=none"));
        assert.equal(await readFile(path.join(request.cwd, "outro.txt"), "utf8"), "YOUR MATCH. YOUR MOMENTS.");
        assert.equal(await readFile(path.join(request.cwd, "switch-label.txt"), "utf8"), "NEXT PLAYER");
        assert.ok(!graph.includes("movie=private"));
        if(path.basename(request.args.at(-1)).startsWith('scene-')){
          assert.ok(graph.includes('[2:v]scale='));
          assert.match(graph, /\[3:v\]scale=91:-1:flags=lanczos\[brand\]/);
          assert.ok(request.files.some(f => path.basename(f.path) === "wordmark.png"));
          assert.ok(request.files.some(f => path.basename(f.path) === "address.png"));
          assert.ok(graph.includes("[4:v]scale=187:-1:flags=lanczos[site]"));
          assert.ok(request.args.includes("5:a:0"), "silence follows all verified overlay assets");
          assert.ok(!graph.includes('crop='),'Native radar must stay untouched');
          assert.ok(!graph.includes("enable="),'HUD must remain visible for the entire scene, including repeated POVs');
          for(const prefix of ['name-','caption-','counter-'])assert.ok(request.files.some(file=>path.basename(file.path).startsWith(prefix)));
        }
        seen.push(path.basename(request.args.at(-1)));
      } else {
        const list = await readFile(path.join(request.cwd, "parts.txt"), "utf8");
        assert.equal(
          list,
          "file 'intro.mp4'\nfile 'scene-0.mp4'\nfile 'switch-1.mp4'\nfile 'scene-1.mp4'\nfile 'outro.mp4'",
        );
      }
      await writeFile(request.args.at(-1), "encoded fixture");
    },
  });
  assert.deepEqual(seen, ["intro.mp4", "scene-0.mp4", "switch-1.mp4", "scene-1.mp4", "outro.mp4"]);
  assert.equal(await readFile(result, "utf8"), "encoded fixture");
  assert.deepEqual(await readdir(path.join(dir, "branding-work")), []);
});

test("changed in-memory visuals abort before any encoder runs", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-brand-fail-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const assets = verifyBrandingPack(packed);
  assets["logo.webp"][0] ^= 1;
  await assert.rejects(
    renderBranding({
      job,
      directory: dir,
      assets,
      execute: async () => {
        assert.fail("encoder must not run");
      },
    }),
    /Prüfsumme/,
  );
  assert.deepEqual(await readdir(path.join(dir, "branding-work")), []);
});

test("asset integrity failure stops the recording pipeline before CS2 and cannot publish raw output", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-brand-api-"));
  const demo=path.join(dir,"match.dem");
  await writeFile(demo,Buffer.from("PBDEMS2\0fixture"));
  const installation = { dataDir: dir, profileDir: path.join(dir, "profile"), cs2Exe: "" };
  let calls = 0;
  const { server, token } = await createCompanion({
    installation,
    detectTools: async () => ({}),
    engineSystem: {
      recorder: {
        launch: () => {
          calls++;
          throw new Error("CS2 darf nicht starten");
        },
      },
    },
    loadAssets: async () => {
      throw new Error("Branding-Prüfsumme stimmt nicht");
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { "x-tecmon-token": token, "content-type": "application/json" };
  const post = async (route, body) =>
    fetch(base + route, { method: "POST", headers, body: JSON.stringify(body) });
  const slotted = { ...job, sequences: job.sequences.map((s, i) => ({ ...s, slot: i + 1 })) };
  const imported = await (await post("/api/import", slotted)).json();
  assert.equal((await post("/api/start", { id: imported.id, confirm: true, demo })).status, 202);
  let state;
  for (let i = 0; i < 50; i++) {
    state = await (await fetch(base + "/api/state", { headers })).json();
    if (!state.active) break;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.equal(state.jobs[0].status, "error");
  assert.match(state.jobs[0].log, /Prüfsumme/);
  assert.equal(calls, 0);
  assert.equal(
    (await fetch(base + `/api/video?job=${imported.id}&file=0`, { headers })).status,
    404,
  );
});

test("motion pack is pinned: offline falls back to null, changed bytes always fail closed", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-motion-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.equal(sha256(motionPacked), MOTION_SHA256);
  assert.match(MOTION_URL, /^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[a-f0-9]{40}\/tools\/cs2-companion\/branding\/TecMon-Motion-v4\.json$/);
  assert.equal(await loadMotionPack(path.join(dir, "offline"), async () => { throw new Error("offline"); }), null);
  assert.equal(await loadMotionPack(path.join(dir, "missing"), async () => new Response("nope", { status: 404 })), null);
  let calls = 0;
  const files = await loadMotionPack(dir, async (url) => {
    calls++;
    assert.equal(url, MOTION_URL);
    return new Response(motionPacked);
  });
  assert.ok(files["intro.mp4"].length > 100000 && files["switch.mp4"].length > 100000 && files["title.mp4"].length > 100000);
  await loadMotionPack(dir, async () => { throw new Error("cache should avoid download"); });
  assert.equal(calls, 1);
  const changed = Buffer.from(motionPacked);
  changed[200] ^= 1;
  assert.throws(() => verifyMotionPack(changed), /Prüfsumme/);
  await assert.rejects(loadMotionPack(path.join(dir, "evil"), async () => new Response(changed)), /Prüfsumme/);
  assert.deepEqual(await readdir(path.join(dir, "evil")), []);
});

test("animated intro leads into the esports title card and player switches use the local filmstrip", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-brand-motion-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const spec = validateJob({ ...job, branding: { enabled: true, intro: true, outro: true } });
  for (let i = 0; i < spec.sequences.length; i++)
    await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
  const graphs = {};
  let finalInputs = [];
  await renderBranding({
    job: spec,
    directory: dir,
    assets: verifyBrandingPack(packed),
    motion: verifyMotionPack(motionPacked),
    ffmpeg: "unused",
    launcher: "unused",
    probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 3, audio: true }),
    execute: async (request) => {
      for (const file of request.files) {
        assert.deepEqual(Object.keys(file).sort(), ["path", "sha256"]);
        assert.equal(sha256(await readFile(file.path)), file.sha256);
      }
      assert.ok(!request.args.includes("concat"), "motion mode crossfades instead of hard concat cuts");
      const index = request.args.indexOf("-/filter_complex");
      const name = path.basename(request.args.at(-1));
      graphs[name] = await readFile(path.join(request.cwd, request.args[index + 1]), "utf8");
      if (name === "tecmon-highlight.mp4")
        finalInputs = request.args.filter((_, i) => request.args[i - 1] === "-i");
      else if (name !== "intro-film.mp4") assert.ok(!request.args.includes("motion-intro.mp4"));
      if (name !== "outro.mp4" && name !== "tecmon-highlight.mp4") assert.ok(!request.args.includes("motion-outro.mp4"));
      await writeFile(request.args.at(-1), "encoded fixture");
    },
  });
  assert.deepEqual(finalInputs, ["intro-film.mp4", "intro.mp4", "scene-0.mp4", "switch-1.mp4", "scene-1.mp4", "outro.mp4"]);
  const final = graphs["tecmon-highlight.mp4"];
  assert.equal(final.match(/xfade=/g).length, 3);
  assert.equal(final.match(/concat=n=2:v=1/g).length, 2, "player switches preserve both cuts");
  assert.equal(final.match(/acrossfade=/g).length, 3);
  assert.ok(graphs["outro.mp4"].includes("[site]overlay") && graphs["outro.mp4"].includes("textfile=channel.txt"));
  assert.ok(graphs["intro.mp4"].includes("[site]overlay"));
  for (const part of ["intro.mp4", "switch-1.mp4"]) {
    assert.match(graphs[part], /setpts=PTS-STARTPTS,fps=60,(?:format=yuv420p,)?trim=end_frame=1,tpad=stop_mode=clone:stop=\d+/);
    assert.doesNotMatch(graphs[part], /setpts=PTS-STARTPTS,tpad/);
  }
  assert.ok(!graphs["outro.mp4"].includes("drawbox"), "animated outro replaces the static card");
  assert.ok(graphs["intro.mp4"].includes("textfile=title.txt"), "title sits in the esports banner");
  assert.ok(graphs["intro.mp4"].includes("colorkey=0x00FF00"), "title card shatters over the first gameplay frame");
  assert.ok(!graphs["intro.mp4"].includes("TecMonBot") && !graphs["intro.mp4"].includes("boxblur"), "no static card");
  assert.ok(!graphs["scene-0.mp4"].includes("textfile=title.txt"));
  assert.ok(graphs["switch-1.mp4"].includes("textfile=name-1.txt"));
  assert.ok(graphs["switch-1.mp4"].includes("expansion=none"));
  assert.match(graphs["switch-1.mp4"], /hstack=inputs=6/);
  assert.match(graphs["switch-1.mp4"], /\[branded\]\[url\]overlay/);
  assert.ok(graphs["switch-1.mp4"].includes("xfade="), "gameplay underneath switches softly under the cover");
  const changed = verifyMotionPack(motionPacked);
  changed["switch.mp4"][10] ^= 1;
  await assert.rejects(
    renderBranding({
      job: spec,
      directory: dir,
      assets: verifyBrandingPack(packed),
      motion: changed,
      probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 3, audio: true }),
      execute: async () => assert.fail("encoder must not run"),
    }),
    /Prüfsumme/,
  );
});

test("style b uses the hologram intro and outro; unknown styles fall back to a", async (t) => {
  assert.equal(validateJob({ ...job, branding: { style: "b" } }).branding.style, "b");
  assert.equal(validateJob({ ...job, branding: { style: "x;evil" } }).branding.style, "a");
  assert.equal(validateJob(job).branding.style, "a");
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-brand-style-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const spec = validateJob({ ...job, branding: { enabled: true, intro: true, outro: true, style: "b" } });
  for (let i = 0; i < spec.sequences.length; i++)
    await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
  const used = new Set();
  await renderBranding({
    job: spec,
    directory: dir,
    assets: verifyBrandingPack(packed),
    motion: verifyMotionPack(motionPacked),
    probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 3, audio: true }),
    execute: async (request) => {
      for (const a of request.args) if (/^motion-/.test(a)) used.add(a);
      await writeFile(request.args.at(-1), "encoded fixture");
    },
  });
  assert.deepEqual([...used].sort(), ["motion-hud-v2.png", "motion-intro-b.mp4", "motion-outro-b.mp4", "motion-title.mp4"]);
});

test("filters: only known ids pass, scene filter hits only the gameplay, branding filter is optional", async (t) => {
  const { FILTER_IDS, filterGraph } = await import("../video-filters.mjs");
  assert.ok(FILTER_IDS.length >= 20);
  const checked = validateJob({
    ...job,
    branding: { filter: "noir" },
    sequences: [{ ...job.sequences[0], filter: "kino" }, { ...job.sequences[1], filter: "x;rm -rf" }],
  });
  assert.equal(checked.branding.filter, "noir");
  assert.equal(checked.sequences[0].filter, "kino");
  assert.equal(checked.sequences[1].filter, undefined);
  assert.equal(validateJob({ ...job, branding: { filter: "evil'" } }).branding.filter, undefined);
  for (const id of FILTER_IDS) assert.match(filterGraph(id, "a", "b", 1920, 1080), /^\[a\].*\[b\]$/);
  for (const brandFilter of [undefined, "noir"]) {
    const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-brand-filter-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const spec = validateJob({
      ...job,
      branding: { enabled: true, intro: true, outro: true, ...(brandFilter ? { filter: brandFilter } : {}) },
      sequences: [{ ...job.sequences[0], filter: "kino" }, job.sequences[1]],
    });
    for (let i = 0; i < spec.sequences.length; i++)
      await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
    const graphs = {};
    const tags = [];
    await renderBranding({
      job: spec,
      directory: dir,
      assets: verifyBrandingPack(packed),
      motion: verifyMotionPack(motionPacked),
      probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 3, audio: true }),
      execute: async (request) => {
        const index = request.args.indexOf("-/filter_complex");
        graphs[path.basename(request.args.at(-1))] = await readFile(path.join(request.cwd, request.args[index + 1]), "utf8");
        tags.push(request.args.includes("smpte170m"));
        await writeFile(request.args.at(-1), "encoded fixture");
      },
    });
    const scene0 = graphs["scene-0.mp4"];
    // Filter vor dem HUD: [game0] -> Filter -> [game] -> HUD
    assert.ok(scene0.indexOf("colorbalance") < scene0.indexOf("[2:v]"), "filter runs before the HUD overlay");
    assert.ok(!graphs["scene-1.mp4"].includes("colorbalance"));
    assert.ok(scene0.includes("hue=h="), "HUD v2: Farben wechseln");
    assert.ok(!scene0.includes("mod(t,"), "HUD v2: keine laufenden Lichtpunkte oder Blinken mehr");
    assert.equal(graphs["outro.mp4"].includes("hue=s=0"), Boolean(brandFilter));
    assert.equal(graphs["intro.mp4"].includes("hue=s=0"), Boolean(brandFilter));
    assert.ok(tags.every(Boolean), "every encode is tagged with its colour space");
  }
});

test("kill badges: only checked numbers pass, fixed words in the scene graph (kill-badge-v1)", async () => {
  const { cyberHud, killWords } = await import("../cyber-hud.mjs");
  const s = job.sequences[0];
  const ok = validateJob({ ...job, sequences: [{ ...s, kills: [[s.startTick, 1, 1], [s.startTick + 64, 2, 0]] }] });
  assert.deepEqual(ok.sequences[0].kills, [[s.startTick, 1, 1], [s.startTick + 64, 2, 0]]);
  assert.equal(validateJob(job).sequences[0].kills, undefined);
  for (const kills of [
    [[s.startTick - 1, 1, 0]],
    [[s.startTick, 0, 0]],
    [[s.startTick, 1, 2]],
    [[s.startTick + 64, 1, 0], [s.startTick, 2, 0]],
    [["x';rm", 1, 0]],
    Array.from({ length: 11 }, () => [s.startTick, 1, 0]),
  ])
    assert.throws(() => validateJob({ ...job, sequences: [{ ...s, kills }] }));
  assert.deepEqual(killWords(5), ["ACE", "ALL 5 ENEMIES"]);
  assert.deepEqual(killWords(2), ["2K", "DOUBLE KILL"]);
  const graph = cyberHud({ width: 1920, height: 1080, fps: 30, playerFile: "p.txt", mapFile: "m.txt", sceneFile: "s.txt", playerLength: 5, kills: [{ t: 1, n: 1, hs: true }, { t: 2, n: 3, hs: false }] });
  assert.match(graph, /text='1K'/);
  assert.match(graph, /text='TRIPLE KILL'/);
  assert.match(graph, /text='HEADSHOT'/);
  assert.match(graph, /\[3:v\]scale=264:84/, "Form wie der Logo-Tab aus dem geprüften Paket");
  assert.match(graph, /\[5:v\]scale=136:-1:flags=lanczos\[brand\]/);
  assert.match(graph, /\[km1\]overlay/, "Mehrfach-Kill nutzt das Magenta-Bild");
  assert.ok(graph.includes("gte(t,1.0000000)*lt(t,2.0000000)"), "erste Anzeige endet vor dem nächsten Kill");
  assert.ok(graph.includes("[6:v]scale=281:-1:flags=lanczos[site]"));
  assert.match(graph, /\[v\]$/);
  assert.doesNotMatch(cyberHud({ width: 1920, height: 1080, fps: 30, playerFile: "p.txt", mapFile: "m.txt", sceneFile: "s.txt", playerLength: 5 }), /KILL/);
});

test("video and audio blends share frame boundaries across the whole recording", async () => {
  const { crossfadeGraph } = await import("../cyber-hud.mjs");
  const parts = [
    {kind:"film", duration:6.46}, {kind:"title", duration:3.8},
    {kind:"scene", duration:460/60}, {kind:"outro", duration:5.47},
  ];
  for (const fps of [30,60]) {
    const {graph, duration} = crossfadeGraph(parts, fps);
    const frames = parts.reduce((n, p) => n + Math.round(p.duration*fps), 0);
    const blends = [.5,.12,.45].map(d => Math.round(d*fps));
    assert.equal(duration, (frames - blends.reduce((n,x)=>n+x,0))/fps);
    assert.ok(graph.includes(`fps=${fps}[v0]`), "xfade receives a constant frame rate even if setpts clears metadata");
    for (const frames of blends) assert.ok(graph.includes(`acrossfade=ns=${frames*48000/fps}`));
  }
});

test("deathcam label: name only from a locked text file, fixed word (deathcam-label-v1)", async () => {
  const { cyberHud } = await import("../cyber-hud.mjs");
  const s = job.sequences[0];
  const ok = validateJob({ ...job, sequences: [{ ...s, deathcam: "  s1mple<script>\u0007 " }] });
  assert.equal(ok.sequences[0].deathcam, "s1mplescript");
  assert.equal(validateJob({ ...job, sequences: [{ ...s, deathcam: "x".repeat(80) }] }).sequences[0].deathcam.length, 32);
  assert.equal(validateJob(job).sequences[0].deathcam, undefined);
  assert.equal(validateJob({ ...job, sequences: [{ ...s, deathcam: 42 }] }).sequences[0].deathcam, undefined);
  const graph = cyberHud({ width: 1920, height: 1080, fps: 30, playerFile: "p.txt", mapFile: "m.txt", sceneFile: "s.txt", playerLength: 5, deathcamFile: "deathcam-0.txt" });
  assert.match(graph, /text='DEATHCAM\\:'/);
  assert.match(graph, /textfile=deathcam-0\.txt:expansion=none/);
  assert.match(graph, /\[v\]$/);
  assert.doesNotMatch(cyberHud({ width: 1920, height: 1080, fps: 30, playerFile: "p.txt", mapFile: "m.txt", sceneFile: "s.txt", playerLength: 5 }), /DEATHCAM/);
});
