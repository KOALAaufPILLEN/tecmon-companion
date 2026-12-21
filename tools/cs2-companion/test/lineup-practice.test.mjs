import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import os from "node:os";
import {
  cleanLineup,
  cleanLineupJob,
  cleanProLineups,
  createLineupPractice,
  lineupCfg,
  LINEUP_FILES,
  LINEUP_MAPS,
  MAX_LINEUPS,
  practiceCfg,
  practiceKeys,
  practiceLaunchUrl,
  practiceServerCfg,
  PRO_LINEUPS_URL,
  PRO_REFRESH_MS,
  PRO_RETRY_MS,
  radarUrl,
  shotFor,
  shotImage,
  SHOT_BASE,
  SHOT_MAX_BYTES,
  SHOT_RETRY_MS,
  techniqueText,
  WEB_RADARS,
} from "../lineup-practice.mjs";
import { LINEUP_SHOTS, SHOT_HEIGHT, SHOT_WIDTH } from "../lineup-shots.mjs";
import { CHAT_HOTKEYS } from "../chat-translate.mjs";
import { createGameTips, FEATURES } from "../game-tips.mjs";

const smoke = { kind: "smoke", side: "t", from: [-300.4, 1200.6, 64.2], aim: [-41.27, 88.04], to: [400, 1000], jump: true, duck: false, click: "left", move: ["w"], walk: false, place: "TSpawn", target: "BombsiteA" };
const job = { version: 1, map: "de_mirage", lineups: [smoke, { ...smoke, kind: "molotov", side: "ct", jump: false, click: "right", move: [], place: undefined, target: undefined }] };

const tmp = async (t, name) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), `tecmon-lineup-${name}-`));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
};
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const reply = (bytes, status = 200) => new Response(bytes, { status });
const webp = (seed) => {
  const body = Buffer.concat([Buffer.from("WEBPVP8 "), Buffer.from(`TecMon-Testbild ${seed}`.padEnd(40, "."))]);
  const head = Buffer.alloc(8);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
};

test("Auftrag der Webseite: nur Zahlen, feste Wörter und bekannte Karten", () => {
  const clean = cleanLineupJob(job);
  assert.equal(clean.map, "de_mirage");
  assert.deepEqual(clean.lineups[0].from, [-300, 1201, 64]);
  assert.deepEqual(clean.lineups[0].aim, [-41.3, 88]);
  assert.equal(clean.lineups[0].place, "TSpawn");
  assert.equal(clean.lineups[1].place, undefined);
  assert.throws(() => cleanLineupJob({ ...job, version: 2 }), /Format/);
  assert.throws(() => cleanLineupJob({ ...job, map: "de_evil" }), /Karte/);
  assert.throws(() => cleanLineupJob({ ...job, lineups: [{ ...smoke, kind: "decoy" }] }), /gültigen/);
  // Ungültige Felder lassen das Lineup wegfallen, nie wird etwas Freies übernommen.
  assert.equal(cleanLineup({ ...smoke, from: [0, 0] }), null);
  assert.equal(cleanLineup({ ...smoke, from: [0, 0, Number.NaN] }), null);
  assert.equal(cleanLineup({ ...smoke, aim: [-91, 0] }), null);
  assert.equal(cleanLineup({ ...smoke, from: [0, 0, 20000] }), null);
  assert.equal(cleanLineup({ ...smoke, from: ["1", 0, 0] }), null);
  assert.equal(cleanLineup({ ...smoke, move: ["w", "w"] }), null);
  assert.equal(cleanLineup({ ...smoke, move: ["q"] }), null);
  assert.equal(cleanLineup({ ...smoke, click: "middle" }), null);
  assert.equal(cleanLineup({ ...smoke, jump: "yes" }), null);
  assert.equal(cleanLineup({ ...smoke, place: "A; quit" }).place, undefined);
  assert.equal(cleanLineup({ ...smoke, target: "exec\nevil" }).target, undefined);
  const many = cleanLineupJob({ ...job, lineups: Array.from({ length: 30 }, () => smoke) });
  assert.equal(many.lineups.length, MAX_LINEUPS);
});

test("Tasten weichen den Tasten des Chat-Übersetzers aus", () => {
  assert.deepEqual(practiceKeys(), { jump: "F5", next: "F6", rethrow: "F7" });
  // Standard des Chat-Übersetzers: F7 (alle) und F8 (Team).
  const keys = practiceKeys({ all: "F7", team: "F8" });
  assert.deepEqual(keys, { jump: "F5", next: "F6", rethrow: "F9" });
  for (const k of Object.values(keys)) assert.ok(CHAT_HOTKEYS.includes(k));
  for (const k of Object.values(practiceKeys({ all: "F5", team: "F6" }))) assert.ok(!["F5", "F6"].includes(k));
});

