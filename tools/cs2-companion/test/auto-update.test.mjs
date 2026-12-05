import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createCompanion, updaterCommand } from "../server.mjs";

async function setup(over = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-auto-"));
  await mkdir(path.join(dir, "profile"), { recursive: true });
  const installation = { dataDir: dir, profileDir: path.join(dir, "profile"), cs2Exe: "" };
  const calls = { found: 0, fetched: 0, launched: 0, exited: 0 };
  const companion = await createCompanion({
    installation,
    detectTools: async () => ({}),
    // Keep the fixture independent of an actual CS2 match on the test PC.
    engineSystem: { auto: { isRunning: async () => false } },
    onUpdateExit: () => { calls.exited++; },
    findUpdate: async () => { calls.found++; return { available: true, latest: "9.9.9", url: "x", size: 1, sha256: "0".repeat(64) }; },
    fetchUpdate: async () => { calls.fetched++; return path.join(dir, "update.exe"); },
    launchUpdate: () => {
      calls.launched++;
      const child = new EventEmitter();
      child.unref = () => {};
      queueMicrotask(() => child.emit("spawn"));
      return child;
    },
    ...over,
  });
  return { ...companion, calls, dir };
}

test("Automatisches Update installiert ein gefundenes Release und beendet den Dienst", async () => {
  const { autoUpdateTick, calls, server } = await setup();
  await autoUpdateTick();
  assert.deepEqual([calls.found, calls.fetched, calls.launched, calls.exited], [1, 1, 1, 1]);
  server.close();
});

test("Ein laufendes CS2 verschiebt das Update bis das Spiel beendet ist", async () => {
  let running = true;
  const { autoUpdateTick, calls, server } = await setup({ engineSystem: { auto: { isRunning: async () => running } } });
  await autoUpdateTick();
  assert.deepEqual([calls.found, calls.fetched, calls.launched, calls.exited], [1, 0, 0, 0]);
  running = false;
  await autoUpdateTick();
  assert.deepEqual([calls.found, calls.fetched, calls.launched, calls.exited], [1, 1, 1, 1]);
  server.close();
});

test("Abgeschaltet oder ohne neue Version passiert nichts", async () => {
  const off = await setup();
  await new Promise((resolve) => off.server.listen(0, "127.0.0.1", resolve));
  const port = off.server.address().port;
  const state = await (await fetch(`http://127.0.0.1:${port}/api/state`)).json().catch(() => null);
  if (state?.updates) assert.equal(state.updates.auto, true, "standardmäßig an");
  off.server.close();

  const none = await setup({ findUpdate: async () => ({ available: false, latest: "0.17.0" }) });
  await none.autoUpdateTick();
  assert.equal(none.calls.launched, 0);
  none.server.close();

  const broken = await setup({ fetchUpdate: async () => { throw new Error("Prüfsumme"); } });
  await broken.autoUpdateTick();
  assert.equal(broken.calls.launched, 0, "fehlerhaftes Update startet nicht");
  assert.equal(broken.calls.exited, 0);
  broken.server.close();
});

test("Updater läuft losgelöst vom Dienst, sonst beendet Windows ihn mit dem Dienst", () => {
  const [args, options] = updaterCommand("C:\\TecMon", 4711);
  assert.deepEqual(args, ["--apply-update", "C:\\TecMon", "4711"]);
  assert.equal(options.detached, true, "ohne detached endet der Updater mit dem Dienst (Job-Objekt von Node)");
  assert.equal(options.stdio, "ignore");
  assert.equal(options.windowsHide, true);
});

test("Manual update reports CS2 waiting before downloading, even without external tools", async(t) => {
  const app=await setup({engineSystem:{auto:{isRunning:async()=>true}}});
  await new Promise(resolve=>app.server.listen(0,"127.0.0.1",resolve));
  t.after(()=>app.server.close());
  const base=`http://127.0.0.1:${app.server.address().port}`, headers={"x-tecmon-token":app.token,"content-type":"application/json"};
  const response=await fetch(base+"/api/update/install",{method:"POST",headers,body:JSON.stringify({confirm:true})});
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/Update wartet: CS2/);
  const state=await(await fetch(base+"/api/state",{headers})).json();
  assert.equal(state.updates.progress.phase,"waiting");
  assert.equal(state.updates.appBusy,false);
  assert.equal(state.active,false);
  assert.equal(app.calls.fetched,0);
  assert.equal(app.calls.launched,0);
});

test("Download progress is readable while install request is pending; errors release busy state",async(t)=>{
  let release,started;
  const gate=new Promise(resolve=>release=resolve), ready=new Promise(resolve=>started=resolve);
  const app=await setup({fetchUpdate:async(_root,_update,_request,_limits,progress)=>{
    progress({phase:"download",received:4,total:10});started();await gate;throw new Error("Update-Download steht.");
  }});
  await new Promise(resolve=>app.server.listen(0,"127.0.0.1",resolve));
  t.after(()=>{release();app.server.close();});
  const base=`http://127.0.0.1:${app.server.address().port}`,headers={"x-tecmon-token":app.token,"content-type":"application/json"};
  const pending=fetch(base+"/api/update/install",{method:"POST",headers,body:JSON.stringify({confirm:true})});
  await ready;
  let state=await(await fetch(base+"/api/state",{headers})).json();
  assert.equal(state.updates.appBusy,true);
  assert.equal(state.updates.progress.received,4);
  assert.match(state.updates.progress.message,/40 %/);
  release();
  assert.equal((await pending).status,400);
  state=await(await fetch(base+"/api/state",{headers})).json();
  assert.equal(state.updates.appBusy,false);
  assert.equal(state.active,false);
  assert.equal(state.updates.progress.phase,"error");
  assert.match(state.updates.progress.message,/steht/);
  assert.equal(app.calls.launched,0);
});

test("Manual update rechecks CS2 after the download and never hands off after game start",async(t)=>{
  let running=false;
  const app=await setup({engineSystem:{auto:{isRunning:async()=>running}},fetchUpdate:async()=>{running=true;return path.join(app.dir,"update.exe");}});
  await new Promise(resolve=>app.server.listen(0,"127.0.0.1",resolve));t.after(()=>app.server.close());
  const base=`http://127.0.0.1:${app.server.address().port}`,headers={"x-tecmon-token":app.token,"content-type":"application/json"};
  const response=await fetch(base+"/api/update/install",{method:"POST",headers,body:JSON.stringify({confirm:true})});
  assert.equal(response.status,400);
  const state=await(await fetch(base+"/api/state",{headers})).json();
  assert.equal(state.updates.progress.phase,"waiting");assert.equal(state.updates.appBusy,false);
  assert.equal(app.calls.launched,0);assert.equal(app.calls.exited,0);
});
