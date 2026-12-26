import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { validateJob } from "../job.mjs";
import { AGENTS, DEFAULT_CT, DEFAULT_T, agentRequest, cleanAgents, createAgentSwap, hasAgents } from "../agent-swap.mjs";

const STEAM = "76561198000000001";
const OTHER = "76561198000000002";
const job = (a, b, skinsB) =>
  validateJob({
    format: "tecmon-cs2-job",
    version: 1,
    title: "Test",
    map: "de_mirage",
    tickRate: 64,
    branding: { enabled: false },
    sequences: [
      { startTick: 1000, endTick: 1640, steamId: STEAM, playerName: "Eins", slot: 2, ...(a ? { agents: a } : {}) },
      { startTick: 3000, endTick: 3640, steamId: OTHER, playerName: "Zwei", slot: 4, ...(b ? { agents: b } : {}), ...(skinsB ? { skins: skinsB } : {}) },
    ],
  });

test("agent catalogue has fixed model paths per side", () => {
  assert.ok(Object.keys(AGENTS).length > 60);
  for (const [id, [side, model, name]] of Object.entries(AGENTS)) {
    assert.ok(side === "t" || side === "ct", id);
    assert.match(model, /^agents\/models\/(tm|ctm)_[a-z0-9_]+\/[a-z0-9_]+\.vmdl$/);
    assert.equal(model.startsWith(`agents/models/${side === "t" ? "tm_" : "ctm_"}`), true, id);
    assert.ok(name.length > 2);
  }
  assert.equal(AGENTS[DEFAULT_T][0], "t");
  assert.equal(AGENTS[DEFAULT_CT][0], "ct");
});

test("only known agent numbers on the matching side are accepted", () => {
  const fail = () => {
    throw new Error("bad");
  };
  assert.deepEqual(cleanAgents({ t: 4613, ct: 4619 }, fail), { t: 4613, ct: 4619 });
  assert.equal(cleanAgents(undefined, fail), undefined);
  assert.throws(() => cleanAgents({ t: 4619 }, fail));
  assert.throws(() => cleanAgents({ ct: 1 }, fail));
  assert.throws(() => cleanAgents({ t: "agents/models/x.vmdl" }, fail));
  assert.throws(() => cleanAgents({ side: 4613 }, fail));
  assert.throws(() => cleanAgents([4613], fail));
  assert.throws(() => job({ t: 99999 }));
  assert.deepEqual(job({ t: 4613 }).sequences[0].agents, { t: 4613 });
});

test("request lists models per player, steam ids stay text", () => {
  const request = agentRequest(job({ t: 4613 }, { ct: 4619 }), { input: "a.dem", output: "b.dem", original: "a.dem", cache: "c.json" });
  assert.deepEqual(request.players, [
    { steamid: STEAM, t: AGENTS[4613][1] },
    { steamid: OTHER, ct: AGENTS[4619][1] },
  ]);
  assert.equal(request.learn, "a.dem");
  assert.equal(typeof request.players[0].steamid, "string");
  assert.equal(agentRequest(job(), { input: "a", output: "b", original: "a", cache: "c" }), null);
});

test("skins go to the same rewriter pass only with the skin add-on on", () => {
  const gloves = [{ weapon: 5030, paintKit: 10037, wear: 0.1, seed: 1, side: "ct" }];
  const j = job(undefined, undefined, gloves);
  assert.equal(hasAgents(j), false);
  assert.equal(agentRequest(j, { input: "a", output: "b", original: "a", cache: "c" }), null);
  assert.deepEqual(agentRequest(j, { input: "a", output: "b", original: "a", cache: "c", skins: true }).players, [
    { steamid: OTHER, skins: [{ kind: "glove", def: 5030, side: "ct", paint_kit: 10037, seed: 1, wear: 0.1 }] },
  ]);
});

test("different agents for one player and side are refused", () => {
  const j = job({ t: 4613 });
  j.sequences[1] = { ...j.sequences[1], steamId: STEAM, agents: { t: AGENTS[4613] ? 4726 : 4613 } };
  assert.throws(() => agentRequest(j, { input: "a", output: "b", original: "a", cache: "c" }), /verschiedene Agenten/);
});

test("rewrite runs the bundled program and cleans up", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-agents-"));
  const demo = path.join(dir, "match.dem");
  await writeFile(demo, "demo");
  const calls = [];
  const swap = await createAgentSwap({
    dir,
    exe: path.join(dir, "tecmon-demo-rewriter.exe"),
    exists: async () => true,
    run: async (exe, args) => {
      calls.push(args);
      const request = JSON.parse(await readFile(args[1], "utf8"));
      await writeFile(request.output, "rewritten");
      return `{"ok":true,"changed":{"${STEAM}":2},"guessed":[]}\n`;
    },
  });
  assert.equal(swap.available, true);
  const log = [];
  const copy = await swap.rewrite(job({ t: 4613 }), { input: demo, original: demo, log: (m) => log.push(m) });
  assert.equal(copy, path.join(dir, "match.tecmon-swap.dem"));
  assert.equal(calls[0][0], "rewrite");
  assert.equal(existsSync(calls[0][1]), false, "request file removed");
  assert.ok(log.some((m) => m.includes("1 Spieler")));
  await swap.cleanup(copy);
  assert.equal(existsSync(copy), false);
  await swap.cleanup(demo);
  assert.equal(existsSync(demo), true, "only own copies are removed");
});

