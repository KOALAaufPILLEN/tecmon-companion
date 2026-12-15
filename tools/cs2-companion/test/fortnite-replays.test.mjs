import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, symlink, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { createFortniteReplays, fortniteDemoDir, replayId, MAX_REPLAY_BYTES } from "../fortnite-replays.mjs";
import { GAME_CATALOG } from "../games.mjs";

function fakeResponse() {
  const res = new PassThrough();
  const chunks = [];
  res.on("data", (c) => chunks.push(c));
  res.writeHead = (status, headers) => { res.status = status; res.headers = headers; };
  res.done = new Promise((resolve) => res.on("finish", () => resolve(Buffer.concat(chunks))));
  return res;
}

test("fortniteDemoDir: nur fester Ordner unter LOCALAPPDATA", () => {
  assert.equal(fortniteDemoDir({}), null);
  assert.equal(fortniteDemoDir({ LOCALAPPDATA: "relativ" }), null);
  assert.ok(fortniteDemoDir({ LOCALAPPDATA: "/home/u/local" }).endsWith(path.join("FortniteGame", "Saved", "Demos")));
});

test("list: nur .replay direkt im Ordner, neueste zuerst, ohne Pfade und Namen", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "fn-replays-"));
  await writeFile(path.join(dir, "UnsavedReplay-2026.12.14-20.31.12.replay"), "alt");
  await writeFile(path.join(dir, "Turnier.replay"), "neu!");
  await writeFile(path.join(dir, "notiz.txt"), "x");
  await writeFile(path.join(dir, "leer.replay"), "");
  await mkdir(path.join(dir, "ordner.replay"));
  await utimes(path.join(dir, "UnsavedReplay-2026.12.14-20.31.12.replay"), 1000, 1000);
  await utimes(path.join(dir, "Turnier.replay"), 2000, 2000);
  const outside = path.join(await mkdtemp(path.join(tmpdir(), "fn-outside-")), "geheim.replay");
  await writeFile(outside, "geheim");
  await symlink(outside, path.join(dir, "link.replay")).catch(() => {});
  const replays = createFortniteReplays({ dir });
  const { folder, replays: list } = await replays.list();
  assert.equal(folder, true);
  assert.deepEqual(list.map((r) => r.id), [replayId("Turnier.replay"), replayId("UnsavedReplay-2026.12.14-20.31.12.replay")]);
  assert.deepEqual(Object.keys(list[0]).sort(), ["id", "size", "time"]);
  assert.equal(list[0].size, 4);
  assert.ok(MAX_REPLAY_BYTES >= 100 * 1024 * 1024);
});

test("send: unveränderte Bytes, unbekannte oder ungültige Kennungen abgelehnt", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "fn-replays-"));
  await writeFile(path.join(dir, "Match.replay"), Buffer.from([1, 2, 3, 250]));
  const replays = createFortniteReplays({ dir });
  const ok = fakeResponse();
  await replays.send(ok, replayId("Match.replay"));
  assert.equal(ok.status, 200);
  assert.deepEqual([...(await ok.done)], [1, 2, 3, 250]);
  for (const [id, status] of [["../x", 400], ["0123456789abcdef", 404], [undefined, 400]]) {
    const res = fakeResponse();
    await replays.send(res, id);
    assert.equal(res.status, status);
  }
});

test("ohne Ordner: leere Liste, kein Fehler", async () => {
  const replays = createFortniteReplays({ dir: null });
  assert.deepEqual(await replays.list(), { folder: false, replays: [] });
});

test("Fortnite-Paket im Katalog: verfügbar, ALPHA, ohne GSI", () => {
  const game = GAME_CATALOG.find((g) => g.id === "fortnite");
  assert.ok(game);
  assert.equal(game.status, "available");
  assert.equal(game.stage, "alpha");
  assert.ok(game.data.every((d) => !/gamestate|\.cfg/i.test(d)));
});

test("umgeleiteter Replay-Ordner (Verknüpfung am Ordner oder darüber) gibt nichts heraus", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "fn-link-"));
  const target = path.join(root, "anderswo", "Saved", "Demos");
  await mkdir(target, { recursive: true });
  await writeFile(path.join(target, "Match.replay"), "fremde Bytes");
  const direct = path.join(root, "a", "FortniteGame", "Saved");
  await mkdir(direct, { recursive: true });
  try {
    await symlink(target, path.join(direct, "Demos"), "junction");
    await symlink(path.join(root, "anderswo"), path.join(root, "b"), "junction");
  } catch { return t.skip("Verknüpfungen nicht erlaubt"); }
  for (const dir of [path.join(direct, "Demos"), path.join(root, "b", "Saved", "Demos")]) {
    const replays = createFortniteReplays({ dir });
    assert.deepEqual((await replays.list()).replays, []);
    const res = fakeResponse();
    await replays.send(res, replayId("Match.replay"));
    res.end();
    assert.equal(res.status, 404);
  }
});