test("cfg-Dateien: nur eigene Befehle, kein say, Konsolentext ohne Sonderzeichen", () => {
  const clean = cleanLineupJob(job);
  const keys = practiceKeys({ all: "F7", team: "F8" });
  const first = lineupCfg(clean, 0, keys);
  assert.match(first, /^give weapon_smokegrenade$/m);
  assert.match(first, /^setpos -300 1201 65$/m);
  assert.match(first, /^setang -41\.3 88\.0 0$/m);
  assert.match(first, /^bind "F5" "exec tecmon_lineup_1"$/m);
  assert.match(first, /^bind "F6" "exec tecmon_lineup_2"$/m);
  const second = lineupCfg(clean, 1, keys);
  assert.match(second, /^give weapon_incgrenade$/m, "Brandgranate für CT");
  assert.match(second, /^bind "F6" "exec tecmon_lineup_1"$/m, "nach dem letzten Lineup wieder das erste");
  for (const text of [first, second, practiceCfg(clean, keys), practiceCfg(null, keys), practiceServerCfg()]) {
    assert.doesNotMatch(text, /^\s*say(_team)?\b/m);
    assert.doesNotMatch(text, /exec (?!tecmon_)/);
    for (const line of text.split("\n").filter((l) => l.startsWith("echo "))) {
      assert.match(line, /^echo "[A-Za-z0-9 ,.()+=/:_-]*"$/, line);
    }
  }
  assert.match(first, /Sprungwurf, nach vorn laufen \(W\), Linksklick/);
  assert.match(practiceCfg(clean, keys), /^bind "F9" "sv_rethrow_last_grenade"$/m);
  assert.match(practiceServerCfg(), /^sv_cheats 1$/m);
  assert.equal(techniqueText({ kind: "smoke", side: "t", click: null }), "stehend");
  assert.equal(techniqueText({ duck: true, click: "both", move: ["d", "w"], walk: true }), "schräg vorn rechts (W + D), gehend, geduckt, Links + Rechts");
});

test("Steam-Link: Startoptionen des Chat-Übersetzers, Karte und Übungs-cfg", () => {
  const url = practiceLaunchUrl("de_nuke");
  assert.match(url, /^steam:\/\/run\/730\/\//);
  const line = decodeURIComponent(url.slice("steam://run/730//".length, -1));
  assert.match(line, /-condebug/);
  assert.match(line, /\+map de_nuke \+exec tecmon_practice$/);
  assert.throws(() => practiceLaunchUrl("de_evil"));
  // Ungültige eigene Startoptionen fallen auf die Standardoptionen zurück.
  assert.match(decodeURIComponent(practiceLaunchUrl("de_nuke", "-novid; quit")), /-condebug/);
});

test("Pro-Liste von tecmon.online: nur bekannte Karten, ganze Zähler, ohne Ortsnamen", () => {
  const raw = {
    version: 1,
    updatedAt: "2026-12-20T10:00:00.000Z",
    poses: {
      de_mirage: [{ ...smoke, count: 4, players: 3 }, { ...smoke, kind: "flash", count: 9, players: 2 }, { ...smoke, count: 2.5, players: 1 }, { ...smoke, kind: "decoy", count: 9, players: 9 }],
      de_evil: [{ ...smoke, count: 9, players: 9 }],
    },
  };
  const clean = cleanProLineups(raw);
  assert.deepEqual(Object.keys(clean.maps), ["de_mirage"]);
  assert.deepEqual(clean.maps.de_mirage.map((l) => [l.kind, l.count]), [["flash", 9], ["smoke", 4]]);
  assert.equal(clean.maps.de_mirage[0].place, undefined);
  assert.equal(cleanProLineups({ version: 2, poses: {} }), null);
  assert.equal(cleanProLineups(null), null);
});

test("Lineup-Bilder: feste Liste, feste Pfade, jede Aufnahme findet sich selbst", () => {
  assert.equal(SHOT_WIDTH, 960);
  assert.equal(SHOT_HEIGHT, 500);
  const ids = LINEUP_SHOTS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const shot of LINEUP_SHOTS) {
    assert.ok(LINEUP_MAPS.includes(shot.map), shot.id);
    assert.ok(cleanLineup(shot.pose), shot.id);
    assert.ok(shot.hint.length > 10, shot.id);
    assert.ok(shotImage(shot.id, "a"), `${shot.id}: Blick beim Abwurf fehlt`);
    for (const [view, image] of Object.entries(shot.images)) {
      assert.ok(["a", "b"].includes(view));
      assert.match(image.file, new RegExp(`^/callouts/lineups/${shot.id}-${view}-v\\d+\\.webp$`));
      assert.ok(image.size > 0 && image.size <= SHOT_MAX_BYTES);
      assert.match(image.sha256, /^[0-9a-f]{64}$/);
    }
    assert.equal(shotFor(shot.map, shot.pose)?.id, shot.id);
    assert.equal(shotFor(shot.map, { ...shot.pose, aim: [shot.pose.aim[0], shot.pose.aim[1] + 360] })?.id, shot.id, "Blickwinkel über 360° hinweg");
    assert.equal(shotFor(shot.map, { ...shot.pose, aim: [shot.pose.aim[0] + 5, shot.pose.aim[1]] }), null);
    assert.equal(shotFor(shot.map, { ...shot.pose, side: shot.pose.side === "t" ? "ct" : "t" }), null);
    assert.equal(shotFor(shot.map === "de_nuke" ? "de_dust2" : "de_nuke", shot.pose), null);
  }
  assert.equal(shotImage("inferno-01", "c"), null);
  assert.equal(shotImage("../evil", "a"), null);
  assert.equal(shotImage("unbekannt", "a"), null);
});

