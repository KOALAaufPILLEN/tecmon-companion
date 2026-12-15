import { lstat, open, readdir, realpath } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { pipeline } from "node:stream/promises";

/**
 * Fortnite-Replays für die Webseite (Capability `fortnite-replays-v1`, Nutzerwunsch 15.12.2026).
 *
 * Fortnite speichert Replays selbst unter %LOCALAPPDATA%\FortniteGame\Saved\Demos. Der Companion liest nur
 * diesen festen Ordner, nur Dateien `*.replay` direkt darin (keine Verknüpfungen, keine Unterordner) und gibt der
 * Webseite nur Kennung, Zeit und Größe, nie Pfade oder Dateinamen. Die Bytes gehen auf Anfrage unverändert an die
 * verbundene Webseite, die sie im Browser auswertet. Kein Zugriff auf das laufende Spiel, nichts wird hochgeladen.
 */
export const FORTNITE_REPLAYS_CAPABILITY = "fortnite-replays-v1";
export const MAX_REPLAYS = 50;
export const MAX_REPLAY_BYTES = 512 * 1024 * 1024;
const REPLAY_FILE = /^[\w .,()+-]{1,120}\.replay$/i;
const ID = /^[0-9a-f]{16}$/;

/** Fester Replay-Ordner; ohne LOCALAPPDATA (nicht Windows) gibt es keinen. */
export function fortniteDemoDir(env = process.env) {
  const base = env.LOCALAPPDATA;
  return typeof base === "string" && path.isAbsolute(base) ? path.join(base, "FortniteGame", "Saved", "Demos") : null;
}

export const replayId = (name) => createHash("sha256").update(name).digest("hex").slice(0, 16);

/** Kein Teil von FortniteGame\Saved\Demos darf eine Verknüpfung oder Junction sein (sonst läge der Ordner woanders). */
async function plainChain(dir) {
  for (let i = 0, d = dir; i < 3; i++, d = path.dirname(d)) {
    const info = await lstat(d).catch(() => null);
    if (!info?.isDirectory() || info.isSymbolicLink()) return false;
  }
  return true;
}

export function createFortniteReplays({ dir = fortniteDemoDir() } = {}) {
  async function scan() {
    if (!dir || !(await plainChain(dir))) return [];
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    const found = [];
    for (const entry of entries) {
      if (!entry.isFile() || !REPLAY_FILE.test(entry.name)) continue;
      const file = path.join(dir, entry.name);
      const info = await lstat(file).catch(() => null);
      if (!info?.isFile() || info.nlink > 1 || info.size <= 0 || info.size > MAX_REPLAY_BYTES) continue;
      found.push({ id: replayId(entry.name), name: entry.name, time: Math.round(info.mtimeMs), size: info.size });
    }
    return found.sort((a, b) => b.time - a.time).slice(0, MAX_REPLAYS);
  }

  return {
    /** Für Menü und Bridge: nur Kennung, Zeit (ms) und Größe, neueste zuerst. */
    async list() {
      const replays = await scan();
      return { folder: !!dir, replays: replays.map(({ id, time, size }) => ({ id, time, size })) };
    },
    /** Schickt die Bytes eines Replays unverändert; prüft Ort und Art der Datei direkt davor erneut. */
    async send(res, id) {
      const fail = (status, error) => {
        res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error }));
      };
      if (typeof id !== "string" || !ID.test(id)) return fail(400, "Ungültige Replay-Kennung.");
      const item = (await scan()).find((r) => r.id === id);
      if (!item) return fail(404, "Replay nicht gefunden.");
      const file = path.join(dir, item.name);
      if (!(await plainChain(dir))) return fail(409, "Replay hat sich geändert. Liste neu laden.");
      const real = await realpath(file).catch(() => null);
      const realDir = await realpath(dir).catch(() => null);
      const info = real ? await lstat(real).catch(() => null) : null;
      const changed = () => fail(409, "Replay hat sich geändert. Liste neu laden.");
      // Umgeleiteter Ordner (Verknüpfung/Junction) oder Datei außerhalb: nichts schicken.
      if (!(await plainChain(dir)) || !real || !realDir || path.dirname(real) !== realDir
        || !info?.isFile() || info.nlink > 1 || info.size !== item.size) return changed();
      // Gelesen wird genau die geprüfte Datei: Handle öffnen und Kennung, Art und Größe daran erneut prüfen.
      const handle = await open(real, "r").catch(() => null);
      if (!handle) return changed();
      const held = await handle.stat().catch(() => null);
      // Nach dem Öffnen: Ordnerkette erneut ohne Verknüpfungen, und die Datei am festen Pfad ist genau die geöffnete.
      const inside = (await plainChain(dir)) ? await lstat(file).catch(() => null) : null;
      const stillPlain = inside ? await plainChain(dir) : false;
      if (!held?.isFile() || held.dev !== info.dev || held.ino !== info.ino || held.nlink > 1 || held.size !== item.size
        || !stillPlain || !inside?.isFile() || inside.dev !== held.dev || inside.ino !== held.ino) {
        await handle.close().catch(() => {});
        return changed();
      }
      res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": held.size });
      const source = handle.createReadStream({ end: held.size - 1 });
      // Bricht der Browser ab, Datei sofort freigeben (pipeline schließt Quelle und Handle).
      await pipeline(source, res).catch(() => res.destroy());
    },
  };
}
