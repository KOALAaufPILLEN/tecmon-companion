import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, writeFile, access } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { once } from "node:events";
import path from "node:path";
import os from "node:os";
import { ATLAS } from "../lineup-atlas-data.mjs";
import { atlasPhoto } from "../lineup-atlas.mjs";
import { GRENADE_PACKS, GRENADE_PACKS_MISSING } from "../grenade-pack-data.mjs";
import { createGrenadePacks, packBytes, pngFrom, PACK_MAPS } from "../grenade-packs.mjs";
import { createGameTips } from "../game-tips.mjs";
import { createGsiSettings } from "../gsi-config.mjs";
import { createCompanion } from "../server.mjs";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const temp = () => mkdtemp(path.join(os.tmpdir(), "tecmon-granaten-"));
const missing = (file) => access(file).then(() => false, () => true);
const ANY = "de_dust2";

test("Pakete: nur gesperrte Atlas-Würfe mit Smoke, Bildern und kurzer eigener Anleitung", () => {
  assert.deepEqual(PACK_MAPS.filter((map) => GRENADE_PACKS_MISSING.includes(map)), []);
  assert.ok(GRENADE_PACKS_MISSING.includes("cs_office"), "Office hat noch keine Bilder und sagt das");
  for (const map of PACK_MAPS) {
    const seen = new Set();
    for (const side of ["t", "ct"]) {
      const list = GRENADE_PACKS[map][side];
      assert.ok(list.length >= 3 && list.length <= 10, `${map} ${side}: ${list.length}`);
      for (const { n, title, stand, aim } of list) {
        const row = ATLAS[map][n - 1], where = `${map} #${n}`;
        assert.ok(row, where);
        assert.equal(row.job.kind, "smoke", where);
        assert.equal(row.job.side, side, where);
        assert.notEqual(row.practice, false, `${where}: gesperrter Standpunkt`);
        assert.ok(!seen.has(n), `${where} doppelt`);
        seen.add(n);
        for (const text of [title, stand, aim]) assert.ok(text && text.length <= 70 && !/[<>\n]/.test(text), `${where}: ${text}`);
        for (const view of [0, 1]) assert.match(atlasPhoto(map, n, view).sha256, /^[0-9a-f]{64}$/);
      }
    }
    assert.ok(packBytes(map) < 5e6, `${map}: Paket bleibt klein`);
  }
});

test("Ohne Knopf wird nichts geladen; falsche Bytes landen nie auf der Platte und der Grund ist sichtbar", async () => {
  const dir = await temp();
  let calls = 0, answer = () => new Response(Buffer.from("RIFFxxxxWEBPfalsch"));
  const packs = await createGrenadePacks({ dir, allowed: () => true, request: async (url, settings) => { calls++; assert.match(String(url), /^https:\/\//); assert.equal(settings.redirect, "error"); return answer(); } });
  assert.deepEqual(packs.cards(ANY, "t"), []);
  assert.equal(packs.offer(ANY), packBytes(ANY));
  assert.equal(calls, 0);
  assert.throws(() => packs.install("../../evil"), /kein Granaten-Paket/);
  assert.throws(() => packs.install("cs_office"), /kein Granaten-Paket/);
  assert.ok(packs.install(ANY).busy);
  assert.throws(() => packs.install("de_mirage"), /gerade schon/);
  await packs.settled();
  const entry = () => packs.state().maps.find((m) => m.map === ANY);
  assert.match(entry().error, /Prüfung/);
  assert.equal(entry().installed, false);
  assert.deepEqual(await readdir(path.join(dir, "granaten-pakete", ANY)), []);
  assert.ok(calls <= 8, `begrenzte Wiederholungen: ${calls}`);
  answer = () => new Response(null, { status: 503 });
  packs.install(ANY);
  await packs.settled();
  assert.match(entry().error, /nicht erreichbar/);
  assert.equal(await packs.bytes("dust2-86-aim.webp"), null);
  assert.equal(await packs.bytes("../../geheim.webp"), null);
});

test("Veränderte Dateien fliegen beim Lesen raus; Löschen räumt nur das eigene Paket weg", async () => {
  const dir = await temp(), file = atlasPhoto(ANY, GRENADE_PACKS[ANY].t[0].n, 0), folder = path.join(dir, "granaten-pakete", ANY);
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, file.name), Buffer.alloc(file.bytes));
  await writeFile(path.join(dir, "andere.json"), "{}");
  const packs = await createGrenadePacks({ dir, allowed: () => true, request: async () => { throw new Error("kein Netz"); } });
  assert.equal(packs.state().maps.find((m) => m.map === ANY).installed, true, "Größe passt, Prüfsumme erst beim Lesen");
  assert.equal(await packs.bytes(file.name), null);
  assert.ok(await missing(path.join(folder, file.name)));
  assert.equal(packs.state().maps.find((m) => m.map === ANY).installed, false);
  await packs.removeAll();
  assert.ok(await missing(path.join(dir, "granaten-pakete")));
  assert.equal(await missing(path.join(dir, "andere.json")), false);
  assert.throws(() => packs.practice(ANY, "t", 999), /gehört nicht/);
  assert.deepEqual(packs.practice(ANY, "ct"), GRENADE_PACKS[ANY].ct.map((g) => g.n));
});

test("PNG für die Figur: gültig, verkleinert, Farben bleiben", async () => {
  const data = new Uint8Array(4 * 2 * 4);
  for (let i = 0; i < 8; i++) data.set(i % 4 < 2 ? [200, 10, 20, 255] : [10, 20, 200, 255], i * 4);
  const png = await pngFrom({ data, width: 4, height: 2 }, 2);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 2);
  assert.equal(png.readUInt32BE(20), 1);
  const at = png.indexOf("IDAT"), raw = inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)));
  assert.deepEqual([...raw], [1, 200, 10, 20, (10 - 200) & 255, 10, 180]);
});