test("Dienst: Auftrag übernehmen, cfgs schreiben, Tasten neu schreiben, löschen", async (t) => {
  const dir = await tmp(t, "service");
  const cfg = path.join(dir, "cfg");
  await mkdir(cfg);
  await writeFile(path.join(cfg, "autoexec.cfg"), "fremd");
  let chat = { all: "F7", team: "F8" };
  const calls = [];
  const practice = await createLineupPractice({ dir: path.join(dir, "profile"), cfgDir: () => cfg, chatKeys: () => chat, radarDir: path.join(dir, "radars"), request: async (url) => (calls.push(url), reply(null, 404)) });
  const result = await practice.put(job);
  assert.equal(result.written, true);
  assert.deepEqual(result.keys, { jump: "F5", next: "F6", rethrow: "F9" });
  assert.deepEqual((await readdir(cfg)).sort(), ["autoexec.cfg", "tecmon_lineup_1.cfg", "tecmon_lineup_2.cfg", "tecmon_practice.cfg", "tecmon_practice_server.cfg"]);
  assert.equal(practice.state().console, "map de_mirage; exec tecmon_practice");
  assert.equal(practice.state().lineups[0].technique, "Sprungwurf, nach vorn laufen (W), Linksklick");
  chat = { all: "F5", team: "F6" };
  await practice.rewrite();
  assert.match(await readFile(path.join(cfg, "tecmon_practice.cfg"), "utf8"), /^bind "F7" "exec tecmon_lineup_1"$/m);
  // Neustart liest die gemerkte Liste wieder.
  const again = await createLineupPractice({ dir: path.join(dir, "profile"), cfgDir: () => cfg, radarDir: path.join(dir, "radars"), request: async () => reply(null, 404) });
  assert.equal(again.state().lineups.length, 2);
  // Kürzere Liste löscht überzählige Lineup-Dateien.
  await practice.put({ ...job, lineups: [smoke] });
  assert.equal(existsSync(path.join(cfg, "tecmon_lineup_2.cfg")), false);
  await practice.clear();
  assert.deepEqual(await readdir(cfg), ["autoexec.cfg"], "nur eigene Dateien werden gelöscht");
  assert.equal(practice.state().map, "");
  assert.deepEqual(calls, []);
  for (const name of LINEUP_FILES) assert.match(name, /^tecmon_/);
});

test("Ohne CS2-Ordner bleibt die Liste gemerkt, geschrieben wird nichts", async (t) => {
  const dir = await tmp(t, "nocfg");
  const practice = await createLineupPractice({ dir, cfgDir: () => "", radarDir: path.join(dir, "radars"), request: async () => reply(null, 404) });
  const result = await practice.put(job);
  assert.equal(result.written, false);
  assert.equal(practice.state().cfgReady, false);
  assert.equal(practice.state().lineups.length, 2);
  await assert.rejects(() => practice.put({ version: 1, map: "de_mirage", lineups: [] }), /gültigen/);
});

