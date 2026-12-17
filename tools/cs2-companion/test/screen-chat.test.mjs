import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { EventEmitter } from "node:events";
import os from "node:os";
import path from "node:path";
import {
  createScreenChat,
  isBlockedName,
  moderate,
  cleanWords,
  createLineTracker,
  parseScreenLine,
  screenMessages,
  cleanRules,
  cleanNames,
  nameMark,
  DEFAULT_RULES,
  MAX_RULES,
  parseWorkerLine,
  gameInks,
  compactScript,
  cleanApp,
  cleanRegion,
  cleanOcrLang,
  OCR_WORKER,
  SCREEN_CHAT_NOTICE_VERSION,
  MAX_PROFILES,
} from "../screen-chat.mjs";
import { powershellArgs } from "../powershell.mjs";
import { createChatTranslator } from "../chat-translate.mjs";

test("Chatzeilen anderer Spiele: Kanal, Name, Text und Umbrüche", () => {
  assert.deepEqual(parseScreenLine("[Team] Kowalski: idziemy na B"), { channel: "team", name: "Kowalski", text: "idziemy na B", named: true });
  assert.deepEqual(parseScreenLine("(All) Juan: vamos amigos"), { channel: "all", name: "Juan", text: "vamos amigos", named: true });
  assert.equal(parseScreenLine("12:04 Ana: hola").name, "Ana");
  // „]“ als l, I, 1 oder | verlesen: nur nach bekannten Kanalwörtern als Kanal werten.
  assert.deepEqual(parseScreenLine("[Teaml Falke: idziemy na B"), { channel: "team", name: "Falke", text: "idziemy na B", named: true });
  assert.equal(parseScreenLine("[All| Juan: vamos").channel, "all");
  assert.equal(parseScreenLine("[Hotel Juan: vamos").channel, "", "unbekanntes Wort bleibt ohne Kanal");
  assert.equal(parseScreenLine("https://example.com/x").named, false);
  assert.equal(parseScreenLine("  ...  "), null);
  const msgs = screenMessages(["Ivan: давай быстрее", "на точку Б", "Pierre: merci"]);
  assert.deepEqual(msgs.map((m) => m.text), ["давай быстрее на точку Б", "merci"]);
});

