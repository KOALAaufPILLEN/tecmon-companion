/** Baut tools/cs2-companion/webp-decoder.mjs aus dem ausgepackten npm-Paket @jsquash/webp 1.5.0 (siehe third_party/jsquash-webp). */
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const FILES = {
  "codec/dec/webp_dec.js": "c57971611f4d9ec04e4636ce7bb4a35c031b24cbdb013518f0a017d9f6014370",
  "codec/dec/webp_dec.wasm": "30fb52fa2a80166d25ba7debf902218904ba1f05ccce9f959f722beff9e2f344",
};
const source = process.argv[2];
if (!source) throw new Error("Aufruf: node scripts/build-webp-decoder.mjs <ausgepacktes npm-Paket>");
const [glue, wasm] = await Promise.all(Object.entries(FILES).map(async ([name, sha256]) => {
  const bytes = await readFile(path.join(source, name));
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`Prüfsumme stimmt nicht: ${name}`);
  return bytes;
}));
const text = `/**
 * Erzeugt mit scripts/build-webp-decoder.mjs, nicht von Hand ändern.
 * Decoder aus @jsquash/webp 1.5.0 (Apache-2.0, jamsinclair/jSquash) mit libwebp (BSD-3-Clause, Google).
 * Lizenzen und Herkunft: third_party/jsquash-webp. Nur Decoder, lädt nichts nach.
 */
${glue.toString("utf8").trim()}

const WASM = "${wasm.toString("base64")}";
let decoder = null;
/** WebP-Bytes in { data: RGBA, width, height } umwandeln; ungültige Bilder ergeben einen Fehler. */
export async function decodeWebp(bytes) {
  decoder ||= WebAssembly.compile(Buffer.from(WASM, "base64")).then((module) => Module({
    noInitialRun: true,
    instantiateWasm(imports, done) {
      const instance = new WebAssembly.Instance(module, imports);
      done(instance);
      return instance.exports;
    },
  }));
  const image = (await decoder).decode(bytes);
  if (!image?.width || !image?.height) throw new Error("WebP-Bild nicht lesbar.");
  return { data: image.data, width: image.width, height: image.height };
}
`;
await writeFile(new URL("../tools/cs2-companion/webp-decoder.mjs", import.meta.url), text);
