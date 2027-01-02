/**
 * Prüfung am PC: Nimmt CS2 eine Demo genauso gut auf, wenn das Fenster nicht zu sehen ist?
 *
 *   node scripts/check-background-capture.mjs --companion=<Programmordner> --job=<auftrag.json> --demo=<demo.dem> --out=<neuer Ordner>
 *        [--modes=normal,normal2,behind,offscreen,minimized,schalter] [--scenes=3]
 *        [--code=<Ordner mit den .mjs des Companions>]   (Standard: Programmordner; für einen noch nicht installierten Stand)
 *
 * Nimmt dieselben Szenen je Fensterlage einmal mit dem installierten Recorder auf und vergleicht Bildzahl, Standbilder, schwarze
 * Bilder, Ton und SSIM. `normal` gegen `normal2` zeigt, wie stark zwei gewöhnliche Aufnahmen voneinander abweichen.
 * `schalter` nimmt mit hidden-capture.mjs auf, also genau so wie der Schalter im Companion; gemessen wird nur.
 * `unverdecktS` zählt nur, wenn kein anderes Fenster darüber lag; `weg` zeigt Zeit (ms) und Lage bei jeder Änderung.
 * Startet nie, wenn CS2 schon läuft, und beendet keine Prozesse. Bewegt wird nur das Fenster von CS2, das dieser Lauf gestartet hat.
 */
import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { spawn, execFile } from "node:child_process";
import { pathToFileURL } from "node:url";

const args = Object.fromEntries(process.argv.slice(2).map((a) => /^--([a-z]+)=(.*)$/s.exec(a)?.slice(1) || [a, ""]));
const MODES = ["normal", "normal2", "behind", "offscreen", "minimized", "schalter"];
const modes = (args.modes || MODES.join(",")).split(",");
if (!args.companion || !args.job || !args.demo || !args.out || modes.some((m) => !MODES.includes(m))) throw new Error("Angaben fehlen, siehe Kopf der Datei.");
if (existsSync(args.out)) throw new Error("Der Ausgabeordner besteht schon. Bitte einen neuen nennen.");

const load = (name) => import(pathToFileURL(path.join(args.code || args.companion, name)).href);
const { recordInternal, tasklist, portBlock } = await load("internal-recorder.mjs");
const { recordingConfig, validateJob } = await load("job.mjs");
const { readInstallation } = await load("managed-installation.mjs");
const { powershellArgs } = await load("powershell.mjs");
const { hideCs2 } = modes.includes("schalter") ? await load("hidden-capture.mjs") : {};

