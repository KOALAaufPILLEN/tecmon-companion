import { readFile, writeFile, rename, mkdir, readdir, lstat, unlink, realpath, rm, rmdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { DEMO_DIR } from "./multi-demo.mjs";
import { SCENE_LIMIT } from "./scene-limit.mjs";

/*
 * Einzelszenen nach dem Highlight (Nutzerwunsch 13.12.2026): Ist ein Highlight-Video fertig, fragt TecMon, was mit den
 * Einzelszenen daneben passieren soll: einzelne behalten (Rest löschen), nur temporär (nach TEMP_HOURS löschen) oder alle
 * behalten. Das fertige Highlight (FINAL) löscht TecMon nie. Gelöscht werden nur Dateien nach SCENE_FILE direkt im eigenen
 * Auftragsordner, nie Verknüpfungen, nie Pfade aus der Anfrage.
 *
 * Selbst aufräumen (Nutzerwunsch 26.12.2026, „wenn er aufräumen soll dann auch die abgebrochenen clips usw“, Schalter `auto`,
 * Standard an): abgebrochene Aufnahmen (kein fertiges Highlight, aber Rohordner oder Branding-Reste) nach ABORTED_HOURS,
 * Einzelszenen ohne Antwort nach UNANSWERED_DAYS, geladene Demos DEMO_DAYS nach der letzten Nutzung. „Alle behalten“ gilt
 * weiter. Fristen zählen frühestens ab `since` (erster Start mit dieser Funktion), damit nach einem Update nichts sofort
 * verschwindet. Textdateien (Auftrag, Diagnose) bleiben.
 */
export const SCENE_FILE = /^sequence-\d{1,4}-tick-\d{1,12}-to-\d{1,12}\.mp4$/;
export const FINAL = "tecmon-highlight.mp4";
export const DECISION = "tecmon-scenes.json";
export const TEMP_HOURS = 24;
export const SCENE_MODES = Object.freeze(["pick", "temp", "all"]);
export const ABORTED_HOURS = 24;
export const UNANSWERED_DAYS = 7;
export const DEMO_DAYS = 14;
/** Rohordner der Aufnahme je Szene (`sequenceName()` in internal-recorder.mjs) und Arbeitsordner des Brandings. */
export const RAW_DIR = /^\d{1,4}-sequence$/;
const WORK_DIR = "branding-work";
/** Ordner, in die nur TecMon Demos lädt oder kopiert; darunter je Demo ein Ordner aus einer zufälligen Kennung. */
export const DEMO_DIRS = Object.freeze(["Downloads", "Browser-Demos", "Auto-Demos"]);
// Mit angehängten Nummern und `.dem.info` heißen Demos aus der Zeit vor der eigenen Engine.
const DEMO_FILE = /^(?:match730_\d{1,24}(?:_\d{1,24}){0,2}|match)(?:\.tecmon-(?:swap|agents))?\.(?:dem(?:\.[0-9a-f-]{36}\.part|\.json|\.tecmon-camera\.js)?|dem\.info|part|request\.json)$/i;
const HOUR = 3600_000;
const SWEEP_EVERY = 10 * 60_000;
export const REMEMBER_MODES = Object.freeze(["", "temp", "all"]);
const JOB_DIR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SCENES = SCENE_LIMIT + 100;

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
    list.push({ name: entry.name, number: Number(entry.name.split("-")[1]), size: info.size, time: info.mtimeMs });
    if (list.length >= MAX_SCENES) break;
  }
  return list.sort((a, b) => a.number - b.number);
}
const entriesOf = (dir) => readdir(dir, { withFileTypes: true }).catch(() => []);
/** Größe und neueste Änderung eines Ordners, ohne Verknüpfungen zu folgen. */
async function measure(dir, depth = 4) {
  let size = 0, time = (await lstat(dir).catch(() => null))?.mtimeMs || 0;
  for (const entry of await entriesOf(dir)) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && depth > 0) {
      const inner = await measure(full, depth - 1);
      size += inner.size; time = Math.max(time, inner.time);
    } else if (entry.isFile()) {
      const info = await lstat(full).catch(() => null);
      if (info) { size += info.size; time = Math.max(time, info.mtimeMs); }
    }
  }
  return { size, time };
}
/** Reste einer Aufnahme ohne fertiges Highlight: Rohordner, Branding-Arbeitsordner und fertige Einzelszenen; sonst null. */
async function leftovers(dir) {
  const dirs = (await entriesOf(dir)).filter((e) => e.isDirectory() && (RAW_DIR.test(e.name) || DEMO_DIR.test(e.name) || e.name === WORK_DIR)).map((e) => e.name);
  const scenes = await scenesIn(dir);
  if (!dirs.length && !scenes.length) return null;
  let size = 0, time = (await lstat(dir).catch(() => null))?.mtimeMs || 0;
  for (const name of dirs) { const m = await measure(path.join(dir, name)); size += m.size; time = Math.max(time, m.time); }
  for (const scene of scenes) { size += scene.size; time = Math.max(time, scene.time); }
  // Nur leere Arbeitsordner: nichts, was Platz braucht.
  return size ? { dirs, scenes, size, time } : null;
}
async function finalOf(dir) {
  const info = await lstat(path.join(dir, FINAL)).catch(() => null);
  return info?.isFile() && info.size > 0 ? { size: info.size, time: info.mtimeMs } : null;
}

