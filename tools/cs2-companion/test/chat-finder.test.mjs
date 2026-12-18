import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { EventEmitter } from "node:events";
import os from "node:os";
import path from "node:path";
import { createScreenChat, findChatRegion, parseFindOutput, FIND_WORKER, compactScript, SCREEN_CHAT_NOTICE_VERSION } from "../screen-chat.mjs";
import { powershellArgs } from "../powershell.mjs";

/* Chat-Finder (Nutzerwunsch 18.12.2026: „erkennt, was ein Chat ist, und überdeckt ihn“). */

const W = 1920, H = 1080;
/** Zeilen wie sie die Texterkennung liefert: Text und Rechteck in Bildschirmpixeln. */
const at = (t, x, y, w = 260, h = 16) => ({ t, x, y, w, h });
const hud = [
  at("100", 60, 1020, 60, 30), at("Ammo 30 / 90", 1700, 1020, 160, 26), at("1:42", 930, 12, 60, 24),
  at("CONTINUE", 880, 520, 160, 22), at("Press F to interact", 860, 640, 220, 18),
  at("Ranked · Match 3", 1650, 20, 230, 18),
];

test("Chat-Finder: findet linksbündigen Block mit „Name: Text“ zwischen HUD-Texten", () => {
  const chat = [
    at("[All] Mara: hola a todos", 24, 700, 240),
    at("[Team] Kenji: rush b", 24, 722, 170),
    at("Ole: wer hat die Karte", 24, 744, 210),
    at("Ana: buenas", 26, 766, 120),
  ];
  const found = findChatRegion({ width: W, height: H, lines: [...hud, ...chat] });
  assert.ok(found, "Chat gefunden");
  assert.equal(found.lines, 4);
  const { x, y, w, h } = found.region;
  // Bereich umfasst alle Chatzeilen …
  assert.ok(x <= (24 / W) * 10000 && y <= (700 / H) * 10000, `oben links ${x}/${y}`);
  assert.ok(x + w >= (264 / W) * 10000 && y + h >= (782 / H) * 10000, `unten rechts ${x + w}/${y + h}`);
  // … mit Platz nach oben für ältere Zeilen, aber ohne HUD unten links (Leben 100 bei y 1020).
  assert.ok(y < (690 / H) * 10000, "Platz für den Verlauf");
  assert.ok(y + h < (1020 / H) * 10000, "Lebensanzeige nicht im Bereich");
  assert.ok(w >= 0.2 * 10000 - 1, "Platz für längere Nachrichten");
});

test("Chat-Finder: erkennt den Chat auch rechts unten und mit Uhrzeiten", () => {
  const chat = [
    at("12:04 Falke: good game", 1500, 820, 220),
    at("12:05 Nova: rematch?", 1500, 842, 200),
    at("12:05 Falke: sure", 1501, 864, 160),
  ];
  const found = findChatRegion({ width: W, height: H, lines: [...hud, ...chat] });
  assert.ok(found);
  // Am rechten Rand wächst der Bereich nach links, bleibt aber auf der rechten Hälfte und enthält alle Zeilen.
  assert.ok(found.region.x >= 5000 && found.region.x <= (1500 / W) * 10000 && found.region.x + found.region.w <= 10000);
  assert.ok(found.region.x + found.region.w >= (1720 / W) * 10000);
});

test("Chat-Finder: ohne eindeutigen Chat kein Vorschlag", () => {
  assert.equal(findChatRegion({ width: W, height: H, lines: hud }), null);
  // Einzelne Zeile mit Doppelpunkt (etwa „Ziel: Punkt A“) reicht nicht.
  assert.equal(findChatRegion({ width: W, height: H, lines: [...hud, at("Ziel: Punkt A", 40, 300, 150)] }), null);
  // Menü in der Bildmitte mit Doppelpunkten ist kein Chat, solange daneben ein echter Chat steht.
  const menu = [at("Grafik: Hoch", 860, 400, 200), at("Ton: An", 860, 422, 120), at("Maus: 1.2", 860, 444, 140)];
  const chat = [at("Mara: komm her", 24, 700, 160), at("Ole: bin da", 24, 722, 120), at("Mara: gut", 24, 744, 100)];
  const found = findChatRegion({ width: W, height: H, lines: [...menu, ...chat] });
  assert.ok(found && found.region.x < 1000, "der Chat links schlägt das Menü in der Mitte");
  assert.equal(findChatRegion(null), null);
  assert.equal(findChatRegion({ width: 0, height: 0, lines: [] }), null);
});

test("Chat-Finder: Ergebnis bleibt ein gültiger Bereich am Bildrand", () => {
  const chat = [at("A: x y", 0, 0, 60, 14), at("B: z w", 0, 16, 60, 14), at("C: hallo du", 0, 32, 90, 14)];
  const found = findChatRegion({ width: W, height: H, lines: chat });
  assert.ok(found);
  const r = found.region;
  assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 10000 && r.y + r.h <= 10000 && r.w >= 200 && r.h >= 150);
});