/** Hält das Fenster in der gewünschten Lage, gibt den Vordergrund zurück und misst nebenbei, wie flüssig der Desktop bleibt. */
const WATCH = String.raw`
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Diagnostics; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public static class W {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L,T,Rt,B; }
  delegate bool E(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(E e, IntPtr p);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern bool GetClipCursor(out R r);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] struct P2 { public int X,Y; }
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(P2 p);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("kernel32.dll")] static extern bool GetSystemTimes(out long i, out long k, out long u);
  [DllImport("dwmapi.dll")] static extern int DwmFlush();
  static IntPtr Find(uint pid) {
    IntPtr hit = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr p) { uint q; GetWindowThreadProcessId(h, out q); R r;
      if (q == pid && IsWindowVisible(h) && (IsIconic(h) || (GetWindowRect(h, out r) && r.Rt - r.L > 300))) { hit = h; return false; } return true; }, IntPtr.Zero);
    return hit;
  }
  static void Back(IntPtr to, IntPtr from) {
    if (to == IntPtr.Zero || !IsWindow(to)) return;
    uint x; uint t = GetWindowThreadProcessId(from, out x); uint me = GetCurrentThreadId();
    bool on = t != 0 && t != me && AttachThreadInput(me, t, true);
    SetForegroundWindow(to);
    if (on) AttachThreadInput(me, t, false);
  }
  static double P(List<double> v, double p) { return v.Count == 0 ? -1 : v[(int)Math.Min(v.Count - 1, Math.Floor(v.Count * p))]; }
  public static string Run(string mode, int waitSeconds) {
    SetProcessDPIAware();
    IntPtr front = GetForegroundWindow();
    Process game = null; DateTime end = DateTime.UtcNow.AddSeconds(waitSeconds);
    while (game == null) { Process[] all = Process.GetProcessesByName("cs2"); if (all.Length > 0) game = all[0]; else { if (DateTime.UtcNow > end) return "{\"error\":\"CS2 kam nicht\"}"; Thread.Sleep(50); } }
    List<double> gaps = new List<double>(); bool run = true;
    Thread dwm = new Thread(delegate() { Stopwatch s = Stopwatch.StartNew(); double last = 0; while (run) { if (DwmFlush() != 0) { Thread.Sleep(50); last = s.Elapsed.TotalMilliseconds; continue; } double n = s.Elapsed.TotalMilliseconds; if (last > 0) gaps.Add(n - last); last = n; } });
    dwm.IsBackground = true; dwm.Start();
    int ticks = 0, seen = 0, infront = 0, steals = 0, clipped = 0, placed = 0, iconic = 0, shown = 0, open = 0; bool was = false; string path = "", before = ""; R rect = new R();
    long i0, k0, u0; GetSystemTimes(out i0, out k0, out u0);
    Stopwatch all2 = Stopwatch.StartNew();
    while (!game.HasExited) {
      ticks++; IntPtr h = Find((uint)game.Id);
      if (h != IntPtr.Zero) {
        seen++; IntPtr f = GetForegroundWindow(); bool now = f == h; if (now) infront++; if (now && !was) steals++; was = now;
        R c; if (GetClipCursor(out c) && (c.Rt - c.L < GetSystemMetrics(78) || c.B - c.T < GetSystemMetrics(79)) && now) clipped++;
        if (IsIconic(h)) iconic++; GetWindowRect(h, out rect);
        int outside = GetSystemMetrics(76) + GetSystemMetrics(78) + 200; if (rect.L < outside - 200) shown++;
        // Wirklich zu sehen: Liegt an einem von fünf Punkten des Fensters kein anderes darüber?
        int w = rect.Rt - rect.L, t = rect.B - rect.T; bool top = false;
        foreach (int[] q in new int[][] { new int[] {2,2}, new int[] {1,1}, new int[] {3,1}, new int[] {1,3}, new int[] {3,3} }) { P2 at; at.X = rect.L + w * q[0] / 4; at.Y = rect.T + t * q[1] / 4; if (WindowFromPoint(at) == h) top = true; }
        if (top && rect.L < outside - 200) open++;
        string spot = rect.L + "," + rect.T + "," + w + "," + t + (now ? ",vorn" : "") + (IsHungAppWindow(h) ? ",haengt" : "");
        if (spot != before && path.Length < 3000) { path += (path == "" ? "" : ";") + all2.ElapsedMilliseconds + ":" + spot; before = spot; }
        if (mode == "behind" && now) { SetWindowPos(h, new IntPtr(1), 0, 0, 0, 0, 0x4000 | 0x10 | 1 | 2); placed++; }
        if (mode == "offscreen" && (rect.L < outside - 50 || now)) { SetWindowPos(h, new IntPtr(1), outside, 0, 0, 0, 0x4000 | 0x10 | 1); placed++; }
        if (mode == "minimized" && !IsIconic(h)) { ShowWindowAsync(h, 7); placed++; }
        if (!mode.StartsWith("normal") && mode != "schalter" && now) Back(front, h);
      }
      Thread.Sleep(50);
    }
    long i1, k1, u1; GetSystemTimes(out i1, out k1, out u1); run = false; dwm.Join(500);
    double step = all2.Elapsed.TotalSeconds / Math.Max(1, ticks);
    double total = (k1 - k0) + (u1 - u0); gaps.Sort(); int slow = 0; foreach (double g in gaps) if (g > 50) slow++;
    System.Globalization.CultureInfo inv = System.Globalization.CultureInfo.InvariantCulture;
    return string.Format(inv, "{{\"weg\":\"{19}\",\"unverdecktS\":{18:F2},\"aufBildschirmS\":{17:F2},\"sichtbarS\":{0:F1},\"vorneS\":{1:F1},\"nachVorn\":{2},\"mausGefangenS\":{3:F1},\"minimiertS\":{4:F1},\"gesetzt\":{5},\"fenster\":[{6},{7},{8},{9}],\"cpu\":{10:F1},\"desktopMs\":{{\"p50\":{11:F1},\"p95\":{12:F1},\"p99\":{13:F1},\"max\":{14:F0},\"ueber50\":{15},\"bilder\":{16}}}}}",
      seen * step, infront * step, steals, clipped * step, iconic * step, placed, rect.L, rect.T, rect.Rt, rect.B, 100.0 * (1 - (i1 - i0) / total), P(gaps, .5), P(gaps, .95), P(gaps, .99), P(gaps, 1), slow, gaps.Count, shown * step, open * step, path);
  }
}
'@
[W]::Run($env:TECMON_MODE, 180)
`;

