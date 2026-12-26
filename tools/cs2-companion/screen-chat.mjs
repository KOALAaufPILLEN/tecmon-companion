import { readFile, writeFile, rename, mkdir, unlink } from "node:fs/promises";
import { spawn as nodeSpawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { powershellArgs } from "./powershell.mjs";

/**
 * Chat-Übersetzer für alle Spiele (Nutzerentscheid 12.12.2026, Capability-frei, nur lokal).
 *
 * Spiele ohne Chat-Datei (alles außer CS2) lesen wir wie ein Mensch: Der Nutzer markiert einmal den Chatbereich
 * eines Spiels. Solange der Übersetzer an ist und genau dieses Spiel vorn liegt, fotografiert ein lokaler
 * PowerShell-Helfer nur dieses Rechteck (GDI-Kopie, kein Zugriff auf den Spielprozess) und liest es mit der
 * Texterkennung von Windows (Windows.Media.Ocr). Die Bilder liegen nur im Arbeitsspeicher und werden nie
 * gespeichert; neue Zeilen gehen an den vorhandenen lokalen Übersetzer (Bergamot). Kein Hook, keine Injektion,
 * keine Eingaben ans Spiel. Antworten nur über die Zwischenablage.
 */

export const SCREEN_CHAT_NOTICE_VERSION = 1;
export const SCREEN_CHAT_NOTICE = [
  "TecMon liest nur den Chatbereich, den du markierst, und nur solange das Spiel vorn liegt und der Übersetzer an ist.",
  "Die Bilder bleiben im Arbeitsspeicher und werden nie gespeichert oder verschickt. Übersetzt wird offline auf deinem PC.",
  "Gelesen wird per Texterkennung: Namen und einzelne Buchstaben können falsch sein.",
  "TecMon greift nicht ins Spiel ein und drückt keine Tasten. Antworten landen nur in der Zwischenablage.",
  "Manche Anti-Cheat-Systeme oder Turniere verbieten Overlays oder Bildschirmauswertung. Nutzung auf eigenes Risiko, keine Haftung.",
];
export const SCREEN_CHAT_HOTKEY = "Strg+Alt+C";
const SEEN_LINES = 12;
// Nutzerwunsch 17.12.2026 („wenn man 40 Spiele durch hat“): vorher 16. Nur erhöhen, nie senken: ältere Versionen laden
// nur die ersten 16 und verlieren beim nächsten Speichern den Rest.
export const MAX_PROFILES = 64;
export const INTERVAL_RANGE = [500, 3000];
const REGION_MAX = 10000;
const NAME_MAX = 32;
const TEXT_MAX = 400;
const LABEL_MAX = 40;
const SEEN_MS = 15 * 60 * 1000;
const SEEN_MAX = 400;
const RESTART_MS = 5000;

/** Prozessname wie in Windows ohne „.exe“: nur Buchstaben, Ziffern, Punkt, Minus, Unterstrich, Leerzeichen. */
export function cleanApp(value) {
  const app = String(value || "").trim().toLowerCase().replace(/\.exe$/, "");
  if (!/^[a-z0-9 ._-]{1,64}$/.test(app)) return "";
  return app;
}
const cleanLabel = (value, fallback) => String(value || "").replace(/[\x00-\x1f"\\<>]/g, "").trim().slice(0, LABEL_MAX) || fallback;
/** OCR-Sprache als BCP-47-Kennung, etwa „de-DE“, „ru“, „ja“. Leer = Sprachen des Windows-Profils. */
export const cleanOcrLang = (value) => (/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/.test(String(value || "")) ? String(value) : "");

/** Bereich als Anteile des Bildschirms in Zehntausendsteln, damit Windows-Skalierung keine Rolle spielt. */
export function cleanRegion(r) {
  const n = (v) => Math.round(Number(v));
  if (!r || typeof r !== "object") return null;
  const x = n(r.x), y = n(r.y), w = n(r.w), h = n(r.h);
  if (![x, y, w, h].every(Number.isFinite)) return null;
  if (x < 0 || y < 0 || w < 200 || h < 150 || x + w > REGION_MAX || y + h > REGION_MAX) return null;
  return { x, y, w, h };
}

export function cleanProfile(p) {
  const app = cleanApp(p?.app);
  const region = cleanRegion(p?.region);
  if (!app || !region) return null;
  // rules: null = Regeln für alle Spiele; eine Liste = eigene Regeln dieses Spiels. names: eigene Namen nur in diesem Spiel.
  return { app, label: cleanLabel(p?.label, app), region, ocrLang: cleanOcrLang(p?.ocrLang), on: p?.on !== false, rules: Array.isArray(p?.rules) ? cleanRules(p.rules) : null, names: cleanNames(p?.names), blocked: cleanNames(p?.blocked, MAX_BLOCKED), words: cleanWords(p?.words) };
}

/* ---------- Chatregeln (Nutzerwunsch 13.12.2026) ---------- */

/**
 * Spiele schreiben Kanäle verschieden („[Gruppe]“, „Gilde:“, „[1. General]“). Eine Regel hat einen Namen, feste
 * Kennwörter (nur Text, kein Muster vom Nutzer), eine Farbe und einen Modus: anzeigen, nicht übersetzen, ausblenden.
 */
export const MAX_RULES = 12;
export const MAX_RULE_WORDS = 12;
export const MAX_NAMES = 6;
/** Ausgeblendete Spieler (Nutzerwunsch 13.12.2026): höchstens so viele Namen je Liste. */
export const MAX_BLOCKED = 50;
/** Chat-Moderation (Nutzerwunsch 13.12.2026): eigene Ausdrücke mit Modus; keine fertige Schimpfwortliste. */
export const MAX_WORDS = 100;
export const WORD_MODES = ["keep", "mask", "hide"];
const WORD_MAX = 40;
export const RULE_MODES = ["show", "raw", "hide"];
const RULE_LABEL_MAX = 16;
const RULE_WORD_MAX = 20;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
export const cleanColor = (value) => (HEX_COLOR.test(String(value || "")) ? String(value).toLowerCase() : "");
export const DEFAULT_RULES = Object.freeze([
  { id: "all", label: "Alle", words: ["all", "alle", "global", "allgemein", "general", "match", "world", "welt", "tous", "todos", "все", "herkes"], color: "", mode: "show", on: true },
  { id: "team", label: "Team", words: ["team", "équipe", "equipe", "equipo", "команда", "takım", "takim", "drużyna", "druzyna"], color: "#6eaaeb", mode: "show", on: true },
  { id: "group", label: "Gruppe", words: ["gruppe", "group", "party", "squad", "trupp", "grupo", "groupe"], color: "#7fd8e6", mode: "show", on: true },
  { id: "guild", label: "Gilde", words: ["gilde", "guild", "clan", "crew", "guilde", "gremio"], color: "#5fd38d", mode: "show", on: true },
  { id: "raid", label: "Raid", words: ["raid", "schlachtzug", "raid leader", "schlachtzugsleiter"], color: "#ff8a5c", mode: "show", on: true },
  { id: "local", label: "Umgebung", words: ["local", "lokal", "say", "sagen", "nearby", "umgebung", "proximity"], color: "", mode: "show", on: true },
  { id: "trade", label: "Handel", words: ["handel", "trade", "trading", "markt", "market", "lfg"], color: "#c9a95c", mode: "show", on: true },
  { id: "whisper", label: "Flüstern", words: ["flüstern", "whisper", "privat", "private", "pm", "dm", "w"], color: "#e27ad8", mode: "show", on: true },
]);
const cleanWord = (value) => String(value || "").replace(/[\x00-\x1f\x7f"\\<>[\](){}:：]/g, " ").replace(/\s+/g, " ").trim().toLowerCase().slice(0, RULE_WORD_MAX);
export function cleanRule(r, index = 0) {
  if (!r || typeof r !== "object") return null;
  const label = String(r.label || "").replace(/[\x00-\x1f\x7f"\\<>[\]]/g, "").trim().slice(0, RULE_LABEL_MAX);
  const words = [...new Set((Array.isArray(r.words) ? r.words : String(r.words || "").split(",")).map(cleanWord).filter(Boolean))].slice(0, MAX_RULE_WORDS);
  if (!label || !words.length) return null;
  const id = /^[a-z0-9-]{1,16}$/.test(String(r.id || "")) ? String(r.id) : `r${index + 1}`;
  return { id, label, words, color: cleanColor(r.color), mode: RULE_MODES.includes(r.mode) ? r.mode : "show", on: r.on !== false };
}
export function cleanRules(list) {
  const out = [], ids = new Set();
  for (const [i, r] of (Array.isArray(list) ? list : []).entries()) {
    const rule = cleanRule(r, i);
    if (!rule) continue;
    while (ids.has(rule.id)) rule.id = `r${out.length + i + 2}`.slice(0, 16);
    ids.add(rule.id); out.push(rule);
    if (out.length >= MAX_RULES) break;
  }
  return out;
}
export function cleanNames(list, max = MAX_NAMES) {
  const raw = Array.isArray(list) ? list : String(list || "").split(",");
  return [...new Set(raw.map((n) => String(n || "").replace(/[\x00-\x1f\x7f"\\<>]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX)).filter(Boolean))].slice(0, max);
}
/**
 * Ausgeblendeter Spieler? Ohne Groß/klein und Akzente; ab 6 Zeichen auch mit einem verlesenen, fehlenden oder
 * zusätzlichen Zeichen (Texterkennung), kürzere Namen nur genau so.
 */
export function isBlockedName(name, list = []) {
  const fold = (v) => String(v || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim();
  const a = fold(name);
  if (!a) return false;
  for (const entry of list) {
    const b = fold(entry);
    if (!b) continue;
    if (a === b) return true;
    if (b.length >= 6 && Math.abs(a.length - b.length) <= 1 && editDistance(a, b) <= 1) return true;
  }
  return false;
}
/** Wortliste prüfen: fester Text (kein Muster vom Nutzer), Modus aus WORD_MODES, ohne Dubletten. */
export function cleanWords(list) {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const text = String(raw?.text || "").replace(/[\x00-\x1f\x7f]/g, "").replace(/\s+/g, " ").trim().slice(0, WORD_MAX);
    const mode = WORD_MODES.includes(raw?.mode) ? raw.mode : "keep";
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key); out.push({ text, mode });
    if (out.length >= MAX_WORDS) break;
  }
  return out;
}
const escapeRe = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Ganzes Wort bzw. Wortgruppe, ohne Groß/klein; Schriften ohne Leerzeichen (Japanisch, Chinesisch, Thai) als Teiltreffer. */
function wordPattern(text) {
  const loose = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(text);
  const body = escapeRe(text).replace(/\s+/g, "\\s+");
  return new RegExp(loose ? body : `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, "giu");
}
/**
 * Moderation einer Nachricht. null = ganze Nachricht ausblenden. Sonst Text mit *** statt zensierter Ausdrücke,
 * dazu die Ausdrücke, die unübersetzt bleiben sollen (keep), und raw = nur solche Ausdrücke, also gar nicht übersetzen.
 */
export function moderate(text, words = []) {
  let out = String(text || "");
  const keep = [], hits = [];
  for (const w of words) if (w.mode === "hide" && wordPattern(w.text).test(out)) return null;
  for (const w of words) {
    if (w.mode !== "mask") continue;
    const next = out.replace(wordPattern(w.text), (m) => "*".repeat(Math.min(8, Math.max(3, m.length))));
    if (next !== out) hits.push(w.text);
    out = next;
  }
  for (const w of words) if (w.mode === "keep" && wordPattern(w.text).test(out)) keep.push(w.text);
  let rest = out;
  for (const k of keep) rest = rest.replace(wordPattern(k), " ");
  const raw = keep.length > 0 && !/[\p{L}\p{N}]/u.test(rest.replace(/\*+/g, ""));
  return { text: out, keep, masked: hits, raw, maskWords: words.filter((w) => w.mode === "mask").map((w) => w.text) };
}
function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
/** Vergleichsschlüssel für Kennwörter: klein, ohne Akzente, mit den OCR-Verwechslungen wie lineKey(). */
const wordKey = (value) => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[|!1lí]/g, "i").replace(/0/g, "o").replace(/5/g, "s").replace(/rn/g, "m").replace(/[^\p{L}\p{N}]/gu, "");
/** Regel zu einem Kennwort; „1. General“ (Kanalnummer davor) zählt wie „General“. */
export function ruleFor(word, rules = DEFAULT_RULES) {
  const key = wordKey(String(word || "").replace(/^\s*\d{1,2}\s*[.:-]?\s*/, ""));
  if (!key) return null;
  return rules.find((r) => r.on !== false && r.words.some((w) => wordKey(w) === key)) || null;
}

/**
 * Eigener Name: „own“, wenn die Zeile von einem der Namen stammt, „mention“, wenn einer im Text als ganzes Wort steht.
 * Kurze Namen (unter 4 Zeichen) zählen nur genau so geschrieben, sonst ohne Groß/klein und Akzente.
 */
export function nameMark(message, names = []) {
  const fold = (v) => String(v || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").trim();
  const escape = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const n of names) if (n.length < 4 ? message.name === n : fold(message.name) === fold(n)) return "own";
  for (const n of names) {
    const short = n.length < 4;
    const hay = short ? String(message.text || "") : fold(message.text);
    const needle = short ? n : fold(n);
    if (needle && new RegExp(`(?<![\\p{L}\\p{N}])${escape(needle)}(?![\\p{L}\\p{N}])`, "u").test(hay)) return "mention";
  }
  return "";
}

/* ---------- Zeilen aus der Texterkennung ---------- */

const NOISE = /^[^\p{L}\p{N}]*$/u;
/* Spielmeldungen im Chatbereich (CS2: „+$2400 Team Income: Round Win“, „-$300 …“): beginnen mit Vorzeichen und Betrag
   oder bestehen nur aus Zahlen/Beträgen. Nie übersetzen und nie an die Nachricht davor hängen (Nutzer-PC 13.12.2026). */
const GAME_NOTICE = /^[+\-−–]\s*(?:[$€£¥₽]\s*\d|\d[\d.,]*\s*[$€£¥₽])/u;
/* OCR-tolerant vergleichen: a/o, 0/o, 1/l/I/|/i, 5/s verwechselt die Texterkennung oft („incame far“, „PLANTINGI“). */
const fuzzy = (t) => String(t).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/[a0]/g, "o").replace(/[1l|!í]/g, "i").replace(/5/g, "s");
/* Feste Spielmeldungen von CS2 (englisch und deutsch), die im Chatbereich stehen, aber kein Chat sind. */
const GAME_PHRASES = ["team income", "neutralizing an enemy", "eliminating the enemy", "just saved you by killing", "attacked a teammate",
  "killed a teammate", "has joined the game", "has left the game", "teameinkommen", "hat einen teamkameraden angegriffen",
  "kill penalty", "teameinnahmen", "for killing a teammate"].map(fuzzy);
/* Kaufzeilen („$3050 1 Equipment 1 Kevlar Vest“) nur mit Betrag oder Zahl; ein umgebrochenes „equipment for next round“ ist Chat. */
const SHOP_WORDS = ["equipment", "kevlar"].map(fuzzy);
/* Funk- und Granatenrufe: nur, wenn der GANZE Text so ein Ruf ist; ein getipptes „smoke at B“ bleibt Chat. */
const RADIO_CALLS = new Set(["flashbang", "smoke", "decoy", "molotov", "incendiary", "fire in the hole", "he grenade", "planting",
  "i dropped the bomb", "i have the bomb", "bomb planted", "defusing", "defusing bomb", "enemy spotted", "need backup",
  "blendgranate", "rauchgranate", "brandgranate", "lege die bombe", "bombe gelegt"].map(fuzzy));
/* Ohne „!“ am Ende nur diese Rufe (CS2 schreibt sie ohne Ausrufezeichen). */
const BANGLESS = new Set(["i dropped the bomb", "i have the bomb"].map(fuzzy));
const isGameNotice = (line) => { const f = fuzzy(line); return GAME_PHRASES.some((p) => f.includes(p)) || (/[$€£¥₽]|\d/u.test(line) && SHOP_WORDS.some((p) => f.includes(p))); };
/* Lange Rufe mit bis zu einem (ab 12 Zeichen zwei) verlesenen Zeichen; ein „!“ am Ende liest die Texterkennung oft als „I“. */
function nearCall(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...row) > max) return false;
    prev = row;
  }
  return prev[b.length] <= max;
}
/* Ruf = ganzer Text, mit „!“ am Ende (als „I“, „l“ oder „1“ verlesen) oder ein Ruf ohne Ausrufezeichen. Ein getipptes
   „smoke“ ohne „!“ bleibt Chat. Mit „@Ort“ im Namen zählen auch abgeschnittene Anfänge ab 4 Zeichen („Flashb“). */
const isRadioCall = (text, located = false) => {
  const raw = String(text).trim();
  const misread = /\p{Lu}{3,}[Il1|]$/u.test(raw); // „PLANTINGI“: „!“ als „I“ gelesen
  const bang = /[!¡]\s*$/u.test(raw) || misread;
  const f = fuzzy(misread ? raw.slice(0, -1) : raw);
  if (!f || f.length > 24) return false;
  for (const call of RADIO_CALLS) {
    const same = call === f || (call.length >= 8 && nearCall(f, call, call.length >= 12 ? 2 : 1));
    if (same && (bang || BANGLESS.has(call))) return true;
    if (located && f.length >= 4 && f.length < call.length && call.startsWith(f)) return true;
  }
  return false;
};
const OPEN = "[[(<{]", CLOSE = "[\\])>}]";
const LEAD_TIME = new RegExp(`^${OPEN}?\\s*\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?\\s*(?:[ap]\\.?m\\.?)?\\s*${CLOSE}?\\s+(.*)$`, "iu");
const LEAD_NUMBER = new RegExp(`^${OPEN}\\s*\\d{1,2}\\s*${CLOSE}\\s*(.*)$`, "u");
const LEAD_TAG = new RegExp(`^${OPEN}\\s*([^\\])>}:：]{1,24}?)\\s*${CLOSE}\\s*(.*)$`, "u");
// Texterkennung liest die schließende Klammer oft als l, I, 1 oder | („[Teaml Falke: …“): nur bei bekannten Kennwörtern.
const LEAD_MISREAD = new RegExp(`^${OPEN}\\s*(\\p{L}{2,13})[lI1|]\\s+(.*)$`, "u");
const TAIL_TAG = new RegExp(`^(.*?\\S)\\s*${OPEN}\\s*([^\\])>}]{1,24}?)\\s*${CLOSE}$`, "u");
const WHISPER_FROM = /^([^:：]{1,32}?)\s+(?:whispers|whispered|flüstert|flüsterte|chuchote|susurra)\s*[:：]\s*(.+)$/iu;
const WHISPER_TO = /^(to|an|von|from|à|de|para)\s+([^:：\s]{1,32})\s*[:：]\s*(.+)$/iu;

/**
 * Eine gelesene Zeile zu `{ channel, name, text }`; `channel` ist die Kennung der passenden Chatregel oder leer.
 * Erkannt werden „[Kanal] Name: Text“, „Kanal: Name: Text“, „Name [Kanal]: Text“, Uhrzeit und Kanalnummer davor,
 * Namen in Klammern und Flüstern („Kim whispers:“, „An Kim:“). Ohne Doppelpunkt ist es die Fortsetzung der Zeile davor
 * (Umbruch) oder ein Satz ohne Namen.
 */
export function parseScreenLine(raw, rules = DEFAULT_RULES, { cs2 = false } = {}) {
  let line = String(raw || "").replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim();
  if (!line || NOISE.test(line) || line.length > 600) return null;
  /* CS2: „[T]“ wird als „[Tl •“, „[TI“ oder nur „•“ gelesen. Spielmeldungen nur in CS2 (Spielmeldungen anderer Spiele
     sehen anders aus, dort wäre „$50“ ein Preis im Chat). */
  if (cs2) {
    line = line.replace(/^[\[(]\s*([Cc]?[Tt])\s*[lI1|\])](?=\s|[•·]|$)\s*[•·]?\s*/u, (m, side) => `[${side.toUpperCase()}] `).replace(/^[•·]\s*/u, "");
    /* Betrag vorn: Meldung, außer es folgt ein Satz ohne Meldungswort; der kann ein Umbruch sein („we get“ / „+$2400 next
       round if we lose“) und wird dann nur an eine Nachricht davor gehängt, sonst verworfen. */
    if (GAME_NOTICE.test(line)) {
      const words = line.replace(GAME_NOTICE, "").match(/\p{L}{2,}/gu) || [];
      return isGameNotice(line) || words.length < 3 ? { notice: true } : { notice: true, soft: true, text: line.slice(0, TEXT_MAX) };
    }
  }
  let rest = line, rule = null, m;
  for (let i = 0; i < 5; i++) {
    if ((m = rest.match(LEAD_TIME)) || (m = rest.match(LEAD_NUMBER))) { rest = m[1]; continue; }
    if ((m = rest.match(LEAD_TAG))) {
      if (/^[:：]/.test(m[2])) break; // „[Thrall]: …“: der Name steht in Klammern
      const hit = ruleFor(m[1], rules);
      if (hit && !rule) rule = hit;
      rest = m[2];
      continue;
    }
    if ((m = rest.match(LEAD_MISREAD)) && ruleFor(m[1], rules)) { rule ||= ruleFor(m[1], rules); rest = m[2]; continue; }
    break;
  }
  if (!rule && (m = rest.match(/^([^:：\s][^:：]{0,19}?)\s*[:：]\s*(.+)$/u)) && ruleFor(m[1], rules)) { rule = ruleFor(m[1], rules); rest = m[2]; }
  const whisper = rules.find((r) => r.id === "whisper" && r.on !== false) || null;
  let name = "", text = "";
  if ((m = rest.match(WHISPER_FROM))) { rule ||= whisper; name = m[1]; text = m[2]; }
  else if (!rule && (m = rest.match(WHISPER_TO))) { rule = whisper; name = /^(to|an|à|para)$/i.test(m[1]) ? `→ ${m[2]}` : m[2]; text = m[3]; }
  else {
    const split = rest.match(/^([^:：]{1,40}?)\s*[:：]\s+(.+)$/u) || rest.match(/^([^:：\s][^:：]{0,39}?)[:：](\S.*)$/u);
    if (split && !/^https?$/i.test(split[1])) { name = split[1]; text = split[2]; }
  }
  if (name) {
    name = name.trim();
    if ((m = name.match(TAIL_TAG)) && ruleFor(m[2], rules)) { rule ||= ruleFor(m[2], rules); name = m[1]; }
    name = name.replace(new RegExp(`^${OPEN}\\s*(.+?)\\s*${CLOSE}$`, "u"), "$1").trim().slice(0, NAME_MAX);
    text = text.trim().slice(0, TEXT_MAX);
    /* Legt die Texterkennung eine Geldzeile in dieselbe Zeile, ab „ +$Zahl“ abschneiden. */
    if (cs2 && text) text = text.replace(/\s+[+\-−–]\s*(?:[$€£¥₽]\s*\d|\d[\d.,]*\s*[$€£¥₽]).*$/u, (tail) => (isGameNotice(tail) ? "" : tail)).trim();
    if (cs2 && name && text && isRadioCall(text, /[@﹫＠]/u.test(name))) return { notice: true };
    if (name && text && !NOISE.test(text)) return { channel: rule?.id || "", name, text, named: true };
  }
  if (!rest || NOISE.test(rest)) return null;
  if (cs2 && (isGameNotice(rest) || isRadioCall(rest))) return { notice: true };
  return { channel: rule?.id || "", name: "", text: rest.slice(0, TEXT_MAX), named: false };
}

/** „Name:“ bzw. „Name@Ort:“ allein in einer Zeile (Umbruch direkt nach dem Namen); sonst null. */
function headOf(q) {
  if (!q || q.named || q.channel || q.notice) return null;
  const h = q.text.match(/^([^:：]{1,40}?)\s*[:：]$/u);
  return h && (/[@\uFE6B\uFF20]/u.test(h[1]) || !/\s/u.test(h[1])) ? h : null;
}
/** Zeile, die als Text unter einem „Name:“ stehen kann (kein Name, Kanal, keine feste Meldung, kein weiterer Kopf). */
// Betragszeilen ohne Meldungswort (`soft`) dürfen Text sein; ob der ganze Block eine Meldung ist, prüft der Aufrufer.
const isBody = (q) => !!q && !q.named && !q.channel && (!q.notice || q.soft) && !headOf(q);

/** OCR-Zeilen (von oben nach unten) zu Chatnachrichten; Umbrüche werden an die Nachricht davor gehängt. */
export function screenMessages(lines, rules = DEFAULT_RULES, options = {}) {
  const out = [];
  const parsed = [];
  for (const raw of lines) { const p = parseScreenLine(raw, rules, options); if (p) parsed.push(p); }
  /* Liest der Bereich Zeilen mit Namen, ist der Chat namensbasiert: Zeilen ohne Namen vor der ersten Nachricht sind
     dann Spielmeldungen oder der Rest einer Nachricht, deren Name schon oben herausgerutscht ist (früher gelesen). */
  const named = parsed.some((p) => p.named);
  let joinable = false;
  for (let i = 0; i < parsed.length; i++) {
    const p = parsed[i];
    const last = out.at(-1);
    if (p.notice) {
      /* Betragszeile ohne Meldungswort: erst den ganzen Block samt Umbrüchen prüfen („+$300 for neutralizing an“ /
         „enemy“ ist eine Meldung, „+$2400 next round if we lose“ ein Chat-Umbruch). */
      let block = p.soft ? p.text : "";
      let end = i;
      while (p.soft && end + 1 < parsed.length && !parsed[end + 1].notice && !parsed[end + 1].named && !parsed[end + 1].channel) block += ` ${parsed[++end].text}`;
      if (p.soft && joinable && last && !isGameNotice(block)) last.text = `${last.text} ${block}`.slice(0, TEXT_MAX);
      else joinable = false;
      i = end;
      continue;
    }
    /* Umbruch direkt nach dem Namen (Nutzer-PC 14.12.2026): „yellow@Storage Room:“ / „they are coming now“. Mit
       „@Ort“ immer; ein einzelnes Wort als Name nur, wenn davor keine Nachricht fortgesetzt werden kann, damit ein
       getipptes „look at this:“ oder „warning:“ nicht zum Namen wird und Sperren/Kanal der Nachricht davor behält. */
    const head = headOf(p);
    const asName = head && (!joinable || /[@\uFE6B\uFF20]/u.test(head[1]));
    // Kopf ohne Text (Text nicht gelesen, nächste Zeile ist schon eine eigene Nachricht): nicht als Text ausgeben.
    if (asName && !isBody(parsed[i + 1])) { joinable = false; continue; }
    if (asName) {
      let end = i + 1;
      while (isBody(parsed[end + 1])) end++;
      // CS2: erst den ganzen Block prüfen, ob sein Schluss eine Spielmeldung ist (wie unten bei Zeilen ohne Namen).
      let stop = end + 1;
      if (options.cs2) for (let k = end; k > i && stop > end; k--) if (isGameNotice(parsed.slice(k, end + 1).map((x) => x.text).join(" "))) stop = k;
      const body = parsed.slice(i + 1, stop).map((x) => x.text).join(" ");
      i = end;
      joinable = false;
      if (!body || (options.cs2 && isRadioCall(body, /[@\uFE6B\uFF20]/u.test(head[1])))) continue;
      out.push({ channel: "", name: head[1].trim().slice(0, NAME_MAX), text: body.slice(0, TEXT_MAX) });
      joinable = stop > end;
      continue;
    }
    if (!p.named && !p.channel) {
      /* CS2: umgebrochene Spielmeldung („Uther just saved you by“ / „killing Falke“) als ganzen Block prüfen. */
      if (options.cs2) {
        let end = i;
        while (end + 1 < parsed.length && !parsed[end + 1].notice && !parsed[end + 1].named && !parsed[end + 1].channel) end++;
        /* Kürzester Schluss, der eine Meldung ist; davor stehende Zeilen sind Chat-Umbruch und werden angehängt. */
        let cut = -1;
        for (let k = end; k >= i && cut < 0 && end > i; k--) if (isGameNotice(parsed.slice(k, end + 1).map((x) => x.text).join(" "))) cut = k;
        if (cut >= 0) {
          if (cut > i && joinable && last) last.text = `${last.text} ${parsed.slice(i, cut).map((x) => x.text).join(" ")}`.slice(0, TEXT_MAX);
          joinable = false; i = end; continue;
        }
      }
      if (joinable && last) { last.text = `${last.text} ${p.text}`.slice(0, TEXT_MAX); continue; }
      if (named) continue;
    }
    out.push({ channel: p.channel, name: p.name, text: p.text });
    joinable = true;
  }
  return out.filter((m) => m.text.replace(/[^\p{L}\p{N}]/gu, "").length >= 2);
}

/** Schlüssel gegen OCR-Schwankungen: klein, ohne Satzzeichen, typische Verwechslungen zusammengelegt. */
export function lineKey(m) {
  return `${m.name}:${m.text}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[|!1lí]/g, "i")
    .replace(/0/g, "o")
    .replace(/5/g, "s")
    .replace(/rn/g, "m")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function similar(a, b) {
  if (a === b) return true;
  const longer = Math.max(a.length, b.length);
  if (!longer || Math.abs(a.length - b.length) > longer * 0.2) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= Math.max(1, Math.floor(longer * 0.12));
}

/**
 * Merkt sich, was schon im Chat stand. Eine Zeile gilt erst als neu, wenn sie in zwei Fotos hintereinander
 * steht (Einblend-Animationen, halbe Buchstaben) und in den letzten SEEN_MS nicht schon so ähnlich da war.
 */
export function createLineTracker({ now = Date.now } = {}) {
  // Ähnlich (ein verlesener Buchstabe) zählt nur gegen eine Zeile, die im letzten Foto noch stand; ältere Zeilen
  // nur bei genau gleichem Text. Sonst ginge eine neue Nachricht verloren, die sich von einer alten kaum unterscheidet.
  let seen = [], previous = new Set(), frame = 0;
  return {
    take(messages) {
      const t = now();
      frame += 1;
      seen = seen.filter((s) => t - s.time <= SEEN_MS).slice(-SEEN_MAX);
      const current = new Set(), fresh = [];
      for (const m of messages) {
        const key = lineKey(m);
        if (key.length < 2) continue;
        current.add(key);
        const known = seen.find((s) => s.key === key) || seen.find((s) => s.frame >= frame - 1 && similar(s.key, key));
        if (known) { known.time = t; known.frame = frame; continue; }
        if (![...previous].some((p) => similar(p, key))) continue;
        seen.push({ key, time: t, frame });
        fresh.push(m);
      }
      previous = current;
      return fresh;
    },
    /** Programmwechsel: Folge der Fotos neu beginnen, bekannte Zeilen behalten. */
    restart() { previous = new Set(); frame += 1; },
    clear() { seen = []; previous = new Set(); },
  };
}

/* ---------- Lokaler Helfer: Bereich fotografieren und lesen ---------- */

/**
 * Läuft dauerhaft in Windows PowerShell 5.1 (ohne Skriptdatei, siehe powershell.mjs). Werte kommen nur über
 * TECMON_SCREEN_CHAT (JSON: Profile, Intervall, Eltern-PID). Ausgabe: eine JSON-Zeile je Foto mit neuem Inhalt
 * oder Wechsel des Vordergrundprogramms. Kein Bild verlässt den Prozess, nichts wird auf die Platte geschrieben.
 */
export const OCR_WORKER = String.raw`$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$cfg = ConvertFrom-Json $env:TECMON_SCREEN_CHAT
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class TecMonScreenChat {
  public delegate bool EnumProc(IntPtr window, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc proc, IntPtr data);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect rect);
  [DllImport("user32.dll")] static extern bool GetWindowDisplayAffinity(IntPtr window, out uint affinity);
  /* Eigene Fenster (Chat-Overlay und Chat-Fenster „TecMon Chat“): nur Titel und Lage, kein Inhalt.
     Fenster mit WDA_EXCLUDEFROMCAPTURE (0x11, „Chat verdecken“) fehlen ohnehin im Foto: nicht schwärzen, sonst wäre der
     Chat darunter für die Texterkennung schwarz. */
  public static Rect[] OwnOverlays() {
    var list = new List<Rect>();
    EnumWindows(delegate(IntPtr w, IntPtr d) {
      if (!IsWindowVisible(w)) return true;
      var text = new StringBuilder(32);
      GetWindowText(w, text, 32);
      Rect r;
      uint affinity;
      if (text.ToString() == "TecMon Chat" && GetWindowDisplayAffinity(w, out affinity) && affinity == 0x11) return true;
      if (text.ToString() == "TecMon Chat" && GetWindowRect(w, out r)) list.Add(r);
      return true;
    }, IntPtr.Zero);
    return list.ToArray();
  }
  /* Bereichswähler „TecMon Chatbereich“ sichtbar: gar nicht lesen (seine Knöpfe wären sonst Chat, Nutzer-PC 13.12.2026). */
  public static bool PickerOpen() {
    bool open = false;
    EnumWindows(delegate(IntPtr w, IntPtr d) {
      if (!IsWindowVisible(w)) return true;
      var text = new StringBuilder(32);
      GetWindowText(w, text, 32);
      if (text.ToString() == "TecMon Chatbereich") { open = true; return false; }
      return true;
    }, IntPtr.Zero);
    return open;
  }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct MonitorInfo { public int Size; public Rect Monitor; public Rect Work; public uint Flags; }
}
'@
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
/* Schriftfarbe eines Wortes im Spielchat (Nutzerwunsch 13.12.2026): nur aus dem Foto im Arbeitsspeicher, nur eine Farbe als Zahl.
   Häufigste Farbe im Rahmen = Hintergrund, häufigste deutlich andere Farbe = Schrift. Zu wenig Schrift oder grau = "". */
public static class TecMonInk {
  public static string Of(Bitmap shot, int x, int y, int w, int h) {
    x = Math.Max(0, x); y = Math.Max(0, y); w = Math.Min(shot.Width - x, w); h = Math.Min(shot.Height - y, h);
    if (w < 2 || h < 2) return "";
    var data = shot.LockBits(new Rectangle(x, y, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    var px = new int[w * h];
    try { for (int r = 0; r < h; r++) Marshal.Copy(IntPtr.Add(data.Scan0, r * data.Stride), px, r * w, w); } finally { shot.UnlockBits(data); }
    var bins = new Dictionary<int, int>();
    foreach (int c in px) { int k = Bin(c); int n; bins.TryGetValue(k, out n); bins[k] = n + 1; }
    int bg = 0, most = -1; foreach (var kv in bins) if (kv.Value > most) { most = kv.Value; bg = kv.Key; }
    int ink = -1; most = 0;
    foreach (var kv in bins) if (Far(kv.Key, bg) && kv.Value > most) { most = kv.Value; ink = kv.Key; }
    if (ink < 0 || most < Math.Max(6, px.Length / 60)) return "";
    long rs = 0, gs = 0, bs = 0; int count = 0;
    foreach (int c in px) if (Bin(c) == ink) { rs += (c >> 16) & 255; gs += (c >> 8) & 255; bs += c & 255; count++; }
    int R = (int)(rs / count), G = (int)(gs / count), B = (int)(bs / count);
    int max = Math.Max(R, Math.Max(G, B)), min = Math.Min(R, Math.Min(G, B));
    if (max - min < 40) return ""; // weiß/grau/schwarz: Standardfarbe der Gestaltung behalten
    return String.Format("#{0:x2}{1:x2}{2:x2}", R, G, B);
  }
  static int Bin(int c) { return (((c >> 16) & 255) >> 5) << 6 | (((c >> 8) & 255) >> 5) << 3 | ((c & 255) >> 5); }
  static bool Far(int a, int b) { int dr = (a >> 6) - (b >> 6), dg = ((a >> 3) & 7) - ((b >> 3) & 7), db = (a & 7) - (b & 7); return dr * dr + dg * dg + db * db >= 9; }
}
'@
[void][TecMonScreenChat]::SetProcessDPIAware()
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + "`" + String.raw`1' })[0]
function Wait-Op($op, [Type]$type) { $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $task.Wait() | Out-Null; $task.Result }
$langs = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { $_.LanguageTag })
[Console]::Out.WriteLine((ConvertTo-Json -Compress @{ ready = $true; langs = $langs }))
$engines = @{}
function Get-Engine([string]$tag) {
  if ($engines.ContainsKey($tag)) { return $engines[$tag] }
  $engine = $null
  if ($tag) { try { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($tag)) } catch { $engine = $null } }
  if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  $engines[$tag] = $engine
  return $engine
}
$md5 = [System.Security.Cryptography.MD5]::Create()
$lastHash = ''; $lastApp = '?'; $repeat = ''
while ($true) {
  if (-not (Get-Process -Id ([int]$cfg.parent) -ErrorAction SilentlyContinue)) { exit 0 }
  Start-Sleep -Milliseconds ([int]$cfg.interval)
  $window = [TecMonScreenChat]::GetForegroundWindow()
  $procId = [uint32]0
  [void][TecMonScreenChat]::GetWindowThreadProcessId($window, [ref]$procId)
  $app = ''
  if ($procId -ne 0) { try { $app = (Get-Process -Id $procId -ErrorAction Stop).ProcessName.ToLowerInvariant() } catch { $app = '' } }
  $profile = $null
  foreach ($p in $cfg.profiles) { if ($p.app -eq $app) { $profile = $p } }
  if (-not $profile) {
    if ($app -ne $lastApp) { $lastApp = $app; $lastHash = ''; $repeat = ''; [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ front = $app; active = $false })) }
    continue
  }
  $lastApp = $app
  $info = New-Object TecMonScreenChat+MonitorInfo
  $info.Size = [System.Runtime.InteropServices.Marshal]::SizeOf($info)
  if (-not [TecMonScreenChat]::GetMonitorInfo([TecMonScreenChat]::MonitorFromWindow($window, 2), [ref]$info)) { continue }
  $mw = $info.Monitor.Right - $info.Monitor.Left; $mh = $info.Monitor.Bottom - $info.Monitor.Top
  $x = $info.Monitor.Left + [int]($mw * $profile.region.x / 10000); $y = $info.Monitor.Top + [int]($mh * $profile.region.y / 10000)
  $w = [Math]::Max(8, [int]($mw * $profile.region.w / 10000)); $h = [Math]::Max(8, [int]($mh * $profile.region.h / 10000))
  if ([TecMonScreenChat]::PickerOpen()) { continue }
  $shot = New-Object System.Drawing.Bitmap $w, $h
  $memory = New-Object System.IO.MemoryStream
  try {
    $g = [System.Drawing.Graphics]::FromImage($shot)
    try {
      $g.CopyFromScreen($x, $y, 0, 0, $shot.Size)
      # Eigene Übersetzungen nie mitlesen (Nutzer-PC 13.12.2026): Flächen von Chat-Overlay und Chat-Fenster im Bild schwärzen.
      foreach ($o in [TecMonScreenChat]::OwnOverlays()) {
        $ox = [Math]::Max($o.Left, $x) - $x; $oy = [Math]::Max($o.Top, $y) - $y
        $ow = [Math]::Min($o.Right, $x + $w) - $x - $ox; $oh = [Math]::Min($o.Bottom, $y + $h) - $y - $oy
        if ($ow -gt 0 -and $oh -gt 0) { $g.FillRectangle([System.Drawing.Brushes]::Black, $ox, $oy, $ow, $oh) }
      }
    } finally { $g.Dispose() }
    $shot.Save($memory, [System.Drawing.Imaging.ImageFormat]::Bmp)
    $hash = [BitConverter]::ToString($md5.ComputeHash($memory.ToArray()))
    # Der Tracker braucht zwei Lesungen; bei ruhigem Bild das letzte Ergebnis einmal wiederholen.
    if ($hash -eq $lastHash) { if ($repeat) { [Console]::Out.WriteLine($repeat); $repeat = '' }; continue }
    # Kleine Chatschrift liest die Windows-Texterkennung doppelt so groß deutlich besser.
    $scale = if ($h -lt 700) { 2 } else { 1 }
    $source = $shot
    if ($scale -gt 1) {
      $source = New-Object System.Drawing.Bitmap ($w * $scale), ($h * $scale)
      $g = [System.Drawing.Graphics]::FromImage($source)
      try { $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic; $g.DrawImage($shot, 0, 0, $w * $scale, $h * $scale) } finally { $g.Dispose() }
    }
    $png = New-Object System.IO.MemoryStream
    try {
      $source.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
      $png.Position = 0
      $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($png)
      $decoder = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
      $bitmap = Wait-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
      $engine = Get-Engine ([string]$profile.ocrLang)
      if (-not $engine) { [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'no-ocr' })); continue }
      $result = Wait-Op ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
      $lines = @(foreach ($line in $result.Lines) { $line.Text })
      # Farben je Zeile: Name (Wörter bis zum Doppelpunkt) und Text (Rest), nur wenn eingeschaltet (gameColors).
      $inks = @()
      if ($cfg.colors) {
        $inks = @(foreach ($line in $result.Lines) {
          $words = @($line.Words); $cut = -1; $at = -1
          # Uhrzeit wie 12:04 ist kein Namenstrenner
          for ($i = 0; $i -lt $words.Count; $i++) { $t = $words[$i].Text; if ($t.Contains(':') -and $t -notmatch '^\[?\d{1,2}:\d{2}(:\d{2})?\]?$') { $cut = $i; break } }
          # Name = letztes Wort vor „@Ort“ bzw. vor dem Doppelpunkt (nicht der farbige Punkt davor, nicht der Ort dahinter).
          # Anteil der Wortbreite, der zum Namen gehört („hellcork@Long“ liest OCR oft als ein Wort)
          $part = 1.0
          for ($i = 0; $i -le $cut; $i++) { $k = $words[$i].Text.IndexOfAny([char[]]'@﹫＠'); if ($k -eq 0) { $at = $i; break }; if ($k -gt 0) { $at = $i + 1; $part = $k / $words[$i].Text.Length; break } }
          $nameAt = if ($at -gt 0) { $at - 1 } else { $cut }
          $nameInk = ''; $textInk = ''
          for ($i = 0; $i -lt $words.Count; $i++) {
            if ($i -le $cut -and $i -ne $nameAt) { continue }
            $b = $words[$i].BoundingRect
            $bw = if ($i -eq $nameAt) { $b.Width * $part } else { $b.Width }
            $c = [TecMonInk]::Of($shot, [int]($b.X / $scale), [int]($b.Y / $scale), [int][Math]::Max(1, [Math]::Ceiling($bw / $scale)), [int][Math]::Ceiling($b.Height / $scale))
            if ($i -eq $nameAt) { $nameInk = $c } elseif (-not $textInk) { $textInk = $c; break }
          }
          ,@($nameInk, $textInk)
        })
      }
      $repeat = (ConvertTo-Json -Compress -Depth 4 @{ front = $app; active = $true; lines = $lines; inks = $inks })
      [Console]::Out.WriteLine($repeat)
      # erst nach gelungener Texterkennung: ein Fehler wird beim nächsten Foto erneut versucht
      $lastHash = $hash
      $bitmap.Dispose()
    } finally { $png.Dispose(); if ($source -ne $shot) { $source.Dispose() } }
  } catch {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'capture'; detail = $_.Exception.Message }))
  } finally { $memory.Dispose(); $shot.Dispose() }
}
`;

/**
 * Skript ohne Kommentare und Einrückung: -EncodedCommand geht über die Befehlszeile (Windows-Grenze 32.767 Zeichen samt
 * Programmpfad, UTF-16 und Base64 machen daraus rund das 2,7-Fache). Nur ganze Kommentarzeilen und C#-Blockkommentare;
 * Zeilen bleiben Zeilen, damit Here-Strings ('@ am Zeilenanfang) gültig bleiben.
 */
export function compactScript(script) {
  return String(script).replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).join("\n");
}

/* ---------- Chat-Finder (Nutzerwunsch 18.12.2026: „erkennt, was ein Chat ist, und überdeckt ihn“) ---------- */

/**
 * Einmaliger Helfer, nur auf ausdrücklichen Wunsch (Knopf „Chat automatisch finden“ oder Strg+Alt+C bei einem Spiel
 * ohne Bereich): ein Foto des Bildschirms, auf dem das Spiel vorn liegt, Windows-Texterkennung, Ausgabe nur Zeilentexte
 * mit Lage in Pixeln. Bild nur im Arbeitsspeicher, danach beendet sich der Helfer. Laufend gelesen wird weiter nur der
 * Bereich, den der Nutzer im Wähler bestätigt. Werte nur über TECMON_CHAT_FIND (JSON: Programm, Eltern-PID).
 */
export const FIND_WORKER = String.raw`$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$cfg = ConvertFrom-Json $env:TECMON_CHAT_FIND
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class TecMonChatFind {
  public delegate bool EnumProc(IntPtr window, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc proc, IntPtr data);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect rect);
  /* Eigene Fenster (Chat-Overlay, Chat-Fenster, Bereichswähler): nur Titel und Lage, im Foto schwärzen. */
  public static Rect[] OwnOverlays() {
    var list = new List<Rect>();
    EnumWindows(delegate(IntPtr w, IntPtr d) {
      if (!IsWindowVisible(w)) return true;
      var text = new StringBuilder(32);
      GetWindowText(w, text, 32);
      Rect r;
      string t = text.ToString();
      if ((t == "TecMon Chat" || t == "TecMon Chatbereich") && GetWindowRect(w, out r)) list.Add(r);
      return true;
    }, IntPtr.Zero);
    return list.ToArray();
  }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct MonitorInfo { public int Size; public Rect Monitor; public Rect Work; public uint Flags; }
}
'@
[void][TecMonChatFind]::SetProcessDPIAware()
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + "`" + String.raw`1' })[0]
function Wait-Op($op, [Type]$type) { $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $task.Wait() | Out-Null; $task.Result }
$window = [TecMonChatFind]::GetForegroundWindow()
$procId = [uint32]0
[void][TecMonChatFind]::GetWindowThreadProcessId($window, [ref]$procId)
$app = ''
if ($procId -ne 0) { try { $app = (Get-Process -Id $procId -ErrorAction Stop).ProcessName.ToLowerInvariant() } catch { $app = '' } }
# Nur das Spiel, für das der Nutzer gerade sucht: liegt etwas anderes vorn, nichts fotografieren.
if ($app -ne [string]$cfg.app) { [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'front'; front = $app })); exit 0 }
$info = New-Object TecMonChatFind+MonitorInfo
$info.Size = [System.Runtime.InteropServices.Marshal]::SizeOf($info)
if (-not [TecMonChatFind]::GetMonitorInfo([TecMonChatFind]::MonitorFromWindow($window, 2), [ref]$info)) { [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'capture' })); exit 0 }
$x = $info.Monitor.Left; $y = $info.Monitor.Top
$w = $info.Monitor.Right - $x; $h = $info.Monitor.Bottom - $y
$engine = $null
if ($cfg.ocrLang) { try { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new([string]$cfg.ocrLang)) } catch { $engine = $null } }
if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
if (-not $engine) { [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'no-ocr' })); exit 0 }
$shot = New-Object System.Drawing.Bitmap $w, $h
$source = $shot
$png = New-Object System.IO.MemoryStream
try {
  $g = [System.Drawing.Graphics]::FromImage($shot)
  try {
    $g.CopyFromScreen($x, $y, 0, 0, $shot.Size)
    foreach ($o in [TecMonChatFind]::OwnOverlays()) {
      $ox = [Math]::Max($o.Left, $x) - $x; $oy = [Math]::Max($o.Top, $y) - $y
      $ow = [Math]::Min($o.Right, $x + $w) - $x - $ox; $oh = [Math]::Min($o.Bottom, $y + $h) - $y - $oy
      if ($ow -gt 0 -and $oh -gt 0) { $g.FillRectangle([System.Drawing.Brushes]::Black, $ox, $oy, $ow, $oh) }
    }
  } finally { $g.Dispose() }
  # Kleine Chatschrift: doppelt so groß lesen, solange das Bild unter der Grenze der Texterkennung bleibt.
  $limit = [int][Windows.Media.Ocr.OcrEngine]::MaxImageDimension
  $scale = if ($w * 2 -le $limit -and $h * 2 -le $limit -and $h -le 1600) { 2 } else { 1 }
  if ($scale -gt 1) {
    $source = New-Object System.Drawing.Bitmap ($w * $scale), ($h * $scale)
    $g = [System.Drawing.Graphics]::FromImage($source)
    try { $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic; $g.DrawImage($shot, 0, 0, $w * $scale, $h * $scale) } finally { $g.Dispose() }
  }
  $source.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
  $png.Position = 0
  $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($png)
  $decoder = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bitmap = Wait-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $result = Wait-Op ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
  $bitmap.Dispose()
  # Je Zeile nur Text und umschließendes Rechteck in Bildschirmpixeln.
  $lines = @(foreach ($line in $result.Lines) {
    $l = 1e9; $t = 1e9; $r = -1e9; $b = -1e9
    foreach ($word in $line.Words) { $q = $word.BoundingRect; $l = [Math]::Min($l, $q.X); $t = [Math]::Min($t, $q.Y); $r = [Math]::Max($r, $q.X + $q.Width); $b = [Math]::Max($b, $q.Y + $q.Height) }
    if ($r -gt $l) { @{ t = $line.Text; x = [int]($l / $scale); y = [int]($t / $scale); w = [int][Math]::Ceiling(($r - $l) / $scale); h = [int][Math]::Ceiling(($b - $t) / $scale) } }
  })
  [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 4 @{ front = $app; width = $w; height = $h; lines = $lines }))
} catch {
  [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'capture'; detail = $_.Exception.Message }))
} finally { $png.Dispose(); if ($source -ne $shot) { $source.Dispose() }; $shot.Dispose() }
`;

