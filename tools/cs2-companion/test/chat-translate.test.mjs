import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { mkdtemp, mkdir, writeFile, appendFile, readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  parseChatLine, holdWords, maskWords, detectLanguage, normalizeChatText, modelsFor, keepEmotes, sameText, MAX_LOADED_MODELS, cleanSay, chatCfg, keysCfg, consoleLogPath, createTail, lineTime, sourceText,
  ensureEngine, ensureModel, patchEngineFile, ENGINE_PATCH, cleanLook, nativeLook, CHAT_LOOK_DEFAULT, CHAT_SHAPES, CHAT_COLORS, CHAT_TEXTURES, createChatTranslator, LANGUAGES, CHAT_OVERLAY_NOTICE_VERSION, SAY_MAX,
} from "../chat-translate.mjs";
import { CHAT_MODELS } from "../chat-models.mjs";
import { STALE_MS, CHAT_LAUNCH_URL, cleanLaunchOptions, launchUrl, cs2ChatShown } from "../chat-translate.mjs";

test("Romanian short greetings are recognized without stealing Italian sentences or handles", () => {
  for (const text of ["salutare", "SALUTARE!", "te pup", "Te pup! :D", "va pup", "vă pup", "Nu te pup.", "salutare, te pup", "salutare frate"]) {
    assert.equal(detectLanguage(text), "ro", text);
    assert.equal(detectLanguage(text, { assumeEnglish: false }), "ro", text);
  }
  assert.equal(detectLanguage("salutare è importante"), "it");
  assert.equal(detectLanguage("questo è salutare"), "it");
  assert.equal(detectLanguage("te"), "");
  for (const text of ["pup", "@salutare", "https://salutare.example", "gg", "ez", "nt"]) assert.notEqual(detectLanguage(text), "ro", text);
  assert.equal(sourceText("nu te pup", "ro"), "Nu te pup", "keep negation and the complete message");
  assert.equal(sourceText("nu va pup", "ro"), "Nu vă pup");
  assert.equal(sourceText("va fi bine", "ro"), "Va fi bine", "do not change the future auxiliary");
  assert.equal(sourceText('El spune "va pup".', "ro"), 'El spune "va pup".');
  assert.equal(sourceText("Va pup!", "en"), "Va pup!", "only repair Romanian input");
  assert.deepEqual(modelsFor("ro", "de"), ["roen", "ende"]);
});

test("Fester Steam-Startlink mit -condebug", () => {
  assert.equal(CHAT_LAUNCH_URL, "steam://run/730//%2Bcl_input_enable_raw_keyboard%20true%20-condebug/");
  assert.equal(cleanLaunchOptions("-novid +fps_max 400"), "-novid +fps_max 400 -condebug");
  assert.equal(cleanLaunchOptions("-condebug -high"), "-condebug -high");
  assert.equal(cleanLaunchOptions(""), "-condebug");
  for (const bad of ['-x "a b"', "-x; quit", "+exec /etc/x", "-x\\..\\y", "+connect 1.2.3.4/x", "novid", "-x `y`", "a".repeat(400)])
    assert.throws(() => cleanLaunchOptions(bad), undefined, bad);
  assert.equal(launchUrl("-novid"), "steam://run/730//-novid%20-condebug/");
});

test("Chatzeilen aus console.log", () => {
  assert.deepEqual(parseChatLine("[ALL] KOALA\u200e: gg wp"), { channel: "all", team: "", dead: false, location: "", name: "KOALA", text: "gg wp" });
  const team = parseChatLine("11/22 15:30:01  [CT] Ivan\u200e [DEAD] @ B Site: давай быстрее на б");
  assert.equal(team.channel, "team");
  assert.equal(team.team, "ct");
  assert.equal(team.dead, true);
  assert.equal(team.location, "B Site");
  assert.equal(team.name, "Ivan");
  assert.equal(team.text, "давай быстрее на б");
  // Echte Team-Zeile aus CS2 (22.11.2026): Ort hinter „﹫“ (U+FE6B), Windows-Zeilenende.
  assert.deepEqual(parseChatLine("11/22 19:56:34  [T] HyperMarkus\u200e\uFE6BT Start: smoke mıd atıcam\r"),
    { channel: "team", team: "t", dead: false, location: "T Start", name: "HyperMarkus", text: "smoke mıd atıcam" });
  assert.equal(parseChatLine("11/22 19:56:34  [CT] Ivan\u200e [DEAD] \uFE6BB Site: go").location, "B Site");
  assert.equal(parseChatLine("[T] Ohne Mark \uFE6BMid: rush").name, "Ohne Mark");
  // Name mit Doppelpunkt: das Richtungszeichen trennt eindeutig.
  assert.equal(parseChatLine("[T] a: b\u200e: hallo").name, "a: b");
  assert.equal(parseChatLine("[ALL] Player *DEAD*: nice").dead, true);
  assert.equal(parseChatLine("[ALLE] Spieler: servus").channel, "all");
  // Andere Konsolenzeilen sind kein Chat.
  for (const line of ["[Client] connected", "ConVar foo: 1", "[NetSteamConn] Ping: 20", "", "[ALL] : leer", "x".repeat(700)])
    assert.equal(parseChatLine(line), null, line.slice(0, 30));
  // Steuerzeichen und unsichtbare Zeichen verschwinden.
  assert.equal(parseChatLine("[ALL] A\u200e: hi\u202ethere\x07").text, "hithere");
});

test("Sprache erkennen", () => {
  assert.equal(detectLanguage("давай быстрее на б"), "ru");
  // Echte Zeile vom 22.11.2026: Kyrillisch mit Umschrift in Klammern.
  assert.equal(detectLanguage("Ты хороший игрок. (Ty khoroshiy igrok)"), "ru");
  assert.equal(detectLanguage("я тут, їх двоє"), "uk");
  assert.equal(detectLanguage("ich bin B, kommt alle"), "de");
  assert.equal(detectLanguage("hola amigos, vamos a"), "es");
  assert.equal(detectLanguage("you guys are so bad"), "en");
  assert.equal(detectLanguage("rush b no stop"), "en");
  assert.equal(detectLanguage("3 kısı ıle mi"), "tr");
  // Echte Zeilen vom 23.11.2026: Englisch mit türkischer Tastatur und türkischer Chat-Slang.
  assert.equal(detectLanguage("fuck your aımbot"), "en");
  assert.equal(detectLanguage("why cheatıng"), "en");
  assert.equal(detectLanguage("naber"), "tr");
  assert.equal(detectLanguage("anani sikeyim"), "tr");
  assert.equal(detectLanguage("Anani sikeyim amk"), "tr");
  assert.equal(detectLanguage("siktir git"), "tr");
  assert.equal(detectLanguage("nasılsın?"), "tr");
  assert.equal(detectLanguage("AFERİN SANA"), "tr");
  assert.equal(detectLanguage("Dobra robota, idziemy na B"), "pl");
  // Seit 0.47.0: alle Sprachen der Firefox-Modelle (Schrift oder typische Wörter/Buchstaben).
  const samples = {
    nl: "ik ben niet goed vandaag jongens", af: "ek is baie lekker, dankie", da: "jeg ved ikke hvad vi skal", nb: "jeg vet ikke hva vi skal",
    sv: "jag vet inte vad vi ska göra", fi: "en tiedä mitä teen, kiitos", is: "ég veit ekki hvað við gerum", lt: "aš nežinau kur eiti, ačiū",
    lv: "es nezinu kur iet, paldies", hu: "nem tudom hol vagyok srácok", ro: "nu știu unde sunt frate", sk: "neviem kde som, ďakujem",
    sl: "ne vem kje sem, hvala", hr: "ne znam gdje sam brate", sr: "šta radiš ovde bre", sq: "nuk e di ku jam vëlla",
    ca: "no sé on sóc, gràcies", gl: "non sei onde estou, grazas", eu: "ez dakit non nago, eskerrik asko", az: "mən bilmirəm harada",
    id: "aku tidak tahu kenapa", ms: "saya tak tahu kenapa", tl: "hindi ko alam bakit pre", vi: "tôi không biết tại sao",
    et: "aitäh, ma olen siin", el: "καλό παιχνίδι", ar: "لعبة جيدة يا شباب", fa: "بازی خوبی بود رفیق", ur: "اچھا کھیل ہے بھائی",
    ug: "ياخشى ئويۇن", he: "משחק טוב חברים", th: "เกมดีมาก", ko: "잘했어 친구들", ja: "いいゲームでした", zh: "打得好兄弟",
    hi: "अच्छा खेल भाई", mr: "मी आहे इथे", bn: "ভালো খেলা", gu: "સારી રમત", ta: "நல்ல விளையாட்டு", te: "మంచి ఆట", kn: "ಒಳ್ಳೆಯ ಆಟ",
    ml: "നല്ല കളി", be: "добрая гульня, дзякуй ўсім", bg: "какво правиш, много добре",
  };
  for (const [lang, text] of Object.entries(samples)) assert.equal(detectLanguage(text), lang, text);
  assert.equal(detectLanguage("добра игра, ђе си"), "sr");
  assert.equal(detectLanguage("gg"), "");
  assert.equal(detectLanguage("ez"), "");
  assert.equal(detectLanguage("xyz qwe rty", { assumeEnglish: false }), "");
});

