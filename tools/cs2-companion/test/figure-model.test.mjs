import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { createFigureModel, FIGURE_MODEL, FIGURE_MODEL_URL } from "../figure-model.mjs";

const model = await readFile(new URL("../windows/desktop-bot-model.zip", import.meta.url));
const body = (bytes) => ({ ok: true, status: 200, body: (async function* () { yield bytes.subarray(0, 1000); yield bytes.subarray(1000); })() });

test("figure-model.json passt zum Modell im Repo (nach model.py neu eintragen)", () => {
  assert.equal(FIGURE_MODEL.size, model.length);
  assert.equal(FIGURE_MODEL.sha256, createHash("sha256").update(model).digest("hex"));
  assert.match(FIGURE_MODEL_URL, /^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[a-f0-9]{40}\/tools\/cs2-companion\/windows\/desktop-bot-model\.zip$/);
});

test("Modell nur auf Anfrage laden, prüfen, atomar ablegen und nicht erneut laden", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-model-"));
  try {
    const calls = [];
    const figure = await createFigureModel(root, { request: async (url) => { calls.push(url); return body(model); } });
    assert.equal(figure.state().installed, false);
    assert.equal(calls.length, 0, "Start lädt nichts");
    const [a, b] = await Promise.all([figure.install(), figure.install()]);
    assert.deepEqual(a, { installed: true }); assert.deepEqual(b, { installed: true });
    assert.equal(calls.length, 1, "gleichzeitige Anfragen laden einmal");
    assert.deepEqual(calls, [FIGURE_MODEL_URL]);
    assert.ok((await readFile(path.join(root, "figure-model", FIGURE_MODEL.file))).equals(model));
    await figure.install(); assert.equal(calls.length, 1);
    const again = await createFigureModel(root, { request: async () => { throw new Error("kein Netz"); } });
    assert.equal(again.state().installed, true, "vorhandene Datei gilt nach Neustart");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("Falsche oder zu große Downloads werden verworfen, vorhandene Datei ohne Download übernommen", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tecmon-model-"));
  try {
    const bad = Buffer.from(model); bad[100] ^= 1;
    const broken = await createFigureModel(root, { request: async () => body(bad) });
    await assert.rejects(broken.install(), /Prüfsumme/);
    assert.equal(broken.state().installed, false); assert.match(broken.state().error, /Prüfsumme/);
    const big = await createFigureModel(root, { request: async () => body(Buffer.concat([model, Buffer.from("x")])) });
    await assert.rejects(big.install(), /größer/);
    const failed = await createFigureModel(root, { request: async () => ({ ok: false, status: 404 }) });
    await assert.rejects(failed.install(), /404/);
    // Setup oder Update hat die Datei inzwischen abgelegt: ohne Netz übernehmen.
    await mkdir(path.join(root, "figure-model"), { recursive: true });
    await writeFile(path.join(root, "figure-model", FIGURE_MODEL.file), model);
    assert.deepEqual(await failed.install(), { installed: true });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("Build-Skripte: Modell nicht in der Update-EXE, Setup legt es bei, Release lädt es hoch", async () => {
  const read = (file) => readFile(new URL(`../../../${file}`, import.meta.url), "utf8");
  const update = await read("scripts/build-companion-update.ps1");
  const setup = await read("scripts/build-companion-installer.ps1");
  const release = await read(".github/workflows/release-installer.yml");
  const native = await read("tools/cs2-companion/windows/TecMon.cs");
  assert.doesNotMatch(update, /desktop-bot-model\.zip/);
  assert.doesNotMatch(setup, /,TecMonModel/);
  assert.match(setup, /figure-model\/desktop-bot-model\.zip/);
  assert.match(update, /'figure-model\.json'/);
  assert.match(release, /dist\/TecMon-Figure-Model\.zip/);
  assert.match(native, /UpdateFiles=\{[^}]*"figure-model\.json"/);
  assert.equal((native.match(/GetManifestResourceStream\("TecMonModel"\)/g) || []).length, 3, "nur FigureModelSource liest die Ressource");
});

test("Malstudio wartet auf das nachgeladene Modell statt nach 8 s oder still abzubrechen", async () => {
  const native = await readFile(new URL("../windows/TecMon.cs", import.meta.url), "utf8");
  // Der Dienst lädt bis zu 180 s; die Anfrage der Figur muss länger warten als der Standard (8 s).
  assert.match(native, /route=="\/api\/figure-model\/install"\|\|route=="\/api\/figure-model\/select"\)\?200000:/);
  // Läuft schon ein Ladevorgang (High process), wartet das Studio darauf, statt ohne Meldung zurückzukehren.
  assert.doesNotMatch(native, /if\(modelFetching\)return;/);
  assert.match(native, /bool ok=await modelFetch;/);
});