/** Ausgabe des Chat-Finders lesen: nur Zahlen und gekürzte Zeilentexte. */
export function parseFindOutput(text) {
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith("{")) continue;
    try {
      const data = JSON.parse(line);
      if (typeof data.error === "string") return { error: data.error.slice(0, 20) };
      const n = (v) => Math.round(Number(v));
      const width = n(data.width), height = n(data.height);
      if (!(width > 0 && height > 0)) return { error: "capture" };
      const list = Array.isArray(data.lines) ? data.lines : data.lines && typeof data.lines === "object" ? [data.lines] : [];
      const lines = list.slice(0, FIND_MAX_LINES).map((l) => ({ t: String(l?.t || "").replace(/[\x00-\x1f]/g, " ").slice(0, 300), x: n(l?.x), y: n(l?.y), w: n(l?.w), h: n(l?.h) }))
        .filter((l) => l.t && [l.x, l.y, l.w, l.h].every(Number.isFinite) && l.w > 0 && l.h > 0);
      return { width, height, lines };
    } catch { /* nächste Zeile */ }
  }
  return { error: "capture" };
}
const FIND_MAX_LINES = 400;
export const FIND_TIMEOUT_MS = 25000;

const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

/**
 * Wo ist der Chat? Aus den Zeilen eines Fotos (Pixel, oben links = 0) den Block wählen, der am meisten nach Chat aussieht:
 * linksbündig untereinander, ähnliche Schriftgröße, möglichst viele Zeilen „Name: Text“ (dieselbe Erkennung wie beim Lesen,
 * also auch Kanäle und Uhrzeiten). Ergebnis als Bereich in Zehntausendsteln mit etwas Platz nach oben für ältere Zeilen,
 * oder null, wenn nichts eindeutig nach Chat aussieht. Nur ein Vorschlag: übernommen wird erst im Wähler.
 */
