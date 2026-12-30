/**
 * bzip2-Entpacker aus Rust (native/bunzip2/bunzip2.rs) als WebAssembly, wie lib/demoReplay/bunzip2Rust.ts in tecmon.
 * Verhält sich wie `Bunzip2` in bunzip2.mjs, das einspringt, wenn sich der Rust-Teil nicht starten lässt.
 */
import { Bunzip2 } from "./bunzip2.mjs";

const NEED_MORE = 0;
const DONE = 2;
const DAMAGED = "bzip2-Datei ist beschaedigt";
const ERRORS = {
  "-1": "Keine bzip2-Datei",
  "-2": "Leere bzip2-Datei",
  "-3": DAMAGED,
  "-4": "bzip2-Pruefsumme stimmt nicht",
  "-5": "bzip2-Datei ist abgeschnitten",
  "-6": "Veraltete bzip2-Variante wird nicht unterstuetzt",
};
/** Größere Stücke werden geteilt, damit der Speicher klein bleibt. */
const PUSH = 4 << 20;

export class RustBunzip2 {
  #wasm;
  #decoder;
  #waiting = [];
  #ended = false;

  constructor(module) {
    this.#wasm = new WebAssembly.Instance(module).exports;
    this.#decoder = this.#wasm.bz_new();
  }

  get memoryBytes() {
    return this.#wasm.memory.buffer.byteLength;
  }

  push(chunk) {
    for (let i = 0; i < chunk.length; i += PUSH) this.#waiting.push(chunk.subarray(i, i + PUSH));
  }

  end() {
    this.#ended = true;
  }

  /** Entpackt, soweit die Eingabe reicht. Jedes ausgegebene Stück ist eine eigene Kopie. */
  drain(emit) {
    const wasm = this.#wasm;
    for (;;) {
      const state = wasm.bz_step(this.#decoder, this.#ended && !this.#waiting.length ? 1 : 0);
      if (state === DONE) return;
      if (state < 0) throw new Error(ERRORS[state] || DAMAGED);
      if (state === NEED_MORE) {
        const next = this.#waiting.shift();
        if (!next) return;
        const at = wasm.bz_input(this.#decoder, next.length) >>> 0;
        new Uint8Array(wasm.memory.buffer, at, next.length).set(next);
        continue;
      }
      const length = wasm.bz_out_len(this.#decoder);
      if (length) emit(new Uint8Array(wasm.memory.buffer, wasm.bz_out(this.#decoder) >>> 0, length).slice());
    }
  }
}

/** Übersetzt den Rust-Teil erst beim ersten Download. */
async function compile() {
  const { WASM } = await import("./bunzip2-wasm.mjs");
  return WebAssembly.compile(Buffer.from(WASM, "base64"));
}
let compiled = null;

/** Entpacker für eine Datei: Rust, sonst der bisherige in JavaScript. Der Wechsel steht im Protokoll. */
export async function createBunzip2({ load = () => (compiled ||= compile()), warn = console.error } = {}) {
  try {
    return new RustBunzip2(await load());
  } catch (error) {
    warn("Schneller Demo-Entpacker nicht verfügbar, der bisherige springt ein:", error instanceof Error ? error.message : error);
    return new Bunzip2();
  }
}
