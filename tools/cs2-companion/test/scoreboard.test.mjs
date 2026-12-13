import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, readdir } from "node:fs/promises";
import { EventEmitter, once } from "node:events";
import os from "node:os";
import path from "node:path";
import {
  parseScoreboard,
  pickBest,
  readNumber,
  readMoney,
  columnOf,
  parseOcrOutput,
  summary,
  OCR_SCRIPT,
} from "../scoreboard.mjs";
import { createCompanion } from "../server.mjs";

const word = (t, x, y, w = 40, h = 18) => ({ t, x, y, w, h });

/** Nachgebaute Texterkennung eines Scoreboards: Kopfzeile, Gegner, eigene Zeile, HUD-Geld. */
function board({ withMoneyColumn = true, name = "K0ALA" } = {}) {
  const words = [
    word("Name", 200, 100),
    word("K", 800, 100, 14),
    word("D", 880, 100, 14),
    word("A", 960, 100, 14),
    word("Score", 1040, 100, 60),
    ...(withMoneyColumn ? [word("Geld", 1170, 100, 50)] : []),
    word("Gegner", 200, 140, 80),
    word("9", 802, 141, 12),
    word("1", 882, 141, 12),
    word("0", 962, 141, 12),
    word("2.100", 1045, 141, 50),
    ...(withMoneyColumn ? [word("$900", 1170, 141, 50)] : []),
    word(name, 200, 180, 90),
    word("5", 802, 181, 12),
    word("2", 882, 181, 12),
    word("3", 962, 181, 12),
    word("1,250", 1045, 181, 50),
    ...(withMoneyColumn ? [word("$3.400", 1170, 181, 60)] : []),
    word("$4800", 1700, 1000, 70),
  ];
  return { width: 1920, height: 1080, words };
}

test("Scoreboard: Zahlen aus der Texterkennung, typische Verwechslungen", () => {
  assert.equal(readNumber("1.250"), 1250);
  assert.equal(readNumber("1,250"), 1250);
  assert.equal(readNumber("$3400"), 3400);
  assert.equal(readNumber("1O"), 10, "O statt 0");
  assert.equal(readNumber("Name"), null);
  assert.equal(readNumber("12.5"), null, "keine Dezimalzahlen");
});

test("Scoreboard: eigene Zeile über den Namen, Werte je Spalte", () => {
  const parsed = parseScoreboard(board(), "KOALA");
  assert.deepEqual(parsed.values, { kills: 5, deaths: 2, assists: 3, score: 1250, money: 3400 });
  assert.equal(parsed.moneySource, "scoreboard");
  assert.ok(parsed.confidence > 0.5);
  assert.equal(parseScoreboard(board(), "Jemand"), null, "fremder Name → nichts");
  assert.equal(parseScoreboard({ words: [word("KOALA", 10, 10), word("5", 50, 10)] }, "KOALA"), null, "ohne Kopfzeile nichts");
});

test("Scoreboard: ohne Geld-Spalte zählt das Geld aus dem HUD", () => {
  const parsed = parseScoreboard(board({ withMoneyColumn: false }), "KOALA");
  assert.equal(parsed.values.money, 4800);
  assert.equal(parsed.moneySource, "hud");
  assert.equal(summary(parsed.values), "Kills 5 · Tode 2 · Assists 3 · Punkte 1250 · Geld 4800");
});

test("Andere Spiele: kein HUD-Geld und keine RELAY-Zeile, nur die eigene Zeile über den Namen", () => {
  const parsed = parseScoreboard(board({ withMoneyColumn: false }), "KOALA", { hud: false, relay: false });
  assert.equal(parsed.values.money, undefined);
  assert.equal(parsed.moneySource, "");
  assert.equal(parseScoreboard(wardogs({ name: "K#@!%" }), "KOALA", { hud: false, relay: false }), null);
});

test("Andere Spiele: genau passender Name schlägt eine ähnliche Zeile mit mehr Werten", () => {
  // „Koali“ (ähnlich) hat drei lesbare Werte, „Koala“ (genau) nur zwei.
  const words = [
    word("Name", 200, 100), word("K", 800, 100, 14), word("D", 880, 100, 14), word("A", 960, 100, 14),
    word("Koali", 200, 140, 80), word("9", 802, 141, 12), word("1", 882, 141, 12), word("4", 962, 141, 12),
    word("Koala", 200, 180, 80), word("5", 802, 181, 12), word("2", 882, 181, 12),
  ];
  const frame = { width: 1920, height: 1080, words };
  const options = { hud: false, relay: false };
  assert.deepEqual(parseScoreboard(frame, "Koala", options).values, { kills: 5, deaths: 2 });
  // Auch über mehrere Fotos: ein Foto nur mit der ähnlichen Zeile verliert gegen das mit dem genauen Namen.
  const fuzzyOnly = { width: 1920, height: 1080, words: words.slice(0, 8) };
  assert.deepEqual(pickBest([fuzzyOnly, frame], "Koala", options).values, { kills: 5, deaths: 2 });
});

