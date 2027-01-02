import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { HIDE_SCRIPT, HIDDEN_ARGS, createHiddenCapture, hiddenArgs, hideCs2 } from "../hidden-capture.mjs";
import { powershellArgs } from "../powershell.mjs";
import { jobProgress } from "../job-progress.mjs";
import { workState, HIDDEN } from "../work-status.mjs";

/** Nachgestelltes PowerShell: `say()` schreibt, `end()` beendet den Prozess. */
function fakeShell() {
  const calls = [];
  const run = (exe, args, options) => {
    const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), killed: false });
    child.kill = () => { child.killed = true; child.emit("close"); };
    child.say = (text) => child.stdout.emit("data", Buffer.from(text));
    child.end = () => child.emit("close");
    calls.push({ exe, args, options, child });
    return child;
  };
  return { run, calls };
}

test("Helfer: bereit, Bericht am Ende, nichts beendet", async () => {
  const { run, calls } = fakeShell();
  const helper = hideCs2({ run, platform: "win32" });
  const { exe, options, child } = calls[0];
  assert.equal(exe, "powershell.exe");
  assert.equal(options.windowsHide, true);
  assert.equal(options.stdio[0], "ignore");
  child.say("bereit 46");
  child.say("80\r\n");
  assert.equal(await helper.ready, true);
  assert.equal(helper.args(), ` -x 4680 -y 0${HIDDEN_ARGS}`, "CS2 öffnet sein Fenster gleich neben allen Bildschirmen.");
  child.say("ende 1 340 90\r\n");
  child.end();
  assert.deepEqual(await helper.finish(), { hidden: true, shown: false, seenMs: 340, frontMs: 90 });
  assert.equal(child.killed, false);
});

test("Helfer: PowerShell gesperrt, hängt oder fehlt: Aufnahme wartet nicht ewig", async () => {
  const blocked = fakeShell();
  const a = hideCs2({ run: blocked.run, platform: "win32" });
  blocked.calls[0].child.end();
  assert.equal(await a.ready, false);
  assert.equal(await a.finish(), null);

  const stuck = fakeShell();
  const b = hideCs2({ run: stuck.run, platform: "win32", readyMs: 5, reportMs: 5 });
  assert.equal(await b.ready, false);
  assert.equal(await b.finish(), null);
  assert.equal(stuck.calls[0].child.killed, true, "Nur der eigene Helfer wird beendet.");

  const missing = hideCs2({ run: () => { throw new Error("ENOENT"); }, platform: "win32" });
  assert.equal(await missing.ready, false);
  assert.equal(await missing.finish(), null);

  const linux = hideCs2({ run: () => assert.fail("kein Start außerhalb von Windows"), platform: "linux" });
  assert.equal(await linux.ready, false);
});

test("Schalter: anfangs aus, bleibt gespeichert, Ausschalten holt das Fenster zurück", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-hidden-"));
  const shell = fakeShell();
  const hide = () => hideCs2({ run: shell.run, platform: "win32", reportMs: 5, folder: dir });
  const capture = await createHiddenCapture({ dir, hide });
  assert.deepEqual(capture.state(), { enabled: false });
  assert.equal(capture.start(), null);
  assert.equal(shell.calls.length, 0);
  await assert.rejects(capture.set("ja"), /Ungültige/);
  await capture.set(true);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, "hidden-capture.json"), "utf8")), { enabled: true });
  assert.equal((await createHiddenCapture({ dir, hide })).state().enabled, true);

  const helper = capture.start();
  const flag = shell.calls[0].options.env.TECMON_SHOW;
  assert.equal(path.dirname(flag), dir);
  assert.equal(existsSync(flag), false);
  await capture.set(false);
  assert.equal(existsSync(flag), true, "Ausschalten während der Aufnahme zeigt das Fenster.");
  await helper.finish();
  assert.equal(existsSync(flag), false);
  await writeFile(path.join(dir, "hidden-capture.json"), "kaputt");
  assert.equal((await createHiddenCapture({ dir, hide })).state().enabled, false);
});

test("Skript: nur Fenster bewegen, keine Eingaben, kein Speicherzugriff, nichts beenden", () => {
  for (const word of ["SendInput", "keybd_event", "mouse_event", "PostMessage", "SendMessage", "WriteProcessMemory", "ReadProcessMemory", "OpenProcess", "CreateRemoteThread", "SetWindowsHookEx", "SetWindowLong", "Kill(", "Stop-Process", "CloseMainWindow", "ShowWindow"])
    assert.ok(!HIDE_SCRIPT.includes(word), word);
  assert.match(HIDE_SCRIPT, /#32770/, "Fehlerfenster von CS2 bleiben sichtbar.");
  assert.ok(!/\$"|\?\./.test(HIDE_SCRIPT), "Nur C# 5: Windows PowerShell 5.1 kann nicht mehr.");
  assert.ok(powershellArgs(HIDE_SCRIPT).join(" ").length < 28_000);
  assert.equal(HIDDEN_ARGS, " +engine_no_focus_sleep 0 +snd_mute_losefocus 0");
  for (const wrong of [undefined, 0, -5, 1.5, NaN, 1e9, "4680 +quit"]) assert.equal(hiddenArgs(wrong), HIDDEN_ARGS, String(wrong));
});

test("Anzeige: Webseite und Figur sagen, dass der PC frei ist", () => {
  const job = { id: "a", status: "recording", log: "CS2 über HLAE starten …\nCS2 nimmt versteckt auf …", job: { sequences: [{}] }, rawDir: "/roh", sceneCount: 3, hidden: true };
  const progress = jobProgress(job, { exists: (file) => file.includes("1-sequence") });
  assert.match(progress.detail, /versteckt/);
  assert.deepEqual([progress.current, progress.total], [1, 3]);
  assert.equal(workState(new Map([["a", job]])).text, HIDDEN);
  assert.match(workState(new Map([["a", { ...job, hidden: false }]])).text, /in Ruhe lassen/);
});
