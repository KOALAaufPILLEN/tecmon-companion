import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { FEATURES } from "../game-tips.mjs";
import { DOTA_FEATURES } from "../dota-tips.mjs";
import { CFG_CATALOG } from "../cfg-library.mjs";

const root = new URL("../../../", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");

test("Menüentwurf behält statische Optionen und alle dynamischen Tipp-/CFG-Kataloge", () => {
  const html = read("docs/companion-menu-mockup.html");
  const inventory = JSON.parse(html.match(/id="tm-menu-inventory">([\s\S]*?)<\/script>/)[1]);
  const ids = new Set(inventory.sections.flatMap((s) => s.controls.map((c) => c.id)));
  const globalNavigation = new Set(["advanced-toggle", "update-banner-install", "shutdown", "shutdown-yes", "shutdown-no"]);
  const current = read("tools/cs2-companion/public/index.html");
  for (const match of current.matchAll(/<(?:button|input|select|textarea)\b[^>]*\bid="([^"]+)"/g))
    assert.ok(ids.has(match[1]) || globalNavigation.has(match[1]), `Option fehlt: ${match[1]}`);
  for (const feature of [...FEATURES, ...DOTA_FEATURES, ...CFG_CATALOG])
    assert.ok(ids.has(feature.id), `Katalogeintrag fehlt: ${feature.id}`);
  assert.ok(!html.includes("__INVENTORY__"));
  assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/.test(html), "Entwurf verändert keine echten Daten");
  for (const script of html.matchAll(/<script(?![^>]*type=)[^>]*>([\s\S]*?)<\/script>/g))
    assert.doesNotThrow(() => new vm.Script(script[1]));
});

test("Chat-Einstellungen stehen bei ihrem Bereich (Nutzerwunsch 04.12.2026)", () => {
  const menu = read("tools/cs2-companion/public/menu.js");
  const area = (key) => menu.match(new RegExp(`\\['${key}','[^']+',\\[(.*?)\\]\\]`))[1];
  // Seit 13.12.2026 hat der Übersetzer einen eigenen Bereich: Chat aller Spiele, lokale Übersetzer, Overlay und Chat-Fenster;
  // der CS2-Chat-Übersetzer (console.log) steht unter Spiele › CS2 (Nutzerwunsch 13.12.2026, nach der Menüprüfung).
  assert.match(area("translator"), /'#screen-chat','Chat aller Spiele'/);
  assert.match(area("translator"), /'#local-translators','Bergamot und Gemma'/);
  assert.match(area("games"), /'#chat','CS2-Chat-Übersetzer'/);
  assert.match(area("translator"), /\['#chat-overlay-card','Chat-Overlay'\]/);
  assert.match(area("translator"), /'#chat-fenster'/);
  assert.match(area("customize"), /'#tecmon-sprechblase'/);
  assert.match(read("tools/cs2-companion/public/app.js"), /\(\$\('tecmon-sprechblase'\)\|\|\$\('figur'\)\)\?\.append\(appearanceBlock\)/);
  const html = read("tools/cs2-companion/public/index.html");
  for (const id of ["chat-overlay-card", "chat-fenster", "chat-look-window-slot", "chat-window-need"]) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(!/\.chat-check\{[^}]*white-space:nowrap[^}]*\}[\s\S]*$/.test(read("tools/cs2-companion/public/style.css").split("Im Menü nie seitwärts scrollen")[1] || ""), "kein nowrap nach der Breitenregel");
});
