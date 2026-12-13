import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import vm from "node:vm";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";
import { cleanDesktopSettings, UI_LANGUAGES } from "../desktop-settings.mjs";
import { createCompanion, localizePage, catalogScript } from "../server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(here, "..", "public");
/* public/i18n.js ist ein Browser-Skript; im Test mit eigenem module-Objekt laden (das Paket ist type: module). */
const i18nModule = { exports: {} };
vm.runInNewContext(await readFile(path.join(pub, "i18n.js"), "utf8"), { module: i18nModule });
const i18n = i18nModule.exports;
const catalogs = Object.fromEntries(await Promise.all(UI_LANGUAGES.filter((l) => l !== "de").map(async (l) => [l, JSON.parse(await readFile(path.join(pub, "i18n", `${l}.json`), "utf8"))])));
const tags = (s) => (s.match(/<\/?[a-z]+\b[^>]*>/gi) || []).map((t) => t.toLowerCase()).sort().join("|");
const holes = (s) => (s.match(/\{\d+\}/g) || []).sort().join("|");
const wanted = (s) => /[A-Za-zÄÖÜäöüß]{2}/.test(s);

test("Sprachen: Einstellung, Browser und Figur kennen dieselbe feste Liste, Deutsch ist Standard", async () => {
  assert.deepEqual([...i18n.LANGUAGES].map((l) => l[0]), [...UI_LANGUAGES]);
  assert.equal(UI_LANGUAGES[0], "de");
  const native = await readFile(path.join(here, "..", "windows", "TecMon.cs"), "utf8");
  const list = /static readonly string\[\] Languages=\{([^}]*)\}/.exec(native)[1].match(/"([a-z]+)"/g).map((x) => x.slice(1, -1));
  assert.deepEqual(list, UI_LANGUAGES);
  assert.equal(cleanDesktopSettings(null).language, "de");
  assert.equal(cleanDesktopSettings({ language: "en" }).language, "en");
  assert.equal(cleanDesktopSettings({ language: "../en" }, { language: "fr" }).language, "fr", "unbekannte Sprache bleibt beim alten Wert");
});

test("Kataloge: nur Texte, gleiche Platzhalter und Auszeichnungen wie das Deutsche", () => {
  for (const [lang, table] of Object.entries(catalogs)) {
    assert.ok(Object.keys(table).length > 1000, `${lang}: Katalog zu klein`);
    for (const [key, value] of Object.entries(table)) {
      assert.equal(typeof value, "string", `${lang}: ${key}`);
      assert.ok(value.trim(), `${lang}: leer bei ${key}`);
      assert.equal(tags(value), tags(key), `${lang}: Auszeichnung bei ${key}`);
      assert.equal(holes(value), holes(key), `${lang}: Platzhalter bei ${key}`);
      assert.doesNotMatch(value, /<(script|img|a|iframe|style)\b|on\w+=/i, `${lang}: kein aktives HTML bei ${key}`);
    }
  }
});

/* Jeder feste Text der Seite und jeder Menüname braucht eine Übersetzung in jeder Sprache. Fehlt einer, zeigt
   die Meldung die deutschen Schlüssel; neue Texte gehören in alle Kataloge unter public/i18n/. */
test("Kataloge decken alle festen Texte der Seite und des Menüs ab", async () => {
  const { document } = parseHTML(await readFile(path.join(pub, "index.html"), "utf8"));
  const keys = new Set();
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "KBD", "PRE", "svg", "SVG"]);
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { if (wanted(c.textContent)) keys.add(i18n.norm(c.textContent)); continue; }
      if (c.nodeType !== 1 || SKIP.has(c.tagName) || c.getAttribute("translate") === "no") continue;
      for (const a of ["title", "placeholder", "aria-label", "alt"]) if (c.getAttribute(a) && wanted(c.getAttribute(a))) keys.add(i18n.norm(c.getAttribute(a)));
      const unit = i18n.unitKey(c);
      if (unit) keys.add(unit); else walk(c);
    }
  };
  walk(document.body);
  const menu = await readFile(path.join(pub, "menu.js"), "utf8");
  const block = (name) => menu.slice(menu.indexOf(`const ${name}=`), menu.indexOf("};", menu.indexOf(`const ${name}=`)));
  for (const m of block("hints").matchAll(/:'([^']+)'/g)) keys.add(m[1]);
  for (const m of menu.slice(menu.indexOf("const groups=["), menu.indexOf("];", menu.indexOf("const groups=["))).matchAll(/'([^'#.\[][^']*[a-zäöü][^']*)'/g)) if (!/^[a-z0-9-]+$/.test(m[1]) && m[1] !== "auch") keys.add(m[1]);
  for (const m of block("heads").matchAll(/:'([^']+)'/g)) keys.add(m[1]);
  for (const [lang, table] of Object.entries(catalogs)) {
    const t = i18n.create(table, lang);
    const missing = [...keys].filter((k) => t.lookup(k) == null);
    assert.deepEqual(missing, [], `${lang}: fehlende Übersetzungen`);
  }
});