const run = (exe, list, options = {}) =>
  new Promise((resolve, reject) => execFile(exe, list, { windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...options }, (error, stdout, stderr) => (error ? reject(new Error(`${path.basename(exe)}: ${String(stderr).slice(-600)}`)) : resolve({ stdout, stderr }))));

const installation = await readInstallation(args.companion);
if (!installation) throw new Error("Keine Companion-Installation in diesem Ordner.");
const cs2Exe = args.cs2 || installation.cs2Exe || "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\bin\\win64\\cs2.exe";
const source = JSON.parse(await readFile(args.job, "utf8"));
// Nur gewöhnliche Szenen: Gegner-Sichten und Fahrten verlängern den Lauf, sagen über das Fenster aber nichts.
const job = validateJob({ ...source, sequences: source.sequences.slice(0, Number(args.scenes) || 3).map(({ enemies, cinema, cuts, ...s }) => s) });
await mkdir(args.out, { recursive: true });

const report = { modes: {}, compare: {} };
const files = {};
const save = () => writeFile(path.join(args.out, "ergebnis.json"), JSON.stringify(report, null, 2));

for (const mode of modes) {
  if (await tasklist("cs2.exe")) throw new Error("CS2 läuft. Der Lauf endet hier, ohne etwas zu beenden.");
  const block = await portBlock(29000);
  if (block) console.log("Port 29000:", JSON.stringify(block));
  const folder = path.join(args.out, mode);
  await mkdir(folder);
  const recording = recordingConfig(job, args.demo, folder, "1080p60");
  recording.concatenateSequences = false;
  recording.ffmpegSettings.customExecutableLocation = installation.ffmpegExe;
  const watcher = run("powershell.exe", powershellArgs(WATCH), { env: { ...process.env, TECMON_MODE: mode } }).then((r) => JSON.parse(r.stdout.trim()), (error) => ({ error: error.message }));
  const gpu = [];
  const smi = spawn("nvidia-smi", ["--query-gpu=utilization.gpu,memory.used", "--format=csv,noheader,nounits", "-l", "1"], { windowsHide: true });
  smi.on("error", () => {});
  smi.stdout?.on("data", (b) => { for (const m of String(b).matchAll(/(\d+), (\d+)/g)) gpu.push([+m[1], +m[2]]); });
  const launch = (exe, list, env) => {
    // Ohne Vordergrund bremst CS2 sich selbst und schaltet den Ton ab; beides sind normale CS2-Einstellungen.
    const extra = mode.startsWith("normal") || mode === "schalter" ? "" : " +engine_no_focus_sleep 0 +snd_mute_losefocus 0";
    return spawn(exe, list.map((v) => (v.startsWith("-insecure") ? v + extra : v)), { shell: false, windowsHide: true, env });
  };
  const log = [];
  const started = Date.now();
  let error = "";
  try {
    files[mode] = await recordInternal({ recording, job, demo: args.demo, installation, cs2Exe, cacheDir: path.join(args.out, "cache"), log: (m) => { log.push(m); console.log(`[${mode}] ${m}`); }, system: { launch }, ...(mode === "schalter" ? { hide: hideCs2 } : {}) });
  } catch (e) { error = e.message; }
  const seconds = (Date.now() - started) / 1000;
  smi.kill();
  // Ohne CS2 endet der Beobachter erst nach seiner Wartezeit.
  const window = await watcher;
  const mean = (i) => (gpu.length ? Math.round(gpu.reduce((a, g) => a + g[i], 0) / gpu.length) : null);
  report.modes[mode] = { seconds: Math.round(seconds), error, window, gpu: mean(0), vramMb: gpu.length ? Math.max(...gpu.map((g) => g[1])) : null, log };
  await save();
  console.log(`[${mode}] ${Math.round(seconds)} s ${error}`);
}

