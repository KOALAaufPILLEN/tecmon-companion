import test from "node:test";
import assert from "node:assert/strict";
import { inParallel, workSlots } from "../parallel.mjs";

const GB = 1024 ** 3;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("Gleichzeitige Szenen richten sich nach Threads und Arbeitsspeicher", () => {
  assert.equal(workSlots({ threads: 2, memory: 4 * GB }), 1);
  assert.equal(workSlots({ threads: 8, memory: 16 * GB }), 2);
  assert.equal(workSlots({ threads: 16, memory: 32 * GB }), 4);
  assert.equal(workSlots({ threads: 32, memory: 32 * GB }), 6);
  assert.equal(workSlots({ threads: 32, memory: 8 * GB }), 3, "wenig Speicher bremst auch bei vielen Kernen");
  assert.equal(workSlots({ threads: 256, memory: 512 * GB }), 6);
  assert.ok(workSlots() >= 1);
});

test("Ergebnisse bleiben in Reihenfolge, nie mehr als erlaubt gleichzeitig", async () => {
  let running = 0, most = 0;
  const out = await inParallel(3, [30, 5, 20, 1, 10], async (ms, i) => {
    most = Math.max(most, ++running);
    await wait(ms);
    running--;
    return i;
  });
  assert.deepEqual(out, [0, 1, 2, 3, 4]);
  assert.equal(most, 3);
  assert.deepEqual(await inParallel(4, [], assert.fail), []);
});

test("Ein Fehler kommt erst, wenn nichts mehr läuft, und startet nichts Neues", async () => {
  const done = [];
  let started = 0;
  await assert.rejects(inParallel(2, [5, 30, 1, 1], async (ms, i) => {
    started++;
    await wait(ms);
    if (i === 0) throw new Error("Szene kaputt");
    done.push(i);
  }), /Szene kaputt/);
  assert.deepEqual(done, [1]);
  assert.equal(started, 2);
});
