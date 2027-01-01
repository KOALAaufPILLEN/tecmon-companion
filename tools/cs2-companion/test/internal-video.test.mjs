import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readdir, readFile, writeFile, rm } from "node:fs/promises";
import { EventEmitter, once } from "node:events";
import os from "node:os";
import path from "node:path";
import { renderBranding } from "../video-branding.mjs";
import { createCompanion } from "../server.mjs";
import { gsiConfigPath } from "../gsi-config.mjs";

/** Die `recording.json`, die zu einer noch nicht gespielten Aufnahme gehört (je Demo ein eigener Ordner). */
async function newestRecording(jobsDir, played) {
  for (const id of (await readdir(jobsDir)).filter((n) => !["Browser-Demos", "Auto-Demos"].includes(n)))
    for (const sub of ["", "demo-1", "demo-2", "demo-3"]) {
      const file = path.join(jobsDir, id, sub, "recording.json");
      const text = await readFile(file, "utf8").catch(() => "");
      if (text && !played.includes(JSON.parse(text).outputFolderPath)) return file;
    }
  throw new Error("Keine neue Aufnahme");
}

/** Regression: Mit der eigenen Engine fehlte job.output, /bridge/video brach mit "path ... undefined" ab. */
async function scenario(t, mode) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-internal-video-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = path.join(dir, "cs2");
  const cs2Exe = path.join(root, "game", "bin", "win64", "cs2.exe");
  await mkdir(path.dirname(cs2Exe), { recursive: true });
  await writeFile(cs2Exe, "");
  await mkdir(path.join(root, "game", "csgo", "cfg"), { recursive: true });
  await writeFile(path.join(root, "game", "csgo", "gameinfo.gi"), "\t\t\tGame\tcsgo\n");
  const tools = path.join(dir, "tools");
  await mkdir(path.join(tools, "hlae"), { recursive: true });
  await mkdir(path.join(tools, "ffmpeg"), { recursive: true });
  const installation = {
    dataDir: path.join(dir, "data"),
    profileDir: path.join(dir, "private", "csdm-user"),
    hlaeExe: path.join(tools, "hlae", "hlae.exe"),
    ffmpegExe: path.join(tools, "ffmpeg", "ffmpeg.exe"),
    cs2Exe,
  };
  await mkdir(installation.profileDir, { recursive: true });
  await writeFile(installation.hlaeExe, "");
  await writeFile(installation.ffmpegExe, "");
  let cs2 = false;
  let naps = 0;
  const opened = [];
  let clock = Date.now();
  let recording = null;
  // HLAE-Update vor dem CS2-Start; im Browser-Fall scheitert es, die Aufnahme läuft trotzdem.
  const hlaeCalls = [];
  const hlaeUpdate = async ({ hlaeExe }) => {
    hlaeCalls.push(hlaeExe);
    if (mode === "browser") throw new Error("offline");
    return { updated: false };
  };
  const played = []; // Ordner, in den jede Aufnahme schreibt, in der Reihenfolge der CS2-Starts
  const system = {
    verifyCs2: async (file) => ({ ok: true, reason: "", path: file }), // Testdatei ist keine echte cs2.exe
    plugin: async () => Buffer.from("dll"),
    isRunning: async (image) => (image === "steam.exe" ? true : cs2),
    sleep: async () => {
      if (cs2 && ++naps > 1) {
        cs2 = false;
        recording = JSON.parse(await readFile(await newestRecording(path.join(installation.dataDir, "Jobs"), played), "utf8"));
        played.push(recording.outputFolderPath);
        if (mode === "several" && played.length === 2) return; // Die zweite Demo nimmt nichts auf.
        for (const s of recording.sequences) {
          const folder = path.join(recording.outputFolderPath, `${s.number}-sequence`);
          await mkdir(path.join(folder, "take0000"), { recursive: true });
          await writeFile(path.join(folder, "video.mp4"), "v");
          await writeFile(path.join(folder, "take0000", "audio.wav"), "a");
        }
      }
    },
    launch: () => {
      const child = new EventEmitter();
      setImmediate(() => {
        cs2 = true;
        naps = 0;
        child.emit("exit", 0);
      });
      return child;
    },
    ffmpeg: async (_exe, args) => writeFile(args.at(-1), "Rohaufnahme"),
  };
  const { server, token } = await createCompanion({
    verifyGame: async (file) => ({ ok: true, reason: "", path: file }),
    installation,
    detectTools: async () => ({ cs2: cs2Exe }),
    loadMotion: async () => null,
    renderVideo: async (options) => {
      const { enabled, intro, outro } = options.job.branding;
      assert.deepEqual([enabled, intro, outro], [true, true, true]);
      const seen = [];
      const file = await renderBranding({
        ...options,
        probe: async () => ({ width: 1920, height: 1080, fps: 60, duration: 2, audio: true }),
        execute: async ({ args }) => {
          seen.push(path.basename(args.at(-1)));
          await writeFile(args.at(-1), "fertiges video");
        },
      });
      if (mode === "several") {
        // Zwei Demos sind übrig: fortlaufende Szenen, jede mit ihrer Karte, und nur ein Intro und ein Outro.
        assert.deepEqual(options.job.demos.map((d) => d.map), ["de_dust2", "de_nuke"]);
        assert.deepEqual(options.job.sequences.map((q) => [q.startTick, q.demo]), [[256, 0], [1256, 0], [3256, 1]]);
        assert.deepEqual(seen.filter((n) => /^(intro|outro|scene-\d+)\.mp4$/.test(n)).sort(), ["intro.mp4", "outro.mp4", "scene-0.mp4", "scene-1.mp4", "scene-2.mp4"]);
        return file;
      }
      assert.deepEqual(seen.slice(0, 3), ["intro.mp4", "scene-0.mp4", "outro.mp4"]);
      return file;
    },
    webFetch: async () => new Response(null, { status: 404 }),
    engineSystem: {
      recorder: system,
      hlaeUpdate,
      download: { isRunning: async () => false },
      auto: {
        isRunning: async () => false,
        every: 5,
        openPage: (page) => opened.push(page),
        fetchLatest: async ({ directory }) => {
          await mkdir(directory, { recursive: true });
          const demo = path.join(directory, "match730_9.dem");
          await writeFile(demo, Buffer.concat([Buffer.from("PBDEMS2\0"), Buffer.alloc(300, 79)]));
          return { demo, matchId: "9", time: Date.now() };
        },
      },
    },
    ...(mode === "auto" ? { now: () => clock } : {}),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const origin = "https://tecmon.online";
  let grant = "";
  const post = (route, body) =>
    fetch(base + route, {
      method: "POST",
      headers: {
        Origin: origin,
        "content-type": body instanceof Buffer ? "application/octet-stream" : "application/json",
        "x-tecmon-bridge-token": grant,
      },
      body: body instanceof Buffer ? body : JSON.stringify(body),
    });
  const pending = await (await post("/bridge/pair", {})).json();
  const state = await (await fetch(base + "/api/state", { headers: { "x-tecmon-token": token } })).json();
  await fetch(base + "/api/bridge/approve", {
    method: "POST",
    headers: { "x-tecmon-token": token, "content-type": "application/json" },
    body: JSON.stringify({ id: state.bridge.pending[0].id }),
  });
  grant = (await (await post("/bridge/pair/poll", { request: pending.request })).json()).token;
  const local = (route, body) =>
    fetch(base + route, {
      method: "POST",
      headers: { "x-tecmon-token": token, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const headers = { Origin: origin, "x-tecmon-bridge-token": grant };
  let source;
  if (mode === "auto") {
    const caps = (await (await fetch(base + "/bridge/state", { headers })).json()).capabilities;
    assert.ok(caps.includes("auto-highlights-v1"));
    assert.equal((await local("/api/auto/settings", { enabled: true })).status, 200);
    // Einschalten legt die GSI-Datei an, auch ohne Rundentipps.
    const gsiToken = (await readFile(gsiConfigPath(cs2Exe), "utf8")).match(/"token" "([a-f0-9]{64})"/)[1];
    await fetch(base + "/gsi", {
      method: "POST",
      body: JSON.stringify({
        auth: { token: gsiToken },
        provider: { steamid: "76561197992597660" },
        map: { name: "de_dust2", mode: "competitive", phase: "gameover" },
      }),
    });
    clock += 5 * 60_000;
    let offer = null;
    for (let i = 0; i < 200 && !offer; i++) {
      offer = (await (await fetch(base + "/api/state", { headers: { "x-tecmon-token": token } })).json()).auto.offer;
      await new Promise((r) => setTimeout(r, 5));
    }
    assert.ok(offer, "Frage nach dem Match");
    assert.equal((await local("/api/auto/answer", { id: offer.id, yes: true })).status, 200);
    let ready = null;
    for (let i = 0; i < 200 && ready?.status !== "ready"; i++) {
      ready = await (await fetch(base + `/bridge/auto?id=${offer.id}`, { headers })).json();
      await new Promise((r) => setTimeout(r, 5));
    }
    assert.equal(ready.steamId, "76561197992597660");
    assert.deepEqual(opened, [`${origin}/games/cs2/replay?companion-auto=${offer.id}#replay-load`]);
    const demo = await fetch(base + `/bridge/auto/demo?id=${offer.id}`, { headers });
    assert.equal((await demo.arrayBuffer()).byteLength, 308);
    assert.equal((await fetch(base + `/bridge/auto/demo?id=${offer.id}`, { headers: { Origin: origin } })).status, 401);
    source = { autoId: offer.id };
  } else if (mode === "browser") {
    const bytes = Buffer.concat([Buffer.from("PBDEMS2\0"), Buffer.alloc(300, 79)]);
    const upload = await (await post("/bridge/demo/start", { size: bytes.length })).json();
    assert.equal((await post(`/bridge/demo/chunk?id=${upload.id}&offset=0`, bytes)).status, 200);
    source = { demoId: upload.id };
  }
  const job = {
    format: "tecmon-cs2-job",
    version: 1,
    map: "de_dust2",
    branding: { enabled: false },
    tickRate: 64,
    sequences: [{ startTick: 256, endTick: 384, steamId: "76561197992597660", playerName: "Player", slot: 3 }],
  };
  if (mode === "local") {
    // Lokaler Auftrag aus der Companion-Seite: Import, Bestätigung, eigene Engine.
    const demo = path.join(dir, "local.dem");
    await writeFile(demo, Buffer.concat([Buffer.from("PBDEMS2\0"), Buffer.alloc(300, 79)]));
    const imported = await (await local("/api/import", job)).json();
    assert.equal((await local("/api/start", { id: imported.id, demo })).status, 400);
    assert.equal((await local("/api/start", { id: imported.id, demo, confirm: true })).status, 202);
    let state;
    for (let i = 0; i < 300; i++) {
      state = await (await fetch(base + "/api/state", { headers: { "x-tecmon-token": token } })).json();
      if (!state.active) break;
      await new Promise((r) => setTimeout(r, 10));
    }
    const done = state.jobs.find((j) => j.id === imported.id);
    assert.equal(done.status, "done", done.log);
    const file = await fetch(base + `/api/video?job=${imported.id}&file=0`, { headers: { "x-tecmon-token": token } });
    assert.equal(await file.text(), "fertiges video");
    assert.deepEqual(hlaeCalls, [installation.hlaeExe]);
    return;
  }
  if (mode === "browser") {
    const { capabilities } = await (await fetch(base + "/bridge/state", { headers })).json();
    assert.ok(capabilities.includes("video-edit-v1") && capabilities.includes("video-edit-v2") && capabilities.includes("video-edit-v3") && capabilities.includes("video-edit-v4"));
    assert.ok(capabilities.includes("title-looks-v1"));
    assert.ok(capabilities.includes("enemy-view-v1"));
    assert.ok(capabilities.includes("cinema-shot-v1") && capabilities.includes("cinema-shot-v2"));
    assert.ok(capabilities.includes("badge-times-v1"));
  }
  if (mode === "several") {
    const { capabilities } = await (await fetch(base + "/bridge/state", { headers })).json();
    assert.ok(capabilities.includes("multi-demo-v1"));
    const demoIds = [];
    for (let n = 0; n < 3; n++) {
      const bytes = Buffer.concat([Buffer.from("PBDEMS2\0"), Buffer.alloc(300, 65 + n)]);
      const upload = await (await post("/bridge/demo/start", { size: bytes.length })).json();
      if (n < 2) assert.equal((await post(`/bridge/demo/chunk?id=${upload.id}&offset=0`, bytes)).status, 200);
      else {
        // Solange eine Demo noch nicht ganz da ist, beginnt der Auftrag nicht, und die anderen bleiben liegen.
        Object.assign(job, { demos: [{ map: "de_dust2" }, { map: "de_mirage" }, { map: "de_nuke" }] });
        delete job.map;
        job.sequences = [[256, 0, 3], [1256, 0, 3], [2256, 1, 5], [3256, 2, 8]].map(([startTick, demo, slot]) => ({ ...job.sequences[0], startTick, endTick: startTick + 128, slot, demo }));
        assert.equal((await post("/bridge/capture", { job, demoIds: [...demoIds, upload.id], confirm: true })).status, 400);
        assert.equal((await post("/bridge/capture", { job, demoIds, confirm: true })).status, 400);
        assert.equal((await post(`/bridge/demo/chunk?id=${upload.id}&offset=0`, bytes)).status, 200);
      }
      demoIds.push(upload.id);
    }
    source = { demoIds };
    assert.equal((await local("/api/import", job)).status, 400, "Mehrere Demos kommen nur von der Webseite");
  }
  const started = await (await post("/bridge/capture", { job, ...source, confirm: true })).json();
  assert.ok(started.id, JSON.stringify(started));
  let result;
  for (let i = 0; i < 300; i++) {
    result = await (await fetch(base + `/bridge/job?id=${started.id}`, { headers })).json();
    if (["error", "done"].includes(result.status)) break;
    await new Promise((r) => setTimeout(r, 10));
  }
  if (result.status !== "done") {
    const all = await (await fetch(base + "/api/state", { headers: { "x-tecmon-token": token } })).json();
    assert.fail(all.jobs?.find((j) => j.id === started.id)?.log);
  }
  if (mode === "several") {
    assert.equal(played.length, 3, "CS2 startet je Demo einmal");
    assert.deepEqual([result.progress.demos, result.progress.skipped.map((d) => d.demo)], [3, [2]]);
    assert.ok(result.progress.skipped[0].reason && !result.progress.skipped[0].reason.includes(dir), "Grund ohne Pfad");
    const rest = await readdir(path.join(installation.dataDir, "Jobs", started.id));
    assert.deepEqual(rest.filter((n) => /^demo-/.test(n)), [], "keine Ordner je Demo übrig");
    assert.equal(rest.filter((n) => /^sequence-\d+/.test(n)).length, 3);
    assert.equal(await (await fetch(base + `/bridge/video?id=${started.id}&file=0`, { headers })).text(), "fertiges video");
    return;
  }
  const video = await fetch(base + `/bridge/video?id=${started.id}&file=0`, { headers });
  assert.equal(video.status, 200);
  assert.equal(await video.text(), "fertiges video");
  assert.deepEqual(hlaeCalls, [installation.hlaeExe]);
  if (mode === "browser") {
    const all = await (await fetch(base + "/api/state", { headers: { "x-tecmon-token": token } })).json();
    assert.match(all.jobs.find((j) => j.id === started.id).log, /HLAE-Update fehlgeschlagen \(offline\)/);
  }
}

test("Eigene Engine: fertige MP4 kommt über /bridge/video zur Webseite", (t) => scenario(t, "browser"));
test("Eigene Engine: lokaler Auftrag aus der Companion-Seite wird ohne CS Demo Manager aufgenommen", (t) => scenario(t, "local"));
test("Auto-Highlights: nach dem Match fragen, Demo bereitstellen, damit aufnehmen", (t) => scenario(t, "auto"));
test("Mehrere Demos: je Demo ein CS2-Start, ein Video, und eine gescheiterte Demo verhindert es nicht", (t) => scenario(t, "several"));
