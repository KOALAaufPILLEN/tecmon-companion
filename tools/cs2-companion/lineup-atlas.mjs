/** Singapur-Demos. Kartenansicht und Tasten sind lokal, nur die geöffnete Perspektive wird geladen. */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { ATLAS } from "./lineup-atlas-data.mjs";

const ROOT = "https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/3f27b716dfb733f5c2809a9bb40a6fb8be8285c1/";
const VIEWS = ["aim", "target", "alternate"];
export const ATLAS_MAPS = Object.keys(ATLAS);
export const ATLAS_COUNTS = Object.fromEntries(ATLAS_MAPS.map(map => [map, ATLAS[map].length]));

function rows(map) {
  if (!ATLAS_MAPS.includes(map)) throw new Error("Keine Demo-Bilder für diese Karte.");
  return ATLAS[map];
}

function find(map, n) {
  const list = rows(map);
  if (!Number.isInteger(n) || n < 1 || list[n - 1]?.point.id !== n) throw new Error("Unbekannter Demowurf.");
  return list[n - 1];
}

export function atlasList(map) {
  return rows(map).map(({ point, labels, keys, steps, views, review, last, practice, job }) => {
    const styles = [];
    if (job.move.length || job.moving) styles.push(job.walk ? "walk" : "run");
    else if (!job.jump && !job.air) styles.push("still");
    if (job.jump) styles.push("jump");
    if (job.duck) styles.push("duck");
    return { point, labels, keys, steps, views, review, last, practice, kind: job.kind, side: job.side, styles };
  });
}

/** Nur geprüfte Haltungen dieser Karte, ohne frei übermittelte Positionen, Befehle oder Pfade. */
export function atlasJob(map, ids, limit) {
  if (!Array.isArray(ids) || !ids.length || ids.length > limit || new Set(ids).size !== ids.length)
    throw new Error("Wähle ein bis zehn verschiedene Würfe.");
  const lineups = ids.map((n) => {
    const row = find(map, n);
    if (!row.practice) throw new Error("Der Standpunkt liegt im Kistenstapel. Dieser Wurf ist nur zum Anschauen.");
    return row.job;
  });
  return { version: 1, map, lineups };
}

export function atlasPhoto(map, n, view) {
  const photo = find(map, n);
  if (!Number.isInteger(view) || view < 0 || view >= VIEWS.length) throw new Error("Unbekannte Perspektive.");
  const [bytes, sha256] = photo.images[view];
  const key = map.slice(3);
  const name = key + "-" + String(n).padStart(2, "0") + "-" + VIEWS[view] + ".webp";
  return { name, bytes, sha256, url: ROOT + key + "/" + name };
}

export function createAtlas({ request, allowed, now, userAgent, radarUrl, radars, localRadar, readLimited, retryMs, timeout }) {
  const cache = new Map(), pending = new Map(), failed = new Map();
  let generation = 0;
  function verify(blob, file) {
    return blob.length === file.bytes && blob.length <= 120 * 1024 &&
      (file.name.endsWith(".png") ? blob.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : blob.toString("ascii",0,4) === "RIFF" && blob.toString("ascii",8,12) === "WEBP") &&
      createHash("sha256").update(blob).digest("hex") === file.sha256;
  }
  async function load(file, map, epoch) {
    let blob;
    if (map) {
      const path = localRadar(map);
      if (path) {
        const bytes = await readFile(path).catch(() => null);
        if (bytes && verify(bytes, file)) blob = bytes;
      }
    }
    if (!blob) {
      const response = await request(file.url, { redirect: "error", signal: AbortSignal.timeout(timeout), headers: { "user-agent": userAgent } });
      if (!response.ok || !response.body) throw new Error("Bild nicht verfügbar.");
      blob = await readLimited(response, file.bytes);
      if (!verify(blob, file)) throw new Error("Die Bildprüfung ist fehlgeschlagen.");
    }
    if (epoch !== generation || !allowed()) throw new Error("Das CS2-Paket ist deaktiviert.");
    cache.set(file.name, blob);
    if (cache.size > 20) cache.delete(cache.keys().next().value);
    failed.delete(file.name);
    return file.name;
  }
  return {
    bytes: (name) => allowed() ? cache.get(name) : undefined,
    clear() { generation++; cache.clear(); failed.clear(); pending.clear(); },
    async preview({ map, n, view }) {
      if (!allowed()) throw new Error("Das CS2-Paket ist deaktiviert.");
      rows(map);
      const radar = view === "radar";
      const file = radar ? { ...radars[map], name: map + ".png", url: radarUrl(map) } : atlasPhoto(map, n, view);
      const { name } = file;
      if (cache.has(name)) return name;
      if (pending.has(name)) return pending.get(name);
      if (pending.size >= 6) throw new Error("Bitte warte, bis die Bilder geladen sind.");
      if (failed.has(name) && now() - failed.get(name) < retryMs) throw new Error("Bild vorübergehend nicht verfügbar. Bitte später erneut versuchen.");
      const epoch = generation;
      const task = load(file, radar ? map : null, epoch).catch((err) => {
        if (epoch === generation) failed.set(name, now());
        throw err;
      }).finally(() => { if (epoch === generation) pending.delete(name); });
      pending.set(name, task);
      return task;
    },
  };
}