test("Chat-Finder: Helfer nur lesen, Bild nur im Arbeitsspeicher, nur Zeilen mit Lage", () => {
  assert.match(FIND_WORKER, /\$env:TECMON_CHAT_FIND/);
  assert.match(FIND_WORKER, /CopyFromScreen/);
  assert.match(FIND_WORKER, /if \(\$app -ne \[string\]\$cfg\.app\)/, "nur fotografieren, wenn das gesuchte Spiel vorn liegt");
  assert.match(FIND_WORKER, /"TecMon Chatbereich"/, "eigene Fenster werden geschwärzt");
  assert.doesNotMatch(FIND_WORKER, /SendInput|keybd_event|GetAsyncKeyState|SetWindowsHook|ReadProcessMemory|OpenProcess/);
  for (const save of FIND_WORKER.match(/\.Save\([^,)]*/g)) assert.match(save, /\.Save\(\$png$/, "Speichern nur im MemoryStream");
  assert.doesNotMatch(FIND_WORKER, /Out-File|Set-Content|WriteAllBytes|while \(\$true\)/);
  assert.ok(powershellArgs(compactScript(FIND_WORKER)).join(" ").length < 28000);
  const out = parseFindOutput('noise\n{"front":"x","width":1920,"height":1080,"lines":[{"t":"Ana: hola","x":1,"y":2,"w":30,"h":10},{"t":"","x":0,"y":0,"w":1,"h":1}]}');
  assert.deepEqual(out, { width: 1920, height: 1080, lines: [{ t: "Ana: hola", x: 1, y: 2, w: 30, h: 10 }] });
  assert.deepEqual(parseFindOutput('{"error":"front","front":"explorer"}'), { error: "front" });
  assert.deepEqual(parseFindOutput("kaputt"), { error: "capture" });
});

function fakeSpawn(calls, reply) {
  return (exe, args, options) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr = new EventEmitter();
    child.kill = () => { child.emit("close", 0); };
    calls.push({ exe, args, options, child });
    if (options?.env?.TECMON_CHAT_FIND && reply) setImmediate(() => { child.stdout.emit("data", reply); child.emit("close", 0); });
    return child;
  };
}

test("Chat-Finder: Ablauf im Dienst, Vorschlag ohne Chattext, Speichern schaltet Überdecken ein", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "chat-finder-"));
  const calls = [];
  const lines = [at("Mara: hola", 24, 700, 120), at("Ole: hi", 24, 722, 80), at("Mara: que tal", 24, 744, 140)];
  const reply = JSON.stringify({ front: "game", width: W, height: H, lines }) + "\n";
  try {
    const screen = await createScreenChat({ dir, powershell: "powershell.exe", spawnProcess: fakeSpawn(calls, reply), platform: "win32" });
    await assert.rejects(screen.findChat({ app: "game" }), /einschalten/);
    assert.throws(() => screen.requestPick({ find: true }), /einschalten/);
    await screen.setSettings({ enabled: true, accept: SCREEN_CHAT_NOTICE_VERSION });
    screen.requestPick({ find: true, cover: true });
    assert.equal(screen.state().pickFind, true);
    assert.equal(screen.state().pickCover, true);
    screen.requestPick();
    assert.equal(screen.state().pickFind, false, "normales Markieren sucht nicht");
    const found = await screen.findChat({ app: "Game.exe" });
    assert.equal(found.found, true);
    assert.equal(found.lines, 3);
    assert.ok(!JSON.stringify(found).includes("hola"), "keine Chattexte in der Antwort");
    assert.equal(JSON.parse(calls.find((c) => c.options.env.TECMON_CHAT_FIND).options.env.TECMON_CHAT_FIND).app, "game");
    assert.equal(screen.state().cover, false);
    await screen.setRegion({ app: "game", region: found.region, cover: true });
    assert.equal(screen.state().cover, true);
    assert.equal(JSON.parse(await readFile(path.join(dir, "screen-chat.json"), "utf8")).cover, true);
    // Busy: keine Suche während einer Aufnahme.
    const busyScreen = await createScreenChat({ dir, powershell: "powershell.exe", spawnProcess: fakeSpawn([], reply), platform: "win32", busy: () => true });
    await assert.rejects(busyScreen.findChat({ app: "game" }), /Aufnahme/);
    screen.close(); busyScreen.close();
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("Chat-Finder: anderes Programm vorn = Fehlermeldung, nichts gefunden = found false", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "chat-finder-"));
  try {
    const front = await createScreenChat({ dir, powershell: "p", spawnProcess: fakeSpawn([], '{"error":"front"}\n'), platform: "win32" });
    await front.setSettings({ enabled: true, accept: SCREEN_CHAT_NOTICE_VERSION });
    await assert.rejects(front.findChat({ app: "game" }), /nicht mehr vorn/);
    const none = await createScreenChat({ dir, powershell: "p", spawnProcess: fakeSpawn([], JSON.stringify({ width: W, height: H, lines: hud }) + "\n"), platform: "win32" });
    assert.deepEqual(await none.findChat({ app: "game" }), { found: false, read: hud.length });
    front.close(); none.close();
  } finally { await rm(dir, { recursive: true, force: true }); }
});
