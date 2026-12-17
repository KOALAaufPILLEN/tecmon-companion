import path from "node:path";
import os from "node:os";
import { readFile, mkdir } from "node:fs/promises";
import { spawn as nodeSpawn } from "node:child_process";
import { powershellArgs } from "./powershell.mjs";
import { writeAtomic } from "./scoreboard.mjs";
import { isIntegrated } from "./chat-gemma.mjs";

/**
 * Leistungs-Presets und Leistungstest (Nutzerwunsch 17.12.2026: „Sparsam, Gaming, Highend …, ein Test vor dem Spiel, der
 * zeigt, welche Funktionen zu viel CPU kosten“). Ein Preset stellt nur Figur, Übersetzerstufe und Lese-Pause des Chat-
 * Übersetzers um. Es lädt nie Modelle herunter und ändert nie Clip-Puffer, Aufnahme, Overlays oder Spiel-Pakete.
 * Der Test misst nur, schlägt vor und stellt erst nach Klick um.
 */
export const PRESETS = ["eco", "balanced", "gaming", "highend"];
export const PRESET_LABELS = Object.freeze({ eco: "Sparsam", balanced: "Ausgewogen", gaming: "Gaming", highend: "Highend" });
/** Setup-Wahl: „auto“ = nach Hardware beim ersten Start. */
export const SETUP_PRESETS = ["auto", ...PRESETS];

const FIGURE = Object.freeze({
  // Sparsam: einfache Figur, bleibt stehen, schaut der Maus nicht nach (Nutzerwunsch 17.12.2026).
  eco: { quality: "low", motion: "still", animate: false, followMouse: false, gameEconomy: true },
  // Ausgewogen = die Standardwerte.
  balanced: { quality: "high", motion: "chill", animate: true, followMouse: true, gameEconomy: true },
  // Gaming: Figur bleibt an ihrem Platz und schaut nicht der Maus nach; der Übersetzer behält beim Spielen seine Stufe.
  gaming: { quality: "high", motion: "still", animate: true, followMouse: false, gameEconomy: true },
  // Highend: alles an, auch beim Spielen.
  highend: { quality: "high", motion: "chill", animate: true, followMouse: true, gameEconomy: false },
});
/** Pause zwischen zwei Fotos des Chatbereichs (ms, innerhalb INTERVAL_RANGE von screen-chat.mjs). */
const CHAT_INTERVAL = Object.freeze({ eco: 2000, balanced: 1000, gaming: 1500, highend: 500 });
/** Gewünschte Übersetzerstufen, beste zuerst; genommen wird die erste schon geladene. */
const TRANSLATOR = Object.freeze({ eco: ["fast"], balanced: ["balanced", "fast"], gaming: ["balanced", "fast"], highend: ["exact", "balanced", "fast"] });
/** „Beim Spielen Schnell“: nur Sparsam. */
const ECONOMY_FAST = Object.freeze({ eco: true, balanced: false, gaming: false, highend: false });
export const FIGURE_KEYS = Object.freeze(Object.keys(FIGURE.eco));

/**
 * Werte eines Presets. `ready` sagt, welche Modelle schon geladen sind; fehlt das gewünschte, nimmt der Plan die nächste
 * Stufe und meldet es in `missing` (die Oberfläche bietet dann den vorhandenen Download-Knopf an).
 */
export function presetPlan(name, ready = {}) {
  if (!PRESETS.includes(name)) throw new Error("Unbekanntes Preset.");
  const wish = TRANSLATOR[name];
  const mode = wish.find((m) => m === "fast" || ready[m] === true) || "fast";
  return {
    preset: name,
    figure: { ...FIGURE[name] },
    translator: { mode, economyFast: ECONOMY_FAST[name] },
    chat: { interval: CHAT_INTERVAL[name] },
    missing: wish[0] !== mode ? wish[0] : "",
  };
}

/** Welches Preset gerade gilt; jede eigene Änderung ergibt „custom“. */
export function matchPreset(current, ready = {}) {
  if (!current) return "custom";
  for (const name of PRESETS) {
    const plan = presetPlan(name, ready);
    const fig = current.figure || {};
    if (FIGURE_KEYS.some((k) => fig[k] !== plan.figure[k])) continue;
    if ((current.translator?.mode || "fast") !== plan.translator.mode) continue;
    if ((current.translator?.economyFast === true) !== plan.translator.economyFast) continue;
    if (current.chat && Number(current.chat.interval) !== plan.chat.interval) continue;
    return name;
  }
  return "custom";
}

/** Größte eigene Grafikkarte in MiB (eingebaute Grafik zählt nicht). */
export function dedicatedVram(gpus) {
  return (Array.isArray(gpus) ? gpus : []).filter((g) => g && !g.integrated && Number.isFinite(g.mib)).reduce((max, g) => Math.max(max, g.mib), 0);
}

