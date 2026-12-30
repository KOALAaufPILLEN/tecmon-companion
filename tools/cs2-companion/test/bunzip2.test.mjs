import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { bunzip2, Bunzip2 } from "../bunzip2.mjs";
import { RustBunzip2, createBunzip2 } from "../bunzip2-rust.mjs";
import { SOURCE_SHA256, WASM, WASM_SHA256 } from "../bunzip2-wasm.mjs";
import { sample } from "./fixtures/bunzip2-sample.mjs";

const wasm = new WebAssembly.Module(Buffer.from(WASM, "base64"));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const same = (a, b, text) => assert.ok(Buffer.from(a).equals(Buffer.from(b)), text);

// Mit echtem bzip2 gepackt (fixtures/bunzip2-sample.mjs): mehrere Blöcke, zwei Stufen und zwei Streams in einer Datei.
const PACKED = new Uint8Array(readFileSync(new URL("./fixtures/bunzip2-sample.bz2", import.meta.url)));
const PLAIN = sample();
// 60 Millionen gleiche Bytes, gepackt mit bzip2 -9.
const SEVENS = Buffer.from("QlpoOTFBWSZTWRcHdn4BX45AAICAAAggADCATUZCoCWpCoCXMUFZJlNZhE5ZoQBsAOAAgIAAEAAIIAAwzAUppoAKWwgBS8XckU4UJCqQLVdA", "base64");

function run(decoder, packed, step = packed.length || 1) {
  const parts = [];
  for (let i = 0; i < packed.length; i += step) {
    decoder.push(packed.subarray(i, i + step));
    decoder.drain((b) => parts.push(b));
  }
  decoder.end();
  decoder.drain((b) => parts.push(b));
  return Buffer.concat(parts);
}

/** Fester Startwert, damit ein Fehlschlag wiederholbar ist. */
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 8;
  };
}

test("Rust entpackt mehrere Blöcke und Streams wie der bisherige Entpacker, egal in welchen Stücken", () => {
  same(bunzip2(PACKED), PLAIN, "JavaScript");
  for (const step of [97, 65_536, PACKED.length]) same(run(new RustBunzip2(wasm), PACKED, step), PLAIN, `Stücke zu ${step}`);
  const tail = Buffer.concat([PACKED, Buffer.from("Anhang")]);
  same(run(new RustBunzip2(wasm), tail), PLAIN, "Anhang hinter dem letzten Stream");
});

test("Rust gibt große Blöcke in kleinen Stücken aus, statt den Speicher zu füllen", () => {
  const decoder = new RustBunzip2(wasm);
  let total = 0;
  let largest = 0;
  decoder.push(SEVENS);
  decoder.end();
  decoder.drain((b) => {
    assert.ok(b.every((v) => v === 7));
    total += b.length;
    largest = Math.max(largest, b.length);
  });
  assert.equal(total, 60_000_000);
  assert.ok(largest <= 1 << 20, `Stück mit ${largest} Bytes`);
  assert.ok(decoder.memoryBytes < 40_000_000, `${decoder.memoryBytes} Bytes Speicher`);
});

test("Kaputte Dateien: Rust und JavaScript kommen zum selben Urteil", () => {
  const next = rng(4);
  const outcome = (unpack) => {
    try {
      return sha(unpack());
    } catch (error) {
      assert.ok(!(error instanceof WebAssembly.RuntimeError), `Absturz im Rust-Teil: ${error}`);
      return error.message;
    }
  };
  let broken = 0;
  for (let i = 0; i < 200; i++) {
    let bytes = PACKED.slice();
    if (i % 4 === 3) bytes = bytes.subarray(0, next() % bytes.length);
    // Die Hälfte der Fehler trifft die Tabellen am Blockanfang.
    else for (let k = 0; k <= i % 3; k++) bytes[next() % (i % 2 ? 400 : bytes.length)] ^= 1 << (next() % 8);
    const rust = outcome(() => run(new RustBunzip2(wasm), bytes));
    const js = outcome(() => bunzip2(bytes));
    const failed = [rust, js].map((r) => r.includes(" "));
    assert.equal(failed[0], failed[1], `Durchlauf ${i}: ${rust} / ${js}`);
    if (!failed[0]) assert.equal(rust, js, `Durchlauf ${i}`);
    else broken++;
  }
  assert.ok(broken > 150, `nur ${broken} kaputte Dateien erkannt`);
});

test("Rust meldet Fehler mit denselben Texten wie bisher", () => {
  const wrongCrc = PACKED.slice();
  wrongCrc[10] ^= 1;
  for (const [bytes, text] of [
    [Buffer.from("keine Datei"), /Keine bzip2-Datei/],
    [new Uint8Array(0), /Leere bzip2-Datei/],
    [PACKED.subarray(0, PACKED.length - 10), /abgeschnitten/],
    [wrongCrc, /Pruefsumme/],
  ]) {
    assert.throws(() => run(new RustBunzip2(wasm), bytes), text);
    assert.throws(() => bunzip2(bytes), text);
  }
});

test("Ohne Rust-Teil springt der bisherige Entpacker ein und das Protokoll sagt es", async () => {
  const fast = await createBunzip2({ warn: () => assert.fail("kein Ersatz erwartet") });
  assert.ok(fast instanceof RustBunzip2);
  same(run(fast, PACKED), PLAIN, "Rust");
  for (const load of [async () => null, async () => { throw new Error("blockiert"); }]) {
    const lines = [];
    const slow = await createBunzip2({ load, warn: (...text) => lines.push(text.join(" ")) });
    assert.ok(slow instanceof Bunzip2);
    same(run(slow, PACKED), PLAIN, "Ersatz");
    assert.match(lines.join(), /bisherige springt ein/);
  }
});

test("Der eingebettete Rust-Teil gehört zum eingecheckten Quelltext", () => {
  assert.equal(sha(Buffer.from(WASM, "base64")), WASM_SHA256);
  const source = readFileSync(new URL("../../../native/bunzip2/bunzip2.rs", import.meta.url));
  assert.equal(sha(source), SOURCE_SHA256, "erst node scripts/build-bunzip2-rust.mjs laufen lassen");
});