test("Modelle direkt oder über Englisch", () => {
  assert.deepEqual(modelsFor("de", "en"), ["deen"]);
  assert.deepEqual(modelsFor("ru", "de"), ["ruen", "ende"]);
  assert.deepEqual(modelsFor("de", "de"), []);
  assert.deepEqual(modelsFor("pl", "de"), ["plen", "ende"]);
  assert.deepEqual(modelsFor("nl", "de"), ["nlen", "ende"]);
  assert.deepEqual(modelsFor("ja", "zh"), ["jaen", "enzh"]);
  assert.deepEqual(modelsFor("xx", "de"), []);
  for (const from of Object.keys(LANGUAGES)) for (const to of Object.keys(LANGUAGES))
    if (from !== to) assert.ok(modelsFor(from, to).length, `${from}→${to}`);
  for (const [key, files] of Object.entries(CHAT_MODELS)) {
    assert.match(key, /^(?:[a-z]{4}|zh-Hant_en|en_zh-Hant)$/);
    for (const [part, info] of Object.entries(files)) {
      if (part === "config") continue;
      assert.match(info.url, /^https:\/\/(?:bergamot\.s3\.amazonaws\.com\/models\/[a-z]{4}\/[\w.]+|firefox-settings-attachments\.cdn\.mozilla\.net\/main-workspace\/translations-models\/[0-9a-f-]+\.(?:bin|spm))$/);
      assert.match(info.sha256, /^[0-9a-f]{64}$/);
      assert.ok(info.size > 0 && info.size < 80 * 1024 * 1024);
    }
  }
});

test("Traditional Chinese uses its own models and leaves Japanese and shared Han unchanged", () => {
  assert.equal(detectLanguage("請大家準備好，我們一起玩遊戲。"), "zh-Hant");
  assert.equal(detectLanguage("请大家准备好，我们一起玩游戏。"), "zh");
  assert.equal(detectLanguage("打得好兄弟"), "zh", "shared characters retain the old fallback");
  assert.equal(detectLanguage("日本語で話してください"), "ja");
  assert.deepEqual(modelsFor("zh-Hant", "de"), ["zh-Hant_en", "ende"]);
  assert.deepEqual(modelsFor("de", "zh-Hant"), ["deen", "en_zh-Hant"]);
  assert.equal(Object.keys(LANGUAGES).length, 58);
});

test("Antwort-cfg ist bereinigt und kann keine Befehle anhängen", () => {
  assert.equal(cleanSay('hi"; quit; "x'), "hi'' quit' 'x");
  assert.equal(cleanSay("a\nbind x quit"), "a bind x quit");
  assert.equal(cleanSay("http://x"), "http:/x");
  assert.equal(cleanSay("x".repeat(500)).length, SAY_MAX);
  const cfg = chatCfg('привет "друг"; disconnect', false);
  assert.match(cfg, /\nsay "привет 'друг'' disconnect"\n$/);
  assert.equal(cfg.split("\n").filter((l) => l && !l.startsWith("//")).length, 1);
  assert.match(chatCfg("hi", true), /\nsay_team "hi"\n/);
  assert.equal(chatCfg("   ", false), "");
  const keys = keysCfg({ all: "F6", team: "F6" });
  assert.match(keys, /bind "F6" "exec tecmon_chat_all"/);
  assert.match(keys, /bind "F8" "exec tecmon_chat_team"/);
  assert.doesNotMatch(keysCfg({ all: "mouse1; quit" }), /quit/);
  assert.match(consoleLogPath(path.join("x", "game", "bin", "win64", "cs2.exe")), /csgo[\\/]console\.log$/);
  assert.equal(consoleLogPath("C:\\x\\notcs2.exe"), "");
});

test("console.log mitlesen: nur neue Zeilen, Neustart von vorn", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-tail-"));
  const file = path.join(dir, "console.log");
  await writeFile(file, "[ALL] alt: vorher\n");
  const lines = [];
  const tail = createTail(file, (l) => lines.push(l));
  await tail.poll();
  assert.deepEqual(lines, []);
  await appendFile(file, "[ALL] a: eins\n[ALL] b: zw");
  await tail.poll();
  assert.deepEqual(lines, ["[ALL] a: eins"]);
  await appendFile(file, "ei\n");
  await tail.poll();
  assert.deepEqual(lines, ["[ALL] a: eins", "[ALL] b: zwei"]);
  await writeFile(file, "[ALL] c: neu\n");
  await tail.poll();
  assert.equal(lines.at(-1), "[ALL] c: neu");
  // Ein kyrillisches Zeichen (2 Bytes), das genau zwischen zwei Lesevorgängen geteilt ist.
  const bytes = Buffer.from("[ALL] d: игрок\n", "utf8");
  await appendFile(file, bytes.subarray(0, 10));
  await tail.poll();
  await appendFile(file, bytes.subarray(10));
  await tail.poll();
  assert.equal(lines.at(-1), "[ALL] d: игрок");
});

test("console.log nach dem Start: die letzten Bytes kommen als „alt“, dann nur Neues", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-tail-"));
  const file = path.join(dir, "console.log");
  await writeFile(file, "x".repeat(100) + "\n11/22 19:35:42  [ALL] a: alt\n");
  const seen = [];
  const tail = createTail(file, (l, old) => seen.push([l, old]), { backlog: 40 });
  await tail.poll();
  assert.deepEqual(seen, [["11/22 19:35:42  [ALL] a: alt", true]]);
  await appendFile(file, "[ALL] b: neu\n");
  await tail.poll();
  assert.deepEqual(seen.at(-1), ["[ALL] b: neu", false]);
});

test("Echte CS2-Zeilen mit Windows-Zeilenende (\\r\\n) werden erkannt", async () => {
  assert.deepEqual(parseChatLine("11/22 19:41:23  [ALL] User34\u200e: Kesssss :D\r"), { channel: "all", team: "", dead: false, location: "", name: "User34", text: "Kesssss :D" });
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-tail-"));
  const file = path.join(dir, "console.log");
  await writeFile(file, "");
  const chats = [];
  const tail = createTail(file, (l) => { const c = parseChatLine(l); if (c) chats.push(c.text); });
  await tail.poll();
  await appendFile(file, "11/22 19:41:02  [ALL] User34\u200e: Kudurmayın :D\r\n11/22 19:41:15 [SteamNetSockets] x\r\n11/22 19:41:19  [ALL] JİAÇED\u200e: BİZİM\r\n");
  await tail.poll();
  assert.deepEqual(chats, ["Kudurmayın :D", "BİZİM"]);
});

