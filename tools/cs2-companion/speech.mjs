/**
 * Sprache der Figur (Nutzerwunsch 30.12.2026): Rundentipps, Live-Anzeigen, Sprüche und Videostatus in der Sprache, die in
 * `desktop.json` gewählt ist. Deutsch bleibt Quelle und Schlüssel, genau wie bei den UI-Katalogen: `t("Geld {money}", { money })`.
 *
 * - `{name}` setzt einen Wert ein, Zahlen im Format der Sprache. `{n:Kill|Kills}` wählt die Form passend zur Zahl `n`
 *   (Reihenfolge der Mehrzahlregeln der Sprache: Deutsch eins|viele, Polnisch und Russisch eins|wenige|viele).
 * - Kataloge: `public/i18n/speech/<sprache>.json`. Fehlt ein Eintrag oder eine Datei, bleibt der Text deutsch.
 * - `run(fn)` gilt nur während `fn` läuft und nur synchron. Außerhalb davon ist alles deutsch, etwa Übungs-cfgs für CS2.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { UI_LANGUAGES } from "./desktop-settings.mjs";

export const SPEECH_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "public", "i18n", "speech");

/** Zahlenformat je Sprache; Portugiesisch ist hier überall das brasilianische. */
export const LOCALES = { de: "de-DE", en: "en-US", es: "es-ES", fr: "fr-FR", pt: "pt-BR", pl: "pl-PL", tr: "tr-TR", ru: "ru-RU" };
/** Reihenfolge der Formen in `{n:…|…}`. `many` in es/fr/pt gibt es nur für Millionen und fällt auf die letzte Form. */
export const PLURAL_FORMS = { de: ["one", "other"], en: ["one", "other"], es: ["one", "other"], fr: ["one", "other"], pt: ["one", "other"], pl: ["one", "few", "many"], tr: ["one", "other"], ru: ["one", "few", "many"] };
const HOLE = /\{(\w+)(?::([^}]*))?\}/g;

const rules = new Map();
function plural(lang, value, forms) {
  if (!rules.has(lang)) rules.set(lang, new Intl.PluralRules(LOCALES[lang]));
  const index = PLURAL_FORMS[lang].indexOf(rules.get(lang).select(value));
  return forms[index < 0 ? forms.length - 1 : Math.min(index, forms.length - 1)];
}

const GERMAN = { lang: "de", table: {} };
let active = GERMAN;

/** Übersetzt einen deutschen Text mit benannten Platzhaltern in die gerade geltende Sprache. */
export function t(text, values = {}) {
  const found = active.table[text];
  const lang = found ? active.lang : "de";
  return (found || text).replace(HOLE, (hole, name, forms) => {
    const value = values[name];
    if (value === undefined) return hole;
    if (forms !== undefined) return plural(lang, Number(value), forms.split("|"));
    return typeof value === "number" ? value.toLocaleString(LOCALES[active.lang]) : String(value);
  });
}

/** Zahl mit fester Zahl an Nachkommastellen im Format der geltenden Sprache. */
export const decimal = (value, digits = 1) =>
  value.toLocaleString(LOCALES[active.lang], { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** „A, B und C“ */
export const joinList = (parts) =>
  parts.length > 1 ? t("{items} und {last}", { items: parts.slice(0, -1).join(", "), last: parts.at(-1) }) : parts[0];

export function readSpeech(lang, dir = SPEECH_DIR) {
  try {
    const table = JSON.parse(readFileSync(path.join(dir, `${lang}.json`), "utf8"));
    return table && typeof table === "object" && !Array.isArray(table) ? table : {};
  } catch {
    return {};
  }
}

/** `language()` wird bei jedem Aufruf gefragt, ein Sprachwechsel gilt also ab dem nächsten Text. */
export function createSpeech({ language = () => "de", load = readSpeech } = {}) {
  const cache = new Map();
  function speaker() {
    const lang = language();
    if (lang === "de" || !UI_LANGUAGES.includes(lang)) return GERMAN;
    if (!cache.has(lang)) cache.set(lang, { lang, table: load(lang) });
    return cache.get(lang);
  }
  return {
    run(fn) {
      const before = active;
      active = speaker();
      try {
        return fn();
      } finally {
        active = before;
      }
    },
  };
}
export const germanSpeech = createSpeech();