test("Andere Spiele: ein Name, der den eigenen nur enthält, bekommt keinen Vorrang", () => {
  // „KoalaFan“ enthält „KOALA“ (ein Wert), die eigene Zeile ist als „K0ALA“ verlesen (drei Werte).
  const words = [
    word("Name", 200, 100), word("K", 800, 100, 14), word("D", 880, 100, 14), word("A", 960, 100, 14),
    word("KoalaFan", 200, 140, 90), word("9", 802, 141, 12),
    word("K0ALA", 200, 180, 80), word("5", 802, 181, 12), word("2", 882, 181, 12), word("3", 962, 181, 12),
  ];
  const frame = { width: 1920, height: 1080, words };
  const options = { hud: false, relay: false };
  assert.deepEqual(parseScoreboard(frame, "KOALA", options).values, { kills: 5, deaths: 2, assists: 3 });
  assert.equal(pickBest([frame], "KOALA", options).exactName, undefined, "Hilfsfeld wird nicht gespeichert");
});

/**
 * Wardogs-„PUNKTELISTE“ mit den Koordinaten aus echten Screenshots (1920×1080): zweizeilige
 * Kopfzeile, abgeschnittenes „WIEDERBELEBUN…“, „VERDIENTES GELD“ aus zwei Wörtern, „$“ als
 * „8“/„s“ verlesen, Kontostand oben rechts, RELAY-Kennung auch in der eigenen Zeile.
 */
function wardogs({ name = "KOALA", relay = "2EP2-NOY" } = {}) {
  const words = [
    word("PUNKTELISTE", 317, 11, 120), word("|", 1704, 11, 4), word("$6685", 1714, 11, 60), word("|", 1804, 11, 4),
    word("RELAY", 1497, 206, 50), word("96", 1528, 192, 20), word(relay, 1530, 206, 80),
    word('"WIEDERBELEBUN!', 1456, 252, 130),
    word("SPIELER", 761, 266, 70), word("VERDIENTES", 894, 266, 85), word("GELD", 984, 266, 40),
    word("TÖTUNGEN", 1086, 266, 80), word("ASSISTS", 1243, 266, 65), word("TODESFÄLLE", 1354, 266, 90),
    word("a", 325, 330, 10), word("Psychomyco007", 478, 330, 120), word("36ms", 759, 330, 40),
    word("89.501", 889, 330, 55), word("4", 1084, 330, 10), word("1", 1250, 330, 10), word("3", 1367, 330, 10), word("2", 1460, 330, 10),
    word("eos500", 454, 402, 60), word("$8.429", 888, 402, 55),
    word("Colonia", 462, 513, 70), word("$7.321", 890, 513, 55),
    word("[TCMN]", 419, 699, 60), word(name, 494, 699, 60), word("2eP2-Noy", 669, 699, 70), word("45ms", 759, 699, 40),
    word("82.413", 889, 699, 55), word("0", 1084, 699, 10), word("0", 1250, 699, 10), word("1", 1366, 699, 10), word("0", 1460, 699, 10),
    word("Cyborg3000", 421, 925, 90), word("so", 902, 937, 20),
  ];
  return { width: 1920, height: 1080, words };
}

test("Wardogs: deutsche, abgeschnittene und zweizeilige Spaltenköpfe", () => {
  assert.equal(columnOf("TÖTUNGEN"), "kills");
  assert.equal(columnOf("TODESFÄLLE"), "deaths");
  assert.equal(columnOf("WIEDERBELEBUN:"), "revives", "abgeschnitten");
  assert.equal(columnOf("VERDIENTES"), "money");
  assert.equal(columnOf("PUNKTELISTE"), "", "Überschrift ist keine Punkte-Spalte");
  assert.equal(readMoney("82.413"), 2413, "$ als 8 gelesen");
  assert.equal(readMoney("so"), 0, "$0 als so gelesen");
  assert.equal(readMoney("$8.429"), 8429);
  assert.equal(readMoney("s485"), 485);
});