export function findChatRegion(shot, { rules = DEFAULT_RULES, cs2 = false } = {}) {
  const { width, height, lines } = shot || {};
  const W = Number(width), H = Number(height);
  if (!(W > 0 && H > 0) || !Array.isArray(lines)) return null;
  const items = [];
  for (const l of lines) {
    if (!l || !(l.h >= H * 0.006 && l.h <= H * 0.06) || l.w < l.h) continue;
    const p = parseScreenLine(l.t, rules, { cs2 });
    if (!p) continue;
    const words = String(l.t).split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
    let weight = p.notice ? 0.5 : p.named ? 3 : p.channel ? 2 : words >= 2 ? 0.5 : 0.2;
    const named = !p.notice && (p.named || Boolean(p.channel)) ? 1 : 0;
    // Mitte des Bildes (Fadenkreuz, Spielmenüs, Untertitel) ist fast nie der Chat.
    const cx = (l.x + l.w / 2) / W, cy = (l.y + l.h / 2) / H;
    if (cx > 0.3 && cx < 0.7 && cy > 0.25 && cy < 0.7) weight *= 0.3;
    items.push({ ...l, weight, named });
  }
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  const clusters = [];
  for (const it of items) {
    let best = null;
    for (const c of clusters) {
      const lh = c.lh;
      const gap = it.y - c.bottom;
      if (gap > 2.6 * lh || gap < -0.6 * lh) continue; // nur direkt darunter
      if (Math.abs(it.x - c.left) > Math.max(W * 0.035, 3 * lh)) continue; // linksbündig
      if (it.h > lh * 1.8 || it.h < lh / 1.8) continue; // ähnliche Schriftgröße
      if (!best || c.score > best.score) best = c;
    }
    if (best) {
      best.items.push(it); best.bottom = it.y + it.h; best.score += it.weight; best.named += it.named;
      best.lh = median(best.items.map((q) => q.h));
    } else clusters.push({ items: [it], left: it.x, bottom: it.y + it.h, score: it.weight, named: it.named, lh: it.h });
  }
  const valid = clusters.filter((c) => c.named >= 2 || (c.named >= 1 && c.items.length >= 3));
  if (!valid.length) return null;
  const c = valid.sort((a, b) => b.score - a.score || b.items.length - a.items.length)[0];
  const lh = c.lh;
  const tops = c.items.map((q) => q.y);
  const steps = tops.slice(1).map((t, i) => t - tops[i]).filter((d) => d > 0);
  const pitch = steps.length ? median(steps) : lh * 1.5;
  let left = Math.min(...c.items.map((q) => q.x)) - lh * 0.6;
  let right = Math.max(...c.items.map((q) => q.x + q.w)) + lh * 0.6;
  let top = Math.min(...tops) - pitch * 0.4;
  let bottom = Math.max(...c.items.map((q) => q.y + q.h)) + lh * 0.5;
  // Kurze Nachrichten: Platz für längere lassen; wenige Zeilen: Platz nach oben für den Verlauf (Chats wachsen nach oben).
  const minWidth = Math.min(W * 0.32, Math.max(W * 0.2, 28 * lh));
  if (right - left < minWidth) { if (left + minWidth <= W) right = left + minWidth; else left = right - minWidth; }
  const minHeight = pitch * 7;
  if (bottom - top < minHeight) top = bottom - minHeight;
  left = Math.max(0, left); top = Math.max(0, top); right = Math.min(W, right); bottom = Math.min(H, bottom);
  const region = cleanRegion({
    x: Math.floor((left / W) * REGION_MAX), y: Math.floor((top / H) * REGION_MAX),
    w: Math.max(200, Math.floor(((right - left) / W) * REGION_MAX)), h: Math.max(150, Math.floor(((bottom - top) / H) * REGION_MAX)),
  }) || cleanRegion({ x: Math.min(REGION_MAX - 200, Math.floor((left / W) * REGION_MAX)), y: Math.min(REGION_MAX - 150, Math.floor((top / H) * REGION_MAX)), w: 200, h: 150 });
  return region ? { region, lines: c.items.length, named: c.named } : null;
}

