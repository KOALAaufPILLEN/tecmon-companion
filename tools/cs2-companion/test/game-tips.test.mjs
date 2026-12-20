import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { once } from "node:events";
import { createGameTips, nextLossBonus, roundKind, habitAdvice, FEATURES } from "../game-tips.mjs";
import { cleanInsights, createInsightsStore } from "../insights.mjs";
import { gsiConfigText, gsiConfigPath } from "../gsi-config.mjs";
import { createCompanion } from "../server.mjs";

const ME = "76561198000000001";
const MATE = "76561198000000002";

function frame({
  round = 3,
  roundPhase = "freezetime",
  mapPhase = "live",
  mode = "competitive",
  name = "de_mirage",
  steamid = ME,
  team = "T",
  state = {},
  weapons = {},
  stats = {},
  map = {},
  bomb = "",
} = {}) {
  return {
    provider: { steamid: ME, timestamp: 1 },
    map: {
      mode,
      name,
      phase: mapPhase,
      round,
      team_ct: { score: 2 },
      team_t: { score: 1 },
      ...map,
    },
    round: bomb ? { phase: roundPhase, bomb } : { phase: roundPhase },
    player: {
      steamid,
      team,
      state: { health: 100, armor: 100, helmet: true, money: 800, equip_value: 4000, round_kills: 0, round_killhs: 0, flashed: 0, burning: 0, ...state },
      weapons,
      match_stats: { kills: 5, assists: 1, deaths: 3, mvps: 0, score: 10, ...stats },
    },
  };
}

function clock() {
  let time = 1_000_000;
  return { now: () => time, advance: (ms) => (time += ms) };
}

test("Verlustbonus und Rundenarten", () => {
  assert.equal(nextLossBonus(0), 1400);
  assert.equal(nextLossBonus(2), 2400);
  assert.equal(nextLossBonus(9), 3400);
  assert.equal(roundKind(0, 12), "pistol");
  assert.equal(roundKind(12, 12), "pistol");
  assert.equal(roundKind(11, 12), "last-of-half");
  assert.equal(roundKind(23, 12), "last-of-half");
  assert.equal(roundKind(24, 12), "overtime-start");
  assert.equal(roundKind(26, 12), "last-of-half");
  assert.equal(roundKind(5, 12), "normal");
  assert.equal(roundKind(7, 8), "last-of-half");
});

test("Wirtschaftstipp zu Beginn der Kaufzeit", () => {
  const time = clock();
  const tips = createGameTips(time);
  tips.ingest(frame({ round: 4, roundPhase: "over" }));
  time.advance(7000);
  tips.ingest(
    frame({ round: 5, state: { money: 2200 }, map: { team_t: { score: 1, consecutive_round_losses: 2 } } }),
  );
  assert.equal(tips.state().tip.category, "map", "Zur ersten Kaufzeit kommt zuerst die Map-Übersicht");
  time.advance(12000);
  tips.ingest(
    frame({ round: 5, state: { money: 2200 }, map: { team_t: { score: 1, consecutive_round_losses: 2 } } }),
  );
  const tip = tips.state().tip;
  assert.match(tip.text, /Eco empfohlen/);
  assert.match(tip.text, /4\.600 \$/);
  assert.equal(tip.category, "economy");
});

test("Kein Tipp aus Daten eines anderen Spielers oder ohne Wirtschaftsmodus", () => {
  const time = clock();
  const tips = createGameTips(time);
  tips.ingest(frame({ steamid: MATE, state: { money: 2200 } }));
  assert.equal(tips.state().tip, null);
  const casual = createGameTips(time);
  casual.ingest(frame({ mode: "deathmatch", round: 4, roundPhase: "over" }));
  casual.ingest(frame({ mode: "deathmatch", round: 5, state: { money: 2200 } }));
  assert.equal(casual.state().tip, null);
});