test("CS2-Spielmeldungen, Funk und Granatenrufe sind kein Chat (Nutzer-PC 13.12.2026, echte OCR-Zeilen)", () => {
  const cs2 = { cs2: true };
  for (const line of ["+$2400 team income for lasing", "+$32SO team incame far eliminating the enemy", "+$300 far neutralizing an enemy",
    "-$300 team kill penalty", "$3050 1 Equipment 1 Kevlar Ves", "P1 just saved you by killing P2", "P1Ljust saved you by killing P2",
    "P1 attacked a teammate", "Smoke!", "PLANTINGI", "Decay!", "I drapped the bam", "[Tl • P1@Outside Long : Flashbang!",
    "[Tl • A : PLANTING!", "[Tl • Falke@Outside Long : Flashb", "+2400 $ Teameinnahmen für die Niederlage"])
    assert.equal(parseScreenLine(line, undefined, cs2)?.notice, true, line);
  // Getippter Chat mit denselben Wörtern bleibt Chat, auch in CS2.
  for (const [line, text] of [["[ALL] Mara: smoke at B please", "smoke at B please"], ["[T] Falke @Outside Long: wait for me", "wait for me"],
    ["[T] Mara@Mid: smoke", "smoke"], ["[T] Mara@Mid: cover me", "cover me"], ["[T] Mara@Mid: negative", "negative"],
    ["[ALL] Mara: i attacked a teammate sorry", "i attacked a teammate sorry"], ["[T] Mara: team income is low save", "team income is low save"]])
    assert.equal(parseScreenLine(line, undefined, cs2)?.text, text, line);
  assert.equal(parseScreenLine("[Tl • Falke@Mid : go b", undefined, cs2).channel !== undefined, true);
  assert.equal(parseScreenLine("[T] Mara: go B +$3250 team income for winning", undefined, cs2).text, "go B");
  // Review 13.12.2026: Namen in Klammern bleiben, ein getippter Betrag bleibt, Kaufwörter im Umbruch bleiben Chat.
  assert.equal(parseScreenLine("[Tim]: hello", undefined, cs2).name, "Tim");
  assert.equal(parseScreenLine("[Tl • Falke: hello", undefined, cs2).name, "Falke");
  assert.equal(parseScreenLine("[T] Mara: we get +$2400 next round if we lose", undefined, cs2).text, "we get +$2400 next round if we lose");
  assert.deepEqual(screenMessages(["[T] Mara: I need better", "equipment for next round"], undefined, cs2).map((m) => m.text), ["I need better equipment for next round"]);
  assert.deepEqual(screenMessages(["[T] Mara: we get", "+$2400 next round if we lose", "+$2400 team income for losing"], undefined, cs2)
    .map((m) => m.text), ["we get +$2400 next round if we lose"]);
  assert.deepEqual(screenMessages(["+$2400 next round if we lose", "[T] Mara: ok"], undefined, cs2).map((m) => m.text), ["ok"]);
  /* Umgebrochene Meldung über mehrere Zeilen wird als Ganzes geprüft und verworfen. */
  assert.deepEqual(screenMessages(["[T] Mara: go B", "+$300 far neutralizing an", "enemy"], undefined, cs2).map((m) => m.text), ["go B"]);
  assert.deepEqual(screenMessages(["[T] Mara: we get", "+$2400 next round if", "we lose"], undefined, cs2).map((m) => m.text),
    ["we get +$2400 next round if we lose"]);
  assert.deepEqual(screenMessages(["[T] Mara: go B", "Uther just saved you by", "killing Falke"], undefined, cs2).map((m) => m.text), ["go B"]);
  assert.deepEqual(screenMessages(["[T] Mara: wait for me at the", "bridge please", "Uther just saved you by", "killing Falke"], undefined, cs2).map((m) => m.text), ["wait for me at the bridge please"]);
  assert.deepEqual(screenMessages(["[T] Mara: wait for me at the", "bridge please", "and then rotate"], undefined, cs2).map((m) => m.text), ["wait for me at the bridge please and then rotate"]);
  assert.deepEqual(screenMessages(["[T] Mara: go B", "and then", "rotate A"], undefined, cs2).map((m) => m.text), ["go B and then rotate A"]);
  assert.deepEqual(screenMessages(["[T] Mara: go", "-$300 for killing a teammate"], undefined, cs2).map((m) => m.text), ["go"]);
  for (const line of ["[T] Mara: go B -$300 team kill penalty", "[T] Mara: go B +2400 $ Teameinnahmen für die Niederlage"])
    assert.equal(parseScreenLine(line, undefined, cs2).text, "go B", line);
  // Meldungen werden nie an die Nachricht davor gehängt; echte Umbrüche schon, auch mit Rufwörtern oder Beträgen.
  const msgs = screenMessages(["[T] Falke: push B now", "+$2400 team income for losing", "[ALL] Mara: nice shot",
    "Falke attacked a teammate", "[ALL] Juan: wait for me at the", "bridge please", "[T] Mara: stop running around and", "follow me",
    "we go B", "[T] Ivan: i have only", "$300 left"], undefined, cs2);
  assert.deepEqual(msgs.map((m) => `${m.name}: ${m.text}`), ["Falke: push B now", "Mara: nice shot", "Juan: wait for me at the bridge please",
    "Mara: stop running around and follow me we go B", "Ivan: i have only $300 left"]);
  // Zeilen ohne Namen vor der ersten Nachricht sind in einem Chat mit Namen Reste oder Meldungen.
  assert.deepEqual(screenMessages(["for losing the round", "Ivan: go"]).map((m) => m.text), ["go"]);
  // Chats ganz ohne Namen werden weiter gelesen.
  assert.deepEqual(screenMessages(["hello there friends"]).map((m) => m.text), ["hello there friends"]);
  // Andere Spiele: kein CS2-Filter („$50“ ist dort ein Preis, „left the game“ normaler Chat).
  assert.deepEqual(screenMessages(["[Guild] Mara: the price is", "$50 for the sword", "[Guild] Mara: he has left the game already", "Smoke!"])
    .map((m) => m.text), ["the price is $50 for the sword", "he has left the game already Smoke!"]);
});

test("Nur neue, zweimal gelesene Zeilen gelten als neu; OCR-Schwankungen zählen nicht doppelt", () => {
  let t = 0;
  const tracker = createLineTracker({ now: () => t });
  const a = { channel: "", name: "Juan", text: "vamos al punto B" };
  assert.deepEqual(tracker.take([a]), []);
  assert.deepEqual(tracker.take([a]), [a]);
  t += 1000;
  assert.deepEqual(tracker.take([{ ...a, text: "vamos aI punto B" }]), []);
  const b = { channel: "", name: "Ana", text: "gracias" };
  assert.deepEqual(tracker.take([a, b]), []);
  assert.deepEqual(tracker.take([a, b]), [b]);
});

test("Fast gleiche neue Nachricht später geht nicht verloren, Programmwechsel behält Bekanntes", () => {
  let t = 0;
  const tracker = createLineTracker({ now: () => t });
  const a = { channel: "", name: "Juan", text: "go b now" };
  tracker.take([a]);
  assert.deepEqual(tracker.take([a]), [a]);
  t += 1000; tracker.take([]); tracker.take([]); // Zeile ist weggescrollt
  const later = { ...a, text: "go a now" };
  tracker.take([later]);
  assert.deepEqual(tracker.take([later]), [later]);
  tracker.restart();
  tracker.take([a, later]);
  assert.deepEqual(tracker.take([a, later]), []);
});

