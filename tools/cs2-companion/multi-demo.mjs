import path from "node:path";
import { rename, rm } from "node:fs/promises";
import { cinemaTakes } from "./cinema-shots.mjs";
import { enemyTakes } from "./enemy-view.mjs";
import { shareCode } from "./share-code.mjs";

/**
 * Ein Video aus mehreren Demos (`multi-demo-v1`, Nutzerwunsch 01.01.2027: „aus 10 demos die besten kills von mir“).
 * Der Auftrag nennt in `demos` je Match die Karte und, wenn vorhanden, den Share-Code; jede Szene sagt mit `demo`, aus welcher Demo sie
 * stammt. Jede Demo wird für sich aufgenommen wie ein normaler Auftrag, geschnitten wird danach einmal über alle Szenen.
 */
export const MULTI_DEMO_CAPABILITY = "multi-demo-v1";
export const MAX_DEMOS = 10;
/** So viele Demos dürfen nacheinander scheitern, danach wird CS2 nicht noch einmal gestartet. */
export const GIVE_UP = 2;
export const DEMO_DIR = /^demo-\d{1,2}$/;
export const demoDir = (index) => `demo-${index + 1}`;

/** `demos` aus dem Auftrag: 2 bis 10 Einträge, oder `null` bei einem Auftrag mit nur einer Demo. */
export function cleanDemos(value, fail) {
  if (value === undefined) return null;
  if (!Array.isArray(value) || value.length < 2 || value.length > MAX_DEMOS) fail();
  return value.map((d) => {
    if (!d || typeof d !== "object" || typeof d.map !== "string") fail();
    return {
      map: d.map.replace(/[\x00-\x1f<>]/g, "").slice(0, 64),
      ...(d.shareCode === undefined ? {} : { shareCode: shareCode(d.shareCode) }),
    };
  });
}

/** Karte einer Szene; ohne `demos` gilt die Karte des Auftrags. */
export const sceneMap = (job, sequence) => job.demos?.[sequence?.demo]?.map ?? job.map;
/** Karten des Videos, jede nur einmal, in der Reihenfolge der Szenen. */
export const jobMaps = (job) => [...new Set(job.demos ? job.sequences.map((s) => sceneMap(job, s)) : [job.map])];

/** Auftrag für eine einzelne Demo; `scenes` sind die Plätze ihrer Szenen im ganzen Auftrag. */
export function demoJob(job, index) {
  const scenes = job.sequences.flatMap((s, i) => (s.demo === index ? [i] : []));
  const { demos, shareCode: _, ...rest } = job;
  const { map, shareCode: code } = demos[index];
  return {
    scenes,
    job: { ...rest, map, ...(code ? { shareCode: code } : {}), sequences: scenes.map((i) => withoutDemo(job.sequences[i])) },
  };
}
/** Die Aufträge, die wirklich aufgenommen werden: bei mehreren Demos einer je Demo, sonst der Auftrag selbst. */
export const recordedJobs = (job) => (job.demos ? job.demos.map((_, i) => demoJob(job, i).job) : [job]);
const withoutDemo = ({ demo, ...sequence }) => sequence;

/** Auftrag nur aus den Demos, die es geschafft haben. Bleibt eine übrig, ist es ein gewöhnlicher Auftrag mit einer Demo. */
export function keepDemos(job, kept) {
  const list = [...kept].sort((a, b) => a - b);
  if (list.length === job.demos.length) return job;
  if (list.length === 1) return demoJob(job, list[0]).job;
  const sequences = job.sequences.filter((s) => list.includes(s.demo)).map((s) => ({ ...s, demo: list.indexOf(s.demo) }));
  const demos = list.map((i) => job.demos[i]);
  return { ...job, map: demos[0].map, demos, sequences };
}

/** Alle Aufnahmen eines Auftrags mit Platz der Szene und laufender Nummer innerhalb der Szene. */
function takesOf(job) {
  const views = enemyTakes(job);
  const count = new Map();
  return [
    ...job.sequences.map((s, scene) => ({ scene, kind: "scene", number: scene + 1, startTick: s.startTick, endTick: s.endTick })),
    ...views.map((t) => ({ ...t, kind: "enemy" })),
    ...cinemaTakes(job, views.length).map((t) => ({ ...t, kind: "cinema" })),
  ].map(({ scene, kind, number, startTick, endTick }) => {
    const key = `${kind}:${scene}`, nth = count.get(key) ?? 0;
    count.set(key, nth + 1);
    return { scene, kind, nth, number, startTick, endTick };
  });
}

/**
 * Welche Datei wohin gehört: `[{ demo, from, to, needed }]` mit den Aufnahmen vor und nach dem Zusammenlegen. `job` ist der fertige
 * Auftrag (nach `keepDemos`), `kept` die zugehörigen Plätze der Demos im ursprünglichen Auftrag.
 */
export function takeMoves(original, job, kept) {
  const list = [...kept].sort((a, b) => a - b);
  // Die Szenen stehen im fertigen Auftrag in derselben Reihenfolge, nur ohne die Demos, die fehlen.
  const places = original.sequences.flatMap((s, i) => (list.includes(s.demo) ? [i] : []));
  const target = new Map(takesOf(job).map((t) => [`${t.kind}:${places[t.scene]}:${t.nth}`, t]));
  return list.flatMap((demo) => {
    const part = demoJob(original, demo);
    return takesOf(part.job).map((from) => ({
      demo, from, to: target.get(`${from.kind}:${part.scenes[from.scene]}:${from.nth}`), needed: from.kind === "scene",
    }));
  });
}

/** Legt die Aufnahmen aller Demos unter ihren neuen Nummern in `output` ab und räumt die Ordner der Demos weg. */
export async function collectTakes({ original, job, kept, output, fileName }) {
  for (const { demo, from, to, needed } of takeMoves(original, job, kept)) {
    try {
      await rename(path.join(output, demoDir(demo), fileName(from, from.number - 1)), path.join(output, fileName(to, to.number - 1)));
    } catch (error) {
      // Gegner-Sichten und Kamerafahrten sind eine Zugabe und dürfen fehlen, eine Szene nicht.
      if (needed || error.code !== "ENOENT") throw error;
    }
  }
  for (const index of original.demos.keys()) await rm(path.join(output, demoDir(index)), { recursive: true, force: true }).catch(() => {});
}
