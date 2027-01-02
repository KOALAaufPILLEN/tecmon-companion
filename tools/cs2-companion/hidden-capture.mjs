import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { powershellArgs } from "./powershell.mjs";

/**
 * CS2 beim Aufnehmen verstecken (Nutzerentscheid 02.01.2027, „Ja, als Schalter einbauen“, Schalter `enabled`, Standard aus).
 *
 * CS2 läuft ganz normal, nur sein Fenster liegt rechts neben allen Bildschirmen, und der Vordergrund geht an das Programm zurück,
 * das gerade benutzt wurde. Auf dem PC des Nutzers gemessen: gleich schnell und gleiche Bilder wie sichtbar; minimiert dauerte es fast
 * dreimal so lange, darum nie minimieren. Bewegt wird nur das Fenster: kein Zugriff auf den Speicher von CS2, kein Hook, keine
 * Eingaben, nichts wird beendet. Gilt nur für die Aufnahme einer Demo, nie für „Kamera im Spiel setzen“ oder ein Match.
 */

/** Ohne Vordergrund bremst CS2 sich sonst selbst und schaltet den Ton ab. Beides sind gewöhnliche CS2-Einstellungen. */
export const HIDDEN_ARGS = " +engine_no_focus_sleep 0 +snd_mute_losefocus 0";
/**
 * Das Fenster soll schon neben den Bildschirmen entstehen: Beim Laden reagiert CS2 einige Sekunden lang nicht und ließe sich so lange
 * auch nicht verschieben (gemessen: 7 s sichtbar). `-x`/`-y` sind gewöhnliche Startoptionen, der Ort kommt als Zahl vom Helfer.
 */
export const hiddenArgs = (x) => (Number.isSafeInteger(x) && x > 0 && x < 100_000 ? ` -x ${x} -y 0` : "") + HIDDEN_ARGS;

/** So lange darf der Helfer zum Starten brauchen; danach läuft die Aufnahme sichtbar weiter. */
const READY_MS = 20_000;
/** So lange wartet der Abschluss nach dem Ende von CS2 auf den Bericht des Helfers. */
const REPORT_MS = 3_000;

/**
 * Fehlerfenster von CS2 (Klasse #32770) bleiben, wo sie sind: Man muss sie sehen und wegklicken können. Liegt die Datei aus
 * TECMON_SHOW da, holt der Helfer das Fenster zurück auf den Hauptbildschirm und lässt es dann in Ruhe.
 */
export const HIDE_SCRIPT = String.raw`
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System; using System.Diagnostics; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public static class TecMonHide {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L,T,Rt,B; }
  delegate bool E(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(E e, IntPtr p);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  static IntPtr Find(uint pid) {
    IntPtr hit = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      uint q; GetWindowThreadProcessId(h, out q); if (q != pid) return true;
      StringBuilder s = new StringBuilder(64); GetClassName(h, s, 64); string name = s.ToString(); R r;
      if (name == "#32770" || !(IsWindowVisible(h) || name == "SDL_app") || !GetWindowRect(h, out r) || r.Rt - r.L <= 300) return true;
      hit = h; return false; }, IntPtr.Zero);
    return hit;
  }
  static void Back(IntPtr to, IntPtr from) {
    if (to == IntPtr.Zero || !IsWindow(to)) to = GetShellWindow();
    uint x; uint t = GetWindowThreadProcessId(from, out x), me = GetCurrentThreadId();
    bool on = t != 0 && t != me && AttachThreadInput(me, t, true);
    SetForegroundWindow(to);
    if (on) AttachThreadInput(me, t, false);
  }
  public static string Run(string show) {
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { SetProcessDPIAware(); }
    IntPtr front = GetForegroundWindow();
    Console.Out.WriteLine("bereit " + (GetSystemMetrics(76) + GetSystemMetrics(78) + 200)); Console.Out.Flush();
    Process game = null; DateTime end = DateTime.UtcNow.AddSeconds(180);
    while (game == null) {
      Process[] all = Process.GetProcessesByName("cs2"); if (all.Length > 0) { game = all[0]; break; }
      if (DateTime.UtcNow > end) return "ende 0 0 0";
      IntPtr f = GetForegroundWindow(); if (f != IntPtr.Zero) front = f; Thread.Sleep(20);
    }
    Stopwatch clock = Stopwatch.StartNew(); long last = 0, seen = 0, first = 0; int hidden = 0, calm = 0;
    while (!game.HasExited) {
      long now = clock.ElapsedMilliseconds, step = now - last; last = now;
      IntPtr h = Find((uint)game.Id), f = GetForegroundWindow(); bool mine = h != IntPtr.Zero && f == h;
      uint owner = 0; if (f != IntPtr.Zero) GetWindowThreadProcessId(f, out owner);
      if (f != IntPtr.Zero && owner != (uint)game.Id) front = f;
      if (File.Exists(show)) {
        if (h != IntPtr.Zero) SetWindowPos(h, IntPtr.Zero, 40, 40, 0, 0, 0x4000 | 0x40 | 1);
        return "gezeigt " + hidden + " " + seen + " " + first;
      }
      calm++;
      if (h != IntPtr.Zero) {
        R r; GetWindowRect(h, out r); int edge = GetSystemMetrics(76) + GetSystemMetrics(78);
        if (IsWindowVisible(h) && r.L < edge) seen += step;
        if (mine) first += step;
        if (r.L < edge || mine) { SetWindowPos(h, new IntPtr(1), edge + 200, GetSystemMetrics(77), 0, 0, 0x4000 | 0x10 | 1); hidden = 1; calm = 0; }
        if (mine) Back(front, h);
      }
      Thread.Sleep(calm > 200 ? 100 : 10);
    }
    return "ende " + hidden + " " + seen + " " + first;
  }
}
'@
[TecMonHide]::Run($env:TECMON_SHOW)
`;