/**
 * Empfehlung aus Hardware und (optional) Messung. Reine Funktion, damit Setup-Automatik und Test gleich entscheiden.
 * Grenzen bewusst grob: Es geht darum, dass TecMon schwachen PCs in grafisch aufwendigen Spielen keine Bilder kostet.
 */
export function recommendPreset(hardware = {}, bench = null) {
  const threads = Number(hardware.threads) || 0, ram = Number(hardware.ramGb) || 0, vram = dedicatedVram(hardware.gpus);
  const pose = Number(bench?.figure?.poseMs) || 0;
  const notes = [];
  const weakCpu = threads > 0 && threads <= 8;
  if ((threads > 0 && threads <= 4) || (ram > 0 && ram < 8)) {
    notes.push("weak-pc");
    return { preset: "eco", notes, weakCpu: true };
  }
  if (pose >= 35) {
    notes.push("slow-figure");
    return { preset: "eco", notes, weakCpu };
  }
  let preset = vram >= 6000 ? "gaming" : "balanced";
  if (!vram) notes.push("no-gpu");
  if (threads >= 24 && ram >= 32 && vram >= 16000 && pose < 15) preset = "highend";
  if (weakCpu) notes.push("weak-cpu");
  const hy = bench?.translators?.balanced;
  if (hy && Number(hy.ms) > 1500) notes.push("slow-hymt3");
  const gemma = bench?.translators?.exact;
  if (gemma && Number(gemma.ms) > 1500 && preset === "highend") { preset = "gaming"; notes.push("slow-gemma"); }
  return { preset, notes, weakCpu };
}

/** Grafikkarten aus der Windows-Registrierung (Klasse Display). VRAM dort ist richtig, WMI AdapterRAM endet bei 4 GB. */
export const HARDWARE_SCRIPT = String.raw`$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$out = @()
Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}' | Where-Object { $_.PSChildName -match '^\d{4}$' } | ForEach-Object {
  $p = Get-ItemProperty -LiteralPath $_.PSPath
  $name = [string]$p.DriverDesc
  $mem = $p.'HardwareInformation.qwMemorySize'
  if ($mem -eq $null) { $raw = $p.'HardwareInformation.MemorySize'; if ($raw -is [byte[]] -and $raw.Length -ge 4) { $mem = [BitConverter]::ToUInt32($raw, 0) } else { $mem = $raw } }
  if ($name) { $out += @{ name = $name; bytes = [double]$mem } }
}
[Console]::Out.WriteLine((ConvertTo-Json -Compress @($out)))`;

export function parseGpus(text) {
  let list;
  try { list = JSON.parse(String(text || "").trim() || "[]"); } catch { return []; }
  if (!Array.isArray(list)) list = [list];
  const seen = new Set(), out = [];
  for (const item of list.slice(0, 16)) {
    const name = String(item?.name || "").replace(/[\x00-\x1f\x7f]/g, "").trim().slice(0, 80);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const bytes = Number(item?.bytes);
    out.push({ name, mib: Number.isFinite(bytes) && bytes > 0 ? Math.round(bytes / 1048576) : 0, integrated: isIntegrated(name) });
  }
  return out;
}

/**
 * Texterkennung wie der Lese-Helfer (doppelt groß, PNG, Windows.Media.Ocr) auf einem selbst gemalten Bild mit Chatzeilen.
 * Kein Bildschirmfoto, nichts gespeichert. Erste Runde wärmt auf und zählt nicht.
 */