/** Wie lange und wie viele gemessene Spielfarben gemerkt werden (Nachricht über mehrere Fotos). */
export const INK_MS = 60000;
const INK_MAX = 200;
/** Nur „#rrggbb“ aus der Texterkennung, sonst leer. */
const inkHex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v).toLowerCase() : "");
/**
 * Spielfarben einer Nachricht: die Zeile, in der Name und Textanfang stehen (Name, Text als Hex oder leer).
 * Bricht der Chat nach „Name@Ort:“ um (Nutzer-PC 14.12.2026), steht der Textanfang in der Zeile darunter; dann kommt
 * die Textfarbe von dort. Ohne Namen (umgebrochene oder namenlose Zeile) nur die Textfarbe der Zeile mit dem Textanfang.
 */
export function gameInks(m, lines = [], inks = []) {
  if (!m || !Array.isArray(inks) || !inks.length) return ["", ""];
  const words = String(m.text || "").split(/\s+/).filter(Boolean).slice(0, 3);
  const run = (line) => { let n = 0; for (const w of words) if (line.includes(w)) n += 1; else break; return n; };
  const pick = (k) => (Array.isArray(inks[k]) ? inks[k] : ["", ""]);
  if (!m.name) {
    // Nur eine Zeile, die mit dem Textanfang beginnt; sonst lieber keine Farbe.
    const head = words.slice(0, 2).join(" ");
    if (!head) return ["", ""];
    const k = lines.findIndex((l) => String(l).trim().startsWith(head));
    return k >= 0 ? ["", inkHex(pick(k)[1])] : ["", ""];
  }
  // Genau die Quellzeile: Name als ganzes Wort direkt vor Doppelpunkt/@Ort/Klammer, dazu die ersten Wörter des Texts.
  // So bekommt „Ann“ nicht die Farben von „Anna“ und zwei Nachrichten desselben Spielers werden getrennt.
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const nameAt = new RegExp(`(^|[\\s\\])>|])${esc(String(m.name))}\\s*(?:[:@\uFE6B\uFF20\\[(]|$)`, "u");
  let i = -1, best = 0, wrapped = false;
  lines.forEach((l, k) => {
    const line = String(l);
    if (!nameAt.test(line)) return;
    let s = 1 + run(line), wrap = false;
    // Zeile endet mit „Name:“ bzw. „Name@Ort:“: Textanfang in der nächsten Zeile.
    // Unabhängig von Wörtern im Namen/Ort prüfen („rush@Mid:“ / „rush b now“).
    if (/[:：]\s*$/u.test(line) && k + 1 < lines.length && String(lines[k + 1]).trim().startsWith(words[0] || "\0")) {
      const w = 1 + run(String(lines[k + 1]));
      if (w > s) { s = w; wrap = true; }
    }
    if (s > best) { best = s; i = k; wrapped = wrap; }
  });
  if (words.length && best < 2) return ["", ""]; // nur Name ohne Textanfang: lieber keine fremde Farbe
  if (i < 0) return ["", ""];
  return [inkHex(pick(i)[0]), inkHex(wrapped ? pick(i + 1)[1] : pick(i)[1])];
}