test("Tod mit ungeworfenen Granaten wird erst nach dem Tod gemeldet", () => {
  const time = clock();
  const tips = createGameTips(time);
  const weapons = {
    weapon_0: { name: "weapon_knife", type: "Knife", state: "holstered" },
    weapon_1: { name: "weapon_ak47", type: "Rifle", state: "active", ammo_clip: 30, ammo_clip_max: 30 },
    weapon_2: { name: "weapon_flashbang", type: "Grenade", state: "holstered", ammo_reserve: 2 },
    weapon_3: { name: "weapon_smokegrenade", type: "Grenade", state: "holstered", ammo_reserve: 1 },
  };
  tips.ingest(frame({ round: 6, roundPhase: "live", state: { money: 300 }, weapons }));
  const before = tips.state().tip?.id;
  time.advance(10000);
  tips.ingest(frame({ round: 6, roundPhase: "live", steamid: MATE }));
  const tip = tips.state().tip;
  assert.notEqual(tip?.id, before);
  assert.match(tip.text, /2 × Flash und Smoke gestorben/);
});

test("Kauf-Check kurz vor Ende der Kaufzeit: Helm und Defuse-Kit", () => {
  const time = clock();
  const tips = createGameTips(time);
  const buy = (endsIn) => ({
    ...frame({ team: "CT", round: 7, state: { money: 1500, helmet: false } }),
    phase_countdowns: { phase: "freezetime", phase_ends_in: String(endsIn) },
  });
  tips.ingest(buy(19));
  time.advance(10000);
  tips.ingest(buy(9));
  assert.notEqual(tips.state().tip?.category, "buy");
  time.advance(5000);
  tips.ingest(buy(4.5));
  const tip = tips.state().tip;
  assert.equal(tip.category, "buy");
  assert.match(tip.text, /Kein Helm/);
  assert.match(tip.text, /Defuse-Kit/);
});

test("Ab Rundenstart still: keine neuen Tipps, solange du lebst", () => {
  const time = clock();
  const tips = createGameTips(time);
  tips.ingest(frame({ round: 4, roundPhase: "over" }));
  time.advance(7000);
  tips.ingest(frame({ round: 5, state: { money: 2200 } }));
  const first = tips.state().tip.id;
  time.advance(16000);
  tips.ingest(frame({ round: 5, roundPhase: "live", state: { money: 300 } }));
  assert.equal(tips.state().quiet, true);
  time.advance(30000);
  tips.ingest(frame({ round: 5, roundPhase: "live", state: { money: 300 } }));
  assert.ok(first > 0);
  assert.equal(tips.state().tip, null, "der Kaufzeit-Tipp verfällt beim Rundenstart, nichts kommt verspätet");
  tips.ingest(frame({ round: 5, roundPhase: "live", steamid: MATE }));
  assert.equal(tips.state().quiet, false, "nach dem Tod darf die Sprechblase wieder erscheinen");
});

test("Höchstens drei Tipps pro Kaufzeit", () => {
  const time = clock();
  const tips = createGameTips({ ...time, radarPath: () => "C:/r.png" });
  const ak = { weapon_1: { name: "weapon_ak47", type: "Rifle", state: "active", ammo_clip: 30, ammo_clip_max: 30 } };
  let shown = 0;
  let last = 0;
  for (let i = 0; i < 20; i++) {
    tips.ingest(frame({ round: 0, state: { money: 800 }, weapons: ak }));
    const id = tips.state().tip?.id || 0;
    if (id !== last) shown++;
    last = id;
    time.advance(2000);
  }
  assert.ok(shown <= 3, `gezeigt: ${shown}`);
});

test("Funktionen lassen sich einzeln abschalten", () => {
  const time = clock();
  const off = new Set(["map", "economy"]);
  const tips = createGameTips({ ...time, enabled: (id) => !off.has(id) });
  tips.ingest(frame({ round: 0 }));
  assert.equal(tips.state().tip, null);
});

test("Gegnerserie: Timeout-Hinweis", () => {
  const time = clock();
  const tips = createGameTips({ ...time, enabled: (id) => id === "team" });
  const round_wins = { 1: "ct_win_elimination", 2: "t_win_elimination", 3: "t_win_bomb", 4: "t_win_elimination", 5: "t_win_elimination" };
  tips.ingest(frame({ round: 4, roundPhase: "over", team: "CT" }));
  tips.ingest(frame({ round: 5, team: "CT", map: { round_wins, team_ct: { score: 1, timeouts_remaining: 2 } } }));
  assert.match(tips.state().tip.text, /4 Runden in Folge geholt\. Ein taktisches Timeout \(noch 2 übrig\)/);
});

