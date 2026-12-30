import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { UI_LANGUAGES } from "../desktop-settings.mjs";
import { SPRAY, MAP_TIPS, createGameTips } from "../game-tips.mjs";
import { LINES, petLine } from "../personality.mjs";
import { createSpeech, joinList, LOCALES, PLURAL_FORMS, readSpeech, t } from "../speech.mjs";
import { workState } from "../work-status.mjs";
import { speechKeys } from "./speech-keys.mjs";

const LANGS = UI_LANGUAGES.filter((lang) => lang !== "de");
const tables = Object.fromEntries(LANGS.map((lang) => [lang, readSpeech(lang)]));
const holes = (text) => [...new Set([...text.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join("|");
const speaking = (lang) => createSpeech({ language: () => lang });
/** Wörter, die in keiner der sieben Sprachen vorkommen. */
const GERMAN = /[ßä]|(?<!\p{L})(dein|deine|nicht|und|ist|wird|mit|für|kein|keine|Runde|Gegner)(?!\p{L})/u;

/* Fehlt ein Text, zeigt die Meldung den deutschen Schlüssel. Neue Tipps und Sprüche gehören in alle Dateien unter
   public/i18n/speech/, entfernte Texte wieder heraus. */
test("Sprechtexte: jede Sprache hat genau die Texte aus dem Code", async () => {
  const keys = await speechKeys();
  assert.ok(keys.length > 800, `zu wenige Texte gefunden (${keys.length})`);
  for (const lang of LANGS) {
    assert.deepEqual(keys.filter((key) => !tables[lang][key]?.trim()), [], `${lang}: Texte fehlen`);
    const known = new Set(keys);
    assert.deepEqual(Object.keys(tables[lang]).filter((key) => !known.has(key)), [], `${lang}: Texte ohne Verwendung`);
  }
});

test("Sprechtexte: gleiche Platzhalter und Absätze, Mehrzahlformen passend zur Sprache", () => {
  for (const lang of LANGS) {
    for (const [key, value] of Object.entries(tables[lang])) {
      assert.equal(holes(value), holes(key), `${lang}: Platzhalter bei ${key}`);
      assert.equal(value.split("\n").length, key.split("\n").length, `${lang}: Absätze bei ${key}`);
      assert.doesNotMatch(value, /<[a-z]/i, `${lang}: keine Auszeichnung bei ${key}`);
      for (const [, forms] of value.matchAll(/\{\w+:([^}]*)\}/g)) {
        assert.equal(forms.split("|").length, PLURAL_FORMS[lang].length, `${lang}: Mehrzahl bei ${key}`);
      }
    }
  }
});

/* Der Code liest den Anfang: die Waffe für den passenden Spruch, die Karte wird vor dem Doppelpunkt abgeschnitten. */
test("Sprechtexte: Spray-Tipps behalten die Waffe, Map-Tipps den Kartennamen am Anfang", () => {
  const texts = (value) => (typeof value === "string" ? [value] : Object.values(value).flatMap(texts));
  for (const lang of LANGS) {
    for (const key of [...texts(SPRAY), ...texts(MAP_TIPS)]) {
      const start = /^[^:]{2,20}:/.exec(key)?.[0];
      if (start) assert.ok(tables[lang][key].startsWith(start), `${lang}: Anfang bei ${key}`);
    }
  }
});

test("Sprechtexte: kein deutscher Text in den anderen Sprachen", () => {
  for (const lang of LANGS) {
    const left = Object.values(tables[lang]).filter((value) => GERMAN.test(value));
    assert.deepEqual(left, [], lang);
  }
});

test("Mehrzahl, Zahlenformat und Aufzählung je Sprache", () => {
  const load = () => ({ "{n} {n:Kill|Kills}": "{n} {n:zabójstwo|zabójstwa|zabójstw}", "{items} und {last}": "{items} i {last}" });
  const pl = createSpeech({ language: () => "pl", load });
  const say = (n) => pl.run(() => t("{n} {n:Kill|Kills}", { n }));
  assert.deepEqual([say(1), say(3), say(5), say(22)], ["1 zabójstwo", "3 zabójstwa", "5 zabójstw", "22 zabójstwa"]);
  assert.equal(pl.run(() => joinList(["A", "B", "C"])), "A, B i C");
  assert.equal(t("{n} {n:Kill|Kills}", { n: 1 }), "1 Kill", "außerhalb von run() bleibt es deutsch");
  assert.equal(speaking("en").run(() => t("{money}", { money: 16000 })), (16000).toLocaleString(LOCALES.en));
  assert.throws(() => pl.run(() => { throw new Error("x"); }));
  assert.equal(t("{n} {n:Kill|Kills}", { n: 2 }), "2 Kills", "nach einem Fehler gilt wieder Deutsch");
});

test("Fehlende Einträge und unbekannte Sprachen bleiben deutsch", () => {
  assert.equal(createSpeech({ language: () => "pl", load: () => ({}) }).run(() => t("Guten Tag, {name}", { name: "A" })), "Guten Tag, A");
  assert.equal(createSpeech({ language: () => "../en" }).run(() => t("Bombe")), "Bombe");
  assert.deepEqual(readSpeech("en", "/gibt/es/nicht"), {});
});

const ME = "76561198000000001";
const frame = (round, phase, money = 800) => ({
  provider: { steamid: ME, timestamp: 1 },
  map: { mode: "competitive", name: "de_mirage", phase: "live", round, team_ct: { score: 2 }, team_t: { score: 1 } },
  round: { phase },
  player: { steamid: ME, team: "T", state: { health: 100, armor: 0, helmet: false, money, equip_value: 200, round_kills: 0, round_killhs: 0, flashed: 0, burning: 0 }, weapons: {}, match_stats: { kills: 5, assists: 1, deaths: 3, mvps: 0, score: 10 } },
});

/** Alle Tipps mehrerer Kaufzeiten in der Sprache, die `language()` gerade nennt. */
function buyTips(language) {
  let time = 1_000_000;
  const tips = createGameTips({ now: () => time, speech: createSpeech({ language }) });
  const seen = new Set();
  for (let round = 1; round < 9; round++) {
    tips.ingest(frame(round, "over", 1900));
    time += 7000;
    for (let i = 0; i < 6; i++) {
      tips.ingest(frame(round, "freezetime", 1900));
      time += 9000;
      const { tip, live } = tips.state();
      if (tip?.text) seen.add(tip.text);
      if (live?.text) seen.add(live.text);
    }
    tips.ingest(frame(round, "live", 1900));
    time += 20_000;
  }
  return [...seen];
}

test("Rundentipps erscheinen in der gewählten Sprache", () => {
  const german = buyTips(() => "de");
  assert.ok(german.length > 4);
  assert.ok(german.some((text) => GERMAN.test(text)), "die Prüfung erkennt Deutsch");
  for (const lang of LANGS) {
    const texts = buyTips(() => lang);
    assert.equal(texts.length, german.length, `${lang}: gleich viele Tipps wie auf Deutsch`);
    assert.deepEqual(texts.filter((text) => GERMAN.test(text) || /\{\w+/.test(text)), [], lang);
    assert.equal(texts.filter((text) => german.includes(text)).length, 0, `${lang}: Tipp blieb deutsch`);
  }
});

test("Ein Sprachwechsel gilt ohne Neustart", () => {
  let lang = "de";
  const speech = createSpeech({ language: () => lang });
  const joke = () => speech.run(() => petLine("normal", "joke", () => 0));
  const german = joke();
  assert.ok(JSON.stringify(LINES).includes(JSON.stringify(german).slice(1, -1)));
  lang = "en";
  assert.equal(joke(), tables.en[german]);
  lang = "de";
  assert.equal(joke(), german);
});

test("Videostatus in jeder Sprache ohne deutsche Reste", () => {
  const jobs = new Map([["a", { id: "a", status: "recording", log: [], createdAt: 1 }]]);
  const german = workState(jobs);
  assert.ok(german?.text || german?.label || german?.step !== undefined, "Status fehlt");
  for (const lang of LANGS) {
    assert.doesNotMatch(JSON.stringify(speaking(lang).run(() => workState(jobs))), GERMAN, lang);
  }
});

/* Fenster der Figur: Alles, was in TecMon.cs über UiText.T/F/Lines oder Balloon läuft, braucht einen Eintrag in den
   UI-Katalogen. Das Malstudio und die Fenster beim Entfernen laufen nicht darüber und bleiben deutsch. */
test("Kataloge decken die Texte der Windows-Figur ab", async () => {
  const native = await readFile(new URL("../windows/TecMon.cs", import.meta.url), "utf8");
  const keys = new Set();
  const collect = (code) => {
    for (const [literal] of code.matchAll(/"(?:[^"\\]|\\.)*"/g)) {
      for (const line of JSON.parse(literal).split("\n")) {
        const key = line.trim().replace(/\s+/g, " ");
        if (/[A-Za-zÄÖÜäöüß]{3}/.test(key) && !SAME.has(key)) keys.add(key);
      }
    }
  };
  /* Markennamen und Feldnamen aus Antworten des Dienstes. */
  const SAME = new Set([
    "TecMon", "TecMon Chat", "TecMon Scoreboard", "TecMon Highlights", "TecMon Stats", "TecMon Clips", "TecMon Update", "Video", "de_", "message", "error", "current", "TECMON · STATS",
  ]);
  for (const match of native.matchAll(/\b(?:UiText\.(?:T|F|Lines)|Balloon|TrayText|new AutoPrompt)\(/g)) {
    let depth = 1, end = match.index + match[0].length, quoted = false;
    const from = end;
    for (; depth; end++) {
      const char = native[end];
      if (quoted) { if (char === "\\") end++; else if (char === '"') quoted = false; }
      else if (char === '"') quoted = true;
      else if (char === "(") depth++;
      else if (char === ")") depth--;
    }
    collect(native.slice(from, end - 1));
  }
  const title = /static string TipTitle\(string category\)\{(.*)\}\}/.exec(native)[1];
  collect([...title.matchAll(/return ("[^"]*")/g)].map((m) => m[1]).join(" "));
  const phases = /StatsPhase=new Dictionary<string,string>\{(.*)\};/.exec(native)[1];
  collect([...phases.matchAll(/,("[^"]*")\}/g)].map((m) => m[1]).join(" "));
  assert.ok(keys.size > 90, `zu wenige Texte gefunden (${keys.size})`);
  for (const lang of LANGS) {
    const table = JSON.parse(await readFile(new URL(`../public/i18n/${lang}.json`, import.meta.url), "utf8"));
    const has = (key) => {
      let n = 0;
      return key in table || key.replace(/\d+(?:[.,:]\d+)*/g, () => `{${n++}}`) in table;
    };
    assert.deepEqual([...keys].filter((key) => !has(key)), [], `${lang}: Texte der Figur fehlen`);
  }
});