test("Zeitstempel aus console.log", () => {
  const now = new Date(2026, 10, 22, 19, 36, 0).getTime();
  assert.equal(lineTime("11/22 19:35:48  [ALL] Barut721\u200e: AFERİN SANA", now), new Date(2026, 10, 22, 19, 35, 48).getTime());
  assert.equal(lineTime("12/31 23:59:00  x", new Date(2027, 0, 1, 0, 0, 30).getTime()), new Date(2026, 11, 31, 23, 59, 0).getTime());
  assert.ok(Number.isNaN(lineTime("[ALL] a: b", now)));
});

function fakeResponse(bytes) {
  return { ok: true, status: 200, body: (async function* () { yield bytes; })() };
}

test("Script-variant models retain full language tags and use ordinary Windows cache folders", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-hant-"));
  const keys = ["zh-Hant_en", "en_zh-Hant"];
  const originals = Object.fromEntries(keys.map(key => [key, structuredClone(CHAT_MODELS[key])]));
  const bytes = Buffer.from("test model bytes");
  try {
    for (const key of keys) {
      for (const info of Object.values(CHAT_MODELS[key])) Object.assign(info, {size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex")});
      const model = await ensureModel(dir, key, async () => fakeResponse(bytes));
      assert.deepEqual([model.from, model.to], key.split("_"));
      assert.ok(model.files.srcvocab && model.files.trgvocab && model.files.model && model.files.lex);
      assert.equal(Object.keys(model.files).length, 4);
      await ensureModel(dir, key, async () => { throw new Error("must reuse the verified cache"); });
    }
    assert.deepEqual((await readdir(dir)).sort(), keys.sort());
  } finally {
    for (const key of keys) CHAT_MODELS[key] = originals[key];
  }
});

test("Engine und Modelle nur mit fester Prüfsumme", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-bergamot-"));
  await assert.rejects(ensureEngine(dir, async () => fakeResponse(Buffer.from("falsch"))), /Prüfsumme/);
  assert.deepEqual((await readdir(dir)).filter((n) => !n.startsWith(".")), []);
  await assert.rejects(ensureModel(dir, "deen", async () => fakeResponse(Buffer.from("falsch"))), /Prüfsumme/);
  await assert.rejects(ensureModel(dir, "xxen", async () => fakeResponse(Buffer.alloc(1))), /kein Übersetzungsmodell/);
});

/** Unechte Engine: „übersetzt“ als [from>to]Text, damit der Ablauf ohne Download prüfbar ist. */
async function translatorWithFakes(dir, cs2Exe) {
  const files = new Map();
  for (const key of Object.keys(CHAT_MODELS)) for (const [part, info] of Object.entries(CHAT_MODELS[key])) if (part !== "config") files.set(info.url, info);
  const calls = [];
  const fakeModelBytes = new Map();
  const request = async (url) => {
    calls.push(url);
    if (!fakeModelBytes.has(url)) throw new Error("kein Netz im Test");
    return fakeResponse(fakeModelBytes.get(url));
  };
  // Modelldateien vorab mit passender Größe/Prüfsumme „cachen“: Prüfsummen lassen sich nicht fälschen,
  // darum wird ensureModel hier über vorhandene Dateien umgangen (registry wird von der Engine nur gelesen).
  const loadEngine = async () => ({
    TranslatorBacking: class { constructor() { this.registry = this.loadModelRegistery(); this.models = new Map(); } },
    BatchTranslator: class {
      constructor(_o, backing) { this.backing = backing; }
      async translate({ from, to, text }) { return { target: { text: `[${from}>${to}]${text}` } }; }
      delete() {}
    },
  });
  const chat = await createChatTranslator({ dir, cacheDir: dir, cs2Exe, request, loadEngine });
  return { chat, calls };
}

test("Chat-Übersetzer: Teamfarbe im Allchat nur für bekannte Mitspieler", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-chat-"));
  const exe = path.join(root, "game", "bin", "win64", "cs2.exe");
  await mkdir(path.dirname(exe), { recursive: true });
  const { chat } = await translatorWithFakes(path.join(root, "profil"), exe);
  // Teamfarbe (09.12.2026): Allchat-Team nur für Mitspieler aus dem Team-Chat und sich selbst (eigene GSI), sonst leer.
  chat.observeSide({ provider: { appid: 730, steamid: "76561198000000001" }, player: { steamid: "76561198000000002", team: "CT", name: "Fremd" }, map: { name: "de_mirage" } });
  chat.feed("[T] Mate\u200e: go b");
  chat.feed("[ALL] Mate\u200e: gg");
  chat.feed("[ALL] Gegner\u200e: gg");
  assert.equal(chat.messages().find((m) => m.name === "Mate" && m.channel === "all").team, "t");
  assert.equal(chat.messages().find((m) => m.name === "Gegner").team, "");
  chat.observeSide({ provider: { appid: 730, steamid: "76561198000000001" }, player: { steamid: "76561198000000001", team: "CT", name: "Ich" }, map: { name: "de_mirage" } });
  chat.feed("[ALL] Ich\u200e: hallo");
  chat.feed("[ALL] Mate\u200e: nt");
  assert.equal(chat.messages().find((m) => m.name === "Ich").team, "ct");
  assert.equal(chat.messages()[0].team, "ct");
  // Neue eigene Seite ersetzt die ältere Team-Chat-Kennung, auch wenn die GSI später veraltet.
  chat.observeSide({ provider: { appid: 730, steamid: "76561198000000001" }, player: { steamid: "76561198000000001", team: "T", name: "Ich" }, map: { name: "de_mirage" } });
  chat.feed("[ALL] Mate\u200e: wp");
  assert.equal(chat.messages()[0].team, "t");
  // Neue Map: Mitspieler vergessen, auch wenn die Nachricht keinen eigenen Spieler enthält.
  chat.observeSide({ provider: { appid: 730, steamid: "76561198000000001" }, map: { name: "de_nuke" } });
  chat.feed("[ALL] Mate\u200e: hey");
  assert.equal(chat.messages()[0].team, "");
  chat.observeSide({ provider: { appid: 730, steamid: "76561198000000001" }, player: { steamid: "76561198000000001", team: "T", name: "Ich" }, map: { name: "de_inferno" } });
  chat.feed("[ALL] Mate\u200e: hi");
  assert.equal(chat.messages()[0].team, "");
  await chat.idle();
});