test("Tipps aus TecMon-Matches: oft am selben Spot gestorben", () => {
  const time = clock();
  /* Long A auf Dust2: Radar (880, 420) → Spielkoordinaten x = -2476 + 880·4,4, y = 3239 − 420·4,4. */
  const longA = [-2476 + 880 * 4.4, 3239 - 420 * 4.4];
  const deaths = [...Array(8)].map((_, i) => [longA[0] + i * 5, longA[1], 0]).concat([[0, 0, 0], [-500, 1500, 0]]);
  const insights = { maps: { de_dust2: { matches: 6, deaths, tRounds: 60, tWon: 30 } } };
  const tips = createGameTips({ ...time, enabled: (id) => id === "history", insights: (id) => (id === ME ? insights : null), radarPath: () => "C:/d2.png" });
  tips.ingest(frame({ name: "de_dust2", round: 0, team: "T" }));
  const tip = tips.state().tip;
  assert.equal(tip.category, "history");
  assert.match(tip.text, /^In deinen letzten 6 Matches auf Dust II bist du als T 8× bei Long A gestorben \(80 % deiner Tode\)\. Probier mal eine andere Route, zum Beispiel Short\./);
  assert.equal(tip.visual.marks.length, 10);
});

test("Frühes Nachladen wird gezählt und nach dem dritten Mal gemeldet", () => {
  const time = clock();
  const tips = createGameTips(time);
  const weapon = (state, clip) => ({
    weapon_1: { name: "weapon_ak47", type: "Rifle", state, ammo_clip: clip, ammo_clip_max: 30 },
  });
  for (let i = 0; i < 3; i++) {
    tips.ingest(frame({ round: 8, roundPhase: "live", weapons: weapon("active", 24) }));
    tips.ingest(frame({ round: 8, roundPhase: "live", weapons: weapon("reloading", 24) }));
  }
  time.advance(10000);
  tips.ingest(frame({ round: 8, roundPhase: "over", weapons: weapon("active", 30) }));
  assert.match(tips.state().tip.text, /3× mit fast vollem Magazin/);
});

test("Halbzeit- und Matchzusammenfassung", () => {
  const time = clock();
  const tips = createGameTips(time);
  tips.ingest(frame({ round: 11, roundPhase: "live", state: { round_kills: 2, round_killhs: 1 } }));
  tips.ingest(frame({ round: 11, roundPhase: "over", state: { round_kills: 2, round_killhs: 1 } }));
  time.advance(7000);
  tips.ingest(frame({ round: 12, roundPhase: "over", mapPhase: "intermission", stats: { kills: 10, deaths: 5 } }));
  assert.match(tips.state().tip.text, /^Halbzeit: 10 Kills, 5 Tode \(K\/D 2,00\)/);
  time.advance(7000);
  tips.ingest(frame({ round: 24, roundPhase: "over", mapPhase: "gameover", stats: { kills: 20, deaths: 10 } }));
  assert.match(tips.state().tip.text, /^Match vorbei: 20 Kills/);
  assert.match(tips.state().tip.text, /TecMon/);
});

test("GSI-Konfiguration nutzt nur eigene Spielerblöcke", () => {
  const text = gsiConfigText("a".repeat(64));
  assert.match(text, /"uri" "http:\/\/127\.0\.0\.1:31977\/gsi"/);
  assert.match(text, /"player_state" "1"/);
  assert.match(text, /"phase_countdowns" "1"/);
  assert.doesNotMatch(text, /allplayers|"bomb"|grenades|player_position/);
  assert.throws(() => gsiConfigText("evil\"\n"));
  assert.equal(
    gsiConfigPath(path.join("C:", "CS2", "game", "bin", "win64", "cs2.exe")),
    path.join("C:", "CS2", "game", "csgo", "cfg", "gamestate_integration_tecmon.cfg"),
  );
  assert.equal(gsiConfigPath("C:/evil.exe"), "");
});

