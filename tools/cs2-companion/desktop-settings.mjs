// Einstellungen der Desktop-Figur (TecMon.cs): bleiben über Neustarts und Updates erhalten.
// Gespeichert in desktop.json im Profilordner. Die Figur liest sie aus /api/state (`desktop`)
// und schreibt Änderungen über POST /api/desktop/settings; das Fenster (Linksklick) ebenso.
// „Mit Windows starten“ setzt die Figur selbst im Benutzer-Autostart (HKCU\…\Run).
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

/** "high" = Echtzeit-3D aus der GLB, "low" = vorab gerenderte Bilder. */
export const DESKTOP_QUALITIES = ["high", "low"];
/**
 * Ansicht der Companion-Oberfläche (Nutzerwunsch 25.11.2026): "simple" zeigt nur das Nötigste mit
 * kurzen Erklärungen, "advanced" alle Einstellungen einzeln. Neue Installationen wählen im Setup
 * (Standard „Einfach“); ältere Installationen ohne Feld behalten „Erweitert“, damit nichts verschwindet.
 */
export const UI_MODES = ["simple", "advanced"];
/** Stand des Einsteiger-Tutorials. Kleiner als TUTORIAL_VERSION = beim nächsten Öffnen zeigen. */
export const TUTORIAL_VERSION = 2;
export const MAX_FAVORITES = 40;
/* Sprache der Oberfläche (Nutzerwunsch 13.12.2026): feste Liste, nur anhängen, gleich LANGUAGES in public/i18n.js.
   Deutsch ist Quellsprache und Standard; Kataloge liegen in public/i18n/<sprache>.json. */
