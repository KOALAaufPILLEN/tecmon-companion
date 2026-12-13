// Räumt Temp-Ordner der Tests auf (Nutzermeldung 13.12.2026: 5.753 liegengebliebene tecmon-*-Ordner, 2,9 GB).
// Wird per --import vor jeder Testdatei geladen; merkt sich jeden mkdtemp-Ordner und löscht ihn beim Prozessende.
import fs from "node:fs";
import fsp from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";

const made = new Set();
const keep = (dir) => { made.add(dir); return dir; };
const asyncMk = fsp.mkdtemp;
const syncMk = fs.mkdtempSync;
const cbMk = fs.mkdtemp;
fsp.mkdtemp = async (...args) => keep(await asyncMk.apply(fsp, args));
fs.promises.mkdtemp = fsp.mkdtemp;
fs.mkdtempSync = (...args) => keep(syncMk.apply(fs, args));
fs.mkdtemp = (prefix, options, callback) => {
  const cb = typeof options === "function" ? options : callback;
  const opts = typeof options === "function" ? undefined : options;
  return cbMk.call(fs, prefix, opts, (error, dir) => { if (!error) keep(dir); cb(error, dir); });
};
syncBuiltinESMExports();

process.on("exit", () => {
  for (const dir of made) {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Windows: Datei noch offen */ }
  }
});
