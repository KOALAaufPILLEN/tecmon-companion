/**
 * Granaten-Pakete (Nutzerwunsch 29.12.2026): je Karte ein kleines Paket mit den Standard-Smokes. Man lädt es sich bewusst
 * herunter; in der Kaufzeit zeigt TecMon dann je Runde eine Smoke der eigenen Seite mit Bild (Blick beim Wurf, Standpunkt).
 *
 * Grenzen: nur die Karten und Würfe aus `GRENADE_PACKS`, nur die Bilder des Wurf-Atlas (feste Adresse, Größe und SHA-256),
 * nie von selbst laden, kein Archiv entpacken, keine freien Adressen oder Pfade. Die Bilder liegen im Profil unter
 * `granaten-pakete/<karte>/`. Windows zeigt WebP nicht überall an, darum wandelt der Dienst nur die Bilder der gerade
 * gespielten Karte in PNG um (`anzeige/`); beim Kartenwechsel wird der Ordner ersetzt.
 */
import path from "node:path";
import { mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { crc32, deflate } from "node:zlib";
import { promisify } from "node:util";
import { ATLAS } from "./lineup-atlas-data.mjs";
import { atlasPhoto } from "./lineup-atlas.mjs";
import { GRENADE_PACKS, GRENADE_PACKS_MISSING } from "./grenade-pack-data.mjs";
import { digest, FETCH_TIMEOUT_MS, isWebp, readLimited, techniqueText, writeAtomic } from "./lineup-practice.mjs";
import { t } from "./speech.mjs";

const pack = promisify(deflate);
export const PACK_MAPS = Object.keys(GRENADE_PACKS);
const VIEWS = ["aim", "target"];
/** Größte Breite der umgewandelten Bilder: das Wurfbild groß, das Zielbild klein. */
export const SHOW_WIDTH = { aim: 960, target: 480 };
const PARALLEL = 4;

/** Name auf der Platte und in der Adresse: `dust2-06-aim.webp`, immer aus der festen Liste gebaut. */
const files = (map) => [...GRENADE_PACKS[map].t, ...GRENADE_PACKS[map].ct].flatMap(({ n }) => VIEWS.map((view, i) => ({ n, view, ...atlasPhoto(map, n, i) })));
const FILES = Object.fromEntries(PACK_MAPS.map((map) => [map, files(map)]));
const BY_NAME = new Map(PACK_MAPS.flatMap((map) => FILES[map].map((file) => [file.name, { ...file, map }])));
export const packBytes = (map) => FILES[map].reduce((sum, file) => sum + file.bytes, 0);

/** RGBA verkleinern (Flächenmittel) und als PNG ohne Alphakanal schreiben; nur Node-Bordmittel. */
export async function pngFrom({ data, width, height }, maxWidth) {
  const w = Math.min(width, maxWidth), h = Math.max(1, Math.round((height * w) / width));
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * height) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / h));
    let left = [0, 0, 0], at = y * (w * 3 + 1);
    raw[at++] = 1; // Filter „Sub“: Unterschied zum linken Nachbarn, packt Fotos deutlich kleiner
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * width) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / w));
      let r = 0, g = 0, b = 0;
      for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) {
        const i = (sy * width + sx) * 4;
        r += data[i]; g += data[i + 1]; b += data[i + 2];
      }
      const count = (y1 - y0) * (x1 - x0), pixel = [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
      for (let c = 0; c < 3; c++) raw[at++] = pixel[c] - left[c];
      left = pixel;
    }
  }
  const chunk = (type, body) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, "latin1");
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", await pack(raw, { level: 4 })), chunk("IEND", Buffer.alloc(0))]);
}

/**
 * @param {object} o
 * @param {string} o.dir Profilordner
 * @param {() => boolean} o.allowed CS2-Paket installiert
 */