test("Pro-Lineups: Wartung, Format, einmal am Tag und Auswahl aus der Liste", async (t) => {
  const dir = await tmp(t, "pro");
  let time = 1_000_000_000;
  let answer = () => reply(null, 503);
  const calls = [];
  const practice = await createLineupPractice({
    dir,
    radarDir: path.join(dir, "radars"),
    now: () => time,
    request: async (url, init) => {
      calls.push(url);
      assert.equal(init.redirect, "error");
      return answer();
    },
  });
  assert.equal(await practice.refreshPro(), false);
  assert.equal(calls[0], PRO_LINEUPS_URL);
  assert.match(practice.state().pro.error, /Wartung/);
  assert.equal(await practice.refreshPro(), false, "nach einem Fehler erst nach einer Stunde erneut");
  assert.equal(calls.length, 1);
  time += PRO_RETRY_MS;
  answer = () => reply(JSON.stringify({ version: 9 }));
  assert.equal(await practice.refreshPro(), false);
  assert.match(practice.state().pro.error, /Format/);
  time += PRO_RETRY_MS;
  answer = () => reply("x".repeat(600 * 1024));
  assert.equal(await practice.refreshPro(), false, "zu große Antwort");
  time += PRO_RETRY_MS;
  answer = () => reply(JSON.stringify({ version: 1, updatedAt: "2026-12-20", poses: { de_mirage: [{ ...smoke, count: 5, players: 3 }, { ...smoke, side: "ct", count: 3, players: 2 }] } }));
  assert.equal(await practice.refreshPro(), true);
  assert.equal(practice.state().pro.error, "");
  assert.deepEqual(practice.state().pro.maps.de_mirage, { t: 1, ct: 1 });
  assert.equal(practice.proLineups("de_mirage", "ct").length, 1);
  const count = calls.length;
  time += PRO_REFRESH_MS - 1;
  practice.proLineups("de_mirage", "t");
  await practice.settled();
  assert.equal(calls.length, count, "höchstens einmal am Tag");
  const picked = await practice.pick({ map: "de_mirage", side: "t" });
  assert.equal(picked.count, 1);
  assert.equal(practice.state().lineups[0].place, "", "Ortsnamen kommen nicht aus der Pro-Liste");
  await assert.rejects(() => practice.pick({ map: "de_nuke", side: "t" }), /Pro-Lineups|erreichbar|Wartung/);
  await assert.rejects(() => practice.pick({ map: "de_mirage", side: "x" }), /Karte und Seite/);
  // Neustart nutzt den Zwischenspeicher.
  const again = await createLineupPractice({ dir, radarDir: path.join(dir, "radars"), now: () => time, request: async () => assert.fail("kein Abruf") });
  assert.equal(again.proLineups("de_mirage", "t").length, 1);
  await again.settled();
});

test("Radarbilder: nur feste Adresse, nur mit passender Größe und SHA-256", async (t) => {
  const dir = await tmp(t, "radar");
  const radarDir = path.join(dir, "radars");
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from("TecMon-Radar-Test")]);
  const saved = WEB_RADARS.de_mirage;
  t.after(() => { WEB_RADARS.de_mirage = saved; });
  let time = 5_000_000;
  let body = Buffer.from("falsch");
  const calls = [];
  const practice = await createLineupPractice({ dir, radarDir, now: () => time, request: async (url) => (calls.push(url), reply(body)) });
  assert.equal(practice.radarPath("de_mirage"), "");
  await practice.settled();
  assert.equal(calls[0], radarUrl("de_mirage"));
  assert.equal(existsSync(path.join(radarDir, "de_mirage.png")), false, "falsche Bytes werden nicht gespeichert");
  practice.radarPath("de_mirage");
  await practice.settled();
  assert.equal(calls.length, 1, "nach einem Fehler erst nach einer Stunde erneut");
  WEB_RADARS.de_mirage = { bytes: png.length, sha256: sha(png) };
  body = png;
  time += PRO_RETRY_MS;
  practice.radarPath("de_mirage");
  await practice.settled();
  assert.deepEqual(await readFile(path.join(radarDir, "de_mirage.png")), png);
  assert.ok(practice.radarPath("de_mirage").endsWith("de_mirage.png"));
  assert.equal(practice.radarPath("de_evil"), "");
  await practice.settled();
  assert.equal(calls.length, 2);
});