export function parseWorkerLine(text) {
  const line = String(text || "").trim();
  if (!line.startsWith("{")) return null;
  try {
    const data = JSON.parse(line);
    const lines = Array.isArray(data.lines) ? data.lines : typeof data.lines === "string" ? [data.lines] : [];
    return {
      ready: data.ready === true,
      langs: Array.isArray(data.langs) ? data.langs.filter((l) => cleanOcrLang(l)).slice(0, 40) : typeof data.langs === "string" && cleanOcrLang(data.langs) ? [data.langs] : null,
      front: typeof data.front === "string" ? cleanApp(data.front) : null,
      active: data.active === true,
      lines: lines.map((l) => String(l)).slice(0, 60),
      inks: Array.isArray(data.inks) ? data.inks.slice(0, 60).map((pair) => (Array.isArray(pair) ? [inkHex(pair[0]), inkHex(pair[1])] : ["", ""])) : [],
      error: typeof data.error === "string" ? data.error.slice(0, 40) : "",
      detail: typeof data.detail === "string" ? data.detail.replace(/[\x00-\x1f]/g, " ").slice(0, 160) : "",
    };
  } catch {
    return null;
  }
}

async function writeAtomic(file, text) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, text, { mode: 0o600 });
  await rename(temporary, file);
}