test("Wardogs: eigene Zeile aus echtem Layout, Kontostand oben rechts", () => {
  const parsed = parseScoreboard(wardogs(), "KOALA");
  assert.deepEqual(parsed.values, { money: 2413, kills: 0, assists: 0, deaths: 1, revives: 0, cash: 6685 });
  assert.equal(parsed.moneySource, "scoreboard");
  assert.equal(parsed.confidence, 1);
  assert.equal(summary(parsed.values), "Kills 0 · Tode 1 · Assists 0 · Wiederbelebungen 0 · Geld 2413 · Kontostand 6685");
});

test("Wardogs: Name unlesbar → eigene Zeile über die RELAY-Kennung, nur wenn eindeutig", () => {
  const parsed = parseScoreboard(wardogs({ name: "K#@!%" }), "KOALA");
  assert.equal(parsed.matchedBy, "relay");
  assert.equal(parsed.values.deaths, 1);
  assert.ok(parsed.confidence < 1);
  assert.equal(parseScoreboard(wardogs({ name: "K#@!%", relay: "ZZZZ-999" }), "KOALA"), null, "andere Kennung → nichts raten");
});

test("Scoreboard: aus einer Foto-Serie zählt das Foto mit Scoreboard", () => {
  const empty = { width: 1920, height: 1080, words: [word("$4800", 1700, 1000)] };
  const best = pickBest([empty, board(), empty], "KOALA");
  assert.equal(best.values.kills, 5);
  assert.equal(pickBest([empty, empty], "KOALA"), null);
});

test("Scoreboard: Texterkennung von Windows, Ausgabe robust", () => {
  assert.match(OCR_SCRIPT, /Windows\.Media\.Ocr\.OcrEngine/);
  assert.match(OCR_SCRIPT, /IAsyncOperation`1/);
  assert.match(OCR_SCRIPT, /OutputEncoding = New-Object System\.Text\.UTF8Encoding \$false/, "Umlaute in Spaltenköpfen");
  assert.doesNotMatch(OCR_SCRIPT, /Invoke-WebRequest|Net\.WebClient|Start-Process/, "nichts nachladen, nichts starten");
  const out = parseOcrOutput('Warnung\n{"file":"foto01.png","width":1920,"height":1080,"words":{"t":"K","x":1,"y":2,"w":3,"h":4}}\n{kaputt');
  assert.equal(out.length, 1);
  assert.equal(out[0].words[0].t, "K", "einzelnes Wort ohne Array (ConvertTo-Json)");
});

test("Wardogs-Paket entfernt: alte Auswahl lädt still, keine Wardogs-API, keine scoreboard-v1", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-wardogs-"));
  await writeFile(path.join(dir, "games.json"), JSON.stringify({ installed: { cs2: true, wardogs: true } }));
  const { server, token } = await createCompanion({ dataDir: dir, detectTools: async () => ({ cs2: "" }) });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { "x-tecmon-token": token, "content-type": "application/json" };
  const post = (route, body) => fetch(base + route, { method: "POST", headers, body: JSON.stringify(body) });
  const state = await (await fetch(base + "/api/state", { headers })).json();
  assert.equal(state.games.some((g) => g.id === "wardogs"), false);
  assert.equal(state.games.find((g) => g.id === "cs2").installed, true, "übrige Auswahl bleibt");
  assert.equal("scoreboard" in state, false);
  assert.notEqual((await post("/api/games/install", { id: "wardogs" })).status, 200);
  assert.notEqual((await post("/api/wardogs/settings", { playerName: "KOALA" })).status, 200);
});

test("Andere Spiele: Zahlen in den Spalten zählen nie als genauer Name", () => {
  // Spieler heißt „10“: die Kills „10“ eines Gegners sind kein Name, die eigene Zeile ist als „1O“ verlesen.
  const words = [
    word("Name", 200, 100), word("K", 800, 100, 14), word("D", 880, 100, 14), word("A", 960, 100, 14),
    word("Gegner", 200, 140, 90), word("10", 802, 141, 20),
    word("1O", 200, 180, 40), word("5", 802, 181, 12), word("2", 882, 181, 12), word("3", 962, 181, 12),
  ];
  const frame = { width: 1920, height: 1080, words };
  const options = { hud: false, relay: false };
  const parsed = parseScoreboard(frame, "10", options);
  assert.deepEqual(parsed.values, { kills: 5, deaths: 2, assists: 3 });
  assert.equal(parsed.exactName, undefined);
});