test("Chat-Übersetzer: aus, an, Nachrichten, Antwort-cfg, Reset", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-chat-"));
  const exe = path.join(root, "game", "bin", "win64", "cs2.exe");
  const cfg = path.join(root, "game", "csgo", "cfg");
  await mkdir(path.dirname(exe), { recursive: true });
  await mkdir(cfg, { recursive: true });
  const { chat } = await translatorWithFakes(path.join(root, "profil"), exe);
  assert.equal(chat.state().enabled, false);
  assert.equal(chat.state().condebug, "off");
  await assert.rejects(chat.setSettings({ overlay: true }), /Hinweis/);
  let state = await chat.setSettings({ enabled: true, language: "de" });
  assert.equal(state.enabled, true);
  assert.equal(state.condebug, "missing");
  assert.ok(existsSync(path.join(cfg, "tecmon_chat_keys.cfg")));
  state = await chat.setSettings({ overlay: true, accept: CHAT_OVERLAY_NOTICE_VERSION });
  assert.equal(state.overlay, true);
  // Kopfzeile steht auch ohne Nachrichten und sagt, warum noch nichts kommt.
  assert.deepEqual(chat.overlayHeader(), { text: "TecMon - Counter-Strike 2 - kein Chat-Log: CS2 über TecMon mit -condebug starten", warn: true });

  chat.feed("[ALL] Hans\u200e: ich bin B");
  chat.feed("[ALL] Ivan\u200e: давай быстрее на б");
  chat.feed("[ALL] Kim\u200e: gg");
  chat.feed("[Client] keine Chatzeile");
  // Modelle fehlen und der Test hat kein Netz: Fehler wird pro Nachricht gezeigt, nichts stürzt ab.
  await chat.idle();
  const list = chat.messages();
  assert.equal(list.length, 3);
  assert.equal(list.find((m) => m.name === "Hans").status, "same");
  assert.equal(list.find((m) => m.name === "Kim").status, "unknown");
  const ivan = list.find((m) => m.name === "Ivan");
  assert.equal(ivan.lang, "ru");
  assert.equal(ivan.status, "error");
  assert.equal(chat.state().replyLanguage, "ru");
  assert.equal(chat.overlayLines().length, 3);
  // Sprechblase: nur fertig übersetzte Zeilen, Schalter wird gespeichert.
  assert.equal(chat.state().bubble, false);
  assert.deepEqual(chat.bubbleLines(), []);
  assert.equal((await chat.setSettings({ bubble: true })).bubble, true);
  assert.equal(chat.state().window, false);
  assert.equal((await chat.setSettings({ window: true })).window, true);
  // Chat-Fenster hat eigene Gestaltung (seit 04.12.2026): Overlay-Werte wirken erst wieder ohne Fenster.
  await chat.setSettings({ window: false });
  // Aussehen: nur geprüfte Zahlen und feste Farben, Zeilen und Anzeigedauer gelten für das Overlay.
  const look = (await chat.setSettings({ look: { width: 50, lines: 2, font: 99, color: "lila", seconds: 1 } })).look;
  assert.deepEqual(look, { ...CHAT_LOOK_DEFAULT, width: 50, lines: 2, font: 32, color: "lila", background: 30, seconds: 5 });
  assert.equal(chat.overlayLines().length, 2);
  assert.equal((await chat.setSettings({ look: { color: "#ff0000" } })).look.color, "lila");
  assert.equal(JSON.parse(await readFile(path.join(root, "profil", "chat-translate.json"), "utf8")).bubble, true);

  // Antwort in der eigenen Sprache braucht keine Übersetzung und landet als cfg.
  const same = await chat.reply({ text: 'Hallo "zusammen"; quit', to: "de", team: true });
  assert.equal(same.written, true);
  assert.equal(same.key, "F8");
  assert.match(await readFile(path.join(cfg, "tecmon_chat_team.cfg"), "utf8"), /say_team "Hallo 'zusammen'' quit"/);
  await assert.rejects(chat.reply({ text: "  " }), /Nachricht/);
  await assert.rejects(chat.reply({ text: "hi", to: "xx" }), /Zielsprache/);

  // Während einer Aufnahme kommen Demo-Chats: ignorieren.
  chat.pause(true);
  chat.feed("[ALL] Demo\u200e: hello there friends");
  assert.equal(chat.messages().length, 3);
  chat.pause(false);

  await chat.reset();
  assert.equal(chat.state().enabled, false);
  assert.equal(chat.messages().length, 0);
  for (const name of ["tecmon_chat_team.cfg", "tecmon_chat_keys.cfg"]) assert.equal(existsSync(path.join(cfg, name)), false);
  chat.close();
});

test("Chat-Übersetzer übersetzt mit geprüften Modellen (unechte Engine)", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-chat2-"));
  const exe = path.join(root, "game", "bin", "win64", "cs2.exe");
  await mkdir(path.join(root, "game", "csgo", "cfg"), { recursive: true });
  // Modelldateien mit passenden Prüfsummen lassen sich nicht erzeugen; deshalb prüft dieser Test den
  // Ablauf mit einer Liste, die der Test selbst kennt.
  const bytes = Buffer.from("modell");
  const hash = createHash("sha256").update(bytes).digest("hex");
  const original = structuredClone(CHAT_MODELS);
  for (const key of ["ruen", "ende", "deen", "enru"])
    for (const part of Object.keys(CHAT_MODELS[key])) if (part !== "config") Object.assign(CHAT_MODELS[key][part], { size: bytes.length, sha256: hash });
  try {
    const request = async () => fakeResponse(bytes);
    const loadEngine = async () => ({
      TranslatorBacking: class { constructor() { this.registry = this.loadModelRegistery(); this.models = new Map(); } },
      BatchTranslator: class { constructor(_o, backing) { this.backing = backing; } async translate({ from, to, text }) { return { target: { text: `[${from}>${to}]${text}` } }; } },
    });
    const chat = await createChatTranslator({ dir: path.join(root, "p"), cacheDir: path.join(root, "c"), cs2Exe: exe, request, loadEngine });
    await chat.setSettings({ enabled: true });
    chat.feed("[ALL] Ivan\u200e: давай быстрее");
    await chat.idle();
    const [ivan] = chat.messages();
    assert.equal(ivan.status, "done", ivan.error);
    assert.equal(ivan.translated, "[ru>de]Давай быстрее");
    assert.deepEqual(chat.bubbleLines().map(({ name, text, channel }) => ({ name, text, channel })), [{ name: "Ivan", text: "[ru>de]Давай быстрее", channel: "all" }]);
    const answer = await chat.reply({ text: "Ich komme" });
    assert.equal(answer.to, "ru");
    assert.equal(answer.text, "[de>ru]Ich komme");
    assert.ok(existsSync(path.join(root, "c", "chat-models", "ruen", "model.ruen.intgemm.alphas.bin")));
    chat.close();
  } finally {
    for (const key of Object.keys(original)) CHAT_MODELS[key] = original[key];
  }
});

test("Großbuchstaben-Rufe vor dem Übersetzen klein, Türkisch mit richtigem i", () => {
  assert.equal(sourceText("AFERİN SANA", "tr"), "Aferin sana");
  assert.equal(sourceText("TRUST ME", "en"), "Trust me");
  // Klein beginnende Fragen ergaben doppelte Ausgaben, Abkürzungen kennt das Modell nicht (Chat 23.11.2026).
  assert.equal(sourceText("nasılsın?", "tr"), "Nasılsın?");
  assert.equal(sourceText("naber kanka", "tr"), "Ne haber kanka");
  assert.equal(sourceText("anani sikeyim", "tr"), "Ananı sikeyim");
  assert.equal(sourceText("Naber", "tr"), "Ne haber?");
  assert.equal(sourceText("¿naber?", "tr"), "¿Ne haber?");
  assert.equal(sourceText("naber", "en"), "Naber");
  assert.equal(sourceText("naber", "tr"), "Ne haber?");
  assert.equal(sourceText("hadi gidelim B ye", "tr"), "Hadi gidelim B'ye");
  assert.equal(sourceText("fuck your aımbot", "en"), "Fuck your aimbot");
  assert.equal(sourceText("chat ? i wanne test, i'm here", "en"), "Chat ? I wanne test, I'm here");
  assert.equal(sourceText("ok. ich bin da", "de"), "Ok. Ich bin da");
  assert.equal(sourceText("Nice Shot", "en"), "Nice Shot");
});

test("Gedehnte Chatwörter: gemeinsame Erkennung, echte Doppelvokale und Unicode", () => {
  const samples = [
    ["heeeelp", "help", "en"], ["noooo", "no", "en"],
    ["goooood", "good", "en"], ["coooool", "cool", "en"], ["noooob", "noob", "en"],
    ["pleeease help me", "please help me", "en"], ["helloooo", "hello", "en"],
    ["neeeein", "nein", "de"], ["biiiitte", "bitte", "de"], ["halloooo", "hallo", "de"],
    ["merhabaaaa", "merhaba", "tr"], ["lütfeeeen", "lütfen", "tr"],
    ["даааавай", "давай", "ru"], ["спасииибо", "спасибо", "ru"],
  ];
  for (const [raw, prepared, lang] of samples) {
    assert.equal(normalizeChatText(raw), prepared, raw);
    assert.equal(detectLanguage(raw), lang, raw);
  }
  assert.equal(normalizeChatText("lu\u0308tfeeen"), "lütfen");
  assert.equal(sourceText("GOOOOOD SHOT", "en"), "Good shot");
  assert.equal(sourceText("İYİİİ", "tr"), "İyi");
  assert.equal(detectLanguage("noooo", { assumeEnglish: false }), "");
});