const ffmpeg = installation.ffmpegExe;
const ffprobe = path.join(path.dirname(ffmpeg), "ffprobe.exe");
const frames = async (file) => Number((await run(ffprobe, ["-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", file])).stdout.trim().replace(",", ""));
const faults = async (file) => {
  const { stderr } = await run(ffmpeg, ["-hide_banner", "-i", file, "-vf", "blackdetect=d=0.05:pix_th=0.06,freezedetect=n=0.0003:d=0.1", "-af", "volumedetect", "-f", "null", "-"]);
  return {
    schwarz: [...stderr.matchAll(/black_duration:([\d.]+)/g)].map((m) => +m[1]),
    steht: [...stderr.matchAll(/freeze_duration: ([\d.]+)/g)].map((m) => +m[1]),
    lautDb: Number(/mean_volume: (-?[\d.]+|-inf)/.exec(stderr)?.[1]),
  };
};
/** Bildähnlichkeit ab Bild `30 + offset`; CS2 verliert am Anfang jeder Aufnahme ein paar Bilder, darum wird der Versatz gesucht. */
const ssim = async (a, b, offset, count) => {
  const cut = (i, from) => `[${i}:v]trim=start_frame=${from}:end_frame=${from + count},setpts=N/60/TB,scale=1280:-2[v${i}]`;
  const { stderr } = await run(ffmpeg, ["-hide_banner", "-i", a, "-i", b, "-filter_complex", `${cut(0, 30)};${cut(1, 30 + offset)};[v0][v1]ssim`, "-f", "null", "-"]);
  return Number(/All:([\d.]+)/.exec(stderr)?.[1] ?? NaN);
};
const reference = files.normal;
for (const [mode, list] of Object.entries(files)) {
  report.compare[mode] = [];
  for (const [i, file] of list.entries()) {
    const entry = { szene: i + 1, bilder: await frames(file), soll: Math.round(((job.sequences[i].endTick - job.sequences[i].startTick) / job.tickRate) * 60), ...(await faults(file)) };
    if (reference && mode !== "normal") {
      let best = [NaN, 0];
      for (let o = -8; o <= 8; o++) { const v = await ssim(reference[i], file, o, 45); if (!(v <= best[0])) best = [v, o]; }
      const count = Math.min(await frames(reference[i]), entry.bilder) - 45;
      Object.assign(entry, { versatz: best[1], ssim: await ssim(reference[i], file, best[1], count) });
    }
    await run(ffmpeg, ["-y", "-v", "error", "-ss", String(entry.bilder / 120), "-i", file, "-frames:v", "1", "-q:v", "2", path.join(args.out, `bild-${i + 1}-${mode}.jpg`)]);
    report.compare[mode].push(entry);
  }
  await save();
}
console.log(JSON.stringify({ modes: Object.fromEntries(Object.entries(report.modes).map(([m, { log, ...v }]) => [m, v])), compare: report.compare }, null, 1));
console.log("Dateien:", (await readdir(args.out)).join(", "));