const REPORT = /^(ende|gezeigt) ([01]) (\d{1,9}) (\d{1,9})\s*$/m;

/**
 * Startet den Helfer, bevor CS2 startet. `ready` wird true, sobald er bereit ist, sonst false (PowerShell gesperrt, kein Windows).
 * `args()` sind danach die Startoptionen für das versteckte CS2.
 * `finish()` gibt `{ hidden, seenMs, frontMs }` oder null zurück und beendet höchstens den eigenen Helfer.
 */
export function hideCs2({ run = spawn, platform = process.platform, readyMs = READY_MS, reportMs = REPORT_MS, folder = os.tmpdir() } = {}) {
  if (platform !== "win32") return { ready: Promise.resolve(false), finish: async () => null, show: async () => {}, args: () => "" };
  const flag = path.join(folder, `tecmon-zeigen-${randomUUID()}`);
  let child = null, text = "", place = 0, over = false, settle = () => {}, closed = () => {};
  const ready = new Promise((resolve) => (settle = resolve));
  const end = new Promise((resolve) => (closed = resolve));
  const gone = () => { over = true; settle(false); closed(); };
  try {
    child = run("powershell.exe", powershellArgs(HIDE_SCRIPT), { windowsHide: true, stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, TECMON_SHOW: flag } });
    child.once("error", gone);
    child.once("close", gone);
    child.stdout.on("data", (chunk) => {
      text = (text + chunk).slice(-4000);
      const at = /^bereit (-?\d{1,6})\s*$/m.exec(text);
      if (at) { place = Number(at[1]); settle(true); }
    });
  } catch { gone(); }
  const timer = setTimeout(() => settle(false), readyMs);
  ready.then(() => clearTimeout(timer));
  const within = (ms) => { let t; return Promise.race([end, new Promise((r) => (t = setTimeout(r, ms)))]).finally(() => clearTimeout(t)); };
  return {
    ready,
    args: () => hiddenArgs(place),
    /** Fenster wieder auf den Bildschirm holen, etwa wenn der Schalter während der Aufnahme ausgeht. */
    show: async () => { if (!over) await writeFile(flag, "").catch(() => {}); },
    finish: async () => {
      if (!over) await within(reportMs);
      if (!over) child.kill();
      await rm(flag, { force: true }).catch(() => {});
      const m = REPORT.exec(text);
      return m ? { hidden: m[2] === "1", shown: m[1] === "gezeigt", seenMs: Number(m[3]), frontMs: Number(m[4]) } : null;
    },
  };
}

/** Schalter in `hidden-capture.json` im Profil. Gelesen wird er bei jedem Start von CS2 neu. */
export async function createHiddenCapture({ dir, hide = hideCs2 }) {
  const file = path.join(dir, "hidden-capture.json");
  let enabled = false, current = null;
  try { enabled = JSON.parse(await readFile(file, "utf8"))?.enabled === true; } catch { /* noch nie gespeichert */ }
  return {
    state: () => ({ enabled }),
    async set(value) {
      if (typeof value !== "boolean") throw new Error("Ungültige Einstellung.");
      await mkdir(dir, { recursive: true });
      const temporary = `${file}.${randomUUID()}.tmp`;
      await writeFile(temporary, JSON.stringify({ enabled: value }));
      await rename(temporary, file);
      enabled = value;
      if (!value) await current?.show();
    },
    /** Helfer für genau einen CS2-Start, oder null bei ausgeschaltetem Schalter. */
    start() {
      if (!enabled) return null;
      const helper = hide();
      current = helper;
      return { ...helper, finish: async () => { if (current === helper) current = null; return helper.finish(); } };
    },
  };
}