test("Keine pauschale Buchstaben-Kürzung: echte Wörter, Links, Handles und Mehrdeutigkeit", () => {
  for (const text of ["good cool book soon", "Schifffahrt", "Brrr", "aaaaaa", "ggggg", "neee", "@noooo", "noooo123", "noooo_123", "https://heeeelp.example/noooo", "www.heeeelp.example", "heeeelp.example/path", "noooo@example.com"])
    assert.equal(normalizeChatText(text), text, text);
  assert.equal(normalizeChatText("neee", "tr"), "ne");
  assert.equal(normalizeChatText("neee", "nl"), "nee");
  assert.equal(normalizeChatText("zzzaaaazzz"), "zzzaazzz");
  assert.equal(parseChatLine("[ALL] Noooo\u200e: heeeelp").name, "Noooo");
  assert.equal(parseChatLine("[ALL] Noooo\u200e: heeeelp").text, "heeeelp");
  for (const text of ["gg", "ez", "nt", "xyz qwe"]) assert.equal(detectLanguage(text), "");
});

test("Ganze Sätze behalten Kontext; nur bekannte englische Chatwendungen umschreiben", () => {
  const samples = [
    ["Don't push alone, wait for the team. I need to reload!", "Do not attack alone, wait for the team. I need to reload!"],
    ["My bad, I thought you were covering me.", "It was my mistake, I thought you were protecting me."],
    ["I was flashed, I couldn't see anything.", "I was blinded by a flash grenade, I couldn't see anything."],
    ["Let's save our weapons for the next round.", "Let's keep our weapons for the next round."],
    ["Pleeease wait for me, I need to reload.", "Please wait for me, I need to reload."],
  ];
  for (const [raw, expected] of samples) assert.equal(sourceText(raw, "en"), expected);
  for (const raw of [
    "Don't push the button. Save me a seat!", "I was not flashed. You weren't covering me.",
    "My bad connection is back.", "My badger is here.", "He saved our weapons.",
    'He said "don\'t push alone".', 'He said “my bad”.', "@mybad is here.",
    "https://example.com/don't push alone", "mybad@example.com", "We don't push together.",
  ]) assert.equal(sourceText(raw, "en"), raw, raw);
  assert.equal(sourceText("My bad, I thought you were covering me.", "de"), "My bad, I thought you were covering me.");
});

test("Normalisierte Eingabe wird übersetzt, Original erhalten; bloßes Kürzen ist keine Übersetzung", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-elongation-"));
  const bytes = Buffer.from("modell"), hash = createHash("sha256").update(bytes).digest("hex");
  const original = structuredClone(CHAT_MODELS);
  for (const part of Object.keys(CHAT_MODELS.ende)) if (part !== "config") Object.assign(CHAT_MODELS.ende[part], { size: bytes.length, sha256: hash });
  let chat;
  const seen = [];
  try {
    const loadEngine = async () => ({
      TranslatorBacking: class { constructor() { this.models = new Map(); } },
      BatchTranslator: class {
        async translate({ text }) {
          seen.push(text);
          return { target: { text: text === "Help :D" ? "Hilfe" : text.startsWith("Do not attack alone,") ? "Nicht allein angreifen, auf das Team warten. Ich muss nachladen!" : text } };
        }
        delete() {}
      },
    });
    chat = await createChatTranslator({ dir: path.join(root, "p"), cacheDir: path.join(root, "c"), request: async () => fakeResponse(bytes), loadEngine });
    await chat.setSettings({ enabled: true });
    chat.feed("[ALL] Noooo\u200e: heeeelp :D");
    chat.feed("[ALL] Other\u200e: coooool");
    await chat.idle();
    const help = chat.messages().find(m => m.name === "Noooo");
    assert.equal(help.text, "heeeelp :D");
    assert.equal(help.status, "done");
    assert.equal(help.translated, "Hilfe :D");
    assert.equal(chat.messages().find(m => m.name === "Other").status, "unknown");
    assert.deepEqual(seen, ["Help :D", "Cool"]);
    const sentence = "Don't push alone, wait for the team. I need to reload!";
    chat.feed(`[ALL] Sentence\u200e: ${sentence}`);
    await chat.idle();
    assert.equal(seen.length, 3, "Eine ganze Nachricht, kein Aufruf pro Wort oder Satz");
    assert.equal(seen[2], "Do not attack alone, wait for the team. I need to reload!");
    const message = chat.messages().find(m => m.name === "Sentence");
    assert.equal(message.text, sentence);
    assert.equal(message.status, "done");
    assert.equal(message.translated, "Nicht allein angreifen, auf das Team warten. Ich muss nachladen!");
    await chat.setSettings({ language: "en" });
    await chat.reply({ text: "heeeelp", to: "de" });
    assert.equal(seen.at(-1), "Help");
  } finally {
    chat?.close();
    for (const key of Object.keys(original)) CHAT_MODELS[key] = original[key];
  }
});

test("Türkisch und Polnisch: Modelle mit fester Prüfsumme, über Englisch nach Deutsch", () => {
  assert.deepEqual(modelsFor("tr", "de"), ["tren", "ende"]);
  assert.deepEqual(modelsFor("de", "pl"), ["deen", "enpl"]);
  for (const key of ["tren", "entr", "plen", "enpl"]) for (const part of ["model", "lex", "vocab"]) {
    const info = CHAT_MODELS[key][part];
    assert.match(info.url, /^https:\/\/firefox-settings-attachments\.cdn\.mozilla\.net\/main-workspace\/translations-models\/[0-9a-f-]+\.(?:bin|spm)$/);
    assert.match(info.sha256, /^[0-9a-f]{64}$/);
    assert.ok(info.size > 100000 && info.size < 80 * 1024 * 1024);
  }
});

test("Bergamot-Worker: Windows-Pfad zur .wasm wird genau an einer Stelle repariert", () => {
  // Ausschnitt aus worker/translator-worker.js von Bergamot 0.4.9: url.pathname ergibt unter Windows „/C:/…“.
  const original = Buffer.from("if (url.protocol === 'file:') {\n  const buffer = await readFile(url.pathname);\n}");
  const patched = patchEngineFile(ENGINE_PATCH.file, original).toString();
  assert.match(patched, /fileURLToPath\(url\)/);
  assert.doesNotMatch(patched, /readFile\(url\.pathname\)/);
  // Andere Dateien bleiben unverändert, eine unerwartete Engine bricht ab.
  assert.equal(patchEngineFile("translator.js", original), original);
  assert.throws(() => patchEngineFile(ENGINE_PATCH.file, Buffer.from("anders")), /unerwartet/);
  assert.throws(() => patchEngineFile(ENGINE_PATCH.file, Buffer.concat([original, original])), /unerwartet/);
});

test("Aussehen des Chat-Fensters wird begrenzt", () => {
  assert.deepEqual(cleanLook(), CHAT_LOOK_DEFAULT);
  assert.deepEqual(cleanLook({ width: 5, lines: 40, font: "18", background: -3, seconds: 9999, color: "x" }),
    { ...CHAT_LOOK_DEFAULT, width: 15, lines: 15, font: 18, color: "weiss", background: 0, seconds: 600 });
  assert.equal(cleanLook({ width: "abc" }).width, 30);
});