test("Übersetzer: Textknoten, Zahlen, Absätze mit Auszeichnung, translate=no und Rücklesen", () => {
  const { document } = parseHTML(`<html lang="en"><body><h2 id="h">Rundentipps sind aus</h2><p id="p">Mit <kbd>Strg</kbd> speichern.</p>
    <span id="lvl">Level 4</span><ul translate="no"><li id="chat">Start</li></ul><input id="i" placeholder="Option suchen"><button id="b">Start</button>
    <p id="bad">Hallo <b>Welt</b></p></body></html>`);
  const t = i18n.create({ "Rundentipps sind aus": "Round tips are off", "Mit <kbd>Strg</kbd> speichern.": "Save with <kbd>Ctrl</kbd>.", "Level {0}": "Level {0}!", "Start": "Home", "Option suchen": "Search option", "Hallo <b>Welt</b>": "Hello <i>world</i>" }, "en");
  t.apply(document.body);
  const $ = (id) => document.getElementById(id);
  assert.equal($("h").textContent, "Round tips are off");
  assert.equal(t.text($("h")), "Rundentipps sind aus", "Code liest weiter den deutschen Zustand");
  assert.equal($("p").innerHTML, "Save with <kbd>Ctrl</kbd>.");
  assert.equal($("lvl").textContent, "Level 4!");
  assert.equal($("chat").textContent, "Start", "translate=no bleibt unverändert");
  assert.equal($("b").textContent, "Home");
  assert.equal($("i").getAttribute("placeholder"), "Search option");
  assert.equal($("bad").innerHTML, "Hallo <b>Welt</b>", "andere Auszeichnung wird nicht übernommen");
  assert.equal(t.t("Ansicht Einfach · Start"), "Ansicht Einfach · Home");
  assert.equal(t.format("Level {0}", 7), "Level 7!");
  assert.equal(i18n.create({ Start: "Home" }, "de").t("Start"), "Start", "Deutsch übersetzt nie");
});

test("Seite: gewählte Sprache lädt ihren Katalog als eigene Datei, CSP bleibt streng", async (t) => {
  assert.equal(localizePage('<html lang="de"><head></head>', "de", {}), '<html lang="de"><head></head>');
  assert.equal(localizePage('<html lang="de"><head></head>', "xx", {}), '<html lang="de"><head></head>');
  assert.match(catalogScript({ "a</script>": "b" }), /^window\.TECMON_I18N=\{"a\\u003c\/script>":"b"\};/);
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-i18n-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { server, token } = await createCompanion({ dataDir: dir, detectTools: async () => ({}) });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let page = await (await fetch(base + "/")).text();
  assert.match(page, /<html lang="de">/);
  assert.doesNotMatch(page, /\/i18n\/[a-z]{2}\.js/);
  const saved = await fetch(base + "/api/desktop/settings", { method: "POST", headers: { "x-tecmon-token": token, "content-type": "application/json" }, body: JSON.stringify({ language: "en" }) });
  assert.equal((await saved.json()).desktop.language, "en");
  const response = await fetch(base + "/");
  assert.match(response.headers.get("content-security-policy"), /script-src 'self';/);
  page = await response.text();
  assert.match(page, /<html lang="en"><head><script src="\/i18n\/en\.js"><\/script>/);
  const script = await (await fetch(base + "/i18n/en.js")).text();
  assert.match(script, /^window\.TECMON_I18N=\{/);
  const json = await (await fetch(base + "/i18n/en.json")).json();
  assert.equal(json["Spiele"], catalogs.en["Spiele"]);
  assert.equal((await fetch(base + "/i18n/xx.js")).status, 401, "unbekannte Sprache ist keine Datei");
  assert.equal((await fetch(base + "/i18n/../server.mjs")).status, 401);
});

/* Das Setup fragt zuerst die Sprache und übersetzt danach jeden Text über T()/F() aus denselben Katalogen
   (aus dem Installer-Paket). Jeder feste Setup-Text braucht deshalb einen Eintrag in jeder Sprache. */
test("Kataloge decken alle Texte des Setups ab", async () => {
  const native = await readFile(path.join(here, "..", "windows", "TecMon.cs"), "utf8");
  const start = native.indexOf("class SetupWindow : Form {");
  const end = native.indexOf("// Native Windows desktop host", start);
  assert.ok(start > 0 && end > start, "SetupWindow nicht gefunden");
  const keys = new Set();
  for (const m of native.slice(start, end).matchAll(/\b(?:T|F|report)\("((?:[^"\\]|\\.)*)"/g)) {
    const key = JSON.parse(`"${m[1]}"`);
    if (wanted(key)) keys.add(key);
  }
  assert.ok(keys.size > 60, `zu wenige Setup-Texte gefunden (${keys.size})`);
  for (const [lang, table] of Object.entries(catalogs)) {
    const missing = [...keys].filter((k) => !(k in table));
    assert.deepEqual(missing, [], `${lang}: Setup-Texte fehlen`);
  }
});
