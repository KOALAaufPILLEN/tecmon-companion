import { readFile, writeFile, rename, mkdir, readdir, lstat, unlink, realpath, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

/*
 * Einzelszenen nach dem Highlight (Nutzerwunsch 13.12.2026): Ist ein Highlight-Video fertig, fragt TecMon, was mit den
 * Einzelszenen daneben passieren soll: einzelne behalten (Rest löschen), nur temporär (nach TEMP_HOURS löschen) oder alle
 * behalten. Das fertige Highlight (FINAL) löscht TecMon nie. Ohne Antwort wird nichts gelöscht; ältere Aufträge fasst
 * TecMon nur an, wenn der Nutzer sie selbst zur Prüfung holt (`review()`). Gelöscht werden nur Dateien nach SCENE_FILE
 * direkt im eigenen Auftragsordner, nie Verknüpfungen, nie Pfade aus der Anfrage.
 */
export const SCENE_FILE = /^sequence-\d{1,4}-tick-\d{1,12}-to-\d{1,12}\.mp4$/;
export const FINAL = "tecmon-highlight.mp4";
export const DECISION = "tecmon-scenes.json";
export const TEMP_HOURS = 24;
export const SCENE_MODES = Object.freeze(["pick", "temp", "all"]);
export const REMEMBER_MODES = Object.freeze(["", "temp", "all"]);
const JOB_DIR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SCENES = 500;

async function writeAtomic(file, text) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, file);
}
const readJson = async (file) => { try { return JSON.parse(await readFile(file, "utf8")); } catch { return null; } };

/** Szenen eines Auftragsordners: nur echte Dateien nach SCENE_FILE, sortiert nach Szenennummer. */
async function scenesIn(dir) {
  const list = [];
  let entries = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return list; }
  for (const entry of entries) {
    if (!entry.isFile() || !SCENE_FILE.test(entry.name)) continue;
    const info = await lstat(path.join(dir, entry.name)).catch(() => null);
    if (!info?.isFile()) continue;
    list.push({ name: entry.name, number: Number(entry.name.split("-")[1]), size: info.size });
    if (list.length >= MAX_SCENES) break;
  }
  return list.sort((a, b) => a.number - b.number);
}
async function finalOf(dir) {
  const info = await lstat(path.join(dir, FINAL)).catch(() => null);
  return info?.isFile() && info.size > 0 ? { size: info.size, time: info.mtimeMs } : null;
}