export async function createGrenadePacks({ dir, allowed = () => true, request = fetch, userAgent = "TecMon-Companion", decode = null } = {}) {
  const root = path.join(dir, "granaten-pakete"), shown = path.join(root, "anzeige");
  const have = new Set();
  let loading = null, failure = null, shownMap = "", preparing = null;
  const ready = new Map();
  const target = (file, map) => path.join(root, map, file.name);
  for (const map of PACK_MAPS) {
    const names = new Set(await readdir(path.join(root, map)).catch(() => []));
    for (const file of FILES[map]) if (names.has(file.name) && (await stat(target(file, map)).catch(() => null))?.size === file.bytes) have.add(file.name);
  }
  // Umgewandelte Bilder der letzten Sitzung nie übernehmen: sie sind nicht mit einer Prüfsumme gesichert.
  await rm(shown, { recursive: true, force: true }).catch(() => {});

  const intact = (bytes, file) => bytes.length === file.bytes && isWebp(bytes) && digest(bytes) === file.sha256;
  async function read(file, map) {
    if (!have.has(file.name)) return null;
    const bytes = await readFile(target(file, map)).catch(() => null);
    if (bytes && intact(bytes, file)) return bytes;
    have.delete(file.name);
    await rm(target(file, map), { force: true }).catch(() => {});
    return null;
  }
  const missing = (map) => FILES[map].filter((file) => !have.has(file.name));
  const complete = (map, n) => VIEWS.every((view, i) => have.has(atlasPhoto(map, n, i).name));
  const known = (map) => { if (!PACK_MAPS.includes(map)) throw new Error("Für diese Karte gibt es noch kein Granaten-Paket."); };

  async function fetchFile(file, map, signal) {
    const response = await request(file.url, { redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(FETCH_TIMEOUT_MS)]), headers: { "user-agent": userAgent } });
    if (!response.ok || !response.body) throw new Error("Die Bilder sind gerade nicht erreichbar.");
    const bytes = await readLimited(response, file.bytes);
    if (!intact(bytes, file)) throw new Error("Ein Bild hat die Prüfung nicht bestanden.");
    signal.throwIfAborted();
    await writeAtomic(target(file, map), bytes);
    have.add(file.name);
  }

  /* Bilder einer Karte nacheinander umwandeln; jede Karte ist einzeln benutzbar, sobald ihre beiden Bilder da sind. */
  function prepare(map) {
    if (!PACK_MAPS.includes(map) || !allowed()) return preparing;
    const wanted = () => [...GRENADE_PACKS[map].t, ...GRENADE_PACKS[map].ct].filter(({ n }) => complete(map, n) && !(shownMap === map && ready.has(n)));
    if (preparing || !wanted().length) return preparing;
    preparing = (async () => {
      const toImage = decode || (await import("./webp-decoder.mjs")).decodeWebp;
      if (shownMap !== map) {
        ready.clear();
        shownMap = map;
        await rm(shown, { recursive: true, force: true });
      }
      await mkdir(shown, { recursive: true });
      for (const { n } of wanted()) {
        const out = {};
        for (const [i, view] of VIEWS.entries()) {
          const file = atlasPhoto(map, n, i), bytes = allowed() ? await read(file, map) : null;
          if (!bytes) break;
          const to = path.join(shown, file.name.replace(/\.webp$/, ".png"));
          await writeAtomic(to, await pngFrom(await toImage(bytes), SHOW_WIDTH[view]));
          out[view] = to;
        }
        if (out.aim && out.target && shownMap === map) ready.set(n, out);
      }
    })().catch(() => { /* ohne Bild bleibt es bei den übrigen Kaufzeit-Tipps */ }).finally(() => { preparing = null; });
    return preparing;
  }

  const api = {
    /** Paket im Hintergrund laden; schon vorhandene, geprüfte Bilder bleiben. Immer nur eine Karte gleichzeitig. */
    install(map) {
      known(map);
      if (!allowed()) throw new Error("Das CS2-Paket ist nicht installiert.");
      if (loading) throw new Error("Es wird gerade schon ein Granaten-Paket geladen.");
      const todo = missing(map), stop = new AbortController();
      failure = null;
      const job = { map, done: 0, total: todo.length, stop };
      loading = job;
      job.task = (async () => {
        await mkdir(path.join(root, map), { recursive: true });
        const queue = [...todo];
        const worker = async () => {
          for (let file = queue.shift(); file; file = queue.shift()) {
            // Ein zweiter Versuch fängt kurze Aussetzer ab; danach bricht das Paket mit sichtbarem Grund ab.
            await fetchFile(file, map, stop.signal).catch(() => { stop.signal.throwIfAborted(); return fetchFile(file, map, stop.signal); });
            job.done++;
          }
        };
        // Beim ersten Fehler die übrigen Abrufe anhalten, aber warten, bis keiner mehr auf die Platte schreibt.
        const results = await Promise.allSettled(Array.from({ length: PARALLEL }, () => worker().catch((error) => { stop.abort(stop.signal.reason || "error"); throw error; })));
        const failed = results.map((r) => r.reason).find((reason) => reason && reason !== "error" && reason !== "remove") || results.find((r) => r.status === "rejected")?.reason;
        if (failed) throw failed;
      })().catch((error) => {
        if (stop.signal.reason === "remove") return;
        failure = { map, text: /erreichbar|Prüfung/.test(error?.message || "") ? error.message : ["ENOSPC", "EACCES", "EPERM"].includes(error?.code) ? "Die Bilder ließen sich nicht speichern (Speicherplatz oder Rechte prüfen)." : "Die Bilder sind gerade nicht erreichbar." };
      }).finally(() => { if (loading === job) loading = null; });
      return api.state();
    },
    async remove(map) {
      known(map);
      const job = loading?.map === map ? loading : null;
      if (job) { job.stop.abort("remove"); await job.task; }
      await preparing;
      if (failure?.map === map) failure = null;
      for (const file of FILES[map]) have.delete(file.name);
      await rm(path.join(root, map), { recursive: true, force: true });
      if (shownMap === map) { ready.clear(); shownMap = ""; await rm(shown, { recursive: true, force: true }); }
      return api.state();
    },
    /** CS2-Paket entfernt: alle Granaten-Bilder löschen. */
    async removeAll() {
      const job = loading;
      if (job) { job.stop.abort("remove"); await job.task; }
      await preparing;
      have.clear(); ready.clear(); shownMap = ""; failure = null;
      await rm(root, { recursive: true, force: true });
    },
    /** Geprüftes Bild für die Oberfläche; Name nur aus der festen Liste. */
    async bytes(name) {
      const file = BY_NAME.get(name);
      return file && allowed() ? read(file, file.map) : null;
    },
    prepare,
    /** Fertige Karten einer Seite ("t"/"ct") für die Kaufzeit, in der Reihenfolge des Pakets. */
    cards(map, side) {
      if (!allowed() || !PACK_MAPS.includes(map)) return [];
      void prepare(map);
      if (shownMap !== map) return [];
      return (GRENADE_PACKS[map][side] || []).filter(({ n }) => ready.has(n)).map(({ n, title, stand, aim }) => {
        const { job } = ATLAS[map][n - 1];
        return { n, title: t(title), stand: t(stand), aim: t(aim), technique: techniqueText(job), from: job.from, to: job.to, image: ready.get(n).aim, target: ready.get(n).target };
      });
    },
    /** Größe des Pakets, wenn es für diese Karte eins gibt, aber noch kein Bild geladen ist; sonst 0. */
    offer(map) {
      return allowed() && PACK_MAPS.includes(map) && loading?.map !== map && missing(map).length === FILES[map].length ? packBytes(map) : 0;
    },
    /** Nummern des Pakets für „In CS2 üben“; andere Nummern werden abgelehnt. */
    practice(map, side, n) {
      known(map);
      const ids = (GRENADE_PACKS[map][side] || []).map((entry) => entry.n);
      if (n === undefined) return ids;
      if (!ids.includes(n)) throw new Error("Diese Granate gehört nicht zum Paket.");
      return [n];
    },
    state() {
      return {
        maps: PACK_MAPS.map((map) => {
          const open = missing(map);
          return {
            map,
            bytes: packBytes(map),
            openBytes: open.reduce((sum, file) => sum + file.bytes, 0),
            open: open.length,
            installed: open.length < FILES[map].length,
            loading: loading?.map === map ? { done: loading.done, total: loading.total } : null,
            error: failure?.map === map ? failure.text : "",
            grenades: Object.fromEntries(["t", "ct"].map((side) => [side, GRENADE_PACKS[map][side].map(({ n, title, stand, aim }) => ({
              n, title: t(title), stand: t(stand), aim: t(aim), technique: techniqueText(ATLAS[map][n - 1].job),
              images: complete(map, n) ? Object.fromEntries(VIEWS.map((view, i) => [view, atlasPhoto(map, n, i).name])) : null,
            }))])),
          };
        }),
        missing: GRENADE_PACKS_MISSING,
        busy: Boolean(loading),
      };
    },
    /** Für Tests: auf laufende Downloads und Umwandlungen warten. */
    async settled() { await loading?.task; await preparing; },
  };
  return api;
}