test("Übersetzer: Hintergrund-Muster, Schriftart und Kopfzeile (Nutzerwunsch 13.12.2026)", () => {
  for (const texture of CHAT_TEXTURES) assert.equal(cleanLook({ texture }).texture, texture);
  assert.equal(cleanLook({ texture: "url(x)" }).texture, "none");
  assert.equal(cleanLook({ texture: "../bild.png" }, { ...CHAT_LOOK_DEFAULT, texture: "grid" }).texture, "grid");
  // Nur ein schlichter Schriftname: keine Pfade, Anführungszeichen, Steuerzeichen oder überlange Werte.
  assert.equal(cleanLook({ face: "Comic Sans MS" }).face, "Comic Sans MS");
  assert.equal(cleanLook({ face: "  Segoe Print " }).face, "Segoe Print");
  for (const bad of ["C:\\Windows\\Fonts\\a.ttf", "a\"b", "x\ny", "f".repeat(60), "url(x)"])
    assert.equal(cleanLook({ face: bad }).face, "", String(bad));
  assert.equal(cleanLook({ face: "" }, { ...CHAT_LOOK_DEFAULT, face: "Consolas" }).face, "");
  assert.equal(nativeLook(cleanLook({ texture: "stars", face: "Consolas" })).face, "Consolas");
  assert.equal(nativeLook(cleanLook({ texture: "stars" })).texture, "stars");
});

test("Overlay und Chat-Fenster sind getrennt frei gestaltbar (Nutzerwunsch 04.12.2026)", async () => {
  // Nur sechsstellige Hexwerte, bekannte Formen und echte Wahrheitswerte; alles andere bleibt beim alten Wert.
  const look = cleanLook({ text: "ff00aa", fill: "#123456", accent: "url(x)", name: "abcdeg", shape: "star", frame: "nein", shadow: false });
  assert.equal(look.text, "FF00AA");
  assert.equal(look.fill, CHAT_LOOK_DEFAULT.fill);
  assert.equal(look.accent, CHAT_LOOK_DEFAULT.accent);
  assert.equal(look.name, CHAT_LOOK_DEFAULT.name);
  assert.equal(look.shape, "cut");
  assert.equal(look.frame, true);
  assert.equal(look.shadow, false);
  for (const shape of CHAT_SHAPES) assert.equal(cleanLook({ shape }).shape, shape);
  // Schnellfarbe ersetzt eine freie Schriftfarbe, die native Anzeige bekommt immer einen Hexwert.
  assert.equal(cleanLook({ color: "gold" }, look).text, "");
  assert.equal(nativeLook(cleanLook({ color: "gold" }, look)).color, CHAT_COLORS.gold);
  assert.equal(nativeLook(look).color, "FF00AA");
  assert.deepEqual(Object.keys(nativeLook(look)).sort(), ["accent", "background", "color", "face", "fill", "font", "frame", "name", "shadow", "shape", "texture", "width"]);

  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-chatlook-"));
  // Ältere Datei ohne windowLook: das Chat-Fenster übernimmt einmal die Gestaltung des Overlays.
  await writeFile(path.join(dir, "chat-translate.json"), JSON.stringify({ defaults: 2, enabled: true, look: { width: 40, color: "cyan" } }));
  const chat = await createChatTranslator({ dir, loadEngine: async () => { throw new Error("nicht gebraucht"); } });
  assert.equal(chat.state().windowLook.width, 40);
  assert.equal(chat.state().windowLook.color, "cyan");
  await chat.setSettings({ windowLook: { shape: "hud", fill: "06140C", lines: 3 } });
  await chat.setSettings({ look: { shape: "round", lines: 9 } });
  const state = chat.state();
  assert.equal(state.windowLook.shape, "hud");
  assert.equal(state.look.shape, "round");
  assert.equal(state.look.fill, CHAT_LOOK_DEFAULT.fill);
  assert.deepEqual(state.shapes, CHAT_SHAPES);
  assert.equal(chat.activeLook().lines, 9);
  await chat.setSettings({ window: true });
  assert.equal(chat.activeLook().lines, 3);
  const saved = JSON.parse(await readFile(path.join(dir, "chat-translate.json"), "utf8"));
  assert.equal(saved.windowLook.shape, "hud");
  assert.equal(saved.look.shape, "round");
  // Übersetzer für alle Spiele (13.12.2026): setLook ändert nur die Overlay-Gestaltung, unbekanntes bleibt beim alten Wert.
  await chat.setLook({ texture: "carbon", face: "Consolas", font: 22 });
  await chat.setLook({ texture: "bild.png", face: "a;b" });
  assert.equal(chat.state().look.texture, "carbon");
  assert.equal(chat.state().look.face, "Consolas");
  assert.equal(chat.state().look.font, 22);
  assert.equal(chat.state().windowLook.texture, "none");
});

test("Smileys bleiben, unveränderte Ausgaben gelten nicht als Übersetzung (Chat 23.11.2026)", () => {
  assert.equal(keepEmotes("write me please something in your language :D", "Schreibe mir bitte etwas in deiner Sprache:"), "Schreibe mir bitte etwas in deiner Sprache :D");
  assert.equal(keepEmotes(":D hi xD <3", "Hallo"), ":D Hallo xD <3");
  assert.equal(keepEmotes("hi 😂😂", "Hallo 😂😂"), "Hallo 😂😂");
  assert.equal(keepEmotes("ok", "Ok"), "Ok");
  assert.equal(sameText("gristdi oide wuaschthaud", "Gristdi oide wuaschthaud."), true);
  assert.equal(sameText("merhaba", "Hi"), false);
  assert.equal(detectLanguage("ficken dicken"), "de");
  assert.equal(detectLanguage("gegen"), "de");
});

test("Neue Modelle starten den Worker neu, Abstürze werden aufgefangen (Failed to allocate memory)", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-chat3-"));
  const exe = path.join(root, "game", "bin", "win64", "cs2.exe");
  await mkdir(path.join(root, "game", "csgo", "cfg"), { recursive: true });
  const bytes = Buffer.from("modell");
  const hash = createHash("sha256").update(bytes).digest("hex");
  const original = structuredClone(CHAT_MODELS);
  const keys = ["ruen", "ende", "esen", "iten", "plen", "pten"];
  for (const key of keys) for (const part of Object.keys(CHAT_MODELS[key])) if (part !== "config") Object.assign(CHAT_MODELS[key][part], { size: bytes.length, sha256: hash });
  try {
    const engines = [];
    let crash = false;
    const loadEngine = async () => ({
      TranslatorBacking: class { constructor() { this.models = new Map(); } },
      BatchTranslator: class {
        constructor(_o, backing) { this.backing = backing; this.deleted = false; this.models = backing.loadModelRegistery(); engines.push(this); }
        async translate({ from, to, text }) { if (crash) { crash = false; throw new Error("Failed to allocate memory on CPU"); } return { target: { text: `[${from}>${to}]${text}` } }; }
        delete() { this.deleted = true; }
      },
    });
    const chat = await createChatTranslator({ dir: path.join(root, "p"), cacheDir: path.join(root, "c"), cs2Exe: exe, request: async () => fakeResponse(bytes), loadEngine });
    await chat.setSettings({ enabled: true });
    const lines = ["[ALL] A\u200e: давай быстрее", "[ALL] B\u200e: hola amigos, vamos a", "[ALL] C\u200e: ciao andiamo bene", "[ALL] D\u200e: Dobra robota, idziemy na B", "[ALL] E\u200e: não você obrigado vamos"];
    for (const line of lines) { chat.feed(line); await chat.idle(); }
    assert.ok(chat.messages().every((m) => m.status === "done"), JSON.stringify(chat.messages()));
    // Jedes neue Modell: neuer Worker, der alte wird beendet; nie mehr als MAX_LOADED_MODELS geladen.
    assert.equal(engines.length, lines.length);
    assert.ok(engines.slice(0, -1).every((e) => e.deleted));
    const loaded = (await engines.at(-1).models).length;
    assert.ok(loaded <= MAX_LOADED_MODELS, String(loaded));
    // Absturz im Worker: Zeile meldet Fehler, die nächste läuft mit frischem Worker.
    crash = true;
    chat.feed("[ALL] E\u200e: não você obrigado vamos");
    await chat.idle();
    assert.equal(chat.messages()[0].status, "error");
    chat.feed("[ALL] E\u200e: não você obrigado vamos");
    await chat.idle();
    assert.equal(chat.messages()[0].status, "done");
    assert.equal(engines.length, lines.length + 1);
    chat.close();
    assert.ok(engines.at(-1).deleted);
  } finally {
    for (const key of Object.keys(original)) CHAT_MODELS[key] = original[key];
  }
});