export const UI_LANGUAGES = ["de", "en", "es", "fr", "pt", "pl", "tr", "ru"];
export const MOTION_MODES = ["still", "chill", "hyper"];
export const MENU_KEYS = ["none", ...Array.from({length:12},(_,i)=>`F${i+1}`), ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", "Home", "End", "Insert", "PageUp", "PageDown", "Pause"];
/**
 * Mausblick (Kopf und Augen folgen der Maus) ist seit 0.56 standardmäßig an (Nutzerwunsch 28.11.2026).
 * Dateien ohne passendes `lookDefaults` bekommen den neuen Standard einmal; danach gilt nur, was man selbst schaltet.
 */
export const LOOK_DEFAULTS = 1;
/** Formen der TecMon-Sprechblase (nur anhängen; der native Renderer kennt jede Kennung). */
export const BUBBLE_STYLES = ["classic", "round", "flat", "hud", "comic", "pixel"];
/** "figure" = Blase hängt an der Figur, "free" = eigene, frei verschiebbare Position (bubblePos). */
export const BUBBLE_ANCHORS = ["figure", "free"];
export const APPEARANCE_DEFAULTS=Object.freeze({figureSize:100,bubbleSize:100,chatSize:100,bubbleStyle:'classic',bubbleBackground:'1B1626',bubbleAccent:'E8C573',bubbleText:'F3F1F7',bubbleGlow:true,bubbleOpacity:100,bubbleAnchor:'figure',bubblePos:null,infoPanel:false,infoPanelPos:null,infoPanelLines:4});
/* Spielerkennung je Programm (Nutzerwunsch 17.12.2026): Prozessname (klein, ohne .exe) → "game" (immer Spiel) oder
   "exclude" (nie Spiel, z. B. Werkzeuge aus Steam-Ordnern). Fehlt ein Name, entscheidet die Figur automatisch. */
export const GAME_RULES = ["game", "exclude"];
export const MAX_GAME_RULES = 64;
export const GAME_APP = /^[a-z0-9][a-z0-9 ._()&+'-]{0,63}$/;
export function cleanGameApp(value) {
  const name = typeof value === "string" ? value.trim().toLowerCase().replace(/\.exe$/, "") : "";
  return GAME_APP.test(name) ? name : "";
}
export const DESKTOP_DEFAULTS = Object.freeze({ ...APPEARANCE_DEFAULTS, gameRules: Object.freeze({}), followMouse: true, lookDefaults: LOOK_DEFAULTS, quality: "high", motion: "chill", gameEconomy: true, wander: true, animate: true, foreground: true, autostart: false, chatPos: null, chatWindowPos: null, ui: "advanced", tutorial: TUTORIAL_VERSION, bubblePlacement: "both", menuKey: "none", menuModifier: "none", favorites: [], language: "de", streamSafe: false });
/* streamSafe (Nutzerwunsch 17.12.2026, Standard aus): Figur, Sprechblasen, Menü und Overlays fehlen in Aufnahmen und
   Streams (Windows SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE). Gilt auch für TecMons eigene Clips. */
const FLAGS = ["followMouse", "animate", "foreground", "autostart", "gameEconomy", "streamSafe"];

const LIMIT = 100000;
function chatPosition(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
    && Number.isInteger(value.x) && Number.isInteger(value.y) && Math.abs(value.x) <= LIMIT && Math.abs(value.y) <= LIMIT;
}

/** Nur bekannte Felder mit gültigen Werten übernehmen; alles andere bleibt wie vorher. */
export function cleanDesktopSettings(input, previous = DESKTOP_DEFAULTS) {
  const next = { ...DESKTOP_DEFAULTS, ...previous };
  if (!input || typeof input !== "object" || Array.isArray(input)) return next;
  if (DESKTOP_QUALITIES.includes(input.quality)) next.quality = input.quality;
  for(const [key,min,max] of [['figureSize',50,200],['bubbleSize',75,175],['chatSize',75,175]])
    if(Number.isInteger(input[key])&&input[key]>=min&&input[key]<=max)next[key]=input[key];
  if(BUBBLE_STYLES.includes(input.bubbleStyle))next.bubbleStyle=input.bubbleStyle;
  for(const [key,min,max] of [['bubbleOpacity',40,100],['infoPanelLines',2,8]])
    if(Number.isInteger(input[key])&&input[key]>=min&&input[key]<=max)next[key]=input[key];
  if(BUBBLE_ANCHORS.includes(input.bubbleAnchor))next.bubbleAnchor=input.bubbleAnchor;
  if(typeof input.infoPanel==='boolean')next.infoPanel=input.infoPanel;
  // Freie Positionen (linke obere Ecke in Windows-Bildschirmkoordinaten); null = Standardplatz.
  for(const key of ['bubblePos','infoPanelPos']){
    if(input[key]===null)next[key]=null;
    else if(chatPosition(input[key]))next[key]={x:input[key].x,y:input[key].y};
  }
  for(const key of ['bubbleBackground','bubbleAccent','bubbleText'])if(typeof input[key]==='string'&&/^[a-f0-9]{6}$/i.test(input[key]))next[key]=input[key].toUpperCase();
  if(typeof input.bubbleGlow==='boolean')next.bubbleGlow=input.bubbleGlow;
  // Alte Clients behalten ihren Schalter; neue Clients wählen einen Bewegungsmodus.
  // Explizite Modi haben Vorrang. wander bleibt nur als kompatibles abgeleitetes Feld.
  if (MOTION_MODES.includes(input.motion)) next.motion = input.motion;
  else if (typeof input.wander === "boolean") next.motion = input.wander ? "chill" : "still";
  next.wander = next.motion !== "still";
  for (const key of FLAGS) if (typeof input[key] === "boolean") next[key] = input[key];
  if (UI_MODES.includes(input.ui)) next.ui = input.ui;
  if (UI_LANGUAGES.includes(input.language)) next.language = input.language;
  if (["pet", "game", "both"].includes(input.bubblePlacement)) next.bubblePlacement = input.bubblePlacement;
  if (MENU_KEYS.includes(input.menuKey)) next.menuKey = input.menuKey;
  if (["none", "Control", "Alt", "Shift", "Win"].includes(input.menuModifier)) next.menuModifier = input.menuModifier;
  // Favoriten im Menü (Nutzerwunsch 13.12.2026): nur Karten-Kennungen, keine Pfade oder Texte; Reihenfolge bleibt.
  if (Array.isArray(input.favorites) && input.favorites.length <= MAX_FAVORITES)
    next.favorites = [...new Set(input.favorites.filter((k) => typeof k === "string" && /^[a-z0-9-]{1,40}$/.test(k)))];
  if (Number.isInteger(input.tutorial) && input.tutorial >= 0 && input.tutorial <= TUTORIAL_VERSION) next.tutorial = input.tutorial;
  // Position des Chat-Overlays (linke untere Ecke in Windows-Bildschirmkoordinaten, auch zweiter Bildschirm); null = unten mittig.
  // Chat-Fenster hat seit 04.12.2026 eine eigene Position (gleiches Format), damit Overlay und Fenster getrennt bleiben.
  if (input.gameRules === null) next.gameRules = {};
  else if (input.gameRules && typeof input.gameRules === "object" && !Array.isArray(input.gameRules)) {
    const rules = {};
    for (const [key, value] of Object.entries(input.gameRules)) {
      const name = cleanGameApp(key);
      if (name && GAME_RULES.includes(value) && Object.keys(rules).length < MAX_GAME_RULES) rules[name] = value;
    }
    next.gameRules = rules;
  }
  for (const key of ["chatPos", "chatWindowPos"]) {
    if (input[key] === null) next[key] = null;
    else if (chatPosition(input[key])) next[key] = { x: input[key].x, y: input[key].y };
  }
  return next;
}

export async function createDesktopSettings(dir) {
  const file = path.join(dir, "desktop.json");
  let current = cleanDesktopSettings(null);
  try {
    const raw = JSON.parse(await readFile(file, "utf8"));
    current = cleanDesktopSettings(raw);
    if (raw?.lookDefaults !== LOOK_DEFAULTS) current.followMouse = true;
  } catch { /* noch nichts gespeichert */ }
  let queue=Promise.resolve();
  return {
    get: () => ({ ...current }),
    set(input) {const operation=queue.catch(()=>{}).then(async()=>{
      const next = cleanDesktopSettings(input, current);
      if (JSON.stringify(next) === JSON.stringify(current)) return { ...current };
      await mkdir(dir, { recursive: true });
      const temporary = `${file}.${randomUUID()}.tmp`;
      await writeFile(temporary, JSON.stringify(next), { mode: 0o600 });
      await rename(temporary, file);
      current = next;
      return { ...current };
    });queue=operation;return operation;},
  };
}