/**
 * @param {object} o
 * @param {string} o.dir Profilordner (screen-chat.json).
 * @param {(chat: object) => void} o.onChat Neue Chatnachricht an den Übersetzer.
 * @param {() => boolean} [o.busy] Während Aufnahmen nichts lesen.
 */
/** Deckkraft der Abdeckung in Prozent (40 = Originalchat scheint deutlich durch, 100 = ganz deckend). */
export const COVER_OPACITY_RANGE = [40, 100];
export function cleanCoverOpacity(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(COVER_OPACITY_RANGE[1], Math.max(COVER_OPACITY_RANGE[0], n)) : COVER_OPACITY_RANGE[1];
}

export async function createScreenChat({
  dir,
  onChat = () => {},
  busy = () => false,
  onBlocked = null,
  powershell = process.env.SystemRoot ? path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe") : "",
  spawnProcess = nodeSpawn,
  now = Date.now,
  platform = process.platform,
} = {}) {
  const file = path.join(dir, "screen-chat.json");
  const DEFAULT_LOOKS = { ownColor: "#5fd38d", mentionColor: "#ffb347", mentionSound: false, window: false, cover: false, coverOpacity: 100, gameColors: true };
  let settings = { enabled: false, accepted: 0, interval: 1000, profiles: [], rules: cleanRules(DEFAULT_RULES), names: [], blocked: [], words: [], ...DEFAULT_LOOKS };
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    settings = {
      enabled: saved?.enabled === true,
      accepted: Number.isInteger(saved?.accepted) ? saved.accepted : 0,
      interval: Math.min(INTERVAL_RANGE[1], Math.max(INTERVAL_RANGE[0], Math.round(Number(saved?.interval) || 1000))),
      profiles: (Array.isArray(saved?.profiles) ? saved.profiles : []).map(cleanProfile).filter(Boolean).slice(0, MAX_PROFILES),
      // Ältere Dateien ohne Regeln bekommen die Standardregeln; eine gespeicherte (auch leere) Liste bleibt.
      rules: Array.isArray(saved?.rules) ? cleanRules(saved.rules) : cleanRules(DEFAULT_RULES),
      names: cleanNames(saved?.names),
      blocked: cleanNames(saved?.blocked, MAX_BLOCKED),
      words: cleanWords(saved?.words),
      ownColor: cleanColor(saved?.ownColor) || DEFAULT_LOOKS.ownColor,
      mentionColor: cleanColor(saved?.mentionColor) || DEFAULT_LOOKS.mentionColor,
      mentionSound: saved?.mentionSound === true,
      // Eigenes Chat-Fenster (Nutzerwunsch 13.12.2026): frei verschiebbar, auch auf einem anderen Bildschirm.
      window: saved?.window === true,
      // Chat verdecken (Nutzerwunsch 13.12.2026, wie Game Chat Translator): Overlay deckend genau über dem markierten Bereich.
      cover: saved?.cover === true,
      // Deckkraft der Abdeckung (Nutzerwunsch 13.12.2026: zu viel vom Spiel verdeckt, nicht einstellbar).
      coverOpacity: cleanCoverOpacity(saved?.coverOpacity),
      // Farben aus dem Spielchat übernehmen (Nutzerwunsch 13.12.2026), Standard an.
      gameColors: saved?.gameColors !== false,
    };
  } catch { /* noch nichts gespeichert */ }
  // Neue Hinweisversion: erst nach erneuter Bestätigung wieder lesen.
  if (settings.accepted !== SCREEN_CHAT_NOTICE_VERSION) settings.enabled = false;

  /** Je Spiel eigene Liste schon gesehener Zeilen: ein Wechsel ins Menü und zurück meldet alte Zeilen nicht neu. */
  const trackers = new Map();
  const trackerFor = (app) => {
    if (!trackers.has(app)) trackers.set(app, createLineTracker({ now }));
    return trackers.get(app);
  };
  let child = null, front = "", active = false, langs = [], error = "", restartAt = 0, pickRequest = 0, paused = false;
  /** Letzter Knopfdruck: nur markieren oder erst den Chat suchen (find) und danach überdecken (cover). */
  let pickFind = false, pickCover = false, finding = null;
  /** Zuletzt erkannter Text (nur Arbeitsspeicher), damit man auf der Seite sieht, ob der Bereich passt. */
  let seen = null;
  const available = () => platform === "win32" && Boolean(powershell);
  const live = () => settings.profiles.filter((p) => p.on);
  // Während Aufnahmen (busy) läuft der Helfer gar nicht, nicht nur seine Ausgabe wird verworfen.
  const wanted = () => settings.enabled && live().length > 0 && available() && !paused && !busy();

  const persist = async () => {
    await mkdir(dir, { recursive: true });
    await writeAtomic(file, JSON.stringify(settings));
  };

  function handle(data) {
    if (!data) return;
    if (data.langs) langs = data.langs;
    if (data.ready) error = "";
    if (data.error) { error = data.error === "no-ocr" ? "no-ocr" : "capture"; return; }
    if (data.front !== null) { if (data.front !== front) { trackers.get(data.front)?.restart(); seen = null; } front = data.front; active = data.active; }
    if (!data.active || busy()) return;
    error = ""; // ein gelungenes Foto beendet eine alte Fehlermeldung
    seen = { app: front, time: now(), lines: (data.lines || []).slice(-SEEN_LINES).map((l) => l.slice(0, 200)) };
    const profile = settings.profiles.find((p) => p.app === front);
    const rules = rulesFor(profile);
    const all = screenMessages(data.lines, rules, { cs2: front === "cs2" });
    // Farben je Nachricht über mehrere Fotos merken (Nutzer-PC 14.12.2026): eine Nachricht wird erst im zweiten Foto
    // gemeldet; fehlt die Farbe gerade dort, gilt die aus dem Foto davor.
    if (settings.gameColors) rememberInks(front, all, data.lines, data.inks);
    for (const m of trackerFor(front).take(all)) {
      const chat = decorate(m, profile, rules);
      // Farben aus dem Spiel: Name nur ohne Regelfarbe, eigene Zeilen/Erwähnungen (lineColor) gehen vor.
      const [gameName, gameText] = settings.gameColors ? inksOf(front, m) : ["", ""];
      if (chat) onChat({ ...chat, ink: chat.ink || gameName, ...(gameText ? { textInk: gameText } : {}), game: profile?.label || front, app: front, visible: (data.lines || []).slice(-SEEN_LINES) });
    }
  }
  /** Zuletzt gemessene Spielfarben je Programm und Nachricht (nur Arbeitsspeicher, nur „#rrggbb“). */
  const inkMemory = new Map();
  function rememberInks(app, messages, lines, inks) {
    const t = now();
    for (const [key, v] of inkMemory) if (t - v.time > INK_MS) inkMemory.delete(key);
    for (const m of messages) {
      const [name, text] = gameInks(m, lines, inks);
      if (!name && !text) continue;
      const key = `${app}\n${lineKey(m)}`;
      const old = inkMemory.get(key);
      inkMemory.set(key, { name: name || old?.name || "", text: text || old?.text || "", time: t });
    }
    while (inkMemory.size > INK_MAX) inkMemory.delete(inkMemory.keys().next().value);
  }
  function inksOf(app, m) {
    const key = lineKey(m);
    let v = inkMemory.get(`${app}\n${key}`);
    // Bestätigt der Tracker eine leicht anders gelesene Fassung (similar()), gilt deren gemessene Farbe.
    if (!v) for (const [k, x] of inkMemory) if (k.startsWith(`${app}\n`) && similar(k.slice(app.length + 1), key)) { v = x; break; }
    return v ? [v.name, v.text] : ["", ""];
  }
  /** Regeln eines Spiels: eigene, sonst die für alle Spiele. */
  function rulesFor(profile) { return profile?.rules || settings.rules; }
  /** Regel, eigener Name und Farben an eine Nachricht hängen; null = ausgeblendet. */
  function decorate(m, profile, rules) {
    // Ausgeblendete Spieler: vor der Übersetzung verwerfen, kein Ton, keine Sprechblase.
    if (isBlockedName(m.name, [...settings.blocked, ...(profile?.blocked || [])])) return null;
    const words = [...settings.words, ...(profile?.words || [])];
    const mod = moderate(m.text, words);
    if (!mod) return null;
    // Auch der Name: Bei „Name:“ allein in einer Zeile ist er aus der Texterkennung abgeleitet und könnte Chattext sein;
    // „ausblenden“ und „zensieren“ gelten deshalb auch dort.
    const label = m.name ? moderate(m.name, words) : null;
    if (m.name && !label) return null;
    // Gezeigt wird der zensierte Name; Ausblenden, Ersetzen abgeschnittener Zeilen und eigene Namen prüfen den gelesenen.
    const sender = m.name || "";
    m = { ...m, text: mod.text, sender, ...(label ? { name: label.text } : {}) };
    const rule = rules.find((r) => r.id === m.channel && r.on !== false) || null;
    if (rule?.mode === "hide") return null;
    const mark = nameMark({ ...m, name: sender }, [...settings.names, ...(profile?.names || [])]);
    return {
      ...m, channel: rule?.id || "", tag: rule?.label || "", ink: rule?.color || "", keep: rule?.mode === "raw" || mod.raw, keepWords: mod.keep, maskWords: mod.maskWords, mark,
      lineColor: mark === "mention" ? settings.mentionColor : mark === "own" ? settings.ownColor : "",
      sound: mark === "mention" && settings.mentionSound,
    };
  }

  function stop() {
    const old = child;
    child = null; active = false; front = ""; seen = null;
    for (const t of trackers.values()) t.restart();
    if (old) try { old.kill(); } catch { /* schon weg */ }
  }

  function start() {
    if (child || !wanted() || now() < restartAt) return;
    const config = JSON.stringify({ parent: process.pid, interval: settings.interval, colors: settings.gameColors, profiles: live().map(({ app, region, ocrLang }) => ({ app, region, ocrLang })) });
    const proc = spawnProcess(powershell, powershellArgs(compactScript(OCR_WORKER)), {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, TECMON_SCREEN_CHAT: config },
    });
    child = proc;
    let buffer = "", errors = "";
    proc.stdout?.setEncoding?.("utf8");
    proc.stdout?.on("data", (chunk) => {
      if (child !== proc) return; // alter Helfer nach Neustart: nichts mehr annehmen
      buffer += chunk;
      if (buffer.length > 1024 * 1024) buffer = "";
      let at;
      while (child === proc && (at = buffer.indexOf("\n")) >= 0) { const line = buffer.slice(0, at); buffer = buffer.slice(at + 1); handle(parseWorkerLine(line)); }
    });
    proc.stderr?.on("data", (d) => { errors = (errors + d).slice(-2000); });
    const ended = () => {
      if (child !== proc) return;
      child = null; active = false;
      if (wanted()) { error = errors.trim() ? "worker" : error || "worker"; restartAt = now() + RESTART_MS; }
    };
    proc.on("error", ended);
    proc.on("close", ended);
  }
  const restart = () => { stop(); restartAt = 0; start(); };
  const timer = setInterval(() => { if (wanted()) start(); else if (child) stop(); }, 500); // Aufnahme beginnt: Helfer spätestens nach 0,5 s beendet.
  timer.unref?.();
  start();

  const api = {
    state: () => ({
      enabled: settings.enabled,
      accepted: settings.accepted === SCREEN_CHAT_NOTICE_VERSION,
      available: available(),
      running: Boolean(child),
      reading: Boolean(child) && active,
      front,
      interval: settings.interval,
      intervalRange: INTERVAL_RANGE,
      profiles: settings.profiles,
      ocrLangs: langs,
      error,
      hotkey: SCREEN_CHAT_HOTKEY,
      notice: SCREEN_CHAT_NOTICE,
      noticeVersion: SCREEN_CHAT_NOTICE_VERSION,
      pick: pickRequest,
      pickFind,
      pickCover,
      finding: Boolean(finding),
      seen,
      rules: settings.rules,
      defaultRules: DEFAULT_RULES,
      names: settings.names,
      blocked: settings.blocked,
      words: settings.words,
      wordModes: WORD_MODES,
      ownColor: settings.ownColor,
      mentionColor: settings.mentionColor,
      mentionSound: settings.mentionSound,
      window: settings.window,
      cover: settings.cover,
      coverOpacity: settings.coverOpacity,
      gameColors: settings.gameColors,
      coverOpacityRange: COVER_OPACITY_RANGE,
      limits: { rules: MAX_RULES, words: MAX_RULE_WORDS, names: MAX_NAMES, blocked: MAX_BLOCKED, expressions: MAX_WORDS },
    }),
    /** Testfeld der Karte: wie TecMon eine eingetippte Zeile für ein Spiel liest (nichts wird gespeichert). */
    test(line, app = "") {
      const profile = settings.profiles.find((p) => p.app === cleanApp(app));
      const rules = rulesFor(profile);
      const parsed = parseScreenLine(String(line || "").slice(0, 600), rules, { cs2: profile?.app === "cs2" });
      if (!parsed || parsed.notice) return { parsed: null, notice: Boolean(parsed?.notice) };
      const chat = decorate({ channel: parsed.channel, name: parsed.name, text: parsed.text }, profile, rules);
      const rule = rules.find((r) => r.id === parsed.channel) || null;
      const profileForTest = profile;
      const blocked = isBlockedName(parsed.name, [...settings.blocked, ...(profileForTest?.blocked || [])]);
      const mod = blocked ? null : moderate(parsed.text, [...settings.words, ...(profileForTest?.words || [])]);
      return { parsed, rule, hidden: !chat, blocked, moderated: mod ? { text: mod.text, keep: mod.keep, masked: mod.masked, raw: mod.raw } : null, mark: chat?.mark || "" };
    },
    /**
     * CS2-Chat aus der console.log: dieselbe Moderation (Listen für alle Spiele plus ein Spiel mit Programm „cs2“).
     * null = nicht anzeigen.
     */
    moderateCs2(name, text) {
      const profile = settings.profiles.find((p) => p.app === "cs2");
      if (isBlockedName(name, [...settings.blocked, ...(profile?.blocked || [])])) return null;
      return moderate(text, [...settings.words, ...(profile?.words || [])]);
    },
    /** Für das Overlay: in welchen Programmen der Chat gerade übersetzt wird. */
    apps: () => (settings.enabled ? live().map((p) => p.app) : []),
    /** Für „Chat verdecken“: Programm und markierter Bereich (Anteile des Bildschirms) der eingeschalteten Spiele. */
    covers: () => (settings.enabled && settings.cover ? live().map(({ app, region }) => ({ app, x: region.x, y: region.y, w: region.w, h: region.h, o: settings.coverOpacity })) : []),
    profiles: () => settings.profiles,
    async setSettings(input = {}) {
      if (typeof input.enabled === "boolean") {
        if (input.enabled) {
          if (input.accept !== SCREEN_CHAT_NOTICE_VERSION && settings.accepted !== SCREEN_CHAT_NOTICE_VERSION)
            throw new Error("Bitte erst den Hinweis lesen und bestätigen.");
          if (!available()) throw new Error("Der Chat-Übersetzer für alle Spiele braucht den installierten Windows-Companion.");
          settings.accepted = SCREEN_CHAT_NOTICE_VERSION;
        }
        settings.enabled = input.enabled;
      }
      if (input.interval !== undefined) {
        const value = Math.round(Number(input.interval));
        if (!Number.isFinite(value)) throw new Error("Ungültiges Intervall.");
        settings.interval = Math.min(INTERVAL_RANGE[1], Math.max(INTERVAL_RANGE[0], value));
      }
      if (Array.isArray(input.rules) || input.rules === null) {
        // Mit app: eigene Regeln dieses Spiels (null = wieder die für alle Spiele), sonst die Regeln für alle Spiele.
        const app = cleanApp(input.app);
        if (app) {
          const profile = settings.profiles.find((p) => p.app === app);
          if (!profile) throw new Error("Dieses Spiel hat noch keinen Chatbereich.");
          profile.rules = input.rules === null ? null : cleanRules(input.rules);
        } else settings.rules = input.rules === null ? cleanRules(DEFAULT_RULES) : cleanRules(input.rules);
      }
      if (input.names !== undefined) {
        const app = cleanApp(input.app);
        if (app) {
          const profile = settings.profiles.find((p) => p.app === app);
          if (!profile) throw new Error("Dieses Spiel hat noch keinen Chatbereich.");
          profile.names = cleanNames(input.names);
        } else settings.names = cleanNames(input.names);
      }
      if (input.blocked !== undefined || input.block !== undefined || input.unblock !== undefined) {
        // Ganze Liste (blocked), einen Namen dazu (block) oder einen freigeben (unblock); mit app nur dieses Spiel.
        const app = cleanApp(input.app);
        const profile = app ? settings.profiles.find((p) => p.app === app) : null;
        if (app && !profile) throw new Error("Dieses Spiel hat noch keinen Chatbereich.");
        const holder = profile || settings;
        let next = input.blocked !== undefined ? cleanNames(input.blocked, MAX_BLOCKED) : [...holder.blocked];
        if (input.block !== undefined) next = cleanNames([...next, ...cleanNames([input.block], 1)], MAX_BLOCKED);
        if (input.unblock !== undefined) next = next.filter((n) => !isBlockedName(n, cleanNames([input.unblock], 1)));
        // Eigene Namen lassen sich nicht ausblenden.
        const own = [...settings.names, ...(profile?.names || [])];
        holder.blocked = next.filter((n) => !isBlockedName(n, own));
        if (onBlocked) onBlocked((name, game) => isBlockedName(name, [...settings.blocked, ...((settings.profiles.find((p) => p.label === game || p.app === game) || {}).blocked || [])]));
      }
      if (input.words !== undefined) {
        const app = cleanApp(input.app);
        const profile = app ? settings.profiles.find((p) => p.app === app) : null;
        if (app && !profile) throw new Error("Dieses Spiel hat noch keinen Chatbereich.");
        (profile || settings).words = cleanWords(input.words);
      }
      if (input.ownColor !== undefined) settings.ownColor = cleanColor(input.ownColor) || settings.ownColor;
      if (input.mentionColor !== undefined) settings.mentionColor = cleanColor(input.mentionColor) || settings.mentionColor;
      if (typeof input.mentionSound === "boolean") settings.mentionSound = input.mentionSound;
      if (typeof input.window === "boolean") settings.window = input.window;
      if (typeof input.cover === "boolean") settings.cover = input.cover;
      if (input.coverOpacity !== undefined) settings.coverOpacity = cleanCoverOpacity(input.coverOpacity);
      if (typeof input.gameColors === "boolean") settings.gameColors = input.gameColors;
      if (input.profile && typeof input.profile === "object") {
        const app = cleanApp(input.profile.app);
        const index = settings.profiles.findIndex((p) => p.app === app);
        if (index < 0) throw new Error("Dieses Spiel hat noch keinen Chatbereich.");
        const next = cleanProfile({ ...settings.profiles[index], ...input.profile, region: settings.profiles[index].region, app });
        if (!next) throw new Error("Ungültige Angaben.");
        settings.profiles[index] = next;
      }
      await persist();
      restart();
      return api.state();
    },
    /** Vom Bereichswähler der Figur: Programm im Vordergrund und markiertes Rechteck. */
    async setRegion(input = {}) {
      const app = cleanApp(input.app);
      if (!app) throw new Error("Kein Spiel im Vordergrund erkannt. Spiel anklicken und erneut markieren.");
      if (["tecmon companion", "explorer", "powershell", "cmd"].includes(app)) throw new Error("Bitte zuerst das Spiel in den Vordergrund holen.");
      const region = cleanRegion(input.region);
      if (!region) throw new Error("Der markierte Bereich ist zu klein. Bitte den ganzen Chat aufziehen.");
      const old = settings.profiles.find((p) => p.app === app);
      const profile = cleanProfile({ app, label: old?.label || input.label || app, region, ocrLang: old?.ocrLang || "", on: old ? old.on : true, rules: old?.rules ?? null, names: old?.names || [], blocked: old?.blocked || [], words: old?.words || [] });
      const others = settings.profiles.filter((p) => p.app !== app);
      if (!old && others.length >= MAX_PROFILES) throw new Error(`Höchstens ${MAX_PROFILES} Spiele.`);
      settings.profiles = [...others, profile];
      // Vom Chat-Finder mit Häkchen „Mit Übersetzung überdecken“: Abdeckung einschalten (sonst bleibt sie, wie sie ist).
      if (input.cover === true) settings.cover = true;
      await persist();
      restart();
      return profile;
    },
    async removeProfile(app) {
      settings.profiles = settings.profiles.filter((p) => p.app !== cleanApp(app));
      trackers.delete(cleanApp(app));
      await persist();
      restart();
      return api.state();
    },
    /** Knopf „Bereich markieren“: die Figur öffnet den Wähler nach kurzer Wartezeit über dem Spiel im Vordergrund. */
    requestPick({ find = false, cover = false } = {}) {
      if (!available()) throw new Error("Bereich markieren geht nur mit dem installierten Windows-Companion.");
      if (find && !settings.enabled) throw new Error("Erst den Chat-Übersetzer für alle Spiele einschalten.");
      pickFind = find === true;
      pickCover = pickFind && cover === true;
      pickRequest += 1;
      return pickRequest;
    },
    /**
     * Chat-Finder: einmal das Spiel im Vordergrund fotografieren und den Chat suchen (nur auf Anfrage der Figur, direkt
     * vor dem Bereichswähler). Gibt nur den vorgeschlagenen Bereich und Zählwerte zurück, keine Chattexte.
     */
    async findChat(input = {}) {
      const app = cleanApp(input.app);
      if (!app) throw new Error("Kein Spiel im Vordergrund erkannt.");
      if (!settings.enabled || settings.accepted !== SCREEN_CHAT_NOTICE_VERSION) throw new Error("Erst den Chat-Übersetzer für alle Spiele einschalten.");
      if (!available()) throw new Error("Der Chat-Finder braucht den installierten Windows-Companion.");
      if (busy()) throw new Error("Während einer Aufnahme sucht TecMon keinen Chat.");
      if (finding) throw new Error("TecMon sucht gerade schon.");
      const profile = settings.profiles.find((p) => p.app === app);
      const config = JSON.stringify({ parent: process.pid, app, ocrLang: profile?.ocrLang || "" });
      finding = new Promise((resolve, reject) => {
        const proc = spawnProcess(powershell, powershellArgs(compactScript(FIND_WORKER)), { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, TECMON_CHAT_FIND: config } });
        let out = "", done = false;
        const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); fn(v); };
        const timer = setTimeout(() => { try { proc.kill(); } catch { /* weg */ } finish(reject, new Error("Die Texterkennung hat zu lange gebraucht. Bitte erneut versuchen.")); }, FIND_TIMEOUT_MS);
        proc.stdout?.setEncoding?.("utf8");
        proc.stdout?.on("data", (d) => { out += d; if (out.length > 4 * 1024 * 1024) { try { proc.kill(); } catch { /* weg */ } } });
        proc.on("error", (e) => finish(reject, e));
        proc.on("close", () => finish(resolve, out));
      });
      let text;
      try { text = await finding; } finally { finding = null; }
      const shot = parseFindOutput(text);
      if (shot.error === "front") throw new Error("Das Spiel lag beim Suchen nicht mehr vorn. Bitte im Spiel erneut versuchen.");
      if (shot.error === "no-ocr") throw new Error("Windows hat keine Texterkennung für diese Sprache. In den Windows-Einstellungen ein Sprachpaket mit Texterkennung hinzufügen.");
      if (shot.error) throw new Error("Das Foto für die Suche hat nicht geklappt. Bitte erneut versuchen.");
      const found = findChatRegion(shot, { rules: rulesFor(profile), cs2: app === "cs2" });
      return found ? { found: true, ...found, read: shot.lines.length } : { found: false, read: shot.lines.length };
    },
    /** Während einer Demo-Aufnahme nichts lesen. */
    pause(value) { const next = Boolean(value); if (next !== paused) { paused = next; if (paused) stop(); else start(); } },
    async reset() {
      stop();
      settings = { enabled: false, accepted: 0, interval: 1000, profiles: [], rules: cleanRules(DEFAULT_RULES), names: [], blocked: [], words: [], ...DEFAULT_LOOKS };
      trackers.clear();
      try { await unlink(file); } catch (e) { if (e.code !== "ENOENT") throw e; }
    },
    close() { clearInterval(timer); stop(); },
    /** Für Tests: eine Ausgabezeile des Helfers verarbeiten. */
    feed: (line) => handle(parseWorkerLine(line)),
  };
  return api;
}
