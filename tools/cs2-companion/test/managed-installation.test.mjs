import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import path from "node:path";
import { once } from "node:events";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { applySetupChoices, availablePort, runTool, setupManagedInstallation, setupToolNames } from "../managed-installation.mjs";

test("process invocation preserves special characters and UTF8 stdin", async () => {
  const value = "quotes \" & apostrophe' ä spaces";
  const result = await runTool(
    process.execPath,
    [
      "-e",
      "let t='';process.stdin.setEncoding('utf8');process.stdin.on('data',x=>t+=x);process.stdin.on('end',()=>process.stdout.write(JSON.stringify([process.argv[1],t])))",
      value,
    ],
    { input: value },
  );
  assert.deepEqual(JSON.parse(result), [value, value]);
  await runTool(process.execPath, ["-e", "process.exit(0)"], { detachedStreams: true });
});
test("selects an available loopback port and rejects invalid ranges", async (t) => {
  const held = net.createServer();
  held.listen(0, "127.0.0.1");
  await once(held, "listening");
  t.after(() => new Promise((resolve) => held.close(resolve)));
  const port = held.address().port;
  if (port < 65400) assert.notEqual(await availablePort(port), port);
  await assert.rejects(availablePort(0), /Port/);
});
test("setup requires consent and a data folder, but no database password", async () => {
  await assert.rejects(setupManagedInstallation("unused", {}), /Lizenz/);
  await assert.rejects(setupManagedInstallation("unused", { acceptLicenses: true }), /Datenordner/);
  await assert.rejects(
    setupManagedInstallation(path.resolve("app"), { acceptLicenses: true, dataDir: "relative" }),
    /vollständige/,
  );
});

test("Setup-Fragen: „Nur Stats und Tipps“ lädt kein HLAE, ohne Wardogs-Paket auch kein FFmpeg", () => {
  assert.deepEqual(setupToolNames({}), ["hlae", "ffmpeg"]); // ältere Setups ohne Frage: wie bisher
  assert.deepEqual(setupToolNames({ videoTools: true, games: ["cs2"] }), ["hlae", "ffmpeg"]);
  assert.deepEqual(setupToolNames({ videoTools: false, games: ["cs2"] }), []);
  assert.deepEqual(setupToolNames({ videoTools: false, games: ["cs2", "wardogs"] }), []);
  // Ohne CS2 fragt das Setup nach dem Clip-Puffer: nur FFmpeg, nie HLAE (nimmt nur CS2-Demos auf).
  assert.deepEqual(setupToolNames({ videoTools: true, games: ["dota2"] }), ["ffmpeg"]);
  assert.deepEqual(setupToolNames({ videoTools: true, games: [] }), ["ffmpeg"]);
  assert.deepEqual(setupToolNames({ videoTools: false, games: ["dota2"] }), []);
});

test("Setup-Fragen: Spiel-Pakete nur bei der ersten Einrichtung, Ansicht startet das Tutorial", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-setup-"));
  await applySetupChoices(dir, { games: ["dota2", "valorant", "unbekannt"], ui: "simple" });
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, "games.json"), "utf8")), { installed: { dota2: true } });
  const desktop = JSON.parse(await readFile(path.join(dir, "desktop.json"), "utf8"));
  assert.equal(desktop.ui, "simple");
  assert.equal(desktop.tutorial, 0);
  // Erneutes Setup: Pakete bleiben, wie der Companion sie verwaltet; Ansicht folgt der neuen Antwort.
  await applySetupChoices(dir, { games: ["cs2"], ui: "advanced" });
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, "games.json"), "utf8")), { installed: { dota2: true } });
  assert.equal(JSON.parse(await readFile(path.join(dir, "desktop.json"), "utf8")).ui, "advanced");
  // Ohne Antworten (älteres Setup) bleibt alles, wie es ist.
  const empty = await mkdtemp(path.join(tmpdir(), "tecmon-setup-"));
  await writeFile(path.join(empty, "keep.txt"), "");
  await applySetupChoices(empty, {});
  await assert.rejects(readFile(path.join(empty, "games.json")), /ENOENT/);
  await assert.rejects(readFile(path.join(empty, "desktop.json")), /ENOENT/);
});

test("Setup-Sprache landet in desktop.json, unbekannte Sprachen nicht", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-setup-"));
  await applySetupChoices(dir, { language: "en" });
  assert.equal(JSON.parse(await readFile(path.join(dir, "desktop.json"), "utf8")).language, "en");
  await applySetupChoices(dir, { language: "xx" });
  assert.equal(JSON.parse(await readFile(path.join(dir, "desktop.json"), "utf8")).language, "en");
  const other = await mkdtemp(path.join(tmpdir(), "tecmon-setup-"));
  await applySetupChoices(other, { language: "../de" });
  await assert.rejects(readFile(path.join(other, "desktop.json")), /ENOENT/);
});

test("Setup: Leistung wird nur vorgemerkt, Stream-sicher landet in desktop.json", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-setup-"));
  await applySetupChoices(dir, { performance: "eco", streamSafe: true });
  assert.equal(JSON.parse(await readFile(path.join(dir, "performance.json"), "utf8")).pending, "eco");
  assert.equal(JSON.parse(await readFile(path.join(dir, "desktop.json"), "utf8")).streamSafe, true);
  await applySetupChoices(dir, { performance: "turbo", streamSafe: "ja" });
  assert.equal(JSON.parse(await readFile(path.join(dir, "performance.json"), "utf8")).pending, "eco", "unbekannte Presets nie vormerken");
  assert.equal(JSON.parse(await readFile(path.join(dir, "desktop.json"), "utf8")).streamSafe, true);
  const empty = await mkdtemp(path.join(tmpdir(), "tecmon-setup-"));
  await applySetupChoices(empty, {});
  await assert.rejects(readFile(path.join(empty, "performance.json")), /ENOENT/);
});

test("Setup startet den Clip-Puffer nie von selbst, auch mit behaltenem Profil", async () => {
  const profile = await mkdtemp(path.join(tmpdir(), "tecmon-setup-clips-"));
  const file = path.join(profile, "clips.json");
  await writeFile(file, JSON.stringify({ enabled: true, seconds: 45, audioDevice: "Mikro" }));
  await applySetupChoices(profile, {});
  assert.equal(JSON.parse(await readFile(file, "utf8")).enabled, true, "ohne Setup-Frage bleibt alles");
  await applySetupChoices(profile, { videoTools: false });
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), { enabled: false, seconds: 45, audioDevice: "Mikro" });
  await writeFile(file, JSON.stringify({ enabled: true, seconds: 45 }));
  await applySetupChoices(profile, { videoTools: true });
  assert.equal(JSON.parse(await readFile(file, "utf8")).enabled, false, "FFmpeg laden ist keine Freigabe zum Aufnehmen");
  const empty = await mkdtemp(path.join(tmpdir(), "tecmon-setup-clips-"));
  await applySetupChoices(empty, { videoTools: false });
});