export async function createSceneCleanup({ jobsDir, settingsDir = jobsDir, now = () => Date.now(), busy = () => false, log = () => {} }) {
  const settingsFile = path.join(settingsDir, "scene-cleanup.json");
  let remember = "", auto = true, since = 0, nextSweep = 0;
  const saved = await readJson(settingsFile);
  if (saved && REMEMBER_MODES.includes(saved.remember)) remember = saved.remember;
  if (saved && typeof saved.auto === "boolean") auto = saved.auto;
  if (saved && Number.isSafeInteger(saved.since) && saved.since > 0) since = Math.min(saved.since, now());
  const save = async () => { await mkdir(settingsDir, { recursive: true }); await writeAtomic(settingsFile, JSON.stringify({ remember, auto, since })); };
  if (!since) { since = now(); await save().catch(() => {}); }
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

  /** Eigene Auftragsordner direkt unter jobsDir; Verknüpfungen zählen nicht. */
  const jobNames = async () => (await entriesOf(jobsDir)).filter((e) => e.isDirectory() && JOB_DIR.test(e.name)).map((e) => e.name);

  /**
   * Was TecMon in diesem Auftrag von selbst löscht: `{ kind: "aborted" | "unanswered", deleteAt, … }` oder null. Beantwortete
   * Aufträge (temp, done) nie; Einzelszenen neben einem Highlight nicht, wenn die gemerkte Wahl „alle behalten“ ist.
   */
  async function planned(dir) {
    const d = await decision(dir);
    if (d && d.state !== "ask") return null;
    const final = await finalOf(dir);
    if (final) {
      if (remember === "all") return null;
      const scenes = await scenesIn(dir);
      if (!scenes.length) return null;
      return { kind: "unanswered", final, scenes, deleteAt: Math.max(since, final.time, d ? Number(d.at) || 0 : 0) + UNANSWERED_DAYS * 24 * HOUR };
    }
    const rest = await leftovers(dir);
    if (!rest) return null;
    // Nur fertige Einzelszenen ohne Rohordner: kann ein altes Video ohne Branding sein, darum die längere Frist.
    const wait = rest.dirs.length ? ABORTED_HOURS * HOUR : UNANSWERED_DAYS * 24 * HOUR;
    return { kind: "aborted", ...rest, deleteAt: Math.max(since, rest.time) + wait };
  }
  async function deleteLeftovers(dir, rest) {
    let { failed, freed } = await deleteScenes(dir);
    for (const name of rest.dirs) {
      const full = path.join(dir, name), { size } = await measure(full);
      try { await rm(full, { recursive: true, force: true }); freed += size; } catch { failed += 1; }
    }
    if (!failed) await writeDecision(dir, { state: "done", mode: "aborted", at: now() });
    return { failed, freed };
  }

  /** Geladene Demos: nur Dateien nach DEMO_FILE in den eigenen Demo-Ordnern, je Ordner eine Frist ab der letzten Nutzung. */
  async function demoFolders() {
    const out = [];
    for (const parent of DEMO_DIRS) {
      const top = path.join(jobsDir, parent);
      if (!(await lstat(top).catch(() => null))?.isDirectory()) continue;
      for (const entry of await entriesOf(top)) {
        if (!entry.isDirectory() || !JOB_DIR.test(entry.name)) continue;
        const dir = path.join(top, entry.name), files = [];
        let size = 0, time = 0;
        for (const file of await entriesOf(dir)) {
          if (!file.isFile() || !DEMO_FILE.test(file.name)) continue;
          const info = await lstat(path.join(dir, file.name)).catch(() => null);
          if (!info) continue;
          files.push({ name: file.name, size: info.size }); size += info.size; time = Math.max(time, info.mtimeMs);
        }
        if (files.length) out.push({ dir, files, size, deleteAt: Math.max(since, time) + DEMO_DAYS * 24 * HOUR });
      }
    }
    return out;
  }

  /** Fälliges von selbst löschen; vor jedem Ordner prüfen, ob inzwischen eine Aufnahme läuft. */
  async function sweep() {
    let freed = 0;
    for (const name of await jobNames()) {
      if (busy()) return freed;
      const dir = await jobDir(name).catch(() => null), plan = dir && await planned(dir);
      if (!plan || plan.deleteAt > now()) continue;
      if (plan.kind === "aborted") { freed += (await deleteLeftovers(dir, plan)).freed; continue; }
      const result = await deleteScenes(dir);
      freed += result.freed;
      if (!result.failed) await writeDecision(dir, { state: "done", mode: "auto", at: now() });
    }
    for (const demo of await demoFolders()) {
      if (busy()) return freed;
      if (demo.deleteAt > now()) continue;
      for (const { name, size } of demo.files) await unlink(path.join(demo.dir, name)).then(() => { freed += size; }, () => {});
      // Nur ein leerer Ordner verschwindet; fremde oder gesperrte Dateien halten ihn.
      await rmdir(demo.dir).catch(() => {});
    }
    return freed;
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
    state: () => ({ remember, auto, tempHours: TEMP_HOURS, abortedHours: ABORTED_HOURS, unansweredDays: UNANSWERED_DAYS, demoDays: DEMO_DAYS }),
    setAuto(value) {
      return queue(async () => {
        if (typeof value !== "boolean") throw new Error("Unbekannte Auswahl.");
        // Beim Wiedereinschalten laufen alle Fristen neu an, damit nichts sofort verschwindet.
        if (value && !auto) since = now();
        auto = value; await save();
        return auto;
      });
    },
    /** Geladene Demos für die Anzeige: Anzahl, Größe und nächster Löschzeitpunkt, keine Namen oder Pfade. */
    async demos() {
      const list = await demoFolders();
      return { count: list.length, size: list.reduce((n, d) => n + d.size, 0), deleteAt: auto && list.length ? Math.min(...list.map((d) => d.deleteAt)) : null };
    },
    /** Reste einer abgebrochenen Aufnahme jetzt löschen oder behalten. */
    leftover(id, { keep } = {}) {
      return queue(async () => {
        const dir = await jobDir(id);
        if (typeof keep !== "boolean") throw new Error("Unbekannte Auswahl.");
        if (busy()) throw new Error("TecMon arbeitet gerade an einem Video. Bitte später erneut versuchen.");
        const plan = await planned(dir);
        if (plan?.kind !== "aborted") throw new Error("Keine Reste einer abgebrochenen Aufnahme gefunden.");
        if (keep) { await writeDecision(dir, { state: "done", mode: "all", at: now() }); return { freed: 0, failed: 0 }; }
        return deleteLeftovers(dir, plan);
      });
    },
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
    /** Offene Fragen, temporäre Aufträge und (mit `auto`) alles mit Löschfrist für die Anzeige: Größen, keine Pfade. */
    async list() {
      const out = [];
      for (const name of await jobNames()) {
        const dir = path.join(jobsDir, name), d = await decision(dir);
        if (d?.state === "done") continue;
        const plan = await planned(dir);
        if (plan?.kind === "aborted") {
          // Während einer Aufnahme sieht ihr eigener Ordner genauso aus: dann nichts als abgebrochen zeigen.
          if (auto && !busy()) out.push({ job: name, state: "aborted", deleteAt: plan.deleteAt, time: plan.time, size: plan.size, scenes: [] });
          continue;
        }
        if (!d && !(auto && plan)) continue;
        const scenes = plan?.scenes || await scenesIn(dir), final = plan?.final || await finalOf(dir);
        if (!scenes.length || !final) continue;
        out.push({ job: name, state: d ? d.state : "ask", deleteAt: d?.state === "temp" ? d.deleteAt : auto && plan ? plan.deleteAt : null, time: final.time, final, scenes: scenes.map(({ name, number, size }) => ({ name, number, size })) });
      }
      return out.sort((a, b) => b.time - a.time);
    },
    decide(id, { mode, keep, remember: keepChoice } = {}) {
      return queue(async () => {
        if (!SCENE_MODES.includes(mode)) throw new Error("Bitte wählen: einzelne behalten, nur temporär oder alle behalten.");
        const dir = await jobDir(id);
        if (!(await finalOf(dir))) throw new Error("Das fertige Highlight fehlt; die Szenen bleiben.");
        const result = await apply(dir, mode, keep);
        if (keepChoice === true && mode !== "pick") { remember = mode; await save(); }
        return result;
      });
    },
    setRemember(mode) {
      return queue(async () => {
        if (!REMEMBER_MODES.includes(mode)) throw new Error("Unbekannte Auswahl.");
        remember = mode; await save();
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
    /** Fällige temporäre Szenen und (mit `auto`) alte Reste löschen; nie während Aufnahme oder Branding. */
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
        // Selbst aufräumen: gründlicher Durchlauf, darum nur alle SWEEP_EVERY.
        if (auto && now() >= nextSweep) {
          nextSweep = now() + SWEEP_EVERY;
          const freed = await sweep();
          if (freed) log(`Aufgeräumt: ${(freed / 1e6).toFixed(1)} MB alte Aufnahmen und Demos gelöscht.`);
        }
        return done;
      });
    },
  };
}

/** Größe aller Szenen eines Ordners, für Tests und Anzeige. */
export async function sceneBytes(dir) { return (await scenesIn(dir)).reduce((n, s) => n + s.size, 0); }
