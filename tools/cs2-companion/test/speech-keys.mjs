/** Alle deutschen Texte, die über `t()` laufen: Literale im Code plus die Listen, aus denen zur Laufzeit gewählt wird. */
import { readFile } from "node:fs/promises";
import { ALTERNATIVES, GENERIC_TIPS, GRENADES, LINEUP_WORD, MAP_TIPS, SPRAY } from "../game-tips.mjs";
import { GRENADE_PACKS } from "../grenade-pack-data.mjs";
import { MOVE_WORD } from "../lineup-practice.mjs";
import { LINES, OPENERS, WEAPON_OPENERS } from "../personality.mjs";
import { CAMERA, HIDDEN, SCENES_ASK, SCENES_AUTO, SCENES_TEMP, STEPS } from "../work-status.mjs";

const FILES = ["speech", "game-tips", "dota-tips", "lineup-practice", "grenade-packs", "personality", "work-status"];
const LITERAL = /(?<![\w.$])t\(\s*("(?:[^"\\\n]|\\.)*")/g;

const strings = (value) =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

export async function speechGroups() {
  const code = {};
  for (const name of FILES) {
    const source = (await readFile(new URL(`../${name}.mjs`, import.meta.url), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
    code[name] = [...source.matchAll(LITERAL)].map((m) => JSON.parse(m[1]));
  }
  return {
    ...code,
    lists: strings([ALTERNATIVES, GENERIC_TIPS, GRENADES, LINEUP_WORD, MOVE_WORD, "Brandgranate", "Molotov"]),
    spray: strings(SPRAY),
    maps: strings(MAP_TIPS),
    grenades: Object.values(GRENADE_PACKS).flatMap((pack) => [...pack.t, ...pack.ct]).flatMap(({ title, stand, aim }) => [title, stand, aim]),
    work: [...Object.values(STEPS).map((step) => step[1]), SCENES_ASK, SCENES_AUTO, SCENES_TEMP, CAMERA, HIDDEN],
    weaponOpeners: strings(WEAPON_OPENERS),
    openers: strings(OPENERS),
    lines: strings(LINES),
  };
}

export async function speechKeys() {
  return [...new Set(Object.values(await speechGroups()).flat().filter(Boolean))];
}
