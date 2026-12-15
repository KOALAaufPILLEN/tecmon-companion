import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

/**
 * Spiel-Pakete: Der Nutzer entscheidet, für welche Spiele TecMon Daten anlegt.
 * Ein entferntes Paket schreibt keine Dateien mehr (keine cfg im Spielordner,
 * keine übertragenen Webseiten-Daten) und seine Einträge verschwinden aus den
 * Menüs. Gruppen (`group`) ordnen die Liste, etwa „Valve“ für CS2, Dota 2 und Deadlock.
 * Werkzeug-Pakete (`kind: "tools"`, Nutzerentscheid 13.12.2026: „Highlights & Clips“ unter Valve) speichert
 * diese Datei nicht: Ob sie installiert sind, entscheiden die Programmdateien; Installieren und Entfernen macht
 * der Dienst (FFmpeg für alle Spiele, HLAE nur zusammen mit CS2).
 */
export const GAME_CATALOG = [
  {
    id: "cs2",
    label: "Counter-Strike 2",
    short: "CS2",
    group: "Valve",
    status: "available",
    features: ["Rundentipps", "CS2-Fadenkreuz-CFG-Export", "CFG-Sammlung", "CS2-Quiz", "Webseiten-Daten aus „Meine Stats“"],
    data: ["gamestate_integration_tecmon.cfg, tecmon_crosshair.cfg und tecmon_cfg_*.cfg im CS2-Ordner", "crosshair.json, crosshair-overlay.json, cfgs.json und insights.json im Companion-Profil"],
  },
  { id: "valorant", label: "Valorant", short: "Valorant", group: "Weitere Spiele", status: "planned", features: [], data: [] },
  {
    id: "dota2",
    label: "Dota 2",
    short: "Dota 2",
    group: "Valve",
    status: "available",
    // ALPHA (Nutzerwunsch 13.12.2026): erst wenige Companion-Funktionen, im Menü so markiert.
    stage: "alpha",
    features: ["Dota-2-Tipps in Pausen und nach dem Tod", "Replay-Auswertung mit Items auf der Webseite"],
    data: ["gamestate_integration_tecmon.cfg im Dota-2-Ordner (nur wenn eingeschaltet)", "dota2/gsi.json im Companion-Profil"],
  },
  {
    id: "deadlock",
    label: "Deadlock",
    short: "Deadlock",
    group: "Valve",
    status: "planned",
    stage: "alpha",
    features: [],
    data: [],
    // Deadlock hat keine offizielle Game State Integration. Die Replay-Auswertung
    // laeuft deshalb auf der Webseite im Browser, nicht im Companion.
    web: "Replay-Auswertung auf der Webseite unter Games → Deadlock → Replay",
  },
  {
    id: "fortnite",
    label: "Fortnite",
    short: "Fortnite",
    group: "Epic Games",
    status: "available",
    // ALPHA (Nutzerwunsch 15.12.2026, „Fortnite wie CS2 ausbauen“). Fortnite hat keine Game State Integration und
    // Easy Anti-Cheat: nur eigene Replay-Dateien lesen, nie das laufende Spiel.
    stage: "alpha",
    features: ["Eigene Replays finden und an tecmon.online geben", "Karte & Landeplan und Stats auf der Webseite"],
    data: ["Liest nur Replays aus FortniteGame\\Saved\\Demos, legt keine Dateien im Spielordner an"],
  },
  {
    id: "highlights",
    label: "Highlights & Clips",
    short: "Highlights",
    group: "Valve",
    kind: "tools",
    status: "available",
    features: ["Clip-Puffer (Strg+Alt+T) für alle Spiele", "TecMon-Branding für Clips", "Highlight-Videos aus CS2-Demos (mit CS2-Paket)"],
    data: ["FFmpeg und HLAE im Programmordner (tools)"],
    keeps: "Deine fertigen Videos und Clips bleiben.",
  },
];

// Wardogs war bis 0.71.3 ein Paket (Scoreboard-Foto). Seit 0.71.4 entfernt (Nutzerentscheid 13.12.2026);
// alte games.json mit „wardogs“ laden still, weil nur Einträge aus dem Katalog übernommen werden.

/** Ohne gespeicherte Auswahl ist CS2 installiert, damit bestehende Installationen nichts verlieren. */
const DEFAULT_INSTALLED = { cs2: true };

async function writeAtomic(file, text) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, file);
}

export async function createGamePackages(dir) {
  const file = path.join(dir, "games.json");
  let installed = { ...DEFAULT_INSTALLED };
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    if (saved && typeof saved.installed === "object") {
      installed = {};
      for (const game of GAME_CATALOG) if (saved.installed[game.id] === true && game.status === "available" && game.kind !== "tools") installed[game.id] = true;
    }
  } catch { /* noch nichts gespeichert */ }
  const save = async () => {
    await mkdir(dir, { recursive: true });
    await writeAtomic(file, JSON.stringify({ installed }));
  };
  const find = (id) => {
    const game = GAME_CATALOG.find((g) => g.id === id);
    if (!game) throw new Error("Unbekanntes Spiel.");
    if (game.kind === "tools") throw new Error(`${game.label} installiert der Companion selbst.`);
    return game;
  };
  return {
    has: (id) => installed[id] === true,
    state: () => GAME_CATALOG.map((g) => ({ ...g, installed: installed[g.id] === true })),
    async install(id) {
      const game = find(id);
      if (game.status !== "available") throw new Error(`${game.label} ist geplant und noch nicht verfügbar.`);
      installed[id] = true;
      await save();
    },
    async remove(id) {
      find(id);
      delete installed[id];
      await save();
    },
  };
}