export const OCR_BENCH = String.raw`$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + "`" + String.raw`1' })[0]
function Wait-Op($op, [Type]$type) { $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $task.Wait() | Out-Null; $task.Result }
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if (-not $engine) { [Console]::Out.WriteLine('{"error":"no-ocr"}'); exit 0 }
$w = 700; $h = 220; $times = @(); $count = 0
$lines = @('Falke: rush B now', '[ALL] hellcork: gg wp', 'Nina: wo ist die Bombe?', 'Kasia: kto ma klucz?', 'Max: nice shot', 'Lee: one more round')
for ($i = 0; $i -lt 6; $i++) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $shot = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($shot); $g.Clear([System.Drawing.Color]::Black)
  $font = New-Object System.Drawing.Font 'Segoe UI', 13
  for ($k = 0; $k -lt $lines.Count; $k++) { $g.DrawString($lines[$k] + ' ' + $i, $font, [System.Drawing.Brushes]::White, 8, 8 + $k * 34) }
  $g.Dispose(); $font.Dispose()
  $big = New-Object System.Drawing.Bitmap ($w * 2), ($h * 2)
  $g = [System.Drawing.Graphics]::FromImage($big); $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic; $g.DrawImage($shot, 0, 0, $w * 2, $h * 2); $g.Dispose()
  $png = New-Object System.IO.MemoryStream
  $big.Save($png, [System.Drawing.Imaging.ImageFormat]::Png); $png.Position = 0
  $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($png)
  $decoder = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bitmap = Wait-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $result = Wait-Op ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
  $sw.Stop(); $times += $sw.Elapsed.TotalMilliseconds; $count = $result.Lines.Count
  $shot.Dispose(); $big.Dispose(); $png.Dispose()
}
[Console]::Out.WriteLine((ConvertTo-Json -Compress @{ ms = $times; lines = $count }))`;

export function median(values) {
  const list = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!list.length) return null;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}

/** Ergebnis der Texterkennung: Mittelwert ohne die Aufwärmrunde. */
export function parseOcrBench(text) {
  let data;
  try { data = JSON.parse(String(text || "").trim().split("\n").pop()); } catch { return { error: "Texterkennung lieferte nichts." }; }
  if (data?.error) return { error: data.error === "no-ocr" ? "Windows hat keine Texterkennung für deine Sprachen." : "Texterkennung fehlgeschlagen." };
  const ms = (Array.isArray(data?.ms) ? data.ms : [data?.ms]).map(Number).filter(Number.isFinite);
  const value = median(ms.length > 1 ? ms.slice(1) : ms);
  return value === null ? { error: "Texterkennung lieferte nichts." } : { ms: Math.round(value), lines: Number(data.lines) || 0 };
}

/** Grob: Anteil eines Kerns, wenn sich der Chat bei jedem Foto ändert (sonst deutlich weniger). */
export function ocrCorePercent(ms, interval) {
  if (!Number.isFinite(ms) || !Number.isFinite(interval) || interval <= 0) return null;
  return Math.round((ms / (ms + interval)) * 1000) / 10;
}

const STEPS = ["hardware", "figure", "ocr", "fast", "balanced", "exact"];
const SAMPLES = ["rush B now, they are all mid", "nice shot, one more round?", "who has the key for the door?"];

/**
 * @param {object} o
 * @param {string} o.dir Profilordner (performance.json)
 * @param {() => object} o.current aktuelle Werte { figure, translator, chat }
 * @param {() => object} o.ready geladene Modelle { balanced, exact }
 * @param {(plan) => Promise<void>} o.applyPlan Werte setzen
 * @param {() => string} o.busy Grund, warum gerade nicht getestet wird ("" = frei)
 * @param {(key, samples) => Promise<object>} o.benchTranslator
 * @param {() => Promise<void>} o.figureRequest  setzt die Anfrage für die Figur; Ergebnis über figureResult()
 */
export async function createPerformance({
  dir,
  platform = process.platform,
  spawnProcess = nodeSpawn,
  now = () => Date.now(),
  current = () => null,
  ready = () => ({}),
  applyPlan = async () => {},
  busy = () => "",
  benchTranslator = async () => ({ skipped: "missing" }),
  powershell = "powershell.exe",
  figureTimeoutMs = 15000,
  hardwareInfo = null,
} = {}) {
  const file = path.join(dir, "performance.json");
  let saved = {};
  try { saved = JSON.parse(await readFile(file, "utf8")) || {}; } catch { saved = {}; }
  if (typeof saved !== "object" || Array.isArray(saved)) saved = {};
  let run = null; // { step, started }
  let runError = "";
  let figureWait = null; // { id, resolve }
  let figureId = 0;
  let saving = Promise.resolve();
  const save = () => {
    const next = saving.then(async () => { await mkdir(dir, { recursive: true }); await writeAtomic(file, JSON.stringify(saved)); });
    saving = next.catch(() => {});
    return next;
  };

  function script(text, timeoutMs = 60000) {
    return new Promise((resolve) => {
      if (platform !== "win32") return resolve("");
      let out = "";
      let proc;
      try { proc = spawnProcess(powershell, powershellArgs(text), { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }); } catch { return resolve(""); }
      const timer = setTimeout(() => { try { proc.kill(); } catch { /* weg */ } }, timeoutMs);
      proc.stdout?.on("data", (d) => { out = (out + d).slice(-20000); });
      proc.on("error", () => { clearTimeout(timer); resolve(""); });
      proc.on("close", () => { clearTimeout(timer); resolve(out); });
    });
  }

  async function hardware() {
    if (hardwareInfo) return hardwareInfo();
    const cpus = os.cpus() || [];
    const gpus = parseGpus(await script(HARDWARE_SCRIPT, 20000));
    return {
      threads: cpus.length,
      cpu: String(cpus[0]?.model || "").replace(/\s+/g, " ").trim().slice(0, 80),
      ramGb: Math.round(os.totalmem() / 1073741824),
      gpus,
    };
  }

  function figureBench() {
    const id = ++figureId;
    return new Promise((resolve) => {
      const timer = setTimeout(() => { if (figureWait?.id === id) figureWait = null; resolve({ skipped: "no-figure" }); }, figureTimeoutMs);
      figureWait = { id, resolve: (value) => { clearTimeout(timer); figureWait = null; resolve(value); } };
    });
  }

  const api = {
    /** Für /api/state: offene Anfrage an die Figur. */
    figureRequest: () => (figureWait ? { id: figureWait.id } : null),
    /** Antwort der Figur: Zeit je neu gerechneter Pose (ms) und eigener Prozessoranteil (% eines Kerns). */
    figureResult(input = {}) {
      if (!figureWait || Number(input.id) !== figureWait.id) return false;
      const pose = Number(input.poseMs), cpu = Number(input.cpu);
      figureWait.resolve(input.model === false
        ? { skipped: "low", cpu: Number.isFinite(cpu) ? Math.round(cpu * 10) / 10 : null }
        : { poseMs: Number.isFinite(pose) && pose >= 0 && pose < 10000 ? Math.round(pose * 10) / 10 : null, poses: Math.min(64, Math.max(0, Math.round(Number(input.poses) || 0))), cpu: Number.isFinite(cpu) ? Math.round(cpu * 10) / 10 : null });
      return true;
    },
    state() {
      const r = ready();
      const values = current();
      const active = matchPreset(values, r);
      return {
        preset: active,
        presets: PRESETS.map((name) => { const plan = presetPlan(name, r); return { id: name, label: PRESET_LABELS[name], ...plan }; }),
        running: run ? { step: run.step, steps: STEPS, started: run.started } : null,
        error: runError,
        result: saved.result || null,
        canUndo: Boolean(saved.previous),
        previousPreset: saved.previous ? matchPreset(saved.previous, r) : "",
        interval: values?.chat?.interval ?? null,
      };
    },
    async run() {
      if (run) throw new Error("Der Leistungstest läuft schon.");
      const reason = busy();
      if (reason) { runError = String(reason).slice(0, 200); throw new Error(reason); }
      run = { step: "hardware", started: now() };
      runError = "";
      const result = { at: now() };
      try {
        result.hardware = await hardware();
        run.step = "figure";
        result.figure = await figureBench();
        run.step = "ocr";
        result.ocr = platform === "win32" ? parseOcrBench(await script(OCR_BENCH, 60000)) : { skipped: "platform" };
        result.translators = {};
        for (const key of ["fast", "balanced", "exact"]) {
          run.step = key;
          if (busy()) throw new Error(busy());
          try { result.translators[key] = await benchTranslator(key, SAMPLES); }
          catch (error) { result.translators[key] = { error: String(error?.message || error).slice(0, 200) }; }
        }
        result.recommendation = recommendPreset(result.hardware, result);
        saved = { ...saved, result };
        await save();
        return api.state();
      } catch (error) {
        runError = String(error?.message || error).slice(0, 200);
        throw error;
      } finally {
        run = null;
        if (figureWait) figureWait.resolve({ skipped: "cancelled" });
      }
    },
    /** Preset übernehmen; vorher Werte merken, damit „Rückgängig“ sie wiederherstellt. */
    async apply(name) {
      const plan = presetPlan(name, ready());
      const before = current();
      if (before) saved = { ...saved, previous: before };
      await save();
      await applyPlan(plan);
      return { performance: api.state(), plan };
    },
    async undo() {
      const previous = saved.previous;
      if (!previous) throw new Error("Nichts zum Zurücknehmen.");
      await applyPlan({ figure: previous.figure, translator: previous.translator, chat: previous.chat, restore: true });
      const { previous: _gone, ...rest } = saved;
      saved = rest;
      await save();
      return api.state();
    },
    /** Setup-Wahl einmal beim Start anwenden („auto“ = nach Hardware, ohne Test). */
    async applyPending() {
      const wish = saved.pending;
      if (!SETUP_PRESETS.includes(wish)) { if (wish !== undefined) { delete saved.pending; await save(); } return null; }
      const hw = wish === "auto" ? await hardware() : null;
      const name = wish === "auto" ? recommendPreset(hw).preset : wish;
      delete saved.pending;
      if (hw) saved = { ...saved, setupHardware: hw };
      await save();
      await applyPlan(presetPlan(name, ready()));
      return name;
    },
  };
  return api;
}

/** Setup: Wunsch nur vormerken; der Companion wendet ihn beim ersten Start an (Hardware lesen braucht kein Setup-Recht). */
export async function requestSetupPreset(profileDir, wish) {
  if (!SETUP_PRESETS.includes(wish)) return;
  const file = path.join(profileDir, "performance.json");
  let saved = {};
  try { saved = JSON.parse(await readFile(file, "utf8")) || {}; } catch { saved = {}; }
  await mkdir(profileDir, { recursive: true });
  await writeAtomic(file, JSON.stringify({ ...saved, pending: wish }));
}
