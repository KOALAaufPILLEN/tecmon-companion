import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, readdir } from "node:fs/promises";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
import { createCompanion } from "../server.mjs";
import { encodeShareCode } from "../share-code.mjs";
import { decodeShareCode } from "../valve-download.mjs";

const origin = "https://tecmon.online";
const demoBytes = Buffer.concat([Buffer.from("PBDEMS2\0"), Buffer.alloc(3000, 79)]);
const CODE = encodeShareCode({ matchId: "3712345678901234567", outcomeId: "3712345678901239999", tvPort: 1234 });
const OTHER = encodeShareCode({ matchId: "3712345678901234999", outcomeId: "3712345678901239998", tvPort: 77 });

async function start(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "tecmon-demo-reuse-"));
  const installation = { dataDir: directory, profileDir: path.join(directory, "profile"), hlaeExe: "", ffmpegExe: "", cs2Exe: "" };
  await mkdir(installation.profileDir, { recursive: true });
  const loads = [];
  const { server, token } = await createCompanion({
    installation,
    detectTools: async () => ({ cs2: "" }),
    engineSystem: { recorder: { isRunning: async () => false }, download: { isRunning: async () => false } },
    downloadDemo: async ({ code, directory: folder }) => {
      loads.push(code);
      await mkdir(folder, { recursive: true });
      const file = path.join(folder, `match730_${decodeShareCode(code).matchId}.dem`);
      await writeFile(file, demoBytes);
      return file;
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  let grant = "";
  const headers = () => ({ Origin: origin, "x-tecmon-bridge-token": grant });
  const post = (route, body) =>
    fetch(base + route, {
      method: "POST",
      headers: { ...headers(), "content-type": body instanceof Buffer ? "application/octet-stream" : "application/json" },
      body: body instanceof Buffer ? body : JSON.stringify(body),
    });
  const get = async (route) => fetch(base + route, { headers: headers() });
  const pending = await (await post("/bridge/pair", {})).json();
  const state = await (await fetch(base + "/api/state", { headers: { "x-tecmon-token": token } })).json();
  await fetch(base + "/api/bridge/approve", {
    method: "POST",
    headers: { "x-tecmon-token": token, "content-type": "application/json" },
    body: JSON.stringify({ id: state.bridge.pending[0].id }),
  });
  grant = (await (await post("/bridge/pair/poll", { request: pending.request })).json()).token;
  const known = async (code) => (await (await get(`/bridge/demo/known?code=${encodeURIComponent(code)}`)).json()).known;
  const upload = async () => {
    const { id } = await (await post("/bridge/demo/start", { size: demoBytes.length })).json();
    assert.equal((await post(`/bridge/demo/chunk?id=${id}&offset=0`, demoBytes)).status, 200);
    return id;
  };
  const capture = async (extra, shareCode = CODE) => {
    const job = {
      format: "tecmon-cs2-job", version: 1, branding: { enabled: false }, tickRate: 64, shareCode,
      sequences: [{ startTick: 256, endTick: 384, steamId: "76561197992597660", playerName: "Player", slot: 2 }],
    };
    const res = await post("/bridge/capture", { job, confirm: true, ...extra });
    const started = await res.json();
    assert.equal(res.status, 202, started.error);
    for (let i = 0; i < 300; i++) {
      const now = await (await get(`/bridge/job?id=${started.id}`)).json();
      // Ohne CS2 endet der Auftrag erst nach der Demo-Übernahme mit einem Fehler.
      if (["error", "done"].includes(now.status)) return now;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error("Auftrag endet nicht");
  };
  return { directory, jobs: path.join(directory, "Jobs"), get, known, upload, capture, loads };
}

test("demo-reuse-v1: die Originaldemo aus dem Browser liegt danach unter der Match-ID und wird wiederverwendet", async (t) => {
  const app = await start(t);
  assert.ok((await (await app.get("/bridge/state")).json()).capabilities.includes("demo-reuse-v1"));
  assert.equal(await app.known(CODE), false);
  const job = await app.capture({ demoId: await app.upload() });
  assert.ok(!JSON.stringify(job).includes(app.directory), "keine Pfade an die Webseite");
  assert.deepEqual(app.loads, [], "kein Download bei Valve");
  assert.equal(await app.known(CODE), true);
  assert.equal(await app.known(OTHER), false);
  const [folder] = await readdir(path.join(app.jobs, "Downloads"));
  const file = path.join(app.jobs, "Downloads", folder, `match730_${decodeShareCode(CODE).matchId}.dem`);
  assert.deepEqual(await readFile(file), demoBytes);
  assert.deepEqual(await readdir(path.join(app.jobs, "Browser-Demos")), []);
  // Nächster Auftrag nur mit Sharecode: weder Übertragung noch Download, keine zweite Kopie.
  await app.capture({});
  await app.capture({ demoId: await app.upload() });
  assert.deepEqual(app.loads, []);
  assert.equal((await readdir(path.join(app.jobs, "Downloads"))).length, 1);
  assert.deepEqual(await readdir(path.join(app.jobs, "Browser-Demos")), []);
});

test("demo-reuse-v1: kaputte Dateien gelten nicht als vorhanden und werden neu geladen", async (t) => {
  const app = await start(t);
  const folder = path.join(app.jobs, "Downloads", "11111111-1111-4111-8111-111111111111");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, `match730_${decodeShareCode(CODE).matchId}.dem`), Buffer.alloc(3000, 1));
  assert.equal(await app.known(CODE), false);
  await app.capture({});
  assert.deepEqual(app.loads, [CODE]);
  assert.equal(await app.known(CODE), true);
  await app.capture({});
  assert.deepEqual(app.loads, [CODE], "beim zweiten Mal kein neuer Download");
});

test("demo-reuse-v1 antwortet nur verbundenen Webseiten und nur auf gültige Sharecodes", async (t) => {
  const app = await start(t);
  assert.equal((await app.get("/bridge/demo/known?code=..%2F..%2Fgeheim")).status, 400);
  assert.equal((await app.get("/bridge/demo/known")).status, 400);
});