test("Eingaben werden streng geprüft", () => {
  assert.equal(cleanApp("Valorant-Win64-Shipping.exe"), "valorant-win64-shipping");
  assert.equal(cleanApp("..\\evil"), "");
  assert.equal(cleanApp("a;b"), "");
  assert.deepEqual(cleanRegion({ x: 100, y: 6000, w: 3000, h: 2500 }), { x: 100, y: 6000, w: 3000, h: 2500 });
  assert.equal(cleanRegion({ x: 9000, y: 0, w: 3000, h: 2500 }), null);
  assert.equal(cleanRegion({ x: 0, y: 0, w: 10, h: 10 }), null);
  assert.equal(cleanOcrLang("de-DE"), "de-DE");
  assert.equal(cleanOcrLang("de'; rm"), "");
});

test("Helfer liest nur den Bereich im Speicher und schreibt keine Dateien", () => {
  assert.match(OCR_WORKER, /CopyFromScreen/);
  // Eigene Übersetzungsfenster werden vor der Texterkennung geschwärzt (Echo mit großer Schrift, 13.12.2026).
  assert.match(OCR_WORKER, /OwnOverlays\(\)/);
  assert.match(OCR_WORKER, /"TecMon Chat"/);
  assert.match(OCR_WORKER, /GetWindowDisplayAffinity\(w, out affinity\) && affinity == 0x11\) return true/, "verdeckendes Overlay fehlt im Foto und wird nicht geschwärzt");
  assert.match(OCR_WORKER, /PickerOpen\(\)\) \{ continue \}/);
  assert.match(OCR_WORKER, /FillRectangle\(\[System\.Drawing\.Brushes\]::Black/);
  assert.match(OCR_WORKER, /MemoryStream/);
  assert.match(OCR_WORKER, /\$env:TECMON_SCREEN_CHAT/);
  assert.doesNotMatch(OCR_WORKER, /SendInput|keybd_event|GetAsyncKeyState|SetWindowsHook|ReadProcessMemory|OpenProcess/);
  for (const save of OCR_WORKER.match(/\.Save\([^,)]*/g)) assert.match(save, /\.Save\(\$(memory|png)$/, "Speichern nur in MemoryStreams");
  assert.doesNotMatch(OCR_WORKER, /Out-File|Set-Content|WriteAllBytes/);
  const parsed = parseWorkerLine('{"front":"valorant-win64-shipping","active":true,"lines":["Ana: hola"]}');
  assert.equal(parsed.front, "valorant-win64-shipping");
  assert.deepEqual(parsed.lines, ["Ana: hola"]);
  assert.equal(parseWorkerLine("kein json"), null);
});