test("Companion: Rundentipps einschalten, GSI-Token prüfen, ausschalten", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-gsi-test-"));
  const game = path.join(dir, "Counter-Strike Global Offensive", "game");
  const cs2 = path.join(game, "bin", "win64", "cs2.exe");
  await mkdir(path.dirname(cs2), { recursive: true });
  await mkdir(path.join(game, "csgo", "cfg"), { recursive: true });
  await writeFile(cs2, "fixture");
  const time = clock();
  const { server, token } = await createCompanion({
    verifyGame: async (file) => ({ ok: true, reason: "", path: file }),
    dataDir: path.join(dir, "data"),
    detectTools: async () => ({ cs2 }),
    now: time.now,
    webFetch: async () => new Response(null, { status: 404 }),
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
  const post = (route, body, more = {}) =>
    fetch(base + route, { method: "POST", headers: { ...headers, ...more }, body: JSON.stringify(body) });
  const state = async () => (await (await fetch(base + "/api/state", { headers })).json()).gsi;

  // Seit 23.11.2026 standardmäßig an: die cfg liegt schon nach dem Start im CS2-Ordner.
  const cfg = path.join(game, "csgo", "cfg", "gamestate_integration_tecmon.cfg");
  assert.equal((await state()).enabled, true);
  assert.equal((await state()).features.find((f) => f.id === "bombLive").enabled, true);
  assert.match(await readFile(cfg, "utf8"), /"uri" "http:\/\/127\.0\.0\.1:31977\/gsi"/);
  assert.equal((await post("/api/gsi/enable", {})).status, 400);
  assert.equal((await post("/api/gsi/enable", { confirm: true })).status, 200);
  const gsiToken = (await readFile(cfg, "utf8")).match(/"token" "([a-f0-9]{64})"/)[1];
  assert.notEqual(gsiToken, token, "GSI-Token ist getrennt vom Sitzungstoken");

  const send = (payload, more = {}) =>
    fetch(base + "/gsi", { method: "POST", headers: { "content-type": "application/json", ...more }, body: JSON.stringify(payload) });
  const sample = (round, extra = {}) => ({
    ...frame({ round, ...extra }),
    auth: { token: gsiToken },
  });
  assert.equal((await send({ ...sample(4), auth: { token: "f".repeat(64) } })).status, 401);
  assert.equal((await send(sample(4), { Origin: "https://evil.example" })).status, 403);
  assert.equal((await send(sample(4, { roundPhase: "over" }))).status, 200);
  time.advance(7000);
  assert.equal((await send(sample(5, { state: { money: 2200 } }))).status, 200);
  assert.equal((await state()).tip.category, "map");
  time.advance(12000);
  assert.equal((await send(sample(5, { state: { money: 2200 } }))).status, 200);
  const live = await state();
  assert.equal(live.connected, true);
  assert.equal(live.map, "de_mirage");
  assert.match(live.tip.text, /Eco empfohlen|Knapp bei Kasse/);

  const toggled = await (await post("/api/gsi/features", { features: { map: false, evil: false, spray: "nein" } })).json();
  assert.equal(toggled.gsi.features.find((f) => f.id === "map").enabled, false);
  assert.equal(toggled.gsi.features.find((f) => f.id === "spray").enabled, true);
  assert.equal(toggled.gsi.features.some((f) => f.id === "evil"), false);
  const bombLive = toggled.gsi.features.find((f) => f.id === "bombLive");
  assert.equal(bombLive.enabled, true, "Bomben-Anzeige ist seit 23.11.2026 standardmäßig an");
  assert.match(bombLive.notice, /FACEIT/);
  assert.match(await readFile(path.join(dir, "data", "gsi.json"), "utf8"), /"map":false/);
  assert.equal((await post("/api/gsi/disable", {})).status, 200);
  assert.equal((await state()).enabled, false);
  // Auto-Highlights sind ebenfalls standardmäßig an und lesen dieselbe GSI-Datei: sie bleibt bis beide aus sind.
  assert.ok(await stat(cfg).catch(() => null));
  assert.equal((await post("/api/auto/settings", { enabled: false })).status, 200);
  assert.equal(await stat(cfg).catch(() => null), null);
});

test("Map-Übersicht mit Radar und Spots zu Beginn der Halbzeit, Spray-Muster beim Waffenkauf", () => {
  const time = clock();
  const tips = createGameTips({ ...time, radarPath: (map) => `C:/radars/${map}.png` });
  tips.ingest(frame({ round: 0, roundPhase: "warmup", mapPhase: "warmup" }));
  time.advance(12000);
  tips.ingest(frame({ round: 0, team: "CT" }));
  const overview = tips.state().tip;
  assert.equal(overview.category, "map");
  assert.match(overview.text, /^Mirage als CT: Die wichtigsten Spots sind Jungle, Connector, Window und Market\./);
  assert.equal(overview.visual.type, "map");
  assert.equal(overview.visual.image, "C:/radars/de_mirage.png");
  assert.ok(overview.visual.spots.find((spot) => spot.label === "Jungle").hot);
  assert.ok(overview.visual.spots.every((spot) => spot.x > 0 && spot.x < 1 && spot.y > 0 && spot.y < 1));

  const ak = { weapon_1: { name: "weapon_ak47", type: "Rifle", state: "active", ammo_clip: 30, ammo_clip_max: 30 } };
  tips.ingest(frame({ round: 3, roundPhase: "over" }));
  tips.ingest(frame({ round: 4, team: "CT", state: { money: 6000 }, weapons: ak }));
  for (let i = 0; i < 4 && tips.state().tip.category !== "weapon"; i++) {
    time.advance(12000);
    tips.ingest(frame({ round: 4, team: "CT", state: { money: 6000 }, weapons: ak }));
  }
  const spray = tips.state().tip;
  assert.equal(spray.category, "weapon");
  assert.equal(spray.visual.type, "spray");
  assert.equal(spray.visual.points.length, 30);
  assert.match(spray.text, /^AK-47/);
});

test("Ohne lokales Radarbild bleibt es beim Text", () => {
  const time = clock();
  const tips = createGameTips(time);
  tips.ingest(frame({ round: 0 }));
  const tip = tips.state().tip;
  assert.equal(tip.category, "map");
  assert.equal(tip.visual, undefined);
});

test("Früher Tod und starke Runde", () => {
  const time = clock();
  const tips = createGameTips(time);
  tips.ingest(frame({ round: 6, roundPhase: "freezetime" }));
  time.advance(15000);
  tips.ingest(frame({ round: 6, roundPhase: "live" }));
  time.advance(8000);
  tips.ingest(frame({ round: 6, roundPhase: "live", state: { health: 0 } }));
  time.advance(12000);
  tips.ingest(frame({ round: 6, roundPhase: "live", steamid: MATE }));
  assert.match(tips.state().tip.text, /^Früher Tod nach 8 Sekunden/);
  tips.ingest(frame({ round: 7, roundPhase: "freezetime" }));
  time.advance(15000);
  tips.ingest(frame({ round: 7, roundPhase: "live", state: { round_kills: 3, round_killhs: 2 } }));
  time.advance(60000);
  tips.ingest(frame({ round: 7, roundPhase: "over", state: { round_kills: 3, round_killhs: 2 } }));
  assert.match(tips.state().tip.text, /^Starke Runde: 3 Kills, davon 2 Headshots/);
});

test("Bomben-Anzeige ist standardmäßig an (Nutzerentscheid 23.11.2026) und trägt den FACEIT-Hinweis", () => {
  const bomb = FEATURES.find((f) => f.id === "bombLive");
  assert.notEqual(bomb.defaultOff, true);
  assert.match(bomb.notice, /FACEIT/);
  // In CS2 ist keine Funktion mehr standardmäßig aus.
  assert.deepEqual(FEATURES.filter((f) => f.defaultOff).map((f) => f.id), []);
  const off = createGameTips({ ...clock(), enabled: (id) => id !== "bombLive" });
  off.ingest(frame({ round: 6, roundPhase: "live", bomb: "planted", state: { health_c4_preview: 0 } }));
  assert.equal(off.state().live, null);
});

test("Bomben-Vorschau aus GSI: stehende Live-Anzeige statt neuer Tipps", () => {
  const time = clock();
  const tips = createGameTips({ ...time, enabled: () => true });
  tips.ingest(frame({ round: 6, roundPhase: "freezetime" }));
  time.advance(15000);
  tips.ingest(frame({ round: 6, roundPhase: "live", team: "CT" }));
  assert.equal(tips.state().live, null);
  tips.ingest(frame({ round: 6, roundPhase: "live", team: "CT", bomb: "planted", state: { health: 80, health_c4_preview: 25 } }));
  const before = tips.state();
  assert.equal(before.quiet, true);
  assert.equal(before.live.kind, "c4");
  assert.equal(before.live.lethal, false);
  assert.match(before.live.text, /noch 25 von 80 HP/);
  time.advance(2000);
  tips.ingest(frame({ round: 6, roundPhase: "live", team: "CT", bomb: "planted", state: { health: 80, health_c4_preview: 0 } }));
  const after = tips.state();
  assert.equal(after.live.lethal, true);
  assert.match(after.live.text, /töten \(80 HP → 0\)/);
  /* Nur der Wert ändert sich: kein neuer Tipp. */
  assert.equal(after.tip?.id, before.tip?.id);
  /* Ohne Feld (ältere CS2-Version) oder abgeschaltet: keine Anzeige. */
  tips.ingest(frame({ round: 6, roundPhase: "live", team: "CT", bomb: "planted", state: { health: 80 } }));
  assert.equal(tips.state().live, null);
  const off = createGameTips({ ...clock(), enabled: (id) => id !== "bombLive" });
  off.ingest(frame({ round: 6, roundPhase: "live", bomb: "planted", state: { health_c4_preview: 0 } }));
  assert.equal(off.state().live, null);
});

test("Live-Anzeigen je Phase: Kaufzeit, Bomben-Timer, Kills, Magazin, Rundenbilanz", () => {
  const time = clock();
  const tips = createGameTips({ ...time, enabled: () => true });
  const at = (options, countdown) => ({ ...frame(options), ...(countdown ? { phase_countdowns: countdown } : {}) });
  tips.ingest(at({ round: 6, roundPhase: "over", team: "CT" }));
  time.advance(2000);
  tips.ingest(at({ round: 7, roundPhase: "freezetime", team: "CT", state: { money: 3400, equip_value: 1200, armor: 0 } }, { phase: "freezetime", phase_ends_in: "11.4" }));
  let live = tips.state().live;
  assert.equal(live.kind, "buy");
  assert.equal(live.heading, "Kaufzeit · noch 12 s");
  assert.match(live.text, /Geld 3\.400 \$ · Ausrüstung 1\.200 \$\nkeine Rüstung · kein Kit/);
  /* Ein Kaufzeit-Tipp, der beim Rundenstart noch aussteht, verfällt. */
  const pending = tips.state().tip;
  time.advance(15000);
  tips.ingest(at({ round: 7, roundPhase: "live", team: "CT" }, { phase: "live", phase_ends_in: "114" }));
  assert.equal(tips.state().live, null, "keine Kaufanzeige mehr, sobald die Runde läuft");
  if (pending) assert.equal(tips.state().tip, null);
  time.advance(2000);
  tips.ingest(at({ round: 7, roundPhase: "live", team: "CT", state: { round_kills: 1, round_killhs: 1, round_totaldmg: 100 } }));
  live = tips.state().live;
  assert.equal(live.kind, "kills");
  assert.equal(live.text, "1 Kill · 1 Kopfschuss · 100 Schaden");
  time.advance(6000);
  const rifle = { weapon_1: { name: "weapon_m4a1", type: "Rifle", state: "active", ammo_clip: 4, ammo_clip_max: 25 } };
  tips.ingest(at({ round: 7, roundPhase: "live", team: "CT", weapons: rifle, state: { round_kills: 1, round_killhs: 1, round_totaldmg: 100 } }));
  assert.equal(tips.state().live.kind, "ammo");
  assert.match(tips.state().live.text, /^4 von 25 Schuss/);
  tips.ingest(at({ round: 7, roundPhase: "live", team: "CT", bomb: "planted", state: { defusekit: false, health_c4_preview: 40, round_kills: 1, round_killhs: 1, round_totaldmg: 100 } }, { phase: "bomb", phase_ends_in: "8.2" }));
  live = tips.state().live;
  assert.equal(live.heading, "Bombe · noch 9 s");
  assert.match(live.text, /noch 40 von 100 HP\.\nOhne Kit zu spät für den Defuse/);
  time.advance(9000);
  tips.ingest(at({ round: 8, roundPhase: "over", team: "CT", bomb: "exploded", state: { round_kills: 1, round_killhs: 1, round_totaldmg: 100 } }));
  live = tips.state().live;
  assert.equal(live.kind, "round");
  assert.match(live.text, /^1 Kill · 1 Kopfschuss · 100 Schaden/);
  /* Abgeschaltete Live-Anzeigen bleiben weg. */
  const off = createGameTips({ ...clock(), enabled: (id) => id !== "buyLive" });
  off.ingest(at({ round: 7, roundPhase: "freezetime" }, { phase: "freezetime", phase_ends_in: "10" }));
  assert.equal(off.state().live, null);
});

test("Tod durch die Explosion gibt nach der Runde einen Bomben-Tipp", () => {
  const time = clock();
  const tips = createGameTips({ ...time, enabled: () => true });
  tips.ingest(frame({ round: 6, roundPhase: "freezetime", team: "CT" }));
  time.advance(15000);
  tips.ingest(frame({ round: 6, roundPhase: "live", team: "CT", bomb: "planted", state: { health_c4_preview: 0 } }));
  time.advance(30000);
  tips.ingest(frame({ round: 6, roundPhase: "over", team: "CT", bomb: "exploded", state: { health: 0 } }));
  time.advance(6000);
  tips.ingest(frame({ round: 6, roundPhase: "over", team: "CT", bomb: "exploded", state: { health: 0 } }));
  const tip = tips.state().tip;
  assert.equal(tip.category, "bomb");
  assert.match(tip.text, /^Die Explosion hat dich erwischt\. Die Vorschau hatte die Stelle als tödlich angezeigt\./);
  assert.ok(FEATURES.some((f) => f.id === "bomb" && f.categories.includes("bomb")));
  assert.ok(FEATURES.some((f) => f.id === "bombLive" && f.categories.includes("bomb-live")));
});

test("Match-Auswertung der Webseite wird geprüft, gekürzt und lokal gespeichert", async (t) => {
  assert.throws(() => cleanInsights({ version: 1, steamId: "abc" }));
  const clean = cleanInsights({
    version: 1,
    steamId: ME,
    matches: 3,
    maps: {
      de_dust2: { matches: 3, tRounds: 36, tWon: 12, deaths: [[100.4, -20, 0], ["x", 1, 0], [5, 5, 7], ...Array(500).fill([1, 2, 1])] },
      "../evil": { matches: 1 },
    },
  });
  assert.deepEqual(Object.keys(clean.maps), ["de_dust2"]);
  assert.equal(clean.maps.de_dust2.deaths.length, 400);
  assert.equal(clean.maps.de_dust2.tWon, 12);
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-insights-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = await createInsightsStore(dir);
  await store.put({ version: 1, steamId: ME, matches: 3, maps: { de_dust2: { matches: 3, deaths: [[100, -20, 0]] } } });
  const again = await createInsightsStore(dir);
  assert.deepEqual(again.get(ME).maps.de_dust2.deaths, [[100, -20, 0]]);
  assert.equal(again.summary()[0].matches, 3);
});

const HABITS = {
  matches: 4, rounds: 90, kills: 60, deaths: 70, openingKills: 4, openingDeaths: 14, tradedDeaths: 8,
  shots: 1200, hits: 300, shotsMoving: 500, headHits: 30, unusedNades: 50, flashes: 20,
  enemiesFlashed: 6, teamFlashed: 11, clutchPlayed: 9, clutchWon: 4, roundsAfterLoss: 40,
  killsAfterLoss: 14, roundsAfterWin: 40, killsAfterWin: 34,
};

test("Gewohnheiten aus TecMon-Matches: Schwächen zuerst, jede Regel braucht genug Daten", () => {
  const keys = habitAdvice(HABITS, "X").map((t) => t.key);
  assert.deepEqual(keys, ["opening", "trade", "moving", "head", "nades", "teamflash", "tilt", "clutch"]);
  assert.match(habitAdvice(HABITS, "X")[0].text, /14 von 18 Eröffnungsduellen verloren/);
  const small = Object.fromEntries(Object.entries(HABITS).map(([k, v]) => [k, k === "matches" ? 4 : Math.floor(v / 10)]));
  assert.deepEqual(habitAdvice(small, "X"), []);
});

test("Gewohnheiten: ein Tipp je Seitenstart, auf kleinen Maps zählen alle Maps", () => {
  const time = clock();
  const insights = {
    maps: {
      de_mirage: { matches: 1, habits: { ...HABITS, matches: 1 } },
      de_dust2: { matches: 4, habits: HABITS },
    },
  };
  const tips = createGameTips({ ...time, enabled: (id) => id === "history", insights: (id) => (id === ME ? insights : null) });
  tips.ingest(frame({ name: "de_mirage", round: 0, team: "T" }));
  assert.match(tips.state().tip.text, /^In deinen letzten 5 ausgewerteten Matches hast du \d+ von \d+ Eröffnungsduellen verloren/);
  time.advance(20000);
  tips.ingest(frame({ name: "de_mirage", round: 0, roundPhase: "live" }));
  time.advance(60000);
  tips.ingest(frame({ name: "de_mirage", round: 12, team: "CT" }));
  assert.match(tips.state().tip.text, /getradet/);
});

test("insights-v2 behält Gewohnheiten, v1 ignoriert sie", async (t) => {
  const v2 = cleanInsights({ version: 2, steamId: ME, maps: { de_dust2: { matches: 4, habits: { ...HABITS, kills: -3, evil: 1 } } } });
  assert.equal(v2.maps.de_dust2.habits.kills, 0);
  assert.equal(v2.maps.de_dust2.habits.evil, undefined);
  assert.equal(v2.maps.de_dust2.habits.openingDeaths, 14);
  const v1 = cleanInsights({ version: 1, steamId: ME, maps: { de_dust2: { matches: 4, habits: HABITS } } });
  assert.equal(v1.maps.de_dust2.habits, undefined);
  assert.throws(() => cleanInsights({ version: 3, steamId: ME, maps: {} }));
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-insights-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = await createInsightsStore(dir);
  await store.put({ version: 2, steamId: ME, maps: { de_dust2: { matches: 4, habits: HABITS } } });
  const again = await createInsightsStore(dir);
  assert.equal(again.get(ME).maps.de_dust2.habits.clutchWon, 4);
});

const MORE = {
  ...HABITS, damage: 9000, utilityDamage: 300, teamDamage: 50, grenades: 200, selfFlashed: 2, flashAssists: 3,
  bombRounds: 20, bombLost: 8, plants: 10, soloPlants: 6, multi3: 2,
  tKills: 20, tDeaths: 35, ctKills: 40, ctDeaths: 35, tAlive: 5000, tAlone: 2500, ctAlive: 5000, ctAlone: 2000,
};

test("Gewohnheiten: Seite, Bombe und Waffen kommen passend zur Hälfte", () => {
  const weapons = { m4a1: [10, 3, 400, 70], m4a1_silencer: [20, 9, 400, 120], awp: [5, 0, 60, 12] };
  const t = habitAdvice(MORE, "X", "T", weapons).map((e) => e.key);
  assert.deepEqual(t.slice(0, 4), ["side-T", "lurk", "bomb", "soloplant"]);
  assert.ok(!t.includes("m4"));
  assert.ok(t.includes("awp"));
  const ct = habitAdvice(MORE, "X", "CT", weapons);
  assert.equal(ct[0].key, "m4");
  assert.match(ct[0].text, /mit der M4A1-S 30 % deiner Schüsse, mit der M4A4 nur 18 %/);
  assert.match(habitAdvice(MORE, "X", "T", weapons).find((e) => e.key === "awp").text, /nur jeder 5\. AWP-Schuss/);
});

test("Spray-Tipp nennt die eigene Trefferquote und Tipps tragen die Runde", () => {
  const time = clock();
  const insights = { maps: { de_mirage: { matches: 4, weapons: { ak47: [30, 15, 600, 132] } } } };
  const tips = createGameTips({ ...time, enabled: (id) => id === "spray", insights: (id) => (id === ME ? insights : null) });
  const ak = { weapon_1: { name: "weapon_ak47", type: "Rifle", state: "active", ammo_clip: 30, ammo_clip_max: 30 } };
  tips.ingest(frame({ round: 4, weapons: ak }));
  const tip = tips.state().tip;
  assert.match(tip.text, /Deine Trefferquote damit auf dieser Map: 22 %, 50 % deiner Kills damit sind Headshots\./);
  assert.equal(tip.round, 4);
});

test("Anzeige-Option für die große Sprechblase", () => {
  assert.ok(FEATURES.some((f) => f.id === "stack" && f.categories.length === 0));
});
