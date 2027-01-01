import test from "node:test";
import assert from "node:assert/strict";
import { KILL_KINDS, MAX_HP_MARKS, sceneMoments } from "../demo-moments.mjs";
import { validateJob } from "../job.mjs";

const scene = (more = {}) => ({ startTick: 128, endTick: 640, playerName: "A", steamId: "76561198000000000", kills: [[256, 1, 0], [512, 2, 1]], ...more });
const job = (...sequences) => validateJob({ format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_dust2", tickRate: 64, sequences });
const moments = { alone: [200, 2], hp: [[128, 100], [300, 12]], kills: [[512, 4, 61, -80, 120]], aim: [[512, [448, 300, -100, 200], [512, 0, 0, 250]]] };

test("Momente aus der Demo: nur Zahlen in festen Grenzen, sonst wird der Auftrag abgelehnt", () => {
  // Kennzahlen gleich mit `lib/demoMoments.ts` der Webseite, nur anhängen.
  assert.deepEqual(Object.fromEntries(Object.entries(KILL_KINDS).map(([name, [bit]]) => [name, bit])), { noscope: 1, smoke: 2, wall: 4, blind: 8, air: 16 });
  assert.deepEqual(job(scene({ moments: { ...moments, text: "frei" } })).sequences[0].moments, moments, "Unbekanntes fällt weg");
  assert.equal(job(scene({ moments: {} })).sequences[0].moments, undefined);
  assert.equal(job(scene()).sequences[0].moments, undefined);
  for (const wrong of [
    [], "x", { alone: [200] }, { alone: [200, 6] }, { alone: [700, 1] }, { hp: [[128, 0]] }, { hp: [[128, 101]] }, { hp: [[300, 50], [200, 40]] }, { hp: [[100, 50]] },
    { hp: Array.from({ length: MAX_HP_MARKS + 1 }, (_, i) => [128 + i, 50]) }, { kills: [[300, 0, 0, 0, 0]] }, { kills: [[512, 32, 0, 0, 0]] }, { kills: [[512, 0, 0, 181, 0]] },
    { kills: [[512, 0, 0, 0, 0, 1]] }, { kills: [[512, 0, "9", 0, 0]] }, { aim: [[512, [512, 0, 0, 100]]] }, { aim: [[256, [200, 0, 0, 100], [300, 0, 0, 100]]] },
    { aim: [[512, [448, 1001, 0, 100], [512, 0, 0, 100]]] },
  ]) assert.throws(() => job(scene({ moments: wrong })), undefined, JSON.stringify(wrong));
});

test("Momente: der besonderste Kill bekommt das meiste Gewicht, ohne Angaben bleibt alles wie bisher", () => {
  const plain = sceneMoments(job(scene()))[0];
  assert.deepEqual(plain.kills, [{}, {}]);
  const [first, second] = sceneMoments(job(scene({ moments }), scene({ startTick: 1000, endTick: 1400, kills: [[1200, 1, 0]], moments: { kills: [[1200, 4, 10, 5, 90]] } })));
  assert.equal(first.kills[1].weight, 1.3, "Kopfschuss durch die Wand mit 12 Leben, allein gegen zwei");
  assert.equal(first.kills[0].weight, 0.85);
  assert.equal(second.kills[0].weight, 1.05, "durch die Wand");
  assert.deepEqual(first.kills[1].aim.at(-1), { t: 6, x: 0, y: 0, size: 0.25 });
  assert.deepEqual(first.alone, { t: 1.125, foes: 2 });
  assert.equal(first.kills[1].turn, -80);
});