export async function createSceneCleanup({ jobsDir, settingsDir = jobsDir, now = () => Date.now(), busy = () => false }) {
  const settingsFile = path.join(settingsDir, "scene-cleanup.json");
  let remember = "";
  const saved = await readJson(settingsFile);
  if (saved && REMEMBER_MODES.includes(saved.remember)) remember = saved.remember;
  let chain = Promise.resolve();
  const queue = (fn) => { const run = chain.catch(() => {}).then(fn); chain = run; return run; };

  /** Eigener Auftragsordner nur aus einer Auftrags-ID, Ergebnis muss direkt unter jobsDir liegen. */
  async function jobDir(id) {
    if (typeof id !== "string" || !JOB_DIR.test(id)) throw new Error("Auftrag nicht gefunden.");
    const base = await realpath(jobsDir);
    const dir = await realpath(path.join(jobsDir, id)).catch(() => { throw new Error("Auftrag nicht gefunden."); });
    if (path.dirname(dir) !== base) throw new Error("Auftrag nicht gefunden.");
    return dir;
  }
  const decisionFile = (dir) => path.join(dir, DECISION);
  async function decision(dir) {
    const d = await readJson(decisionFile(dir));
    return d && ["ask", "temp", "done"].includes(d.state) ? d : null;
  }
  const writeDecision = (dir, d) => writeAtomic(decisionFile(dir), JSON.stringify(d));

  /** Szenen löschen, die nicht in keep stehen. Gesperrte Dateien bleiben und kommen beim nächsten Durchlauf dran. */
  async function deleteScenes(dir, keep = []) {
    let failed = 0, freed = 0;
    for (const scene of await scenesIn(dir)) {
      if (keep.includes(scene.name)) continue;
      try { await unlink(path.join(dir, scene.name)); freed += scene.size; } catch (error) { if (error.code !== "ENOENT") failed += 1; }
    }
    return { failed, freed };
  }

  async function apply(dir, mode, keep) {
    const at = now();
    if (mode === "all") { await writeDecision(dir, { state: "done", mode, at }); return { freed: 0, failed: 0 }; }
    if (mode === "temp") { await writeDecision(dir, { state: "temp", mode, at, deleteAt: at + TEMP_HOURS * 3600_000 }); return { freed: 0, failed: 0 }; }
    const names = new Set((await scenesIn(dir)).map((s) => s.name));
    const kept = [...new Set(Array.isArray(keep) ? keep : [])].filter((n) => typeof n === "string" && names.has(n));
    if (busy()) { await writeDecision(dir, { state: "temp", mode: "pick", at, deleteAt: at, keep: kept }); return { freed: 0, failed: 0, later: true }; }
    const result = await deleteScenes(dir, kept);
    await writeDecision(dir, result.failed ? { state: "temp", mode: "pick", at, deleteAt: at, keep: kept } : { state: "done", mode: "pick", at, keep: kept });
    return result;
  }

  return {
    /**
     * Ganzen Auftragsordner löschen (Nutzerwunsch 26.12.2026, „wenn man es nicht lokal speichern möchte, nach dem
     * Upload löschen“): nur auf ausdrücklichen Wunsch der Webseite nach bestätigtem Upload, nur ein Ordner direkt unter
     * jobsDir aus einer Auftrags-ID, nie während einer Aufnahme oder eines Clip-Brandings.
     */
    removeJob(id) {
      return queue(async () => {
        const dir = await jobDir(id);
        // Verknüpfungen nie folgen: der Eintrag selbst muss ein echter Ordner sein.
        const own = await lstat(path.join(jobsDir, id)).catch(() => null);
        if (!own?.isDirectory() || own.isSymbolicLink() || path.basename(dir) !== id) throw new Error("Auftrag nicht gefunden.");
        if (busy()) throw new Error("TecMon arbeitet gerade an einem Video. Bitte später erneut versuchen.");
        await rm(dir, { recursive: true, force: true });
        return true;
      });
    },
    state: () => ({ remember, tempHours: TEMP_HOURS }),
    /** Nach einem fertigen Highlight: fragen oder die gemerkte Wahl anwenden. Ohne fertiges Highlight oder Szenen nichts. */
    finished(id) {
      return queue(async () => {
        const dir = await jobDir(id).catch(() => null);
        if (!dir || !(await finalOf(dir)) || !(await scenesIn(dir)).length) return null;
        if (remember) { await apply(dir, remember); return remember; }
        await writeDecision(dir, { state: "ask", at: now() });
        return "ask";
      });
    },
    /** Offene Fragen und temporäre Aufträge für die Anzeige: Szenen mit Größe, keine Pfade. */
    async list() {
      const out = [];
      let entries = [];
      try { entries = await readdir(jobsDir, { withFileTypes: true }); } catch { return out; }
      for (const entry of entries) {
        if (!entry.isDirectory() || !JOB_DIR.test(entry.name)) continue;
        const dir = path.join(jobsDir, entry.name), d = await decision(dir);
        if (!d || d.state === "done") continue;
        const scenes = await scenesIn(dir), final = await finalOf(dir);
        if (!scenes.length || !final) continue;
        out.push({ job: entry.name, state: d.state, deleteAt: d.state === "temp" ? d.deleteAt : null, final, scenes: scenes.map(({ name, number, size }) => ({ name, number, size })) });
      }
      return out.sort((a, b) => b.final.time - a.final.time);
    },
    decide(id, { mode, keep, remember: keepChoice } = {}) {
      return queue(async () => {
        if (!SCENE_MODES.includes(mode)) throw new Error("Bitte wählen: einzelne behalten, nur temporär oder alle behalten.");
        const dir = await jobDir(id);
        if (!(await finalOf(dir))) throw new Error("Das fertige Highlight fehlt; die Szenen bleiben.");
        const result = await apply(dir, mode, keep);
        if (keepChoice === true && mode !== "pick") { remember = mode; await mkdir(settingsDir, { recursive: true }); await writeAtomic(settingsFile, JSON.stringify({ remember })); }
        return result;
      });
    },
    setRemember(mode) {
      return queue(async () => {
        if (!REMEMBER_MODES.includes(mode)) throw new Error("Unbekannte Auswahl.");
        remember = mode; await mkdir(settingsDir, { recursive: true }); await writeAtomic(settingsFile, JSON.stringify({ remember }));
        return remember;
      });
    },
    /** Ältere Aufträge mit Szenen auf Wunsch zur Prüfung holen; löscht nichts. */
    review() {
      return queue(async () => {
        let count = 0, entries = [];
        try { entries = await readdir(jobsDir, { withFileTypes: true }); } catch { return 0; }
        for (const entry of entries) {
          if (!entry.isDirectory() || !JOB_DIR.test(entry.name)) continue;
          const dir = path.join(jobsDir, entry.name);
          if (await decision(dir)) continue;
          if (!(await finalOf(dir)) || !(await scenesIn(dir)).length) continue;
          await writeDecision(dir, { state: "ask", at: now() }); count += 1;
        }
        return count;
      });
    },
    /** Fällige temporäre Szenen löschen; nie während Aufnahme oder Branding. */
    tick() {
      return queue(async () => {
        if (busy()) return 0;
        let done = 0, entries = [];
        try { entries = await readdir(jobsDir, { withFileTypes: true }); } catch { return 0; }
        for (const entry of entries) {
          if (!entry.isDirectory() || !JOB_DIR.test(entry.name)) continue;
          const dir = path.join(jobsDir, entry.name), d = await decision(dir);
          if (d?.state !== "temp" || !(Number(d.deleteAt) <= now()) || !(await finalOf(dir))) continue;
          const keep = Array.isArray(d.keep) ? d.keep : [];
          const { failed } = await deleteScenes(dir, keep);
          if (!failed) { await writeDecision(dir, { state: "done", mode: d.mode, at: now(), keep }); done += 1; }
        }
        return done;
      });
    },
  };
}

/** Größe aller Szenen eines Ordners, für Tests und Anzeige. */
export async function sceneBytes(dir) { return (await scenesIn(dir)).reduce((n, s) => n + s.size, 0); }