const ME = "76561198000000001";
const frame = (round, team = "T", phase = "freezetime", name = ANY) => ({
  provider: { steamid: ME, timestamp: 1 },
  map: { mode: "competitive", name, phase: "live", round, team_ct: { score: 0 }, team_t: { score: round } },
  round: { phase },
  player: { steamid: ME, team, state: { health: 100, armor: 100, helmet: true, money: 5000, equip_value: 4000 }, weapons: {}, match_stats: {} },
});
const card = (n) => ({ n, title: `Smoke ${n}`, stand: "Spawn", aim: "Kante", technique: "Linksklick", from: [0, 0, 0], to: [100, 100, 0], image: `/x/${n}-aim.png`, target: `/x/${n}-target.png` });

/** Spielt Kaufzeiten durch und sammelt je Runde die gezeigten Tipps. */
function play(options, rounds) {
  let time = 1_000_000;
  const tips = createGameTips({ now: () => time, ...options }), shown = [];
  for (const [round, team, name] of rounds) {
    const list = [];
    for (let i = 0; i < 12; i++) {
      tips.ingest(frame(round, team, "freezetime", name));
      const tip = tips.state().tip;
      if (tip && tip.round === round && !list.some((t) => t.id === tip.id)) list.push(tip);
      time += 5000;
    }
    shown.push(list);
    tips.ingest(frame(round, team, "live", name));
    assert.equal(tips.state().quiet, true, "im Match verschwindet die Blase");
    time += 60_000;
  }
  return shown;
}

test("Kaufzeit: T-Start auf Dust 2 zeigt zuerst eine Standard-Smoke mit Bild, dann der Reihe nach je Seite", () => {
  const prepared = [];
  const grenades = { cards: (map, side) => (map === ANY ? (side === "t" ? [card(1), card(2)] : [card(9)]) : []), prepare: (map) => prepared.push(map), offer: () => 0 };
  const rounds = play({ grenades }, [[0, "T"], [1, "T"], [2, "T"], [3, "T"], [12, "CT"]]);
  const smoke = (list) => list.filter((t) => t.category === "grenade").map((t) => t.text.split("\n")[0]);
  assert.equal(rounds[0][0].category, "grenade", "die Smoke kommt vor allen anderen Tipps");
  assert.equal(rounds[0][0].text, "Smoke 1\nStehen: Spawn\nZielen: Kante\nWurf: Linksklick");
  assert.deepEqual([rounds[0][0].visual.type, rounds[0][0].visual.image, rounds[0][0].visual.target], ["photo", "/x/1-aim.png", "/x/1-target.png"]);
  assert.deepEqual(rounds.map(smoke), [["Smoke 1"], [], ["Smoke 2"], ["Smoke 1"], ["Smoke 9"]]);
  assert.ok(rounds[1].some((t) => t.category === "map"), "die Callout-Karte rückt in die nächste Kaufzeit");
  assert.ok(rounds.every((list) => list.length <= 4), "die Kaufzeit bleibt kurz");
  assert.deepEqual(prepared, [ANY]);
});