test("Einfache Spielsätze auf Spanisch, Portugiesisch und Englisch werden erkannt (Windows-Test 12.12.2026)", () => {
  assert.equal(detectLanguage("no tengo munición, cúbreme mientras recargo"), "es");
  assert.equal(detectLanguage("alguém me cura por favor, estou quase morto"), "pt");
  assert.equal(detectLanguage("estou sem bala"), "pt");
  assert.equal(detectLanguage("he's one shot, finish him behind the crates", { assumeEnglish: false }), "en");
  assert.equal(detectLanguage("gg"), "");
});

test("Ausdrücke bleiben unübersetzt: Platzhalter hin und zurück, sonst Original (Nutzerwunsch 13.12.2026)", () => {
  const held = holdWords("gg wp, rush B now", ["gg", "rush B"]);
  assert.equal(held.text, "ZQ1 wp, ZQ2 now");
  assert.equal(held.restore("ZQ1 gut gespielt, ZQ 2 jetzt"), "gg gut gespielt, rush B jetzt");
  assert.equal(held.restore("gut gespielt"), null, "Platzhalter verloren: Original zeigen");
  assert.equal(holdWords("hallo", []).restore("hello"), "hello");
  assert.equal(holdWords("pass", ["ass"]).text, "pass", "nur ganze Wörter");
  // Sternchen gehen nie ans Modell, sonst rät es ein Schimpfwort (Nutzer-PC 13.12.2026).
  const stars = holdWords("you are such a **** gg", ["gg"]);
  assert.equal(stars.text, "you are such a ZQ1 ZQ2");
  assert.equal(stars.restore("du bist so ein ZQ1 ZQ2"), "du bist so ein **** gg");
  assert.equal(maskWords("Du Noob, noobish", ["noob"]), "Du ****, noobish");
});

test("Zensierte Stellen erreichen den Übersetzer nie als Sternchen (Nutzer-PC 13.12.2026)", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-mask-"));
  const seen = [];
  const precise = { wanted: () => true, translate: async (text) => { seen.push(text); return text.replace("our healer is a", "unser Heiler ist ein").replace("today", "heute").replace("noob", "Noob"); } };
  const chat = await createChatTranslator({ dir, loadEngine: async () => { throw new Error("nicht gebraucht"); }, precise });
  await chat.setLanguage("de");
  chat.addChat({ name: "A", text: "our healer is a **** today", maskWords: ["noob"] });
  chat.addChat({ name: "B", text: "our healer is a noob today", maskWords: ["noob"] });
  await chat.idle();
  assert.ok(seen.length >= 1 && seen.every((t) => !t.includes("*")), JSON.stringify(seen));
  for (const m of chat.messages()) if (m.status === "done") assert.ok(!/noob/i.test(m.translated) && m.translated.includes("****"), m.translated);
  assert.ok(chat.messages().some((m) => m.status === "done"), JSON.stringify(chat.messages()));
});

test("Zeilen, die zu lange auf Gemma warten, übersetzt Bergamot (Nutzer-PC 13.12.2026, eingebaute Grafik)", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-stale-"));
  const bytes = Buffer.from("modell"), hash = createHash("sha256").update(bytes).digest("hex");
  const original = structuredClone(CHAT_MODELS);
  for (const part of Object.keys(CHAT_MODELS.ende)) if (part !== "config") Object.assign(CHAT_MODELS.ende[part], { size: bytes.length, sha256: hash });
  let clock = 1_000_000, chat;
  const seen = [];
  // Langsame Karte: jede Zeile dauert 10 s.
  const precise = { wanted: () => true, translate: async (text) => {
    seen.push(text);
    if (/slow/i.test(text)) { await new Promise((r) => setTimeout(r, 300)); return "Langsam"; }
    clock += 10_000; return /same/i.test(text) ? text : "Hallo zusammen, wie geht es euch";
  } };
  const loadEngine = async () => ({
    TranslatorBacking: class { constructor() { this.models = new Map(); } },
    BatchTranslator: class { async translate({ text }) { if (/broken/i.test(text)) throw new Error("kaputt"); if (/unchanged/i.test(text)) return { target: { text } }; return { target: { text: `B:${text}` } }; } delete() {} },
  });
  let downloads = 0;
  try {
    chat = await createChatTranslator({ dir: path.join(root, "p"), cacheDir: path.join(root, "c"), now: () => clock, precise, request: async () => { downloads += 1; return fakeResponse(bytes); }, loadEngine });
    await chat.setLanguage("de");
    // Ohne geladenes Bergamot-Modell bleibt auch eine wartende Zeile bei Gemma (kein Download mitten in der Schlange).
    chat.addChat({ name: "A", text: "hello everyone how are you doing today" });
    chat.addChat({ name: "B", text: "hello again everyone how are you" });
    await chat.idle();
    assert.equal(seen.length, 2, JSON.stringify(seen));
    // Gemma gibt den Text unverändert zurück: Bergamot übersetzt, Modell ist danach geladen.
    chat.addChat({ name: "C", text: "same words from the team here" });
    chat.addChat({ name: "D", text: "see you all later my friends" });
    await chat.idle();
    const late = chat.messages().find((m) => m.name === "D");
    assert.equal(late.engine, "bergamot", JSON.stringify(chat.messages()));
    assert.equal(late.translated, "B:See you all later my friends");
    assert.equal(seen.length, 3, JSON.stringify(seen));
    // Eine Gemma-Zeile, die über ihre Frist läuft, hält die Schlange nicht auf: sie und die folgenden nimmt Bergamot.
    chat.addChat({ name: "E", text: "slow line from the enemy team" });
    chat.addChat({ name: "F", text: "next line comes right after it" });
    clock += STALE_MS - 20;
    await chat.idle();
    assert.deepEqual(["E", "F"].map((n) => chat.messages().find((m) => m.name === n).engine), ["bergamot", "bergamot"]);
    assert.equal(seen.length, 4, JSON.stringify(seen));
    // Scheitert Bergamot nach der Übergabe, gilt die Gemma-Antwort doch noch (keine Zeile geht verloren), ohne Download.
    const before = downloads;
    chat.addChat({ name: "G", text: "slow broken line from the enemy" });
    clock += STALE_MS - 20;
    await chat.idle();
    const g = chat.messages().find((m) => m.name === "G");
    assert.deepEqual([g.engine, g.translated], ["gemma", "Langsam"], JSON.stringify(g));
    assert.equal(downloads, before);
    // Gibt Bergamot nach der Übergabe nur den Ausgangstext zurück, gilt die spätere Gemma-Antwort.
    chat.addChat({ name: "H", text: "slow unchanged line from them" });
    clock += STALE_MS - 20;
    await chat.idle();
    const h = chat.messages().find((m) => m.name === "H");
    assert.deepEqual([h.engine, h.translated], ["gemma", "Langsam"], JSON.stringify(h));
  } finally {
    chat?.close();
    for (const key of Object.keys(original)) CHAT_MODELS[key] = original[key];
  }
});

