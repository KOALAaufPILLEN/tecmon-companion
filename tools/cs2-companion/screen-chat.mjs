import { readFile, writeFile, rename, mkdir, unlink } from "node:fs/promises";
import { spawn as nodeSpawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { powershellArgs } from "./powershell.mjs";

/**
 * Chat-Übersetzer für alle Spiele (Nutzerentscheid 12.12.2026, Capability-frei, nur lokal).
 *
 * Spiele ohne Chat-Datei (alles außer CS2) lesen wir wie ein Mensch: Der Nutzer markiert einmal den Chatbereich
 * eines Spiels. Solange der Übersetzer an ist und genau dieses Spiel vorn liegt, fotografiert ein lokaler
 * PowerShell-Helfer nur dieses Rechteck (GDI-Kopie, kein Zugriff auf den Spielprozess) und liest es mit der
 * Texterkennung von Windows (Windows.Media.Ocr). Die Bilder liegen nur im Arbeitsspeicher und werden nie
 * gespeichert; neue Zeilen gehen an den vorhandenen lokalen Übersetzer (Bergamot). Kein Hook, keine Injektion,
 * keine Eingaben ans Spiel. Antworten nur über die Zwischenablage.
 */

export const SCREEN_CHAT_NOTICE_VERSION = 1;
export const SCREEN_CHAT_NOTICE = [
  "TecMon liest nur den Chatbereich, den du markierst, und nur solange das Spiel vorn liegt und der Übersetzer an ist.",
  "Die Bilder bleiben im Arbeitsspeicher und werden nie gespeichert oder verschickt. Übersetzt wird offline auf deinem PC.",
  "Gelesen wird per Texterkennung: Namen und einzelne Buchstaben können falsch sein.",
  "TecMon greift nicht ins Spiel ein und drückt keine Tasten. Antworten landen nur in der Zwischenablage.",
  "Manche Anti-Cheat-Systeme oder Turniere verbieten Overlays oder Bildschirmauswertung. Nutzung auf eigenes Risiko, keine Haftung.",
];
export const SCREEN_CHAT_HOTKEY = "Strg+Alt+C";
const SEEN_LINES = 12;
export const MAX_PROFILES = 16;
export const INTERVAL_RANGE = [500, 3000];
const REGION_MAX = 10000;
const NAME_MAX = 32;
const TEXT_MAX = 400;
const LABEL_MAX = 40;
const SEEN_MS = 15 * 60 * 1000;
const SEEN_MAX = 400;
const RESTART_MS = 5000;

/** Prozessname wie in Windows ohne „.exe“: nur Buchstaben, Ziffern, Punkt, Minus, Unterstrich, Leerzeichen. */
export function cleanApp(value) {
  const app = String(value || "").trim().toLowerCase().replace(/\.exe$/, "");
  if (!/^[a-z0-9 ._-]{1,64}$/.test(app)) return "";
  return app;
}
const cleanLabel = (value, fallback) => String(value || "").replace(/[\x00-\x1f"\\<>]/g, "").trim().slice(0, LABEL_MAX) || fallback;
/** OCR-Sprache als BCP-47-Kennung, etwa „de-DE“, „ru“, „ja“. Leer = Sprachen des Windows-Profils. */
export const cleanOcrLang = (value) => (/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/.test(String(value || "")) ? String(value) : "");

/** Bereich als Anteile des Bildschirms in Zehntausendsteln, damit Windows-Skalierung keine Rolle spielt. */
export function cleanRegion(r) {
  const n = (v) => Math.round(Number(v));
  if (!r || typeof r !== "object") return null;
  const x = n(r.x), y = n(r.y), w = n(r.w), h = n(r.h);
  if (![x, y, w, h].every(Number.isFinite)) return null;
  if (x < 0 || y < 0 || w < 200 || h < 150 || x + w > REGION_MAX || y + h > REGION_MAX) return null;
  return { x, y, w, h };
}

export function cleanProfile(p) {
  const app = cleanApp(p?.app);
  const region = cleanRegion(p?.region);
  if (!app || !region) return null;
  return { app, label: cleanLabel(p?.label, app), region, ocrLang: cleanOcrLang(p?.ocrLang), on: p?.on !== false };
}

/* ---------- Zeilen aus der Texterkennung ---------- */

const TEAM_WORDS = new Set(["team", "équipe", "equipe", "squad", "party", "gruppe", "group", "trupp", "команда", "takım", "takim", "equipo", "drużyna", "druzyna", "clan", "guild", "gilde"]);
const ALL_WORDS = new Set(["all", "alle", "global", "allgemein", "general", "match", "tous", "todos", "все", "herkes", "world", "welt"]);
const NOISE = /^[^\p{L}\p{N}]*$/u;

/**
 * Eine gelesene Zeile zu `{ channel, name, text }`. Viele Spiele schreiben „[Team] Name: Text“ oder „Name: Text“;
 * ohne Doppelpunkt ist es die Fortsetzung der Zeile davor (Umbruch) oder ein Satz ohne Namen.
 */
export function parseScreenLine(raw) {
  const line = String(raw || "").replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim();
  if (!line || NOISE.test(line) || line.length > 600) return null;
  let rest = line, channel = "";
  let tag = rest.match(/^[[(<{]\s*([^\])>}]{1,14})\s*[\])>}]\s*(.*)$/u);
  // Texterkennung liest die schließende Klammer oft als l, I, 1 oder | („[Teaml Falke: …“): nur nach bekannten Kanalwörtern.
  const misread = !tag && rest.match(/^[[(<{]\s*(\p{L}{2,13})[lI1|]\s+(.*)$/u);
  if (misread && (TEAM_WORDS.has(misread[1].toLowerCase()) || ALL_WORDS.has(misread[1].toLowerCase()))) tag = misread;
  if (tag) {
    const word = tag[1].toLowerCase();
    if (TEAM_WORDS.has(word)) channel = "team";
    else if (ALL_WORDS.has(word)) channel = "all";
    rest = tag[2];
  }
  // Uhrzeit vor dem Namen („12:04 Name: …“) gehört nicht zum Namen.
  rest = rest.replace(/^\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s+/, "");
  const split = rest.match(/^([^:：]{1,40}?)\s*[:：]\s+(.+)$/u) || rest.match(/^([^:：\s][^:：]{0,39}?)[:：](\S.*)$/u);
  if (split && !/^https?$/i.test(split[1])) {
    const name = split[1].trim().slice(0, NAME_MAX), text = split[2].trim().slice(0, TEXT_MAX);
    if (name && text && !NOISE.test(text)) return { channel, name, text, named: true };
  }
  if (!rest || NOISE.test(rest)) return null;
  return { channel, name: "", text: rest.slice(0, TEXT_MAX), named: false };
}

/** OCR-Zeilen (von oben nach unten) zu Chatnachrichten; Umbrüche werden an die Nachricht davor gehängt. */
export function screenMessages(lines) {
  const out = [];
  for (const raw of lines) {
    const parsed = parseScreenLine(raw);
    if (!parsed) continue;
    const last = out.at(-1);
    if (!parsed.named && last && !parsed.channel) { last.text = `${last.text} ${parsed.text}`.slice(0, TEXT_MAX); continue; }
    out.push({ channel: parsed.channel, name: parsed.name, text: parsed.text });
  }
  return out.filter((m) => m.text.replace(/[^\p{L}\p{N}]/gu, "").length >= 2);
}

/** Schlüssel gegen OCR-Schwankungen: klein, ohne Satzzeichen, typische Verwechslungen zusammengelegt. */
export function lineKey(m) {
  return `${m.name}:${m.text}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[|!1lí]/g, "i")
    .replace(/0/g, "o")
    .replace(/5/g, "s")
    .replace(/rn/g, "m")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function similar(a, b) {
  if (a === b) return true;
  const longer = Math.max(a.length, b.length);
  if (!longer || Math.abs(a.length - b.length) > longer * 0.2) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= Math.max(1, Math.floor(longer * 0.12));
}

/**
 * Merkt sich, was schon im Chat stand. Eine Zeile gilt erst als neu, wenn sie in zwei Fotos hintereinander
 * steht (Einblend-Animationen, halbe Buchstaben) und in den letzten SEEN_MS nicht schon so ähnlich da war.
 */
export function createLineTracker({ now = Date.now } = {}) {
  // Ähnlich (ein verlesener Buchstabe) zählt nur gegen eine Zeile, die im letzten Foto noch stand; ältere Zeilen
  // nur bei genau gleichem Text. Sonst ginge eine neue Nachricht verloren, die sich von einer alten kaum unterscheidet.
  let seen = [], previous = new Set(), frame = 0;
  return {
    take(messages) {
      const t = now();
      frame += 1;
      seen = seen.filter((s) => t - s.time <= SEEN_MS).slice(-SEEN_MAX);
      const current = new Set(), fresh = [];
      for (const m of messages) {
        const key = lineKey(m);
        if (key.length < 2) continue;
        current.add(key);
        const known = seen.find((s) => s.key === key) || seen.find((s) => s.frame >= frame - 1 && similar(s.key, key));
        if (known) { known.time = t; known.frame = frame; continue; }
        if (![...previous].some((p) => similar(p, key))) continue;
        seen.push({ key, time: t, frame });
        fresh.push(m);
      }
      previous = current;
      return fresh;
    },
    /** Programmwechsel: Folge der Fotos neu beginnen, bekannte Zeilen behalten. */
    restart() { previous = new Set(); frame += 1; },
    clear() { seen = []; previous = new Set(); },
  };
}

/* ---------- Lokaler Helfer: Bereich fotografieren und lesen ---------- */

/**
 * Läuft dauerhaft in Windows PowerShell 5.1 (ohne Skriptdatei, siehe powershell.mjs). Werte kommen nur über
 * TECMON_SCREEN_CHAT (JSON: Profile, Intervall, Eltern-PID). Ausgabe: eine JSON-Zeile je Foto mit neuem Inhalt
 * oder Wechsel des Vordergrundprogramms. Kein Bild verlässt den Prozess, nichts wird auf die Platte geschrieben.
 */
export const OCR_WORKER = String.raw`$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$cfg = ConvertFrom-Json $env:TECMON_SCREEN_CHAT
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class TecMonScreenChat {
  public delegate bool EnumProc(IntPtr window, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc proc, IntPtr data);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect rect);
  /* Eigene Übersetzungsfenster (Chat-Overlay und Chat-Fenster heißen „TecMon Chat“): nur Titel und Lage, kein Inhalt. */
  public static Rect[] OwnOverlays() {
    var list = new List<Rect>();
    EnumWindows(delegate(IntPtr w, IntPtr d) {
      if (!IsWindowVisible(w)) return true;
      var text = new StringBuilder(16);
      GetWindowText(w, text, 16);
      Rect r;
      if (text.ToString() == "TecMon Chat" && GetWindowRect(w, out r)) list.Add(r);
      return true;
    }, IntPtr.Zero);
    return list.ToArray();
  }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct MonitorInfo { public int Size; public Rect Monitor; public Rect Work; public uint Flags; }
}
'@
[void][TecMonScreenChat]::SetProcessDPIAware()
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + "`" + String.raw`1' })[0]
function Wait-Op($op, [Type]$type) { $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $task.Wait() | Out-Null; $task.Result }
$langs = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { $_.LanguageTag })
[Console]::Out.WriteLine((ConvertTo-Json -Compress @{ ready = $true; langs = $langs }))
$engines = @{}
function Get-Engine([string]$tag) {
  if ($engines.ContainsKey($tag)) { return $engines[$tag] }
  $engine = $null
  if ($tag) { try { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($tag)) } catch { $engine = $null } }
  if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  $engines[$tag] = $engine
  return $engine
}
$md5 = [System.Security.Cryptography.MD5]::Create()
$lastHash = ''; $lastApp = '?'; $repeat = ''
while ($true) {
  if (-not (Get-Process -Id ([int]$cfg.parent) -ErrorAction SilentlyContinue)) { exit 0 }
  Start-Sleep -Milliseconds ([int]$cfg.interval)
  $window = [TecMonScreenChat]::GetForegroundWindow()
  $procId = [uint32]0
  [void][TecMonScreenChat]::GetWindowThreadProcessId($window, [ref]$procId)
  $app = ''
  if ($procId -ne 0) { try { $app = (Get-Process -Id $procId -ErrorAction Stop).ProcessName.ToLowerInvariant() } catch { $app = '' } }
  $profile = $null
  foreach ($p in $cfg.profiles) { if ($p.app -eq $app) { $profile = $p } }
  if (-not $profile) {
    if ($app -ne $lastApp) { $lastApp = $app; $lastHash = ''; $repeat = ''; [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ front = $app; active = $false })) }
    continue
  }
  $lastApp = $app
  $info = New-Object TecMonScreenChat+MonitorInfo
  $info.Size = [System.Runtime.InteropServices.Marshal]::SizeOf($info)
  if (-not [TecMonScreenChat]::GetMonitorInfo([TecMonScreenChat]::MonitorFromWindow($window, 2), [ref]$info)) { continue }
  $mw = $info.Monitor.Right - $info.Monitor.Left; $mh = $info.Monitor.Bottom - $info.Monitor.Top
  $x = $info.Monitor.Left + [int]($mw * $profile.region.x / 10000); $y = $info.Monitor.Top + [int]($mh * $profile.region.y / 10000)
  $w = [Math]::Max(8, [int]($mw * $profile.region.w / 10000)); $h = [Math]::Max(8, [int]($mh * $profile.region.h / 10000))
  $shot = New-Object System.Drawing.Bitmap $w, $h
  $memory = New-Object System.IO.MemoryStream
  try {
    $g = [System.Drawing.Graphics]::FromImage($shot)
    try {
      $g.CopyFromScreen($x, $y, 0, 0, $shot.Size)
      # Eigene Übersetzungen nie mitlesen (Nutzer-PC 13.12.2026): Flächen von Chat-Overlay und Chat-Fenster im Bild schwärzen.
      foreach ($o in [TecMonScreenChat]::OwnOverlays()) {
        $ox = [Math]::Max($o.Left, $x) - $x; $oy = [Math]::Max($o.Top, $y) - $y
        $ow = [Math]::Min($o.Right, $x + $w) - $x - $ox; $oh = [Math]::Min($o.Bottom, $y + $h) - $y - $oy
        if ($ow -gt 0 -and $oh -gt 0) { $g.FillRectangle([System.Drawing.Brushes]::Black, $ox, $oy, $ow, $oh) }
      }
    } finally { $g.Dispose() }
    $shot.Save($memory, [System.Drawing.Imaging.ImageFormat]::Bmp)
    $hash = [BitConverter]::ToString($md5.ComputeHash($memory.ToArray()))
    # Der Tracker braucht zwei Lesungen; bei ruhigem Bild das letzte Ergebnis einmal wiederholen.
    if ($hash -eq $lastHash) { if ($repeat) { [Console]::Out.WriteLine($repeat); $repeat = '' }; continue }
    # Kleine Chatschrift liest die Windows-Texterkennung doppelt so groß deutlich besser.
    $scale = if ($h -lt 700) { 2 } else { 1 }
    $source = $shot
    if ($scale -gt 1) {
      $source = New-Object System.Drawing.Bitmap ($w * $scale), ($h * $scale)
      $g = [System.Drawing.Graphics]::FromImage($source)
      try { $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic; $g.DrawImage($shot, 0, 0, $w * $scale, $h * $scale) } finally { $g.Dispose() }
    }
    $png = New-Object System.IO.MemoryStream
    try {
      $source.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
      $png.Position = 0
      $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($png)
      $decoder = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
      $bitmap = Wait-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
      $engine = Get-Engine ([string]$profile.ocrLang)
      if (-not $engine) { [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'no-ocr' })); continue }
      $result = Wait-Op ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
      $lines = @(foreach ($line in $result.Lines) { $line.Text })
      $repeat = (ConvertTo-Json -Compress -Depth 3 @{ front = $app; active = $true; lines = $lines })
      [Console]::Out.WriteLine($repeat)
      $lastHash = $hash # erst nach gelungener Texterkennung: ein Fehler wird beim nächsten Foto erneut versucht
      $bitmap.Dispose()
    } finally { $png.Dispose(); if ($source -ne $shot) { $source.Dispose() } }
  } catch {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ error = 'capture'; detail = $_.Exception.Message }))
  } finally { $memory.Dispose(); $shot.Dispose() }
}
`;

export function parseWorkerLine(text) {
  const line = String(text || "").trim();
  if (!line.startsWith("{")) return null;
  try {
    const data = JSON.parse(line);
    const lines = Array.isArray(data.lines) ? data.lines : typeof data.lines === "string" ? [data.lines] : [];
    return {
      ready: data.ready === true,
      langs: Array.isArray(data.langs) ? data.langs.filter((l) => cleanOcrLang(l)).slice(0, 40) : typeof data.langs === "string" && cleanOcrLang(data.langs) ? [data.langs] : null,
      front: typeof data.front === "string" ? cleanApp(data.front) : null,
      active: data.active === true,
      lines: lines.map((l) => String(l)).slice(0, 60),
      error: typeof data.error === "string" ? data.error.slice(0, 40) : "",
      detail: typeof data.detail === "string" ? data.detail.replace(/[\x00-\x1f]/g, " ").slice(0, 160) : "",
    };
  } catch {
    return null;
  }
}

async function writeAtomic(file, text) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, text, { mode: 0o600 });
  await rename(temporary, file);
}

/**
 * @param {object} o
 * @param {string} o.dir Profilordner (screen-chat.json).
 * @param {(chat: object) => void} o.onChat Neue Chatnachricht an den Übersetzer.
 * @param {() => boolean} [o.busy] Während Aufnahmen nichts lesen.
 */
export async function createScreenChat({
  dir,
  onChat = () => {},
  busy = () => false,
  powershell = process.env.SystemRoot ? path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe") : "",
  spawnProcess = nodeSpawn,
  now = Date.now,
  platform = process.platform,
} = {}) {
  const file = path.join(dir, "screen-chat.json");
  let settings = { enabled: false, accepted: 0, interval: 1000, profiles: [] };
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    settings = {
      enabled: saved?.enabled === true,
      accepted: Number.isInteger(saved?.accepted) ? saved.accepted : 0,
      interval: Math.min(INTERVAL_RANGE[1], Math.max(INTERVAL_RANGE[0], Math.round(Number(saved?.interval) || 1000))),
      profiles: (Array.isArray(saved?.profiles) ? saved.profiles : []).map(cleanProfile).filter(Boolean).slice(0, MAX_PROFILES),
    };
  } catch { /* noch nichts gespeichert */ }
  // Neue Hinweisversion: erst nach erneuter Bestätigung wieder lesen.
  if (settings.accepted !== SCREEN_CHAT_NOTICE_VERSION) settings.enabled = false;

  /** Je Spiel eigene Liste schon gesehener Zeilen: ein Wechsel ins Menü und zurück meldet alte Zeilen nicht neu. */
  const trackers = new Map();
  const trackerFor = (app) => {
    if (!trackers.has(app)) trackers.set(app, createLineTracker({ now }));
    return trackers.get(app);
  };
  let child = null, front = "", active = false, langs = [], error = "", restartAt = 0, pickRequest = 0, paused = false;
  /** Zuletzt erkannter Text (nur Arbeitsspeicher), damit man auf der Seite sieht, ob der Bereich passt. */
  let seen = null;
  const available = () => platform === "win32" && Boolean(powershell);
  const live = () => settings.profiles.filter((p) => p.on);
  // Während Aufnahmen (busy) läuft der Helfer gar nicht, nicht nur seine Ausgabe wird verworfen.
  const wanted = () => settings.enabled && live().length > 0 && available() && !paused && !busy();

  const persist = async () => {
    await mkdir(dir, { recursive: true });
    await writeAtomic(file, JSON.stringify(settings));
  };

  function handle(data) {
    if (!data) return;
    if (data.langs) langs = data.langs;
    if (data.ready) error = "";
    if (data.error) { error = data.error === "no-ocr" ? "no-ocr" : "capture"; return; }
    if (data.front !== null) { if (data.front !== front) { trackers.get(data.front)?.restart(); seen = null; } front = data.front; active = data.active; }
    if (!data.active || busy()) return;
    error = ""; // ein gelungenes Foto beendet eine alte Fehlermeldung
    seen = { app: front, time: now(), lines: (data.lines || []).slice(-SEEN_LINES).map((l) => l.slice(0, 200)) };
    const profile = settings.profiles.find((p) => p.app === front);
    for (const m of trackerFor(front).take(screenMessages(data.lines))) onChat({ ...m, game: profile?.label || front });
  }

  function stop() {
    const old = child;
    child = null; active = false; front = ""; seen = null;
    for (const t of trackers.values()) t.restart();
    if (old) try { old.kill(); } catch { /* schon weg */ }
  }

  function start() {
    if (child || !wanted() || now() < restartAt) return;
    const config = JSON.stringify({ parent: process.pid, interval: settings.interval, profiles: live().map(({ app, region, ocrLang }) => ({ app, region, ocrLang })) });
    const proc = spawnProcess(powershell, powershellArgs(OCR_WORKER), {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, TECMON_SCREEN_CHAT: config },
    });
    child = proc;
    let buffer = "", errors = "";
    proc.stdout?.setEncoding?.("utf8");
    proc.stdout?.on("data", (chunk) => {
      if (child !== proc) return; // alter Helfer nach Neustart: nichts mehr annehmen
      buffer += chunk;
      if (buffer.length > 1024 * 1024) buffer = "";
      let at;
      while (child === proc && (at = buffer.indexOf("\n")) >= 0) { const line = buffer.slice(0, at); buffer = buffer.slice(at + 1); handle(parseWorkerLine(line)); }
    });
    proc.stderr?.on("data", (d) => { errors = (errors + d).slice(-2000); });
    const ended = () => {
      if (child !== proc) return;
      child = null; active = false;
      if (wanted()) { error = errors.trim() ? "worker" : error || "worker"; restartAt = now() + RESTART_MS; }
    };
    proc.on("error", ended);
    proc.on("close", ended);
  }
  const restart = () => { stop(); restartAt = 0; start(); };
  const timer = setInterval(() => { if (wanted()) start(); else if (child) stop(); }, 500); // Aufnahme beginnt: Helfer spätestens nach 0,5 s beendet.
  timer.unref?.();
  start();

  const api = {
    state: () => ({
      enabled: settings.enabled,
      accepted: settings.accepted === SCREEN_CHAT_NOTICE_VERSION,
      available: available(),
      running: Boolean(child),
      reading: Boolean(child) && active,
      front,
      interval: settings.interval,
      intervalRange: INTERVAL_RANGE,
      profiles: settings.profiles,
      ocrLangs: langs,
      error,
      hotkey: SCREEN_CHAT_HOTKEY,
      notice: SCREEN_CHAT_NOTICE,
      noticeVersion: SCREEN_CHAT_NOTICE_VERSION,
      pick: pickRequest,
      seen,
    }),
    /** Für das Overlay: in welchen Programmen der Chat gerade übersetzt wird. */
    apps: () => (settings.enabled ? live().map((p) => p.app) : []),
    profiles: () => settings.profiles,
    async setSettings(input = {}) {
      if (typeof input.enabled === "boolean") {
        if (input.enabled) {
          if (input.accept !== SCREEN_CHAT_NOTICE_VERSION && settings.accepted !== SCREEN_CHAT_NOTICE_VERSION)
            throw new Error("Bitte erst den Hinweis lesen und bestätigen.");
          if (!available()) throw new Error("Der Chat-Übersetzer für alle Spiele braucht den installierten Windows-Companion.");
          settings.accepted = SCREEN_CHAT_NOTICE_VERSION;
        }
        settings.enabled = input.enabled;
      }
      if (input.interval !== undefined) {
        const value = Math.round(Number(input.interval));
        if (!Number.isFinite(value)) throw new Error("Ungültiges Intervall.");
        settings.interval = Math.min(INTERVAL_RANGE[1], Math.max(INTERVAL_RANGE[0], value));
      }
      if (input.profile && typeof input.profile === "object") {
        const app = cleanApp(input.profile.app);
        const index = settings.profiles.findIndex((p) => p.app === app);
        if (index < 0) throw new Error("Dieses Spiel hat noch keinen Chatbereich.");
        const next = cleanProfile({ ...settings.profiles[index], ...input.profile, region: settings.profiles[index].region, app });
        if (!next) throw new Error("Ungültige Angaben.");
        settings.profiles[index] = next;
      }
      await persist();
      restart();
      return api.state();
    },
    /** Vom Bereichswähler der Figur: Programm im Vordergrund und markiertes Rechteck. */
    async setRegion(input = {}) {
      const app = cleanApp(input.app);
      if (!app) throw new Error("Kein Spiel im Vordergrund erkannt. Spiel anklicken und erneut markieren.");
      if (["tecmon companion", "explorer", "powershell", "cmd"].includes(app)) throw new Error("Bitte zuerst das Spiel in den Vordergrund holen.");
      const region = cleanRegion(input.region);
      if (!region) throw new Error("Der markierte Bereich ist zu klein. Bitte den ganzen Chat aufziehen.");
      const old = settings.profiles.find((p) => p.app === app);
      const profile = cleanProfile({ app, label: old?.label || input.label || app, region, ocrLang: old?.ocrLang || "", on: old ? old.on : true });
      const others = settings.profiles.filter((p) => p.app !== app);
      if (!old && others.length >= MAX_PROFILES) throw new Error(`Höchstens ${MAX_PROFILES} Spiele.`);
      settings.profiles = [...others, profile];
      await persist();
      restart();
      return profile;
    },
    async removeProfile(app) {
      settings.profiles = settings.profiles.filter((p) => p.app !== cleanApp(app));
      trackers.delete(cleanApp(app));
      await persist();
      restart();
      return api.state();
    },
    /** Knopf „Bereich markieren“: die Figur öffnet den Wähler nach kurzer Wartezeit über dem Spiel im Vordergrund. */
    requestPick() {
      if (!available()) throw new Error("Bereich markieren geht nur mit dem installierten Windows-Companion.");
      pickRequest += 1;
      return pickRequest;
    },
    /** Während einer Demo-Aufnahme nichts lesen. */
    pause(value) { const next = Boolean(value); if (next !== paused) { paused = next; if (paused) stop(); else start(); } },
    async reset() {
      stop();
      settings = { enabled: false, accepted: 0, interval: 1000, profiles: [] };
      trackers.clear();
      try { await unlink(file); } catch (e) { if (e.code !== "ENOENT") throw e; }
    },
    close() { clearInterval(timer); stop(); },
    /** Für Tests: eine Ausgabezeile des Helfers verarbeiten. */
    feed: (line) => handle(parseWorkerLine(line)),
  };
  return api;
}
