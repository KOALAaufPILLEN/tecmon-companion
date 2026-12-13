import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, writeFile, readdir, readFile } from "node:fs/promises";
import { EventEmitter } from "node:events";
import os from "node:os";
import path from "node:path";
import { createGameScoreboard, cleanGame, SCORE_KEYS, GAME_SCOREBOARD_NOTICE_VERSION, MAX_GAMES } from "../game-scoreboard.mjs";

function fakeSpawn(output, calls = []) {
  return (exe, args, opts) => {
    calls.push({ exe, args, opts });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => {};
    setImmediate(() => {
      child.stdout.emit("data", output);
      child.emit("close", 0);
    });
    return child;
  };
}
const word = (t, x, y) => ({ t, x, y, w: 40, h: 20 });
const ocr = JSON.stringify({
  file: "foto01.png",
  width: 1920,
  height: 1080,
  words: [word("NAME", 300, 200), word("K", 900, 200), word("D", 1000, 200), word("A", 1100, 200),
    word("Koala", 300, 260), word("12", 900, 260), word("4", 1000, 260), word("3", 1100, 260),
    word("Gegner", 300, 300), word("30", 900, 300), word("1", 1000, 300), word("0", 1100, 300)],
});

test("Scoreboard alle Spiele: Spiele nur bereinigt, Tasten nur aus der festen Liste", () => {
  assert.equal(cleanGame({ app: "C:\\x\\game.exe" }), null);
  const game = cleanGame({ app: "Game.EXE", key: "ESC", mode: "x" });
  assert.equal(game.app, "game");
  assert.equal(game.key, "tab");
  assert.equal(game.mode, "hold");
  assert.equal(cleanGame({ app: "game", key: "F1", mode: "toggle" }).key, "f1");
  for (const vk of Object.values(SCORE_KEYS)) {
    assert.ok(vk > 0 && vk < 0xff);
    assert.ok(![0x1b, 0x0d, 0x12, 0x5b, 0x5c].includes(vk), "kein Esc, Enter, Alt oder Windows");
  }
});

test("Scoreboard alle Spiele: Hinweis, Figur-Daten, Fotos lesen und sofort löschen", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-gsb-"));
  try {
    await mkdir(dir, { recursive: true });
    await mkdir(path.join(dir, "foto-00000000-0000-0000-0000-000000000000"));
    const calls = [];
    const sb = await createGameScoreboard({ dir, powershell: "ps.exe", platform: "win32", spawnProcess: fakeSpawn(ocr, calls), now: () => 1000 });
    assert.deepEqual(await readdir(dir), [], "liegengebliebene Fotos beim Start gelöscht");
    await assert.rejects(sb.setSettings({ enabled: true }), /Hinweis/);
    assert.deepEqual(sb.runtime().games, []);
    await sb.setSettings({ enabled: true, accept: GAME_SCOREBOARD_NOTICE_VERSION, playerName: "Koala" });
    await sb.setGame({ app: "Shooter.exe", label: "Shooter", key: "q", mode: "toggle" });
    await sb.setGame({ app: "other", on: false });
    assert.deepEqual(sb.runtime().games, [{ app: "shooter", vk: 0x51, mode: "toggle" }], "nur eingeschaltete Spiele");
    await assert.rejects(sb.prepare("fremd"), /nicht eingetragen/);
    const { folder } = await sb.prepare("shooter");
    await writeFile(path.join(dir, folder, "foto01.png"), "png");
    const snapshot = await sb.read("shooter", folder);
    assert.deepEqual(snapshot.values, { kills: 12, deaths: 4, assists: 3 });
    assert.equal(snapshot.game, "shooter");
    assert.ok(!JSON.stringify(snapshot).includes("Gegner"), "keine Werte anderer Spieler");
    assert.equal(calls[0].opts.cwd, path.join(dir, folder));
    assert.ok(!(await readdir(dir)).some((n) => n.startsWith("foto-")), "Fotos gelöscht");
    const saved = await readFile(path.join(dir, "game-scoreboard-stats.json"), "utf8");
    assert.ok(!saved.includes("Gegner"));
    await assert.rejects(sb.read("shooter", "../x"), /Fotoordner/);
    await assert.rejects(sb.read("shooter", "foto-11111111-1111-1111-1111-111111111111"));
    for (let i = 0; i < MAX_GAMES; i++) await sb.setGame({ app: `g${i}` }).catch(() => {});
    assert.equal(sb.state().games.length, MAX_GAMES);
    await sb.setSettings({ enabled: false });
    assert.equal(sb.runtime().enabled, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
