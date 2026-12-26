import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createCompanion } from "../server.mjs";

const origin = "https://tecmon.online";

async function setup(t, engineSystem) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-cs2-running-"));
  const { server, token } = await createCompanion({ dataDir: path.join(dir, "data"), detectTools: async () => ({ cs2: "" }), engineSystem });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (route, body) => fetch(base + route, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
  const local = (route, body) => fetch(base + route, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-tecmon-token": token }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const start = await (await post("/bridge/pair", {})).json();
  const pending = (await (await local("/api/state")).json()).bridge.pending.find((p) => p.code === start.code);
  await local("/api/bridge/approve", { id: pending.id });
  const grant = (await (await post("/bridge/pair/poll", { request: start.request })).json()).token;
  return { get: (route, key = grant) => fetch(base + route, { headers: { origin, "x-tecmon-bridge-token": key } }) };
}

test("cs2-running-v1 meldet nur ja oder nein und fragt nur nach cs2.exe", async (t) => {
  let running = true;
  const asked = [];
  const app = await setup(t, { auto: { isRunning: async (exe) => (asked.push(exe), running) } });
  assert.ok((await (await app.get("/bridge/state")).json()).capabilities.includes("cs2-running-v1"));
  asked.length = 0;
  assert.deepEqual(await (await app.get("/bridge/cs2")).json(), { running: true });
  running = false;
  assert.deepEqual(await (await app.get("/bridge/cs2")).json(), { running: false });
  assert.ok(asked.length >= 2 && asked.every((exe) => exe === "cs2.exe"));
  assert.equal((await app.get("/bridge/cs2", "falsch")).status, 401);
});

test("cs2-running-v1: eine fehlgeschlagene Prüfung gilt als unbekannt, nicht als geschlossen", async (t) => {
  const app = await setup(t, { auto: { isRunning: async () => { throw new Error("tasklist fehlt"); } } });
  assert.deepEqual(await (await app.get("/bridge/cs2")).json(), { running: null });
});