test("Abgeschnitten gelesene Zeile wird durch die ganze ersetzt (Nutzer-PC 13.12.2026, Overlay über dem Chat)", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-cut-"));
  const chat = await createChatTranslator({ dir, loadEngine: async () => { throw new Error("nicht gebraucht"); } });
  await chat.setLanguage("en");
  chat.addChat({ name: "A", text: "I have no ammo" });
  chat.addChat({ name: "B", text: "I have no" });
  chat.addChat({ name: "A", text: "I have no ammo left" });
  await chat.idle();
  const texts = chat.messages().map((m) => `${m.name}:${m.text}`);
  assert.deepEqual(texts, ["A:I have no ammo left", "B:I have no"]);
  // Eigene kurze Rufe bleiben: kein Wortanfang oder nur ein Wort.
  chat.addChat({ name: "C", text: "go" });
  chat.addChat({ name: "C", text: "good game" });
  chat.addChat({ name: "D", text: "go" });
  chat.addChat({ name: "D", text: "go mid" });
  await chat.idle();
  assert.equal(chat.messages().filter((m) => m.name === "C" || m.name === "D").length, 4);
  // Overlay schneidet meist mitten im Wort, am Rand mit Lesefehler (Nutzer-PC 13.12.2026).
  const pairs = [["watch out behin", "watch out behind you"], ["let us defend th", "let us defend this point first"],
    ["do not go there a", "do not go there alone"], ["I will open the g", "I will open the gate for you"],
    ["heal me before tF", "heal me before the next fight"]];
  for (const [i, [cut, full]] of pairs.entries()) { chat.addChat({ name: `P${i}`, text: cut }); chat.addChat({ name: `P${i}`, text: full }); }
  await chat.idle();
  for (const [i, [, full]] of pairs.entries()) assert.deepEqual(chat.messages().filter((m) => m.name === `P${i}`).map((m) => m.text), [full]);
  // Beide Zeilen gleichzeitig im Foto: zwei echte Nachrichten (PC-Test „wait here“).
  chat.addChat({ name: "Mara", text: "wait here", visible: ["[Team] Mara: wait here"] });
  chat.addChat({ name: "Mara", text: "wait here for our healer", visible: ["[Team] Mara: wait here", "[Team] Mara: wait here for our healer"] });
  // Abgeschnittene Zeile ist im neuen Foto nicht mehr da: ersetzen.
  chat.addChat({ name: "Ola", text: "rotate to b now", visible: ["Ola: rotate to b now"] });
  chat.addChat({ name: "Ola", text: "rotate to b now please", visible: ["Ola: rotate to b now please"] });
  await chat.idle();
  assert.deepEqual(chat.messages().filter((m) => m.name === "Mara").map((m) => m.text).sort(), ["wait here", "wait here for our healer"]);
  assert.deepEqual(chat.messages().filter((m) => m.name === "Ola").map((m) => m.text), ["rotate to b now please"]);
  assert.equal(chat.messages().some((m) => "visible" in m), false);
  // Zwei Programme mit gleichem Anzeigenamen löschen sich nichts gegenseitig.
  chat.addChat({ name: "E", text: "push long now", game: "Spiel", app: "spiel-a" });
  chat.addChat({ name: "E", text: "push long now please", game: "Spiel", app: "spiel-b" });
  await chat.idle();
  assert.equal(chat.messages().filter((m) => m.name === "E").length, 2);
  // Zensierte Namen (CodeRabbit #231): Ersetzen und Ausblenden prüfen den gelesenen Absender, nicht „****“.
  chat.addChat({ name: "****", sender: "noob", text: "go now" });
  chat.addChat({ name: "****", sender: "fool", text: "go now please" });
  await chat.idle();
  assert.deepEqual(chat.messages().filter((m) => m.name === "****").map((m) => m.text).sort(), ["go now", "go now please"]);
  chat.forget((name) => name === "noob");
  assert.deepEqual(chat.messages().filter((m) => m.name === "****").map((m) => m.text), ["go now please"]);
  chat.close();
});

test("Zeilen ohne erkannte Sprache warten nicht länger als die Frist auf Gemma", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-nolang-"));
  let clock = 1_000_000;
  const seen = [];
  const precise = { wanted: () => true, translate: async (text) => { seen.push(text); await new Promise((r) => setTimeout(r, 300)); return "Übersetzt"; } };
  const chat = await createChatTranslator({ dir, now: () => clock, precise, loadEngine: async () => { throw new Error("nicht gebraucht"); } });
  await chat.setLanguage("de");
  chat.addChat({ name: "A", text: "can someone drop me a potion" });
  chat.addChat({ name: "B", text: "can someone drop me a potion" });
  clock += STALE_MS - 20;
  await chat.idle();
  assert.equal(seen.length, 1, JSON.stringify(seen));
  assert.deepEqual(chat.messages().map((m) => m.status), ["unknown", "unknown"]);
  chat.close();
});

test("Neues Sprachmodell während der Worker noch lädt: alter Worker wird erst danach beendet, kein Absturz", async () => {
  // Nutzer-PC 13.12.2026: en und es kurz nach dem Start, delete() traf den Platzhalter ohne Worker und beendete den Dienst.
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-retire-"));
  const bytes = Buffer.from("modell"), hash = createHash("sha256").update(bytes).digest("hex");
  const original = structuredClone(CHAT_MODELS);
  for (const key of Object.keys(CHAT_MODELS)) for (const part of Object.keys(CHAT_MODELS[key])) if (part !== "config") Object.assign(CHAT_MODELS[key][part], { size: bytes.length, sha256: hash });
  const rejections = [];
  const onRejection = (e) => rejections.push(e);
  process.on("unhandledRejection", onRejection);
  let chat;
  const deleted = [];
  try {
    const loadEngine = async () => ({
      TranslatorBacking: class { constructor() { this.models = new Map(); } },
      BatchTranslator: class {
        constructor() {
          this.workers = [{ idle: false }]; // wie Bergamot: Platzhalter, bis der Worker geladen ist
          setTimeout(() => { this.workers = [{ idle: true, worker: {} }]; }, 600).unref();
        }
        async translate({ from, to, text }) { return { target: { text: `[${from}>${to}]${text}` } }; }
        async delete() { this.workers.forEach((w) => w.worker.terminate?.()); deleted.push(this); }
      },
    });
    chat = await createChatTranslator({ dir: path.join(root, "p"), cacheDir: path.join(root, "c"), request: async () => fakeResponse(bytes), loadEngine });
    await chat.setSettings({ enabled: true });
    chat.feed("[ALL] Eng‎: where is the bomb, we need to rotate now");
    chat.feed("[ALL] Esp‎: dónde está la bomba, tenemos que rotar ahora");
    await chat.idle();
    await new Promise((r) => setTimeout(r, 900));
    assert.equal(chat.messages().find((m) => m.name === "Esp")?.status, "done");
    assert.deepEqual(rejections, []);
    assert.ok(deleted.length >= 1, "alter Worker wird nach dem Laden beendet");
    assert.ok(deleted.every((t) => t.workers.every((w) => w.worker)), "nie während des Ladens beendet");
  } finally {
    process.off("unhandledRejection", onRejection);
    chat?.close();
    for (const key of Object.keys(original)) CHAT_MODELS[key] = original[key];
  }
});

test("CS2-Chat-Fenster braucht kein eingeschaltetes Overlay, nur den bestätigten Hinweis (Nutzermeldung 17.12.2026)", () => {
  assert.equal(cs2ChatShown({ enabled: true, overlay: false, window: true, accepted: true }), true);
  assert.equal(cs2ChatShown({ enabled: true, overlay: true, window: false, accepted: true }), true);
  assert.equal(cs2ChatShown({ enabled: true, overlay: false, window: true, accepted: false }), false, "ohne Hinweis kein Fenster");
  assert.equal(cs2ChatShown({ enabled: true, overlay: false, window: false, accepted: true }), false);
  assert.equal(cs2ChatShown({ enabled: false, overlay: true, window: true, accepted: true }), false);
  assert.equal(cs2ChatShown(null), false);
});
