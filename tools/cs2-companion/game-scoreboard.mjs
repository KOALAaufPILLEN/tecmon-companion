import { readFile, mkdir, rm, readdir, stat } from "node:fs/promises";
import { spawn as nodeSpawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { powershellArgs } from "./powershell.mjs";
import { OCR_SCRIPT, parseOcrOutput, pickBest, cleanName, nameKey, run, writeAtomic } from "./scoreboard.mjs";
import { cleanApp } from "./screen-chat.mjs";

/**
 * Scoreboard für alle Spiele (Nutzerentscheid 12.12.2026).
 *
 * Für Spiele, die der Nutzer selbst hinzufügt, prüft die Figur nur die eingestellte
 * Scoreboard-Taste (Standard Tab) per GetAsyncKeyState, nur solange dieses Spiel vorn liegt.
 * Hält man sie kurz, kopiert die Figur höchstens SHOTS Bildschirmfotos (GDI) in einen
 * Arbeitsordner `foto-<uuid>` hier, der Dienst liest sie mit der Windows-Texterkennung und
 * löscht den Ordner sofort. Gespeichert werden nur die Werte der eigenen Zeile.
 * Kein Hook, keine Eingaben ans Spiel, keine Werte anderer Spieler.
 */

export const GAME_SCOREBOARD_NOTICE_VERSION = 1;
/** Nutzerentscheid 13.12.2026: „Scoreboard klammern wir erstmal aus“. Karte, Menü und Tastenprüfung aus, Code und Daten bleiben. */
export const GAME_SCOREBOARD_PAUSED = true;
export const GAME_SCOREBOARD_NOTICE =
  "Scoreboard für alle Spiele: Solange es an ist und eines deiner hier eingetragenen Spiele vorn liegt, prüft TecMon " +
  "nur, ob deine Scoreboard-Taste (Standard Tab) gedrückt ist. Keine anderen Tasten, kein Hook, keine Eingaben ans Spiel. " +
  "Hältst du sie, macht TecMon bis zu drei Bildschirmfotos, liest daraus mit der Texterkennung von Windows nur deine eigene " +
  "Zeile und löscht die Fotos sofort. Manche Anti-Cheats oder Turniere verbieten Programme, die Tasten abfragen oder den " +
  "Bildschirm lesen; die Nutzung erfolgt auf eigenes Risiko.";
/** Erlaubte Scoreboard-Tasten: Name → Windows-Tastencode. Muss zu `ScoreKeys` in TecMon.cs passen, nur anhängen. */
export const SCORE_KEYS = {
  tab: 0x09,
  capslock: 0x14,
  q: 0x51,
  e: 0x45,
  i: 0x49,
  m: 0x4d,
  n: 0x4e,
  o: 0x4f,
  p: 0x50,
  y: 0x59,
  z: 0x5a,
  f1: 0x70,
  f2: 0x71,
  f3: 0x72,
  f4: 0x73,
  f5: 0x74,
  f6: 0x75,
  f7: 0x76,
  f8: 0x77,
  f9: 0x78,
  f10: 0x79,
  f11: 0x7a,
  f12: 0x7b,
};
/** hold = Scoreboard offen, solange die Taste gedrückt ist; toggle = ein Druck öffnet, der nächste schließt. */
export const SCORE_MODES = ["hold", "toggle"];
export const SCORE_KEY_LABELS = { tab: "Tab", capslock: "Feststelltaste" };
export const MAX_GAMES = 16;
export const SHOTS = 3;
const MAX_SNAPSHOTS = 1000;
const SHOT_BYTES = 40 * 1024 * 1024;
const LABEL_MAX = 48;
export const HOLD_RANGE = [150, 1500];
export const COOLDOWN_RANGE = [5, 120];
const FOLDER = /^foto-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const clamp = (value, [min, max], fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const cleanLabel = (value, fallback) => String(value || "").replace(/[\x00-\x1f"\\<>]/g, "").trim().slice(0, LABEL_MAX) || fallback;
export const cleanKey = (value) => (Object.hasOwn(SCORE_KEYS, String(value || "").toLowerCase()) ? String(value).toLowerCase() : "tab");
export const keyLabel = (key) => SCORE_KEY_LABELS[key] || key.toUpperCase();

/** Ein Spiel: Programmname, Anzeigename, Taste, Halten/Umschalten, an/aus, optional eigener Ingame-Name. */
export function cleanGame(input = {}) {
  const app = cleanApp(input.app);
  if (!app) return null;
  return {
    app,
    label: cleanLabel(input.label, app),
    key: cleanKey(input.key),
    mode: SCORE_MODES.includes(input.mode) ? input.mode : "hold",
    on: input.on !== false,
    playerName: cleanName(input.playerName),
  };
}

export async function createGameScoreboard({
  dir,
  powershell = process.env.SystemRoot ? path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe") : "",
  spawnProcess = nodeSpawn,
  now = () => Date.now(),
  platform = process.platform,
  paused = false,
}) {
  const settingsFile = path.join(dir, "game-scoreboard.json");
  const snapshotFile = path.join(dir, "game-scoreboard-stats.json");
  let settings = { enabled: false, accepted: 0, playerName: "", hold: 300, cooldown: 15, games: [] };
  let snapshots = [];
  try {
    const saved = JSON.parse(await readFile(settingsFile, "utf8"));
    settings = {
      enabled: saved.enabled === true && saved.accepted === GAME_SCOREBOARD_NOTICE_VERSION,
      accepted: Number(saved.accepted) || 0,
      playerName: cleanName(saved.playerName),
      hold: clamp(saved.hold, HOLD_RANGE, 300),
      cooldown: clamp(saved.cooldown, COOLDOWN_RANGE, 15),
      games: (Array.isArray(saved.games) ? saved.games : []).map(cleanGame).filter(Boolean).slice(0, MAX_GAMES),
    };
  } catch {
    /* noch nichts gespeichert */
  }
  try {
    const saved = JSON.parse(await readFile(snapshotFile, "utf8"));
    if (Array.isArray(saved)) snapshots = saved.filter((s) => s && typeof s.time === "number" && s.values).slice(-MAX_SNAPSHOTS);
  } catch {
    /* noch keine Werte */
  }
  // Liegengebliebene Fotos (Absturz) beim Start löschen: sie zeigen den ganzen Bildschirm.
  for (const name of await readdir(dir).catch(() => []))
    if (name.startsWith("foto-")) await rm(path.join(dir, name), { recursive: true, force: true }).catch(() => {});

  let busy = false;
  let pick = 0;
  let lastError = "";
  let lastResult = null;
  const save = async () => {
    await mkdir(dir, { recursive: true });
    await writeAtomic(settingsFile, JSON.stringify(settings));
  };
  const saveSnapshots = async () => {
    await mkdir(dir, { recursive: true });
    await writeAtomic(snapshotFile, JSON.stringify(snapshots));
  };
  const available = () => platform === "win32" && !!powershell;
  // Vorerst ausgeklammert (Nutzerentscheid 13.12.2026): gespeicherte Einstellungen bleiben, aber nichts läuft.
  const active = () => settings.enabled && !paused;
  const findGame = (app) => settings.games.find((g) => g.app === cleanApp(app));

  const api = {
    state: () => ({
      enabled: active(),
      paused,
      accepted: settings.accepted === GAME_SCOREBOARD_NOTICE_VERSION,
      notice: GAME_SCOREBOARD_NOTICE,
      noticeVersion: GAME_SCOREBOARD_NOTICE_VERSION,
      playerName: settings.playerName,
      hold: settings.hold,
      cooldown: settings.cooldown,
      games: settings.games.map((g) => ({ ...g, vk: SCORE_KEYS[g.key], keyLabel: keyLabel(g.key) })),
      keys: Object.keys(SCORE_KEYS).map((key) => ({ key, label: keyLabel(key) })),
      available: available(),
      busy,
      error: lastError,
      last: lastResult,
      count: snapshots.length,
      shots: SHOTS,
    }),
    /** Was die Figur braucht: nur bei an und bestätigt, nur eingeschaltete Spiele. */
    runtime() {
      if (!active()) return { enabled: false, pick, games: [] };
      return {
        enabled: true,
        pick,
        hold: settings.hold,
        cooldown: settings.cooldown,
        shots: SHOTS,
        games: settings.games.filter((g) => g.on).map((g) => ({ app: g.app, vk: SCORE_KEYS[g.key], mode: g.mode })),
      };
    },
    list: () => snapshots.slice().reverse(),
    /** Figur soll in 5 s das Spiel im Vordergrund eintragen (Knopf auf der Seite). */
    requestPick() {
      if (!active()) throw new Error(paused ? "Scoreboard für alle Spiele ist vorerst ausgeklammert." : "Zuerst einschalten.");
      pick += 1;
    },
    async setSettings(input = {}) {
      const next = { ...settings };
      if (input.playerName !== undefined) next.playerName = cleanName(input.playerName);
      if (input.hold !== undefined) next.hold = clamp(input.hold, HOLD_RANGE, next.hold);
      if (input.cooldown !== undefined) next.cooldown = clamp(input.cooldown, COOLDOWN_RANGE, next.cooldown);
      if (input.enabled === true && paused) throw new Error("Scoreboard für alle Spiele ist vorerst ausgeklammert.");
      if (typeof input.enabled === "boolean") {
        if (input.enabled && settings.accepted !== GAME_SCOREBOARD_NOTICE_VERSION && Number(input.accept) !== GAME_SCOREBOARD_NOTICE_VERSION)
          throw new Error("Bitte zuerst den Hinweis bestätigen.");
        if (input.enabled) next.accepted = GAME_SCOREBOARD_NOTICE_VERSION;
        next.enabled = input.enabled;
      }
      settings = next;
      await save();
      return api.state();
    },
    /** Spiel hinzufügen oder ändern (Taste, Name, an/aus). */
    async setGame(input = {}) {
      const existing = findGame(input.app);
      const game = cleanGame({ ...(existing || {}), ...input, app: input.app });
      if (!game) throw new Error("Unbekanntes Programm.");
      if (!existing && settings.games.length >= MAX_GAMES) throw new Error(`Höchstens ${MAX_GAMES} Spiele.`);
      settings = { ...settings, games: existing ? settings.games.map((g) => (g.app === game.app ? game : g)) : [...settings.games, game] };
      await save();
      return game;
    },
    async removeGame(app) {
      const key = cleanApp(app);
      settings = { ...settings, games: settings.games.filter((g) => g.app !== key) };
      await save();
    },
    /** Neuer Arbeitsordner für die Fotos der Figur. Nur der Name geht hinaus. */
    async prepare(app) {
      if (!active()) throw new Error("Scoreboard für alle Spiele ist aus.");
      const game = findGame(app);
      if (!game || !game.on) throw new Error("Dieses Spiel ist nicht eingetragen.");
      if (busy) throw new Error("Scoreboard wird gerade gelesen.");
      const folder = `foto-${randomUUID()}`;
      await mkdir(path.join(dir, folder), { recursive: true });
      return { folder };
    },
    /** Fotos der Figur auswerten und den Ordner immer löschen. */
    async read(app, folder) {
      if (!FOLDER.test(String(folder || ""))) throw new Error("Ungültiger Fotoordner.");
      const work = path.join(dir, folder);
      let owner = false;
      try {
        if (!active()) throw new Error("Scoreboard für alle Spiele ist aus.");
        const game = findGame(app);
        if (!game || !game.on) throw new Error("Dieses Spiel ist nicht eingetragen.");
        if (!available()) throw new Error("Das Scoreboard braucht den Windows-Companion.");
        if (busy) throw new Error("Scoreboard wird gerade gelesen.");
        busy = true; owner = true; // vor dem ersten await belegen, sonst laufen zwei Lesungen parallel
        const name = game.playerName || settings.playerName;
        if (nameKey(name).length < 2) throw new Error("Bitte zuerst deinen Ingame-Namen eintragen.");
        const files = (await readdir(work)).filter((f) => /^foto\d{2}\.png$/.test(f));
        if (!files.length) throw new Error("Keine Fotos.");
        if (files.length > SHOTS) throw new Error("Zu viele Fotos.");
        for (const f of files) if ((await stat(path.join(work, f))).size > SHOT_BYTES) throw new Error("Foto zu groß.");
        const output = await run(spawnProcess, powershell, powershellArgs(`& {\n${OCR_SCRIPT}\n} -Folder (Get-Location).ProviderPath`), work, 60000);
        // Nur die eigene Zeile über den Namen: kein RELAY-Abgleich und kein HUD-Geld wie bei Wardogs.
        const parsed = pickBest(parseOcrOutput(output), name, { hud: false, relay: false });
        if (!parsed) throw new Error(`Kein Scoreboard mit „${name}“ erkannt.`);
        const snapshot = { time: now(), game: game.app, label: game.label, ...parsed };
        snapshots.push(snapshot);
        if (snapshots.length > MAX_SNAPSHOTS) snapshots = snapshots.slice(-MAX_SNAPSHOTS);
        await saveSnapshots();
        lastError = "";
        lastResult = { time: snapshot.time, game: game.app, ok: true };
        return snapshot;
      } catch (error) {
        lastError = error.message || "Scoreboard konnte nicht gelesen werden.";
        lastResult = { time: now(), game: cleanApp(app), ok: false };
        throw error;
      } finally {
        if (owner) busy = false;
        await rm(work, { recursive: true, force: true }).catch(() => {});
      }
    },
    async remove(time) {
      snapshots = snapshots.filter((s) => s.time !== Number(time));
      await saveSnapshots();
    },
  };
  return api;
}