test("without the bundled program nothing is rewritten", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-agents-"));
  const swap = await createAgentSwap({ dir, exe: path.join(dir, "missing.exe") });
  assert.equal(swap.available, false);
  const log = [];
  assert.equal(await swap.rewrite(job({ t: 4613 }), { input: "x.dem", original: "x.dem", log: (m) => log.push(m) }), "");
  assert.ok(log[0].includes("neueren Companion"));
});

test("a failing program reports a short reason", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-agents-"));
  const swap = await createAgentSwap({
    dir,
    exe: "x.exe",
    exists: async () => true,
    run: async () => {
      throw Object.assign(new Error("exit 1"), { stderr: "Error: Demo nicht lesbar\nmore" });
    },
  });
  await assert.rejects(swap.rewrite(job({ t: 4613 }), { input: path.join(dir, "a.dem"), original: path.join(dir, "a.dem") }), /Demo nicht lesbar/);
});

test("chicken mode: size is checked, one size per player and passed to the rewriter", async () => {
  const { cleanChicken, CHICKEN_MIN, CHICKEN_MAX } = await import("../agent-swap.mjs");
  const fail = () => {
    throw new Error("bad");
  };
  assert.equal(cleanChicken(undefined, fail), undefined);
  assert.equal(cleanChicken(1.53, fail), 1.55);
  for (const bad of [CHICKEN_MIN - 0.1, CHICKEN_MAX + 0.1, "2", NaN, Infinity, null]) assert.throws(() => cleanChicken(bad, fail));
  const base = { format: "tecmon-cs2-job", version: 1, title: "Test", map: "de_mirage", tickRate: 64, branding: { enabled: false } };
  const scene = (start, chicken) => ({ startTick: start, endTick: start + 640, steamId: STEAM, playerName: "Eins", slot: 2, chicken });
  const ok = validateJob({ ...base, sequences: [scene(1000, 2), scene(3000, 2)] });
  assert.ok(hasAgents(ok));
  const request = agentRequest(ok, { input: "a.dem", output: "b.dem", original: "a.dem", cache: "c.json" });
  assert.deepEqual(request.players, [{ steamid: STEAM, chicken: 2 }]);
  const mixed = validateJob({ ...base, sequences: [scene(1000, 2), scene(3000, 1)] });
  assert.throws(() => agentRequest(mixed, { input: "a", output: "b", original: "a", cache: "c" }), /Huhn-Größen/);
  assert.throws(() => validateJob({ ...base, sequences: [scene(1000, 9)] }));
});

test("chicken breeds: breed and coat are checked, one chicken per player", async () => {
  const { cleanChickenLook, CHICKEN_BREEDS } = await import("../agent-swap.mjs");
  const fail = () => {
    throw new Error("bad");
  };
  assert.deepEqual(cleanChickenLook({ breed: "silkie", coat: 8 }, fail), { breed: "silkie", coat: 8 });
  assert.deepEqual(cleanChickenLook({ breed: "polish" }, fail), { breed: "polish", coat: 0 });
  for (const bad of [{ breed: "silkie", coat: CHICKEN_BREEDS.silkie }, { breed: "toString" }, { breed: "models/chicken/chicken.vmdl" }, { breed: "chick", coat: 1 }, { breed: "polish", coat: 1.5 }, [], "silkie"])
    assert.throws(() => cleanChickenLook(bad, fail));
  const base = { format: "tecmon-cs2-job", version: 1, title: "Test", map: "de_mirage", tickRate: 64, branding: { enabled: false } };
  const scene = (start, chickenLook, chicken = 1.5) => ({ startTick: start, endTick: start + 640, steamId: STEAM, playerName: "Eins", slot: 2, chicken, chickenLook });
  const ok = validateJob({ ...base, sequences: [scene(1000, { breed: "polish", coat: 3 }), scene(3000, { breed: "polish", coat: 3 })] });
  const request = agentRequest(ok, { input: "a.dem", output: "b.dem", original: "a.dem", cache: "c.json" });
  assert.deepEqual(request.players, [{ steamid: STEAM, chicken: 1.5, chicken_breed: "polish", chicken_coat: 3 }]);
  const mixed = validateJob({ ...base, sequences: [scene(1000, { breed: "polish", coat: 3 }), scene(3000, undefined)] });
  assert.throws(() => agentRequest(mixed, { input: "a", output: "b", original: "a", cache: "c" }), /verschiedene Hühner/);
  const { chicken: _size, ...noSize } = scene(1000, { breed: "silkie" });
  assert.throws(() => validateJob({ ...base, sequences: [noSize] }));
});