test("Farben aus dem Spielchat: nur Hex je Zeile, Zuordnung über Name und Textanfang", () => {
  const parsed = parseWorkerLine('{"front":"x","active":true,"lines":["[Team] Ana: hola amigos","Ben: hi"],"inks":[["#FF0000","#00ff00"],["rot","javascript:"]]}');
  assert.deepEqual(parsed.inks, [["#ff0000", "#00ff00"], ["", ""]]);
  assert.deepEqual(gameInks({ name: "Ana", text: "hola amigos" }, parsed.lines, parsed.inks), ["#ff0000", "#00ff00"]);
  assert.deepEqual(gameInks({ name: "Ben", text: "hi" }, parsed.lines, parsed.inks), ["", ""]);
  assert.deepEqual(gameInks({ name: "Cleo", text: "x" }, parsed.lines, parsed.inks), ["", ""]);
  assert.deepEqual(gameInks({ name: "Ana", text: "hola" }, parsed.lines, []), ["", ""]);
  // Genau die Quellzeile: „Ann“ nicht in „Anna“, zwei Nachrichten desselben Spielers getrennt, Uhrzeit davor egal.
  const lines = ["Anna: hola amigos", "Ann: hola equipo", "[12:04] Ann: gg wp", "Ann@B Site: rush b"];
  const inks = [["#111111", "#121212"], ["#222222", "#232323"], ["#333333", "#343434"], ["#444444", "#454545"]];
  assert.deepEqual(gameInks({ name: "Ann", text: "hola equipo" }, lines, inks), ["#222222", "#232323"]);
  assert.deepEqual(gameInks({ name: "Anna", text: "hola amigos" }, lines, inks), ["#111111", "#121212"]);
  assert.deepEqual(gameInks({ name: "Ann", text: "gg wp" }, lines, inks), ["#333333", "#343434"]);
  assert.deepEqual(gameInks({ name: "Ann", text: "rush b" }, lines, inks), ["#444444", "#454545"]);
  assert.deepEqual(gameInks({ name: "Ann", text: "ganz anders" }, lines, inks), ["", ""]);
  assert.match(OCR_WORKER, /Uhrzeit wie 12:04 ist kein Namenstrenner/);
  // Farbwerte nur aus dem Foto im Arbeitsspeicher, nur als Zahl.
  assert.match(OCR_WORKER, /TecMonInk/);
  assert.deepEqual(parseWorkerLine('{"front":"x","active":true,"lines":["a"]}').inks, []);
  // Befehlszeile bleibt unter der Windows-Grenze (32.767 Zeichen samt Programmpfad), Here-Strings bleiben gültig.
  const args = powershellArgs(compactScript(OCR_WORKER)).join(" ");
  assert.ok(args.length < 28000, `Befehlszeile zu lang: ${args.length}`);
  assert.match(compactScript(OCR_WORKER), /\n'@\n/);
  assert.doesNotMatch(compactScript(OCR_WORKER), /^#/m);
});

function fakeSpawn(calls) {
  return (exe, args, options) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr = new EventEmitter();
    child.kill = () => { child.killed = true; child.emit("close", 0); };
    calls.push({ exe, args, options, child });
    return child;
  };
}

test("Übersetzer für alle Spiele: 40 Spiele bleiben erhalten, Helfer bekommt alle eingeschalteten", async () => {
  // Nutzerwunsch 17.12.2026: „wenn man 40 Spiele durch hat“. Vorher war bei 16 Schluss.
  assert.ok(MAX_PROFILES >= 40);
  const dir = await mkdtemp(path.join(os.tmpdir(), "screen-chat-"));
  const calls = [];
  try {
    const screen = await createScreenChat({ dir, onChat: () => {}, powershell: "powershell.exe", spawnProcess: fakeSpawn(calls), platform: "win32" });
    await screen.setSettings({ enabled: true, accept: SCREEN_CHAT_NOTICE_VERSION });
    for (let i = 0; i < 40; i++) await screen.setRegion({ app: `spiel-nummer-${i}-win64-shipping`, label: `Spiel mit langem Namen ${i}`, region: { x: 100, y: 6000, w: 3000, h: 2500 } });
    assert.equal(screen.state().profiles.length, 40);
    const reloaded = await createScreenChat({ dir, onChat: () => {}, powershell: "powershell.exe", spawnProcess: fakeSpawn([]), platform: "win32" });
    assert.equal(reloaded.state().profiles.length, 40, "nach Neustart alle 40");
    const config = calls.at(-1).options.env.TECMON_SCREEN_CHAT;
    assert.equal(JSON.parse(config).profiles.length, 40);
    assert.ok(config.length < 16000, `Konfiguration für den Helfer bleibt klein (${config.length} Zeichen)`);
    screen.stop?.(); reloaded.stop?.();
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("Übersetzer für alle Spiele: Hinweis, Bereich, Helfer und neue Zeilen", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "screen-chat-"));
  const calls = [], chats = [];
  try {
    const screen = await createScreenChat({ dir, onChat: (c) => chats.push(c), powershell: "powershell.exe", spawnProcess: fakeSpawn(calls), platform: "win32" });
    await assert.rejects(screen.setSettings({ enabled: true }), /Hinweis/);
    await screen.setSettings({ enabled: true, accept: SCREEN_CHAT_NOTICE_VERSION });
    assert.equal(calls.length, 0, "ohne Bereich läuft kein Helfer");
    await assert.rejects(screen.setRegion({ app: "explorer", region: { x: 0, y: 0, w: 3000, h: 3000 } }), /Spiel/);
    const profile = await screen.setRegion({ app: "valorant-win64-shipping", label: "Valorant", region: { x: 100, y: 6000, w: 3000, h: 2500 } });
    assert.equal(profile.app, "valorant-win64-shipping");
    assert.equal(calls.length, 1);
    const config = JSON.parse(calls[0].options.env.TECMON_SCREEN_CHAT);
    assert.deepEqual(config.profiles.map((p) => p.app), ["valorant-win64-shipping"]);
    assert.ok(!calls[0].args.some((a) => a.endsWith(".ps1")), "keine Skriptdatei");
    const line = '{"front":"valorant-win64-shipping","active":true,"lines":["[Team] Ivan: давай быстрее"]}\n';
    calls[0].child.stdout.emit("data", line);
    calls[0].child.stdout.emit("data", line);
    assert.deepEqual(chats, [{ channel: "team", name: "Ivan", sender: "Ivan", text: "давай быстрее", game: "Valorant", app: "valorant-win64-shipping", visible: ["[Team] Ivan: давай быстрее"], tag: "Team", ink: "#6eaaeb", keep: false, keepWords: [], maskWords: [], mark: "", lineColor: "", sound: false }]);
    assert.equal(screen.state().reading, true);
    assert.deepEqual(screen.apps(), ["valorant-win64-shipping"]);
    const saved = JSON.parse(await readFile(path.join(dir, "screen-chat.json"), "utf8"));
    assert.equal(saved.profiles[0].label, "Valorant");
    assert.deepEqual(screen.state().seen.lines, ["[Team] Ivan: давай быстрее"], "erkannter Text nur zur Anzeige");
    assert.ok(!JSON.stringify(saved).includes("Ivan"), "Chattext nie in der Datei");
    // Name ändern bleibt beim erneuten Markieren erhalten; ausgeschaltete Spiele liest der Helfer nicht.
    await screen.setSettings({ profile: { app: "valorant-win64-shipping", label: "Valo" } });
    await screen.setRegion({ app: "valorant-win64-shipping", label: "VALORANT  ", region: { x: 200, y: 6000, w: 3000, h: 2500 } });
    assert.equal(screen.profiles()[0].label, "Valo");
    await screen.setSettings({ profile: { app: "valorant-win64-shipping", on: false } });
    assert.deepEqual(screen.apps(), []);
    assert.equal(screen.state().running, false, "ohne eingeschaltetes Spiel kein Helfer");
    await screen.setSettings({ profile: { app: "valorant-win64-shipping", on: true } });
    // Chat verdecken: standardmäßig aus, dann nur Programm und Bereich der eingeschalteten Spiele.
    assert.equal(screen.state().cover, false);
    assert.deepEqual(screen.covers(), []);
    await screen.setSettings({ cover: true });
    assert.deepEqual(screen.covers(), [{ app: "valorant-win64-shipping", x: 200, y: 6000, w: 3000, h: 2500, o: 100 }]);
    assert.equal(JSON.parse(await readFile(path.join(dir, "screen-chat.json"), "utf8")).cover, true);
    // Deckkraft einstellbar, nur 40–100 %.
    await screen.setSettings({ coverOpacity: 70 });
    assert.equal(screen.covers()[0].o, 70);
    await screen.setSettings({ coverOpacity: 5 });
    assert.equal(screen.state().coverOpacity, 40);
    await screen.setSettings({ coverOpacity: "x" });
    assert.equal(screen.state().coverOpacity, 100);
    assert.equal(JSON.parse(await readFile(path.join(dir, "screen-chat.json"), "utf8")).coverOpacity, 100);
    await screen.setSettings({ enabled: false });
    assert.deepEqual(screen.covers(), [], "aus = nichts verdecken");
    assert.equal(calls.at(-1).child.killed, true);
    screen.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Gelesene Zeilen landen im vorhandenen Übersetzer, auch wenn der CS2-Chat aus ist", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "screen-chat-tr-"));
  try {
    const chat = await createChatTranslator({ dir, cacheDir: dir, loadEngine: async () => ({}) });
    const message = chat.addChat({ name: "Juan", text: "hola amigos, vamos", game: "Valorant" });
    assert.equal(message.source, "screen");
    assert.equal(message.channel, "screen");
    assert.equal(chat.messages()[0].name, "Juan");
    // CS2-Chat ausschalten oder CS2-Paket entfernen löscht nur CS2-Zeilen, nicht den Chat anderer Spiele.
    await chat.setSettings({ enabled: false });
    assert.equal(chat.messages()[0]?.name, "Juan");
    await chat.reset();
    assert.equal(chat.messages()[0]?.name, "Juan");
    await chat.setLanguage("en");
    assert.equal(chat.state().language, "en");
    await assert.rejects(chat.setLanguage("xx"), /Unbekannte/);
    chat.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("OCR-Helfer: UTF-8-Ausgabe und zweite Lesung bei ruhigem Bild", () => {
  assert.match(OCR_WORKER, /\[Console\]::OutputEncoding = New-Object System\.Text\.UTF8Encoding \$false/);
  // Unverändertes Bild: letztes Ergebnis genau einmal wiederholen, weil der Tracker zwei Lesungen verlangt.
  assert.match(OCR_WORKER, /if \(\$hash -eq \$lastHash\) \{ if \(\$repeat\) \{ \[Console\]::Out\.WriteLine\(\$repeat\); \$repeat = '' \}; continue \}/);
  assert.match(OCR_WORKER, /\$lastApp = \$app; \$lastHash = ''; \$repeat = '';/);
});

test("Chatregeln: Kanäle verschiedener Spiele (Nutzerwunsch 13.12.2026)", () => {
  const cases = [
    ["Gruppe: Mara: komm her", "group", "Mara", "komm her"],
    ["[1. General] [Thrall]: hi there", "all", "Thrall", "hi there"],
    ["[Party] [Mara]: los", "group", "Mara", "los"],
    ["[2] [Trade] Thrall: wts sword", "trade", "Thrall", "wts sword"],
    ["[12:45] [Team] Max: go", "team", "Max", "go"],
    ["Spieler [Alle]: gg", "all", "Spieler", "gg"],
    ["Kim whispers: hey du", "whisper", "Kim", "hey du"],
    ["To Kim: bin da", "whisper", "→ Kim", "bin da"],
    ["Von Kim: hallo", "whisper", "Kim", "hallo"],
    ["[Raid] Bob: pull", "raid", "Bob", "pull"],
    ["[Whisper] Ann: psst", "whisper", "Ann", "psst"],
    ["[Crew] Joe: yo", "guild", "Joe", "yo"],
    ["[Local] Zed: hi", "local", "Zed", "hi"],
    ["[Guild] Abe: x1", "guild", "Abe", "x1"],
    ["[Gilde] Bea: moin", "guild", "Bea", "moin"],
    ["[Party] Kai: ready", "group", "Kai", "ready"],
    ["[Teaml Falke: rush b", "team", "Falke", "rush b"],
    ["[Team] Falke: hi", "team", "Falke", "hi"],
    ["(Team) Falke: hi", "team", "Falke", "hi"],
    ["<Alle> Falke: gg", "all", "Falke", "gg"],
    ["Falke: hallo", "", "Falke", "hallo"],
    ["12:04 Name: test", "", "Name", "test"],
    ["[Xyz] Max: hm", "", "Max", "hm"],
    ["Von mir aus: klar", "", "Von mir aus", "klar"],
    ["To be honest: nope", "", "To be honest", "nope"],
  ];
  for (const [line, channel, name, text] of cases) {
    const got = parseScreenLine(line);
    assert.deepEqual([got.channel, got.name, got.text], [channel, name, text], line);
  }
  // Eigene Regel: „Clan“ als eigener Kanal, vor der Standardliste; abgeschaltete Regeln greifen nicht.
  const rules = cleanRules([{ label: "Clan", words: ["clan"], color: "#FF0000" }, ...DEFAULT_RULES]);
  assert.equal(rules[0].color, "#ff0000");
  assert.equal(parseScreenLine("[Clan] Rex: hi", rules).channel, rules[0].id);
  assert.equal(parseScreenLine("[Gruppe] Rex: hi", cleanRules(DEFAULT_RULES.map((r) => ({ ...r, on: r.id !== "group" })))).channel, "");
});

test("Chatregeln: Grenzen, eigene Namen und Erwähnung", () => {
  assert.equal(cleanRules(Array.from({ length: 30 }, (_, i) => ({ label: `R${i}`, words: ["x" + i] }))).length, MAX_RULES);
  assert.deepEqual(cleanRules([{ label: "", words: ["a"] }, { label: "A", words: [] }, { label: "B", words: "b, [c], d:" , color: "rot", mode: "boom" }]),
    [{ id: "r3", label: "B", words: ["b", "c", "d"], color: "", mode: "show", on: true }]);
  assert.deepEqual(cleanNames("Falke, falke ,  , Falke"), ["Falke", "falke"]);
  assert.equal(nameMark({ name: "Falke", text: "hi" }, ["falke"]), "own");
  assert.equal(nameMark({ name: "Max", text: "falke komm" }, ["Falke"]), "mention");
  assert.equal(nameMark({ name: "Max", text: "falkenauge" }, ["Falke"]), "", "nur ganze Wörter");
  assert.equal(nameMark({ name: "Max", text: "jo bob" }, ["Jo"]), "", "kurze Namen nur genau");
  assert.equal(nameMark({ name: "Max", text: "Jo komm" }, ["Jo"]), "mention");
});

test("Chatregeln: ausblenden, nicht übersetzen, Testfeld und Speichern", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "screen-chat-"));
  const calls = [], chats = [];
  try {
    const screen = await createScreenChat({ dir, onChat: (c) => chats.push(c), powershell: "powershell.exe", spawnProcess: fakeSpawn(calls), platform: "win32" });
    await screen.setSettings({ enabled: true, accept: SCREEN_CHAT_NOTICE_VERSION });
    await screen.setRegion({ app: "wow", label: "WoW", region: { x: 100, y: 6000, w: 3000, h: 2500 } });
    await screen.setSettings({ app: "wow", rules: DEFAULT_RULES.map((r) => (r.id === "trade" ? { ...r, mode: "hide" } : r.id === "group" ? { ...r, mode: "raw" } : r)) });
    await screen.setSettings({ names: "Falke", mentionSound: true });
    assert.equal(screen.test("[Trade] Bob: wts", "wow").hidden, true);
    assert.equal(screen.test("[Trade] Bob: wts").hidden, false, "andere Spiele nutzen die Regeln für alle Spiele");
    assert.equal(screen.test("[Party] Falke: los", "wow").mark, "own");
    const child = calls.at(-1).child;
    const line = JSON.stringify({ front: "wow", active: true, lines: ["[Trade] Bob: wts", "[Party] Ann: Falke komm"] }) + "\n";
    child.stdout.emit("data", line); child.stdout.emit("data", line);
    assert.equal(chats.length, 1, "Handel ausgeblendet");
    assert.deepEqual([chats[0].tag, chats[0].keep, chats[0].mark, chats[0].lineColor, chats[0].sound], ["Gruppe", true, "mention", "#ffb347", true]);
    const saved = JSON.parse(await readFile(path.join(dir, "screen-chat.json"), "utf8"));
    assert.equal(saved.profiles[0].rules.find((r) => r.id === "trade").mode, "hide");
    assert.deepEqual(saved.names, ["Falke"]);
    assert.equal(screen.state().window, false, "Chat-Fenster standardmäßig aus");
    await screen.setSettings({ window: true });
    assert.equal(JSON.parse(await readFile(path.join(dir, "screen-chat.json"), "utf8")).window, true, "Chat-Fenster für alle Spiele bleibt gespeichert");
    await screen.setSettings({ app: "wow", rules: null });
    assert.equal(screen.state().profiles[0].rules, null, "zurück zu den Regeln für alle Spiele");
    screen.close();
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("Moderation: ausgeblendete Spieler und Ausdrücke (Nutzerwunsch 13.12.2026)", async () => {
  assert.ok(isBlockedName("Falke", ["falke"]), "ohne Groß/klein");
  assert.ok(isBlockedName("TestKoaIa", ["TestKoala"]), "ab 6 Zeichen ein verlesenes Zeichen");
  assert.ok(!isBlockedName("Bob1", ["Bob"]), "kurze Namen nur genau");
  assert.ok(!isBlockedName("Mara", ["Marko"]));
  const words = cleanWords([{ text: "gg", mode: "keep" }, { text: "ass", mode: "mask" }, { text: "kys", mode: "hide" }, { text: "GG", mode: "mask" }, { text: "x", mode: "falsch" }]);
  assert.deepEqual(words, [{ text: "gg", mode: "keep" }, { text: "ass", mode: "mask" }, { text: "kys", mode: "hide" }, { text: "x", mode: "keep" }], "Dubletten und unbekannte Modi");
  assert.equal(moderate("just kys", words), null, "ganze Nachricht ausblenden");
  assert.equal(moderate("pass the ass", words).text, "pass the ***", "nur ganze Wörter");
  assert.deepEqual(moderate("GG!", words), { text: "GG!", keep: ["gg"], masked: [], raw: true, maskWords: ["ass"] }, "nur feste Ausdrücke: nicht übersetzen");
  assert.equal(moderate("gg wp alle", words).raw, false);
  assert.equal(moderate("バカ野郎", cleanWords([{ text: "バカ", mode: "mask" }])).text, "***野郎", "Japanisch als Teiltreffer");

  const dir = await mkdtemp(path.join(os.tmpdir(), "screen-chat-"));
  const calls = [], chats = [], forgot = [];
  try {
    const screen = await createScreenChat({ dir, onChat: (c) => chats.push(c), onBlocked: (t) => forgot.push(t), powershell: "powershell.exe", spawnProcess: fakeSpawn(calls), platform: "win32" });
    await screen.setSettings({ enabled: true, accept: SCREEN_CHAT_NOTICE_VERSION, names: "Koala" });
    await screen.setRegion({ app: "valorant-win64-shipping", label: "Valorant", region: { x: 100, y: 6000, w: 3000, h: 2500 } });
    await screen.setSettings({ block: "Ivan" });
    await screen.setSettings({ block: "Koala" });
    assert.deepEqual(screen.state().blocked, ["Ivan"], "eigener Name lässt sich nicht ausblenden");
    assert.equal(forgot.length, 2);
    assert.ok(forgot[0]("ivan", "Valorant"), "schon gezeigte Zeilen entfernen");
    await screen.setSettings({ words: [{ text: "noob", mode: "mask" }] });
    const feed = '{"front":"valorant-win64-shipping","active":true,"lines":["[Team] Ivan: hallo","[Team] Mara: du noob"]}\n';
    calls.at(-1).child.stdout.emit("data", feed);
    calls.at(-1).child.stdout.emit("data", feed);
    assert.deepEqual(chats.map((c) => [c.name, c.text]), [["Mara", "du ****"]]);
    // Ausdrücke gelten auch für den (aus „Name:“ abgeleiteten) Namen.
    await screen.setSettings({ words: [{ text: "noob", mode: "mask" }, { text: "kys", mode: "hide" }] });
    const feed2 = '{"front":"valorant-win64-shipping","active":true,"lines":["noob@Mid:","komm schnell her","kys@B:","weg damit"]}\n';
    calls.at(-1).child.stdout.emit("data", feed2);
    calls.at(-1).child.stdout.emit("data", feed2);
    assert.deepEqual(chats.slice(1).map((c) => [c.name, c.text]), [["****@Mid", "komm schnell her"]]);
    assert.equal(chats[1].sender, "noob@Mid", "Ausblenden und Ersetzen prüfen den gelesenen Namen, nicht den zensierten");
    chats.length = 1;
    await screen.setSettings({ words: [{ text: "noob", mode: "mask" }] });
    assert.equal(screen.moderateCs2("Ivan", "hi"), null, "gilt auch für den CS2-Chat");
    await screen.setSettings({ unblock: "ivan" });
    assert.deepEqual(screen.state().blocked, []);
    const saved = JSON.parse(await readFile(path.join(dir, "screen-chat.json"), "utf8"));
    assert.deepEqual(saved.words, [{ text: "noob", mode: "mask" }], "Ausdrücke bleiben gespeichert");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Spielfarben gehen nicht verloren (Nutzer-PC 14.12.2026): Umbruch nach dem Namen, ohne Namen, mehrere Fotos", async () => {
  // Umbruch direkt nach „Name@Ort:“: eine Nachricht mit Namen, Textfarbe aus der Zeile darunter.
  const lines = ["Bob: hi there", "yellow@Storage Room:", "they are coming now"];
  const inks = [["#111111", "#121212"], ["#ffff00", ""], ["", "#00ff00"]];
  const msgs = screenMessages(lines, DEFAULT_RULES, { cs2: true });
  assert.deepEqual(msgs.map((m) => [m.name, m.text]), [["Bob", "hi there"], ["yellow@Storage Room", "they are coming now"]]);
  assert.deepEqual(gameInks(msgs[1], lines, inks), ["#ffff00", "#00ff00"]);
  assert.deepEqual(gameInks(msgs[0], lines, inks), ["#111111", "#121212"]);
  // Ein getipptes „look at this:“ bleibt Teil der Nachricht davor, kein Name.
  assert.deepEqual(screenMessages(["Bob: hi there", "look at this:", "big wall"], DEFAULT_RULES, { cs2: true }).map((m) => m.name), ["Bob"]);
  // Funkruf nach umgebrochenem Namen bleibt eine Spielmeldung.
  assert.deepEqual(screenMessages(["Bob: hi", "yellow@B Site:", "Flashbang!"], DEFAULT_RULES, { cs2: true }).map((m) => m.name), ["Bob"]);
  // Ohne Namen: nur die Textfarbe einer Zeile, die mit dem Textanfang beginnt.
  assert.deepEqual(gameInks({ name: "", text: "hello all you" }, ["x", "hello all you"], [["", ""], ["#aaaaaa", "#abcdef"]]), ["", "#abcdef"]);
  assert.deepEqual(gameInks({ name: "", text: "nicht da" }, ["hello"], [["", "#abcdef"]]), ["", ""]);

  // Mehrere Fotos: die Nachricht wird im zweiten Foto gemeldet; fehlt dort die Farbe, gilt die aus dem ersten.
  const dir = await mkdtemp(path.join(os.tmpdir(), "screen-chat-"));
  const calls = [], chats = [];
  try {
    const screen = await createScreenChat({ dir, onChat: (c) => chats.push(c), powershell: "powershell.exe", spawnProcess: fakeSpawn(calls), platform: "win32" });
    await screen.setSettings({ enabled: true, accept: SCREEN_CHAT_NOTICE_VERSION });
    await screen.setRegion({ app: "wow", label: "WoW", region: { x: 100, y: 6000, w: 3000, h: 2500 } });
    const child = calls.at(-1).child;
    child.stdout.emit("data", JSON.stringify({ front: "wow", active: true, lines: ["Ann: hola equipo"], inks: [["#ff0000", "#00ff00"]] }) + "\n");
    child.stdout.emit("data", JSON.stringify({ front: "wow", active: true, lines: ["Ann: hola equipo"], inks: [["", ""]] }) + "\n");
    assert.equal(chats.length, 1);
    assert.deepEqual([chats[0].ink, chats[0].textInk], ["#ff0000", "#00ff00"]);
    // Ausgeschaltet: keine Spielfarben, auch nicht aus dem Gedächtnis.
    await screen.setSettings({ gameColors: false });
    const again = calls.at(-1).child;
    again.stdout.emit("data", JSON.stringify({ front: "wow", active: true, lines: ["Ben: buenas"], inks: [["#ff0000", "#00ff00"]] }) + "\n");
    again.stdout.emit("data", JSON.stringify({ front: "wow", active: true, lines: ["Ben: buenas"], inks: [["#ff0000", "#00ff00"]] }) + "\n");
    assert.equal(chats.length, 2);
    assert.equal(chats[1].ink, "");
    assert.equal(chats[1].textInk, undefined);
    screen.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Umbruch nach dem Namen: Review-Fälle (14.12.2026)", () => {
  // Ein weiterer Kopf ist kein Text des ersten.
  assert.deepEqual(screenMessages(["Alice@Mid:", "Bob@B Site:", "hello there"], DEFAULT_RULES), [{ channel: "", name: "Bob@B Site", text: "hello there" }]);
  // Umgebrochene Spielmeldung unter einem Kopf wird ganz verworfen, echter Umbruch bleibt.
  assert.deepEqual(screenMessages(["Bob: hi", "yellow@B Site:", "Uther just saved you by", "killing Falke"], DEFAULT_RULES, { cs2: true }), [{ channel: "", name: "Bob", text: "hi" }]);
  assert.deepEqual(screenMessages(["Bob: hi", "yellow@B Site:", "they are coming", "now"], DEFAULT_RULES, { cs2: true }).at(-1), { channel: "", name: "yellow@B Site", text: "they are coming now" });
  // Betragszeile als umgebrochener Text bleibt Chat, echte Betragsmeldung nicht.
  assert.deepEqual(screenMessages(["Bob: hi", "yellow@Mid:", "+$2400 next round if we lose"], DEFAULT_RULES, { cs2: true }).at(-1), { channel: "", name: "yellow@Mid", text: "+$2400 next round if we lose" });
  assert.equal(screenMessages(["Bob: hi", "yellow@Mid:", "+$300 for neutralizing an", "enemy"], DEFAULT_RULES, { cs2: true }).length, 1);
  // Einzelwort mit Doppelpunkt hinter einer Nachricht bleibt Umbruch dieser Nachricht (Sperren/Kanal gelten weiter).
  assert.deepEqual(screenMessages(["Bob: look at", "this:", "go now"], DEFAULT_RULES), [{ channel: "", name: "Bob", text: "look at this: go now" }]);
  // Wörter im Ort verhindern nicht die Textfarbe aus der Folgezeile.
  assert.deepEqual(gameInks({ name: "rush", text: "rush b now" }, ["rush@Mid:", "rush b now"], [["#ffff00", ""], ["", "#00ff00"]]), ["#ffff00", "#00ff00"]);
});