test("Lineup-Bilder laden: nur Einträge der Liste, Größe, SHA-256 und WebP geprüft", async (t) => {
  const dir = await tmp(t, "shots");
  const shot = LINEUP_SHOTS.find((s) => s.images.b);
  const saved = structuredClone(shot.images);
  t.after(() => { shot.images = saved; });
  const a = webp("a"), b = webp("b");
  shot.images = { a: { ...saved.a, size: a.length, sha256: sha(a) }, b: { ...saved.b, size: b.length, sha256: sha(b) } };
  let time = 9_000_000;
  const served = new Map([[`${SHOT_BASE}${shot.images.a.file}`, a], [`${SHOT_BASE}${shot.images.b.file}`, Buffer.from("kaputt")]]);
  const calls = [];
  const practice = await createLineupPractice({
    dir,
    radarDir: path.join(dir, "radars"),
    now: () => time,
    request: async (url, init) => {
      calls.push(url);
      assert.equal(init.redirect, "error");
      return served.has(url) ? reply(served.get(url)) : reply(null, 404);
    },
  });
  await practice.put({ version: 1, map: shot.map, lineups: [shot.pose] });
  assert.deepEqual(practice.state().lineups[0].shot.ready, []);
  await practice.loadShots();
  assert.deepEqual(calls.sort(), [`${SHOT_BASE}${shot.images.a.file}`, `${SHOT_BASE}${shot.images.b.file}`].sort());
  assert.deepEqual(practice.state().lineups[0].shot, { id: shot.id, hint: shot.hint, note: shot.note || "", views: ["a", "b"], ready: ["a"] });
  assert.deepEqual(await practice.shotBytes(shot.id, "a"), a);
  assert.equal(await practice.shotBytes(shot.id, "b"), null);
  assert.equal(await practice.shotBytes("../evil", "a"), null);
  assert.equal(practice.loadShots(), null, "nach einem Fehlversuch erst später erneut");
  time += SHOT_RETRY_MS;
  served.set(`${SHOT_BASE}${shot.images.b.file}`, b);
  await practice.loadShots();
  assert.deepEqual(practice.state().lineups[0].shot.ready, ["a", "b"]);
  // Manipulierte Datei im Ordner wird nicht ausgeliefert und gelöscht.
  const file = path.join(dir, "lineup-shots", `${shot.id}-a.webp`);
  await writeFile(file, webp("x"));
  assert.equal(await practice.shotBytes(shot.id, "a"), null);
  assert.equal(existsSync(file), false);
  // Entfernen des CS2-Pakets löscht Bilder, Liste und Pro-Zwischenspeicher.
  await practice.remove();
  assert.equal(existsSync(path.join(dir, "lineup-shots")), false);
  assert.equal(existsSync(path.join(dir, "lineup-practice.json")), false);
});

test("Ohne CS2-Paket lädt der Dienst nichts nach", async (t) => {
  const dir = await tmp(t, "off");
  const practice = await createLineupPractice({ dir, radarDir: path.join(dir, "radars"), allowed: () => false, request: async () => assert.fail("kein Abruf") });
  assert.equal(await practice.refreshPro({ force: true }), false);
  assert.equal(practice.radarPath("de_mirage"), "");
  await practice.put({ version: 1, map: LINEUP_SHOTS[0].map, lineups: [LINEUP_SHOTS[0].pose] });
  assert.equal(practice.loadShots(), null);
  await practice.settled();
});