test("failure reason: Rust panics show the panic line", async () => {
  const { failureReason } = await import("../agent-swap.mjs");
  const panic = { stderr: "\nthread 'main' (42) panicked at src/main.rs:10:5:\nindex out of bounds\nnote: run with `RUST_BACKTRACE=1`\n", message: "Command failed" };
  assert.equal(failureReason(panic), "thread 'main' (42) panicked at src/main.rs:10:5: index out of bounds");
  assert.equal(failureReason({ stderr: "", message: "spawn EACCES\nmore" }), "spawn EACCES");
  assert.equal(failureReason({ stderr: "Error: Demo nicht lesbar\n" }), "Error: Demo nicht lesbar");
});

test("swapped weapon skins lose the real weapon's stickers (clear_stickers)", () => {
  const skins = [
    { weapon: 9, paintKit: 344, wear: 0.01, seed: 0, legacy: 1 },
    { weapon: 507, paintKit: 0, wear: 0, seed: 0 },
  ];
  const j = job(undefined, undefined, skins);
  assert.equal(agentRequest(j, { input: "a", output: "b", original: "a", cache: "c" }), null);
  const request = agentRequest(j, { input: "a", output: "b", original: "a", cache: "c", skins: true });
  assert.deepEqual(request.scenes, [{ steamid: OTHER, start: 3000, end: 3640 }]);
  assert.deepEqual(request.players.map((p) => p.clear_stickers), [[9]]);
  assert.deepEqual(request.players[0].skins.map((i) => [i.kind, i.def, i.legacy]), [
    ["weapon", 9, 1],
    ["knife", 507, undefined],
    ["knife", 507, undefined],
  ]);
  // „Original-Sticker behalten“ (skin-stickers-v1): nichts entfernen
  const keep = validateJob({ ...j, sequences: j.sequences.map((s) => (s.skins ? { ...s, keepStickers: true } : s)) });
  assert.equal(keep.sequences[1].keepStickers, true);
  assert.equal(agentRequest(keep, { input: "a", output: "b", original: "a", cache: "c", skins: true }).players[0].clear_stickers, undefined);
  assert.throws(() => validateJob({ ...j, sequences: [{ ...j.sequences[1], keepStickers: "ja" }] }));
});

test("skin-others-v1: Gegner der Szene bekommen eigene Skins und Agenten im selben Szenenbereich", () => {
  const ak = { weapon: 7, paintKit: 44, wear: 0.1, seed: 3 };
  const base = {
    format: "tecmon-cs2-job", version: 1, title: "Test", map: "de_mirage", tickRate: 64, branding: { enabled: false },
    sequences: [{
      startTick: 1000, endTick: 1640, steamId: STEAM, playerName: "Eins",
      others: [{ steamId: OTHER, playerName: "Gegner<", skins: [ak], agents: { t: 4613 } }, { steamId: "76561198000000003" }],
    }],
  };
  const j = validateJob(base);
  // Leere Einträge fallen weg, Namen werden bereinigt, SteamID bleibt Text.
  assert.deepEqual(j.sequences[0].others, [{ steamId: OTHER, playerName: "Gegner", skins: [ak], agents: { t: 4613 } }]);
  assert.equal(hasAgents(j), true);
  const request = agentRequest(j, { input: "a", output: "b", original: "a", cache: "c", skins: true });
  assert.deepEqual(request.scenes, [{ steamid: OTHER, start: 1000, end: 1640 }]);
  assert.deepEqual(request.players, [{
    steamid: OTHER, t: AGENTS[4613][1], clear_stickers: [7],
    skins: [{ kind: "weapon", def: 7, paint_kit: 44, seed: 3, wear: 0.1 }],
  }]);
  // Ohne Skin-Addon nur der Agent.
  assert.deepEqual(agentRequest(j, { input: "a", output: "b", original: "a", cache: "c" }).players, [{ steamid: OTHER, t: AGENTS[4613][1] }]);

  const bad = (others) => () => validateJob({ ...base, sequences: [{ ...base.sequences[0], others }] });
  assert.throws(bad([{ steamId: STEAM, skins: [ak] }]), /Ungültiger/);
  assert.throws(bad([{ steamId: OTHER, skins: [ak] }, { steamId: OTHER, skins: [ak] }]), /Ungültiger/);
  assert.throws(bad([{ steamId: 76561198000000002 }]), /Ungültiger/);
  assert.throws(bad([{ steamId: OTHER, agents: { t: 99999 } }]), /Ungültiger/);
  assert.throws(bad(Array.from({ length: 10 }, (_, i) => ({ steamId: String(76561198000000010n + BigInt(i)) }))), /Ungültiger/);
  assert.throws(bad({ steamId: OTHER }), /Ungültiger/);
});
