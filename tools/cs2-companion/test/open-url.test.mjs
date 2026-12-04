import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { openUrl } from "../server.mjs";

/* Nutzermeldung 04.12.2026: „Auswertung“ öffnete den Browser oft nicht. Der Browser muss
   sichtbar über ShellExecute starten (kein windowsHide/SW_HIDE) und Startfehler dürfen den
   Dienst nicht beenden. */
test("openUrl startet den Browser sichtbar und fällt bei Fehlern auf den Explorer zurück", () => {
  const calls = [];
  const fake = (fail) => (exe, args, options) => {
    calls.push({ exe, args, options });
    const child = new EventEmitter();
    child.unref = () => {};
    if (fail(exe)) queueMicrotask(() => child.emit("error", new Error("ENOENT")));
    return child;
  };
  const page = "https://tecmon.online/games/cs2/replay?companion-stats=1#replay-stats";
  assert.equal(openUrl(page, fake(() => false)), true);
  assert.deepEqual(calls[0].args, ["url.dll,FileProtocolHandler", page]);
  assert.equal(calls[0].exe, "rundll32.exe");
  assert.equal(calls[0].options.windowsHide, false);
  calls.length = 0;
  openUrl(page, fake((exe) => exe === "rundll32.exe"));
  return new Promise((resolve) => setImmediate(() => {
    assert.deepEqual(calls.map((c) => c.exe), ["rundll32.exe", "explorer.exe"]);
    assert.equal(calls[1].options.windowsHide, false);
    resolve();
  }));
});

test("processQuery meldet Abfragefehler statt „läuft nicht“", async () => {
  const { processQuery } = await import("../valve-download.mjs");
  await assert.rejects(processQuery("cs2.exe", (_cmd, _args, _opts, done) => done(new Error("tasklist fehlt"), "")));
  assert.equal(await processQuery("cs2.exe", (_cmd, _args, _opts, done) => done(null, '"cs2.exe","123"')), true);
  assert.equal(await processQuery("cs2.exe", (_cmd, _args, _opts, done) => done(null, "INFO: keine Aufgaben")), false);
});

test("openUrlChecked meldet, ob ein Startweg angelaufen ist", async () => {
  const { openUrlChecked } = await import("../server.mjs");
  const fake = (fail) => (exe) => {
    const child = new EventEmitter();
    child.unref = () => {};
    queueMicrotask(() => child.emit(fail(exe) ? "error" : "spawn", new Error("ENOENT")));
    return child;
  };
  const page = "https://tecmon.online/games/cs2/replay?companion-stats=1#replay-stats";
  assert.equal(await openUrlChecked(page, fake(() => false)), true);
  assert.equal(await openUrlChecked(page, fake((exe) => exe === "rundll32.exe")), true, "Rückfall Explorer");
  assert.equal(await openUrlChecked(page, fake(() => true)), false, "beide gescheitert");
  // Gilt der Auftrag nicht mehr (abgeschaltet, Paket entfernt), startet kein zweiter Versuch über Explorer.
  const started = [];
  const tracking = (exe) => { started.push(exe); return fake((name) => name === "rundll32.exe")(exe); };
  assert.equal(await openUrlChecked(page, tracking, () => false), false, "kein Rückfall nach Widerruf");
  assert.deepEqual(started, ["rundll32.exe"]);
});