test("Kaufzeit: ohne Paket nur einmal ein Hinweis mit Größe, abgeschaltet gar nichts", () => {
  let offers = 0;
  const grenades = { cards: () => [], prepare: () => {}, offer: () => { offers++; return 2_232_148; } };
  const list = play({ grenades }, [[0, "T"], [1, "T"], [2, "T"], [3, "T"]]).flat().filter((t) => t.category === "grenade");
  assert.equal(list.length, 1);
  assert.match(list[0].text, /Granaten-Paket.*2,2 MB.*Spiele › CS2 › Granaten-Pakete/);
  assert.equal(list[0].visual, undefined);
  offers = 0;
  const off = play({ grenades: { ...grenades, cards: () => [card(1)], prepare: () => assert.fail("abgeschaltet") }, enabled: (id) => id !== "grenades" }, [[0, "T"], [1, "T"]]).flat();
  assert.ok(!off.some((t) => t.category === "grenade"));
  assert.ok(off.some((t) => t.category === "map"), "die übrigen Tipps bleiben");
  assert.equal(offers, 0);
});

test("Nach Rundenstart: das gezeigte Smoke-Bild bleibt nur die eingestellte Zeit, Tod, Bombe und Rundenende beenden es", () => {
  const grenades = { cards: () => [card(1)], prepare: () => {}, offer: () => 0 };
  let time = 1_000_000, hold = 15;
  const start = (options = {}) => {
    const tips = createGameTips({ now: () => time, grenades, grenadeHold: () => hold, ...options });
    tips.ingest(frame(0));
    return tips;
  };
  const live = (tips, change = {}) => {
    const data = frame(0, "T", "live");
    tips.ingest({ ...data, round: { ...data.round, ...change.round }, player: { ...data.player, state: { ...data.player.state, ...change.state } } });
    return tips.state();
  };
  let tips = start();
  const shown = tips.state().tip;
  assert.equal(shown.category, "grenade");
  assert.deepEqual(tips.state().photo, { id: shown.id, ms: 15000 });
  time += 40_000;
  tips.ingest(frame(0));
  assert.equal(tips.state().photo.ms, 15000, "eine Pause in der Kaufzeit verbraucht nichts");
  time += 1000;
  let state = live(tips);
  assert.deepEqual([state.quiet, state.tip, state.photo], [true, null, { id: shown.id, ms: 15000 }], "kein Tipp mehr, nur das schon gezeigte Bild");
  time += 6000;
  assert.equal(live(tips).photo.ms, 9000);
  time += 9000;
  assert.equal(live(tips).photo, null);

  hold = 0;
  tips = start();
  assert.equal(tips.state().photo, null);
  assert.equal(live(tips).photo, null, "„Gar nicht“ blendet wie bisher sofort aus");
  hold = 30;
  for (const end of [{ state: { health: 0 } }, { round: { bomb: "planted" } }, { round: { phase: "over" } }]) {
    tips = start();
    assert.equal(live(tips).photo.ms, 30000);
    time += 2000;
    assert.equal(live(tips, end).photo, null, JSON.stringify(end));
    assert.equal(live(tips).photo, null, "kommt in der Runde nicht zurück");
  }
  tips = start();
  tips.ingest(frame(1));
  assert.notEqual(tips.state().photo?.id, 1, "neue Runde: altes Bild vorbei");
  tips = start({ grenades: { ...grenades, cards: () => [] } });
  assert.equal(tips.state().photo, null, "ohne Bild nichts zu halten");
  tips = start();
  time += 25_000;
  assert.equal(tips.state().photo, null, "ohne Daten von CS2 endet es");
});

