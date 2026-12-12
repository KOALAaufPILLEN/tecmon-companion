import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { EventEmitter } from "node:events";
import os from "node:os";
import path from "node:path";
import {
  createScreenChat,
  createLineTracker,
  parseScreenLine,
  screenMessages,
  parseWorkerLine,
  cleanApp,
  cleanRegion,
  cleanOcrLang,
  OCR_WORKER,
  SCREEN_CHAT_NOTICE_VERSION,
} from "../screen-chat.mjs";
import { createChatTranslator } from "../chat-translate.mjs";

test("Chatzeilen anderer Spiele: Kanal, Name, Text und Umbrüche", () => {
  assert.deepEqual(parseScreenLine("[Team] Kowalski: idziemy na B"), { channel: "team", name: "Kowalski", text: "idziemy na B", named: true });
  assert.deepEqual(parseScreenLine("(All) Juan: vamos amigos"), { channel: "all", name: "Juan", text: "vamos amigos", named: true });
  assert.equal(parseScreenLine("12:04 Ana: hola").name, "Ana");
  assert.equal(parseScreenLine("https://example.com/x").named, false);
  assert.equal(parseScreenLine("  ...  "), null);
  const msgs = screenMessages(["Ivan: давай быстрее", "на точку Б", "Pierre: merci"]);
  assert.deepEqual(msgs.map((m) => m.text), ["давай быстрее на точку Б", "merci"]);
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
    assert.deepEqual(chats, [{ channel: "team", name: "Ivan", text: "давай быстрее", game: "Valorant" }]);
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
    await screen.setSettings({ enabled: false });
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

test("OCR aliases survive a missed frame and returning readings without duplicate translations", () => {
  const tracker = createLineTracker();
  const a = {channel:'all',name:'Ana',text:'vamos rapido al punto B'};
  const jitter = {...a,text:'vamos rapzdo al punto B'};
  tracker.take([a]);assert.deepEqual(tracker.take([a]),[a]);
  assert.deepEqual(tracker.take([jitter]),[]);
  tracker.take([]);tracker.take([]);tracker.take([]);
  tracker.take([jitter]);assert.deepEqual(tracker.take([jitter]),[]);
  tracker.restart();tracker.take([a]);assert.deepEqual(tracker.take([a]),[]);
});

test("different speakers and channels remain distinct even with identical long text", () => {
  const tracker=createLineTracker();
  const a={channel:'all',name:'Ana',text:'please follow me to the other side of the map'};
  const b={...a,name:'Anb'},c={...a,channel:'team'};
  tracker.take([a,b,c]);assert.deepEqual(tracker.take([a,b,c]),[a,b,c]);
});

test("screen overlay settings preserve OCR history with CS2 disabled and persist cover size", async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'screen-overlay-'));
  try{
    const chat=await createChatTranslator({dir,cacheDir:dir});
    chat.addChat({name:'Tester',text:'Hallo zusammen',game:'Test'});
    await chat.setSettings({look:{cover:true,height:22,width:45}});
    assert.equal(chat.messages().length,1);
    assert.equal(chat.state().look.cover,true);
    assert.equal(chat.state().look.height,22);
    const saved=JSON.parse(await readFile(path.join(dir,'chat-translate.json'),'utf8'));
    assert.equal(saved.look.cover,true);assert.ok(!JSON.stringify(saved).includes('Hallo zusammen'));
    chat.close();
  }finally{await rm(dir,{recursive:true,force:true});}
});


test("cover mode keeps untranslated and failed originals out of the replacement area", async () => {
  const dir=await mkdtemp(path.join(os.tmpdir(),'screen-cover-'));
  const chat=await createChatTranslator({dir,cacheDir:dir});
  try {
    chat.addChat({name:'A',text:'Hallo zusammen',game:'Test'});
    chat.addChat({name:'B',text:'gg',game:'Test'});
    assert.equal(chat.overlayLines().length,2);
    await chat.setSettings({look:{cover:true}});
    assert.deepEqual(chat.overlayLines().map(m=>m.name),['A']);
    await chat.setSettings({window:true,windowLook:{cover:false}});
    assert.equal(chat.overlayLines().length,2);
  } finally {chat.close();await rm(dir,{recursive:true,force:true});}
});