test("Kaufzeit: zwei Pro-Lineups mit Karte, zählen zum Kaufzeit-Limit", () => {
  assert.ok(FEATURES.find((f) => f.id === "lineups").categories.includes("lineup"));
  let time = 1_000_000;
  const list = [
    { ...cleanLineup(smoke), count: 7, players: 4 },
    { ...cleanLineup({ ...smoke, kind: "flash", jump: false, move: [], click: "right" }), count: 5, players: 3 },
    { ...cleanLineup({ ...smoke, kind: "he" }), count: 3, players: 2 },
  ];
  const asked = [];
  const tips = createGameTips({
    now: () => time,
    enabled: (id) => id === "lineups" || id === "map",
    radarPath: (map) => `C:/radars/${map}.png`,
    lineups: (map, side) => (asked.push([map, side]), list),
  });
  const frame = (round, phase = "freezetime") => ({
    provider: { steamid: "76561198000000001", timestamp: 1 },
    map: { mode: "competitive", name: "de_mirage", phase: "live", round, team_ct: { score: 1 }, team_t: { score: 1 } },
    round: { phase },
    player: { steamid: "76561198000000001", team: "T", state: { health: 100, armor: 100, helmet: true, money: 4000, equip_value: 4000, round_kills: 0, round_killhs: 0 }, weapons: {}, match_stats: {} },
  });
  const seen = [];
  for (const round of [1, 2, 3]) {
    let last = 0;
    for (let i = 0; i < 12; i++) {
      tips.ingest(frame(round));
      const tip = tips.state().tip;
      if (tip && tip.id !== last) seen.push({ round, ...tip });
      last = tip?.id || last;
      time += 3000;
    }
    tips.ingest(frame(round, "live"));
    time += 60000;
    tips.ingest(frame(round, "over"));
    time += 7000;
  }
  const lineup = seen.filter((tip) => tip.category === "lineup");
  assert.equal(lineup.length, 1, JSON.stringify(seen.map((s) => [s.round, s.category])));
  assert.equal(lineup[0].round, 3);
  assert.deepEqual(asked.at(-1), ["de_mirage", "t"]);
  assert.match(lineup[0].text, /^Pro-Lineups als T auf Mirage: 1\) Smoke/);
  assert.match(lineup[0].text, /2\) Flash/);
  assert.match(lineup[0].text, /\(7× von 4 Pros\)/);
  assert.match(lineup[0].text, /Spiele › CS2 › Lineups üben/);
  assert.equal(lineup[0].visual.type, "map");
  assert.equal(lineup[0].visual.lines.length, 2);
  assert.deepEqual(lineup[0].visual.lines.map((l) => l.n), ["1", "2"]);
  for (const round of [1, 2, 3]) assert.ok(seen.filter((tip) => tip.round === round).length <= 3, "höchstens drei Tipps je Kaufzeit");
});

test("Bridge und lokale Seite: lineup-practice-v1, 409 ohne CS2-Ordner, Bilder nur geprüft", async (t) => {
  const { createCompanion } = await import("../server.mjs");
  const { once } = await import("node:events");
  const dir = await tmp(t, "server");
  const calls = [];
  const { server, token: localToken } = await createCompanion({
    dataDir: path.join(dir, "data"),
    detectTools: async () => ({ cs2: "" }),
    webFetch: async (url) => (calls.push(String(url)), reply(null, 503)),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const origin = "https://tecmon.online";
  const post = (route, body, token = "") => fetch(base + route, { method: "POST", headers: { origin, "content-type": "application/json", "x-tecmon-bridge-token": token }, body: JSON.stringify(body) });
  const local = (route, body) => fetch(base + route, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-tecmon-token": localToken }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const start = await (await post("/bridge/pair", {})).json();
  const pending = (await (await local("/api/state")).json()).bridge.pending.find((p) => p.code === start.code);
  assert.equal((await local("/api/bridge/approve", { id: pending.id })).status, 200);
  const grant = (await (await post("/bridge/pair/poll", { request: start.request })).json()).token;
  const state = await (await fetch(base + "/bridge/state", { headers: { origin, "x-tecmon-bridge-token": grant } })).json();
  assert.ok(state.capabilities.includes("lineup-practice-v1"));
  assert.equal((await post("/bridge/lineup", job, "falsch")).status, 401);
  assert.equal((await post("/bridge/lineup", { ...job, map: "de_evil" }, grant)).status, 400);
  const missing = await post("/bridge/lineup", job, grant);
  assert.equal(missing.status, 409);
  const body = await missing.json();
  assert.match(body.error, /CS2-Ordner/);
  assert.deepEqual(body.keys, { jump: "F5", next: "F6", rethrow: "F9" }, "weicht den Standard-Chat-Tasten F7/F8 aus");
  const view = await (await local("/api/lineups")).json();
  assert.equal(view.lineups.map, "de_mirage");
  assert.equal(view.lineups.lineups.length, 2);
  assert.equal((await fetch(`${base}/lineup-shots/${LINEUP_SHOTS[0].id}-a.webp`)).status, 404, "noch nicht geladen");
  assert.notEqual((await fetch(`${base}/lineup-shots/..%2Fevil-a.webp`)).status, 200, "fremde Pfade nie ohne Token");
  assert.equal((await local("/api/lineups/clear", {})).status, 200);
  assert.equal((await (await local("/api/lineups")).json()).lineups.map, "");
  assert.ok(calls.every((url) => url.startsWith("https://tecmon.online/")), calls.join(", "));
});
