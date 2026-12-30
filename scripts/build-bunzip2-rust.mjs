/**
 * Baut den Rust-Entpacker für Demos (native/bunzip2/bunzip2.rs) als WebAssembly und legt ihn als Text in
 * tools/cs2-companion/bunzip2-wasm.mjs ab. So liegt er in jedem Paket, das die .mjs-Dateien kopiert.
 *
 *   node scripts/build-bunzip2-rust.mjs
 *
 * Braucht Rust mit dem Ziel wasm32-unknown-unknown, der normale Build nicht. Quelltext und Schalter sind dieselben wie
 * in tecmon (scripts/bunzip2.rs, scripts/bunzip2-wasm.mjs), das Ergebnis ist Byte für Byte gleich. Beide nur gemeinsam ändern.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = "native/bunzip2/bunzip2.rs";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const work = mkdtempSync(path.join(tmpdir(), "tecmon-bunzip2-"));
let wasm;
try {
  const out = path.join(work, "bunzip2.wasm");
  execFileSync("rustc", [
    "--edition=2021", "--target", "wasm32-unknown-unknown", "--crate-type", "cdylib",
    "-C", "opt-level=3", "-C", "lto=fat", "-C", "codegen-units=1", "-C", "panic=abort", "-C", "strip=symbols",
    "-C", "target-feature=+simd128", "--remap-path-prefix=native/bunzip2=scripts", "-o", out, source,
  ], { cwd: root, stdio: "inherit" });
  wasm = readFileSync(out);
} finally {
  rmSync(work, { recursive: true, force: true });
}
const rustc = execFileSync("rustc", ["--version"], { encoding: "utf8" }).trim();
writeFileSync(path.join(root, "tools/cs2-companion/bunzip2-wasm.mjs"), `/**
 * Erzeugt mit scripts/build-bunzip2-rust.mjs, nicht von Hand ändern.
 * Eigener bzip2-Entpacker aus native/bunzip2/bunzip2.rs (MIT), gebaut mit ${rustc}.
 */
export const SOURCE_SHA256 = "${sha(readFileSync(path.join(root, source)))}";
export const WASM_SHA256 = "${sha(wasm)}";
export const WASM = "${wasm.toString("base64")}";
`);
console.log(`bunzip2-wasm.mjs: ${wasm.length} Bytes WebAssembly`);