test("Anzeigedauer: nur feste Werte, bleibt gespeichert, kaputte Datei fällt auf den Standard zurück", async () => {
  const dir = await temp();
  let gsi = await createGsiSettings(dir, { defaultEnabled: true });
  assert.equal(gsi.grenadeHold, 15);
  for (const bad of [-1, 7, 600, "10", null, undefined]) await assert.rejects(gsi.setGrenadeHold(bad), /Anzeigedauer/);
  await gsi.setGrenadeHold(0);
  gsi = await createGsiSettings(dir, { defaultEnabled: true });
  assert.equal(gsi.grenadeHold, 0);
  const file = path.join(dir, "gsi.json"), saved = JSON.parse(await readFile(file, "utf8"));
  await writeFile(file, JSON.stringify({ ...saved, grenadeHold: 9999 }));
  assert.equal((await createGsiSettings(dir, { defaultEnabled: true })).grenadeHold, 15);
});

test("Lokale API: Token nötig, Bilder erst nach dem Laden, Üben nur mit Nummern aus dem Paket", async (t) => {
  const dir = await temp();
  const { server, token } = await createCompanion({ dataDir: path.join(dir, "data"), detectTools: async () => ({ cs2: "" }), webFetch: async () => new Response(null, { status: 503 }) });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const local = (url, body) => fetch(base + url, { method: body ? "POST" : "GET", headers: { "x-tecmon-token": token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  assert.equal((await fetch(base + "/api/grenades")).status, 401);
  assert.equal((await fetch(base + "/grenade-packs/dust2-86-aim.webp")).status, 404);
  assert.equal((await fetch(base + "/grenade-packs/..%2Fconfig.json")).status, 401);
  const state = await (await local("/api/grenades")).json();
  assert.deepEqual([state.feature, state.tips, state.grenades.maps.length], [true, true, PACK_MAPS.length]);
  assert.deepEqual([state.hold, state.holds], [15, [0, 5, 10, 15, 20, 30]]);
  assert.equal((await (await local("/api/grenades/hold", { seconds: 20 })).json()).hold, 20);
  assert.equal((await local("/api/grenades/hold", { seconds: 21 })).status, 400);
  assert.equal((await (await local("/api/grenades")).json()).hold, 20);
  assert.equal((await local("/api/grenades/install", { map: "../x" })).status, 400);
  assert.equal((await local("/api/grenades/practice", { map: ANY, side: "t", n: 8 })).status, 400);
  const one = await (await local("/api/grenades/practice", { map: ANY, side: "t", n: GRENADE_PACKS[ANY].t[0].n })).json();
  assert.equal(one.count, 1);
  assert.equal((await (await local("/api/grenades/practice", { map: ANY, side: "ct" })).json()).count, GRENADE_PACKS[ANY].ct.length);
});

/* Regression: In 0.77.0 fielen throw-map.js und lineup-atlas.js aus der Seite, die Wurfkarte war danach unsichtbar. */
test("Die Seite lädt jedes eigene Skript, das der Dienst ausliefert", async () => {
  const [page, server] = await Promise.all([read("../public/index.html"), read("../server.mjs")]);
  const served = [...server.matchAll(/^\s+"(\/[a-z0-9-]+\.js)": \["[a-z0-9-]+\.js", "text\/javascript/gm)].map((m) => m[1]);
  assert.ok(served.includes("/lineup-atlas.js") && served.includes("/grenade-packs.js"));
  for (const file of served) assert.ok(page.includes(`<script src="${file}" defer>`), `${file} fehlt in index.html`);
});

test("WebP-Dekoder: Herkunft und Lizenzen liegen bei, kaputte Bilder melden einen Fehler", async () => {
  const { decodeWebp } = await import("../webp-decoder.mjs");
  await assert.rejects(async () => decodeWebp(Buffer.from("RIFF....WEBPkaputt")), /nicht lesbar/);
  const notices = await read("../windows/THIRD-PARTY-NOTICES.txt");
  for (const text of ["@jsquash/webp", "libwebp", "Apache License", "Google Inc."]) assert.ok(notices.includes(text), text);
});
