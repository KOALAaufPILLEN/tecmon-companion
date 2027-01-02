import { CROSSHAIR_GAMES } from "./game-crosshairs.mjs";
import http from "node:http";
import { readFile, writeFile, mkdir, readdir, stat, open, realpath, rename, rm, utimes } from "node:fs/promises";
import { createReadStream, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { GIVE_UP, MULTI_DEMO_CAPABILITY, collectTakes, demoDir, demoJob, keepDemos, recordedJobs } from "./multi-demo.mjs";
import { BADGE_TIMES_CAPABILITY, validateJob, recordingConfig, jobCameras } from "./job.mjs";
import { matchDownloadRequest, shareCode } from "./share-code.mjs";
import { recordingFailure, crashSince } from "./recording-engine.mjs";
import { createSceneCleanup } from "./scene-cleanup.mjs";
import { recordInternal, internalProblem, cameraSession, jobSlots, SLOTS_MISSING, ENGINE_CAPABILITY } from "./internal-recorder.mjs";
import { downloadValveDemo, decodeShareCode, downloadLatestDemo, listRecentMatches, isProcessRunning, processQuery } from "./valve-download.mjs";
import { createStatsBacklog, BACKLOG_CAPABILITY } from "./stats-backlog.mjs";
import { createAutoHighlights, AUTO_CAPABILITY } from "./auto-highlights.mjs";
import { ANGLE_CAPABILITY, SCRIPT_CAPABILITY, SESSION_CAPABILITY } from "./camera-script.mjs";
import { updateHandoff } from "./update-handoff.mjs";
import { loadBrandingPack, loadMotionPack } from "./branding-assets.mjs";
import { FILTER_V2_CAPABILITY } from "./video-filters.mjs";
import { renderBranding, sequenceFile } from "./video-branding.mjs";
import { ENEMY_VIEW_CAPABILITY, enemyTakes } from "./enemy-view.mjs";
import { MOMENTS_CAPABILITY } from "./demo-moments.mjs";
import { CAPTURE_BYTES, SCENES_CAPABILITY, SCENES_LONG_CAPABILITY } from "./scene-limit.mjs";
import { CINEMA_CAPABILITY, CINEMA_MORE_CAPABILITY, SHORT_HERO_CAPABILITY, cinemaTakes } from "./cinema-shots.mjs";
import { EDIT_CAPABILITY, EDIT_V2_CAPABILITY, EDIT_V3_CAPABILITY, EDIT_V4_CAPABILITY, EDIT_V5_CAPABILITY, EDIT_V6_CAPABILITY, EDIT_V7_CAPABILITY, EDIT_V8_CAPABILITY, EDIT_V9_CAPABILITY } from "./video-edit.mjs";
import { TITLES_CAPABILITY, TITLES_V2_CAPABILITY, TITLES_V3_CAPABILITY } from "./title-looks.mjs";
import { createMusicLibrary, MUSIC_CAPABILITY, MUSIC_V2_CAPABILITY } from "./video-music.mjs";
import { createBrowserBridge } from "./browser-bridge.mjs";
import { ATLAS_MAPS, atlasList } from "./lineup-atlas.mjs";
import { browserDemos } from "./browser-demo.mjs";
import { createGameTips, FEATURES, GRENADE_HOLDS } from "./game-tips.mjs";
import { createDotaTips, DOTA_FEATURES } from "./dota-tips.mjs";
import { cleanDotaPayload, dotaGsiConfigPath, installDotaGsiConfig, removeDotaGsiConfig } from "./dota-gsi.mjs";
import { createInsightsStore } from "./insights.mjs";
import { createGamePackages } from "./games.mjs";
import { createClips, CLIP_CAPABILITY } from "./clips.mjs";
import { createChatTranslator, cs2ChatShown, nativeLook, consoleLogPath, CHAT_COLORS, CHAT_TEXTURES, FONT_FACE } from "./chat-translate.mjs";
import { createGrenadePacks } from "./grenade-packs.mjs";
import { createLineupPractice, LINEUP_PRACTICE_CAPABILITY } from "./lineup-practice.mjs";
import { createScreenChat } from "./screen-chat.mjs";
import { createGameScoreboard, GAME_SCOREBOARD_PAUSED } from "./game-scoreboard.mjs";
import { createGemma } from "./chat-gemma.mjs";
import { createPerformance } from "./performance.mjs";
import { summary as scoreboardSummary } from "./scoreboard.mjs";
import { createStatsProgress, STATS_PROGRESS_CAPABILITY } from "./stats-progress.mjs";
import { createFigurePaint } from "./figure-paint.mjs";
import { createFigureSkinPacks } from "./figure-skin-packs.mjs";
import { createFigureEyePacks } from "./figure-eye-packs.mjs";
import { createFigureModel, FIGURE_BASE_MODELS } from "./figure-model.mjs";
import { JOB_PROGRESS_CAPABILITY, cleanReason, jobProgress, trackPhase } from "./job-progress.mjs";
/** Fertigen Auftrag nach bestätigtem Upload löschen (POST /bridge/job/delete). */
const JOB_DELETE_CAPABILITY = "job-delete-v1";
const CS2_RUNNING_CAPABILITY = "cs2-running-v1";
/** Schon vorhandene Demos wiederverwenden: GET /bridge/demo/known und Aufträge mit Sharecode plus Originaldemo. */
const DEMO_REUSE_CAPABILITY = "demo-reuse-v1";
import { workState } from "./work-status.mjs";
import { createHiddenCapture } from "./hidden-capture.mjs";
import { createSpeech } from "./speech.mjs";
import { createSkinSwap, hasSkins, SKIN_CAPABILITY, SKIN_KNIFE_CAPABILITY, SKIN_SETUP_CAPABILITY, SKIN_SIDE_CAPABILITY, SKIN_LEGACY_CAPABILITY, SKIN_STICKER_CAPABILITY, SKIN_OTHERS_CAPABILITY, SKIN_VANILLA_CAPABILITY, SKIN_STICKER_PICK_CAPABILITY } from "./skin-swap.mjs";
import { AGENT_CAPABILITY, CHICKEN_BREED_CAPABILITY, CHICKEN_CAPABILITY, createAgentSwap, hasAgents } from "./agent-swap.mjs";
import { renderClipBranding, clipLabels } from "./clip-branding.mjs";
import { createScopeGsi } from "./scope-gsi.mjs";
import { createGsiSettings, installGsiConfig, removeGsiConfig, gsiConfigPath } from "./gsi-config.mjs";
import { createPet, quizQuestion } from "./personality.mjs";
import { createCfgLibrary } from "./cfg-library.mjs";
import { parseCrosshairConfig, crosshairConfigText, cleanOverlayOptions, DEFAULT_OVERLAY, createCrosshairSettings, crosshairCommands, crosshairConfigPath, decodeCrosshairCode, createOverlaySettings, cs2WindowMode, cs2MouseConvars, steamClientDir, OVERLAY_NOTICE, OVERLAY_NOTICE_VERSION, CROSSHAIR_EXEC, PRESETS as CROSSHAIR_PRESETS, STYLES as CROSSHAIR_STYLES } from "./crosshair.mjs";
import { createMotionSettings, MOTION_NOTICE, MOTION_NOTICE_VERSION, MOTION_RANGES, DEFAULT_MOTION, SPRAY_LIST, sprayFor, RECOIL_PAUSED, cs2MotionApp } from "./crosshair-motion.mjs";
import { checkUpdate, downloadUpdate, VERSION } from "./updater.mjs";
import { verifyCs2 } from "./cs2-verify.mjs";
import { createDemoFetch, DEMO_FETCH_CAPABILITY } from "./demo-fetch.mjs";
import { createFortniteReplays, FORTNITE_REPLAYS_CAPABILITY } from "./fortnite-replays.mjs";
import { readInstallation, runTool } from "./managed-installation.mjs";
import { updateHlae, ensureVideoTools, installedHlaeVersion } from "./download-tools.mjs";
import { createExternalUpdates, installExternalTool, recoverExternalTools, ffmpegVersion } from "./external-updates.mjs";
import { copyRadars, radarFile } from "./radars.mjs";
import { createDesktopSettings, cleanGameApp, UI_LANGUAGES } from "./desktop-settings.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const local = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
export async function detect() {
  const programs = [
    path.join(local, "Programs"),
    path.join(os.homedir(), "AppData", "Programs"),
    process.env.ProgramFiles || "C:\\Program Files",
  ];
  // Nur für Radarbilder: ein schon installierter CS Demo Manager (wird nie gestartet).
  const radarSource =
    programs.map((p) => path.join(p, "CS Demo Manager")).find((p) => existsSync(path.join(p, "resources"))) || "";
  const steam = [path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Steam")];
  try {
    const vdf = await readFile(path.join(steam[0], "steamapps", "libraryfolders.vdf"), "utf8");
    for (const match of vdf.matchAll(/"path"\s+"([^"]+)"/g))
      steam.push(match[1].replaceAll("\\\\", "\\"));
  } catch {
    /* Steam may not be installed. */
  }
  const cs2 =
    steam
      .map((p) =>
        path.join(
          p,
          "steamapps",
          "common",
          "Counter-Strike Global Offensive",
          "game",
          "bin",
          "win64",
          "cs2.exe",
        ),
      )
      .find(existsSync) || "";
  const dota2 =
    steam
      .map((p) => path.join(p, "steamapps", "common", "dota 2 beta", "game", "bin", "win64", "dota2.exe"))
      .find(existsSync) || "";
  return { cs2, dota2, radarSource };
}

async function mp4s(dir, base = dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await mp4s(full, base)));
    else if (entry.isFile() && /\.mp4$/i.test(entry.name) && (await stat(full)).size > 0)
      files.push(path.relative(base, full));
  }
  return files;
}

/** Datei mit dem Standardprogramm öffnen oder im Explorer markieren (nur Windows). */
/* Sprachauswahl (Nutzerwunsch 13.12.2026): Katalog der gewählten Sprache direkt in die Seite legen, damit nichts
   erst deutsch aufblitzt. Nur Sprachen aus UI_LANGUAGES, Katalog nur aus public/i18n/, fehlt er, bleibt die Seite deutsch. */
const uiCatalogs = new Map();
export async function uiCatalog(language) {
  if (!UI_LANGUAGES.includes(language) || language === "de") return null;
  if (!uiCatalogs.has(language)) {
    try { uiCatalogs.set(language, JSON.parse(await readFile(path.join(root, "public", "i18n", `${language}.json`), "utf8"))); }
    catch { uiCatalogs.set(language, null); }
  }
  return uiCatalogs.get(language);
}
export function localizePage(html, language, catalog) {
  if (!catalog || !UI_LANGUAGES.includes(language) || language === "de") return html;
  // CSP erlaubt nur Skripte von hier ('self'): Katalog als eigene Datei laden, blockierend vor allen anderen Skripten.
  return html.replace('<html lang="de">', `<html lang="${language}">`).replace("<head>", `<head><script src="/i18n/${language}.js"></script>`);
}
export function catalogScript(catalog) {
  const data = JSON.stringify(catalog || {}).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return `window.TECMON_I18N=${data};\n`;
}

function openInExplorer(target, select = false) {
  if (process.platform !== "win32") throw new Error("Nur in der Windows-Version verfügbar.");
  // Pfade sind vorher gegen den Datenordner geprüft; Windows-Pfade enthalten keine Anführungszeichen.
  const child = spawn("explorer.exe", [select ? `/select,"${target}"` : `"${target}"`], {
    windowsVerbatimArguments: true,
    windowsHide: false,
    stdio: "ignore",
    detached: true,
  });
  child.on("error", () => {});
  child.unref();
}

/**
 * Adresse im Standardbrowser öffnen (nur Windows). Früher `explorer.exe <url>` mit
 * `windowsHide: true`: Windows reicht SW_HIDE an den gestarteten Browser weiter, der dann
 * unsichtbar oder ohne Fenster startete („Auswertung öffnet den Browser nicht“). Jetzt
 * direkt über ShellExecute (`url.dll,FileProtocolHandler`) mit sichtbarem Fenster,
 * Explorer nur als Rückfall. Startfehler werden protokolliert und beenden den Dienst nie.
 */
export function openUrl(url, run = spawn, done = () => {}, allowed = () => true) {
  if (process.platform !== "win32" && run === spawn) return false;
  const launch = (exe, args, fallback) => {
    const child = run(exe, args, { windowsHide: false, stdio: "ignore", detached: true });
    child.on("spawn", () => done(true));
    child.on("error", (error) => {
      console.error(`Browser öffnen (${exe}):`, error.message);
      // Rückfall nur, wenn der Auftrag noch gilt (z. B. nicht inzwischen abgeschaltet oder Paket entfernt).
      if (fallback && allowed()) fallback();
      else done(false);
    });
    child.unref();
  };
  launch("rundll32.exe", ["url.dll,FileProtocolHandler", url], () => launch("explorer.exe", [url]));
  return true;
}

/** Wie openUrl, meldet aber, ob ein Startweg angelaufen ist (false: beide gescheitert oder kein Windows). */
export function openUrlChecked(url, run = spawn, allowed = () => true) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => { if (!settled) { settled = true; resolve(ok); } };
    if (!openUrl(url, run, finish, allowed)) finish(false);
  });
}

const JOB_DIR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Aufruf des Updaters. `detached` ist Pflicht: Node (libuv) legt Kindprozesse
 * unter Windows sonst in ein Job-Objekt, das sie beendet, sobald dieser Dienst
 * endet. Der Updater wartet aber gerade darauf, dass der Dienst endet, und
 * wurde so mitten im Warten beendet: Companion zu, nichts aktualisiert.
 */
export const updaterCommand = (target, pid) => [
  ["--apply-update", target, String(pid)],
  { stdio: "ignore", windowsHide: true, detached: true },
];
export async function createCompanion({
  dataDir = path.join(local, "TecMon", "Companion"),
  installation = null,
  detectTools = detect,
  /** Prüft, ob die cs2.exe echt ist (Links, Steam-Ordner, Valve-Signatur); siehe cs2-verify.mjs. */
  verifyGame = verifyCs2,
  loadAssets = loadBrandingPack,
  loadMotion = loadMotionPack,
  renderVideo = renderBranding,
  openPath = openInExplorer,
  onUpdateExit,
  now,
  engineSystem = {},
  /** Programmordner mit tools/; nur Tests setzen ihn anders. */
  programDir = root,
  /** Feste Skin-Pakete; Download/Dateisystem in isolierten Tests ersetzbar. Keine HTTP-Option. */
  skinPackOptions = {},
  eyePackOptions = {},
  /** 3D-Modell der Figur: Programmordner und Download in Tests ersetzbar. Keine freie URL aus Anfragen. */
  figureModelOptions = {},
  /** Automatische Updates: Wartezeit bis zur ersten Prüfung und Abstand danach (ms); 0 = aus (Tests). */
  autoUpdate = { first: 0, every: 0 },
  externalUpdate = { first: 0, every: 0 },
  findUpdate = checkUpdate,
  fetchUpdate = downloadUpdate,
  launchUpdate = (file) => spawn(file, ...updaterCommand(root, process.pid)),
  /** Valve-Demo per Sharecode laden (eigene Engine); in Tests ersetzbar. */
  downloadDemo = downloadValveDemo,
  /** Demo-Download für die Webseite (demo-fetch-v1); in Tests ersetzbar. */
  fetchDemo = globalThis.fetch,
  /** Abrufe von tecmon.online für „Lineups üben“ (Pro-Lineups, Radarbilder, Lineup-Bilder); in Tests ersetzbar. */
  webFetch = globalThis.fetch,
} = {}) {
  if (installation) dataDir = path.join(installation.dataDir, "Jobs");
  await mkdir(dataDir, { recursive: true });
  const token = randomBytes(32).toString("hex");
  const jobs = new Map();
  const downloads = new Map();
  const browserFiles=browserDemos(path.join(dataDir,"Browser-Demos"));
  let active = false;
  /** CS2 läuft gerade für eine eigene Aufnahme oder Kamera-Sitzung, nicht für ein Match. */
  let ownCs2 = false;
  let externalBusy = false;
  /** Companion-Update wird geladen: reserviert wie `active`, ist aber keine Aufnahme (Figur schließt das Menü nicht). */
  let appUpdating = false;
  let appProgress = null;
  function updateProgress(phase, detail = {}) {
    const received = detail.received || 0, total = detail.total || 0;
    const message = phase === "checking" ? "Update: Laufende Programme und Paket prüfen …"
      : phase === "download" ? `Update laden: ${Math.floor(received / Math.max(1, total) * 100)} % (${(received / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB)`
      : phase === "verify" ? "Update: Prüfsumme prüfen …"
      : phase === "install" ? "Update: Installation wird gestartet …"
      : detail.message || "Update fehlgeschlagen. Erneut versuchen.";
    appProgress = { phase, received, total, message };
  }
  /** Neueste fertige Videos aller Aufträge im Datenordner, auch aus früheren Sitzungen. */
  async function recentVideos(limit = 3) {
    const list = [];
    let entries = [];
    try {
      entries = await readdir(dataDir, { withFileTypes: true });
    } catch {
      return list;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !JOB_DIR.test(entry.name)) continue;
      const dir = path.join(dataDir, entry.name);
      for (const file of await mp4s(dir).catch(() => [])) {
        const info = await stat(path.join(dir, file)).catch(() => null);
        if (!info) continue;
        list.push({
          key: `${entry.name}/${file.split(path.sep).join("/")}`,
          name: path.basename(file),
          size: info.size,
          time: info.mtimeMs,
        });
      }
    }
    return list.sort((a, b) => b.time - a.time).slice(0, limit);
  }
  async function videoPath(key) {
    const parts = typeof key === "string" ? key.split("/") : [];
    if (parts.length < 2 || !JOB_DIR.test(parts[0]) || parts.some((p) => !p || p === "." || p === "..") || !/\.mp4$/i.test(key))
      throw new Error("Video nicht gefunden.");
    const base = await realpath(dataDir);
    const full = await realpath(path.join(dataDir, ...parts)).catch(() => {
      throw new Error("Video nicht gefunden.");
    });
    const relative = path.relative(base, full);
    if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Video nicht gefunden.");
    return full;
  }
  const detected = await detectTools();
  const bridge = await createBrowserBridge(installation?.profileDir || dataDir);
  // Einzelszenen nach dem Highlight: fragen, temporär halten oder behalten (Nutzerwunsch 13.12.2026).
  const hiddenCapture = await createHiddenCapture({ dir: installation?.profileDir || dataDir });
  const scenes = await createSceneCleanup({ jobsDir: dataDir, settingsDir: installation?.profileDir || dataDir, busy: () => active || clipBranding, log: (message) => console.log(message) });
  if (installation) detected.cs2 = installation.cs2Exe || detected.cs2;
  /*
   * Radarbilder für die Rundentipps: einmalig aus einem vorhandenen CS-Demo-Manager-Ordner
   * (ältere Companion-Installation oder eigenes Programm) in den eigenen Ordner kopieren. Fehlt eins, lädt
   * lineup-practice.mjs es seit Nutzerentscheid 20.12.2026 einmal von tecmon.online (feste Adresse, Größe und
   * SHA-256). Nie mitliefern; fehlt das Bild, kommt nur Text.
   */
  const radarDir = path.join(installation?.profileDir || dataDir, "radars");
  const { radarSource = "" } = detected;
  delete detected.radarSource;
  await copyRadars(radarDir, [installation?.csdmExe ? path.dirname(installation.csdmExe) : "", radarSource]).catch(() => {});
  // Nur eine echte cs2.exe von Valve benutzen; umbenannte Programme oder Links darauf nie starten.
  let cs2Check = { ok: true, reason: "" };
  if (detected.cs2) {
    const check = await verifyGame(detected.cs2);
    cs2Check = { ok: check.ok, reason: check.reason };
    detected.cs2 = check.ok ? check.path : "";
  }
  // CS2 Game State Integration: offizielle, rein lesende Schnittstelle für Rundentipps.
  const games = await createGamePackages(installation?.profileDir || dataDir);
  // Nutzerentscheid 23.11.2026: in CS2 ist alles standardmäßig an (Rundentipps, Auto-Highlights, Chat-Übersetzer,
  // Stats-Frage), einzige Ausnahme das Fadenkreuz-Overlay. Ohne CS2-Paket bleibt alles aus.
  const cs2Defaults = games.has("cs2");
  const gsi = await createGsiSettings(installation?.profileDir || dataDir, { defaultEnabled: cs2Defaults });
  // Clip-Puffer: Bildschirmaufnahme der letzten Sekunden, gehört zum Companion (kein Spiel-Paket).
  const clips = await createClips({
    dir: installation ? installation.dataDir : dataDir,
    settingsDir: installation?.profileDir || dataDir,
    ffmpeg: installation?.ffmpegExe || "",
    ...(engineSystem.clipSpawn ? { spawnProcess: engineSystem.clipSpawn, settleMs: 5 } : {}),
  });
  // Wardogs-Paket entfällt seit 0.71.4 (Nutzerentscheid 13.12.2026): eigene Werte liest „Scoreboard für alle Spiele“.
  let clipBranding = false;
  function brandClip(id, game, title) {
    if (externalBusy) throw new Error("Externe Komponenten werden aktualisiert. Kurz warten.");
    if (!installation) throw new Error("Das Clip-Branding braucht den installierten Windows-Companion.");
    if (clipBranding) throw new Error("Ein Clip wird gerade bearbeitet. Kurz warten.");
    // Während eines Updates (Prüfung bis Übergabe) keine neue Bearbeitung starten: der Dienst endet gleich.
    if (appUpdating) throw new Error("Companion-Update läuft. Danach erneut versuchen.");
    const source = clips.clipPath(id);
    if (!existsSync(source)) throw new Error("Clip nicht gefunden.");
    const labels = clipLabels({ game, title });
    clips.setMeta(id, { status: "branding", error: "", title: labels.title, game: labels.game });
    clipBranding = true;
    (async () => {
      try {
        const assets = await loadAssets(path.join(installation.profileDir, "Branding"));
        await (engineSystem.renderClip || renderClipBranding)({
          source,
          directory: clips.dir,
          id,
          game: labels.game,
          title: labels.title,
          assets,
          ffmpeg: installation.ffmpegExe,
          launcher: path.join(root, "TecMon Companion.exe"),
        });
        clips.setMeta(id, { status: "ready" });
      } catch (error) {
        clips.setMeta(id, { status: "error", error: error.message || "Branding fehlgeschlagen." });
      } finally {
        clipBranding = false;
      }
    })();
  }
  async function sendClip(res, id) {
    const file = clips.clipPath(id, true);
    const info = await stat(file).catch(() => null);
    if (!info?.isFile() || (await clips.list()).find((c) => c.id === id)?.status === "branding")
      return json(res, 404, { error: "Fertiger Clip mit TecMon-Branding fehlt." });
    res.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Length": info.size,
      "Content-Disposition": `attachment; filename="${path.basename(file)}"`,
    });
    return createReadStream(file).on("error", () => res.destroy()).pipe(res);
  }
  const crosshair = await createCrosshairSettings(installation?.profileDir || dataDir);
  const overlay = await createOverlaySettings(installation?.profileDir || dataDir);
  const crosshairMotion = await createMotionSettings(installation?.profileDir || dataDir);
  const desktop = await createDesktopSettings(installation?.profileDir || dataDir);
  const figurePaint = await createFigurePaint(installation?.profileDir || dataDir);
  const figureSkinPacks = await createFigureSkinPacks(installation?.profileDir || dataDir, {...skinPackOptions, paint: figurePaint});
  const figureEyePacks = await createFigureEyePacks(installation?.profileDir || dataDir, eyePackOptions);
  const figureModel = await createFigureModel(figureModelOptions.root || root, {...figureModelOptions,active:()=>figurePaint.state().baseModel});
  const statsProgress = createStatsProgress();
  const cfgs = await createCfgLibrary(installation?.profileDir || dataDir);
  const cs2Crosshair = await createCrosshairSettings(path.join(installation?.profileDir || dataDir, "cs2-crosshair"), crosshair.get());
  const crosshairState = () => ({ cs2Crosshair: cs2Crosshair.get(), crosshair: crosshair.get(), commands: crosshairCommands(crosshair.get()), exec: CROSSHAIR_EXEC, available: Boolean(crosshairConfigPath(detected.cs2)), overlayDefaults: DEFAULT_OVERLAY, gamePresets: CROSSHAIR_GAMES, presets: CROSSHAIR_PRESETS, styles: CROSSHAIR_STYLES, overlay: { ...overlay.get(), runtime: overlayRuntimeState(), notice: OVERLAY_NOTICE, noticeVersion: OVERLAY_NOTICE_VERSION }, motion: { ...crosshairMotion.get(), recoilPaused: RECOIL_PAUSED, notice: MOTION_NOTICE, noticeVersion: MOTION_NOTICE_VERSION, ranges: MOTION_RANGES, defaults: DEFAULT_MOTION, sprays: SPRAY_LIST.map(({ id, label, rpm, points }) => ({ id, label, rpm, points })), spray: motionSpray(crosshairMotion.get()), autoSpray: motionSpray({ pattern: "auto" }) } });
  /* CS2-Anzeigemodus aus cs2_video.txt, höchstens alle 10 Sekunden gelesen und nur bei eingeschaltetem Overlay. */
  let windowMode = "unknown", windowModeAt = 0;
  let overlayRuntime = { connected: false, paused: false, hotkey: null };
  let overlayRuntimeAt = 0;
  let desktopRuntime = { registered: null, key: "none", modifier: "none" }, desktopRuntimeAt = 0;
  /* Zuletzt von der Figur als Spiel erkanntes Programm (nur Prozessname und Grund), für „Kein Spiel“ in den Einstellungen. */
  let figureGame = { name: "", why: "" }, figureGameAt = 0;
  /* Installierte Schriftarten meldet die Figur (nur Familiennamen, nur im Arbeitsspeicher) für die Auswahl der Chat-Schrift. */
  let desktopFonts = [];
  let desktopCaptureFailed = false, desktopCpu = { value: null, at: 0 };
  const overlayRuntimeState = () => ({ ...overlayRuntime, connected: overlayRuntime.connected && Date.now() - overlayRuntimeAt < 15_000 });
  const refreshWindowMode = (force = false) => {
    if ((!force && !overlay.get().enabled) || Date.now() - windowModeAt < 10000) return;
    windowModeAt = Date.now();
    cs2WindowMode().then((mode) => { windowMode = mode; }, () => {});
  };
  /** Globales Overlay ohne Spiel-Paket; native Figur bestimmt Fenster/Bildschirm. */
  const scopeGsi = createScopeGsi();
  /* Spraymuster fürs bewegte Fadenkreuz: feste Waffe oder ("auto") die aktive eigene Waffe aus CS2-GSI. */
  // Wie die Sniper-Automatik: während einer Aufnahme keine GSI-Waffe verwenden.
  const readCs2Mouse = async () => {
    const library = detected.cs2 ? detected.cs2.split(/[\\/]steamapps[\\/]/i)[0] : "";
    return cs2MouseConvars([await steamClientDir(), path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Steam"), library]);
  };
  const SPRAY_TABLE = Object.freeze(Object.fromEntries(SPRAY_LIST.map(({ id, rpm, points }) => [id, { weapon: id, rpm, points }])));
  const motionSpray = (m) => RECOIL_PAUSED ? null : sprayFor(m?.pattern, games.has("cs2") && !active ? scopeGsi.state().gun : "");
  /* „Automatisch“ braucht die eigene GSI-Datei, auch wenn Rundentipps und Auto-Highlights aus sind. */
  const motionNeedsGsi = () => { const o = overlay.get(), m = crosshairMotion.get(); return !RECOIL_PAUSED && games.has("cs2") && o.enabled && o.accepted && m.enabled && m.accepted && m.pattern === "auto"; };
  const overlayState = () => {
    const o = overlay.get();
    const on = o.enabled && o.accepted;
    // Bewegtes Fadenkreuz nur mitgeben, wenn es an und bestätigt ist; sonst liest die Figur keine Eingaben.
    const m = crosshairMotion.get();
    // „Automatisch“: alle Muster der festen Tabelle mitgeben; die Figur fragt nur noch den Waffennamen schnell ab.
    const sprays = !RECOIL_PAUSED && m.pattern === "auto" && games.has("cs2") ? SPRAY_TABLE : undefined;
    // „Recoil nachzeichnen“ entfernt: kein Muster, kein CS2-genau, in CS2 keine Bewegung (liest dort keine Eingaben).
    const motionOn = on && m.enabled && m.accepted && !(RECOIL_PAUSED && cs2MotionApp(m.app));
    return { ...o, enabled: on, wanted: on, motion: motionOn ? { ...m, ...(RECOIL_PAUSED ? { exact: false, pattern: "" } : {}), spray: motionSpray(m), ...(sprays ? { sprays } : {}) } : null, sniperActive: !active && games.has("cs2") && scopeGsi.state().active, scopeFresh: scopeGsi.state().fresh, runtime: overlayRuntimeState(), crosshair: crosshair.get() };
  };
  /** Für die Figur: Chat-Overlay wie das Fadenkreuz nur mit CS2-Paket, bestätigt und nicht im echten Vollbild. */
  // Knopf „Overlay verschieben“: die Figur startet das Verschieben, sobald der Zähler steigt.
  let chatMoveRequest = 0;
  /* Chat-Übersetzer für alle Spiele (screen-chat.mjs): Kopfzeile für Programme ohne CS2-Chat-Datei. */
  const screenHeader = () => {
    const s = screenChat.state(), c = chatTranslator.state(), target = (c.language || "de").toUpperCase();
    const profile = s.profiles.find((p) => p.app === s.front);
    // „TecMon - Spielname - DE“ (Nutzerwunsch 13.12.2026): Name des markierten Spiels, dann die gewählte Übersetzungssprache.
    const head = (tail) => `TecMon - ${profile ? profile.label : "Chat"} - ${tail}`;
    if (s.error === "no-ocr") return { text: head("Windows-Texterkennung fehlt für diese Sprache"), warn: true };
    if (s.error && !s.running) return { text: head("Texterkennung startet neu …"), warn: true };
    if (c.engine === "error") return { text: head("Übersetzung fehlgeschlagen"), warn: true };
    if (c.engine === "download") return { text: head(`lade Sprachmodell ${target} …`), warn: false };
    return { text: head(target), warn: false };
  };
  const chatOverlayState = () => {
    const c = chatTranslator.state();
    const screen = screenChat.state();
    const screenOn = screen.enabled && screen.profiles.length > 0;
    const cs2On = games.has("cs2") && cs2ChatShown(c);
    if (!cs2On && !screenOn) return { enabled: false, move: chatMoveRequest }; // Zähler behalten: sonst startet Verschieben nach Wiedereinschalten erneut
    // Andere Spiele: Overlay nur über dem Programm, dessen Chat TecMon gerade liest (die Figur prüft den Vordergrund).
    if (!cs2On || (screen.reading && screen.front)) {
      const head = screenHeader();
      // Chat-Fenster für alle Spiele (Nutzerwunsch 13.12.2026): frei verschiebbar, auch auf einem anderen Bildschirm; die
      // Figur zeigt es nur, solange eines der markierten Spiele läuft (nur Prozessname, kein Zugriff auf das Spiel).
      // „Originalchat verdecken“ hat Vorrang vor dem Chat-Fenster, solange ein markiertes Spiel vorn liegt (PC-Test 13.12.2026:
      // das Chat-Fenster lag auf der neuesten Chatzeile, die Texterkennung las sie dann nicht mehr).
      const windowCovers = screenOn ? screenChat.covers() : [];
      if (screenOn && screen.window) return { enabled: true, window: true, cs2: false, apps: screenChat.apps(), covers: windowCovers, coverLines: windowCovers.length ? chatTranslator.overlayLines(c.look.seconds * 1000, 50) : [], coverLimit: c.look.lines, look: nativeLook(c.look), lines: chatTranslator.overlayLines(), header: head.text, warn: head.warn, move: chatMoveRequest };
      // Chat verdecken (Nutzerwunsch 13.12.2026): die Figur legt das Overlay über den unteren Teil des markierten Bereichs,
      // nur so hoch wie die frischen Zeilen (Anzeigedauer und Zeilen aus dem Overlay-Aussehen); ohne frische Zeilen nichts
      // verdeckt. Klappt das Ausblenden aus Fotos nicht, bleibt es das normale Overlay.
      const covers = screenOn ? screenChat.covers() : [];
      return { enabled: true, cs2: false, apps: screenChat.apps(), covers, coverLines: covers.length ? chatTranslator.overlayLines(c.look.seconds * 1000, 50) : [], coverLimit: c.look.lines, look: nativeLook(c.look), lines: chatTranslator.overlayLines(c.look.seconds * 1000, c.look.lines), header: head.text, warn: head.warn, move: chatMoveRequest };
    }
    const header = chatTranslator.overlayHeader();
    // Chat-Fenster: frei verschiebbar auf jedem Bildschirm, die Figur zeigt es nur, solange CS2 läuft; längerer Verlauf.
    // Overlay und Chat-Fenster haben getrennte Gestaltung (seit 04.12.2026); nur geprüfte Zahlen, Hexfarben und feste Formen.
    const look = nativeLook(c.window ? c.windowLook : c.look);
    if (c.window) return { enabled: true, window: true, look, lines: chatTranslator.overlayLines(), header: header.text, warn: header.warn, move: chatMoveRequest };
    refreshWindowMode(true);
    const covers = screenOn ? screenChat.covers() : [];
    return { enabled: windowMode === "borderless" || windowMode === "unknown", cs2: true, apps: screenOn ? screenChat.apps() : [], covers, coverLines: covers.length ? chatTranslator.overlayLines(c.look.seconds * 1000, 50) : [], coverLimit: c.look.lines, mode: windowMode, look, lines: chatTranslator.overlayLines(), header: header.text, warn: header.warn, move: chatMoveRequest };
  };
  /** Für die Figur: übersetzte Chatzeilen in der Sprechblase, unabhängig vom Overlay und vom Fenstermodus. */
  const chatBubbleState = () => {
    const c = chatTranslator.state();
    // Auch ohne CS2-Paket, wenn der Chat-Übersetzer für alle Spiele läuft.
    if (!c.bubble || !((games.has("cs2") && c.enabled) || screenChat.state().enabled)) return { enabled: false };
    return { enabled: true, lines: chatTranslator.bubbleLines() };
  };
  /*
   * Lineups üben (Nutzerentscheid 20.12.2026): eigene Übungs-cfgs mit setpos/setang (nur Übungsserver mit sv_cheats),
   * Pro-Lineups von tecmon.online für die Kaufzeit-Blase, Radarbilder von tecmon.online. Tasten weichen den Chat-Tasten aus;
   * chatTranslator entsteht weiter unten und wird erst bei Anfragen gebraucht.
   */
  let chatTranslator = null;
  const cs2CfgDir = () => { const log = consoleLogPath(detected.cs2); return log ? path.join(path.dirname(log), "cfg") : ""; };
  const lineupPractice = await createLineupPractice({
    dir: installation?.profileDir || dataDir,
    cfgDir: cs2CfgDir,
    chatKeys: () => chatTranslator?.state().keys || {},
    launchOptions: () => chatTranslator?.state().launchOptions,
    radarDir,
    allowed: () => games.has("cs2"),
    userAgent: `TecMon-Companion/${VERSION}`,
    request: webFetch,
    ...(engineSystem.lineups || {}),
  });
  /* Granaten-Pakete (Nutzerwunsch 29.12.2026): Standard-Smokes je Karte, nur auf Wunsch geladen, in der Kaufzeit mit Bild. */
  const grenadePacks = await createGrenadePacks({
    dir: installation?.profileDir || dataDir,
    allowed: () => games.has("cs2"),
    userAgent: `TecMon-Companion/${VERSION}`,
    request: webFetch,
    ...(engineSystem.grenades || {}),
  });
  /* Musik für CS2-Videos (Nutzerentscheid 31.12.2026): feste Titel, geladen erst, wenn ein Auftrag einen davon will. */
  const musicLibrary = createMusicLibrary({
    directory: path.join(installation?.profileDir || dataDir, "Musik"),
    userAgent: `TecMon-Companion/${VERSION}`,
    request: webFetch,
  });
  const radarPath = (map) => lineupPractice.radarPath(map) || radarFile(radarDir, map);
  const insights = await createInsightsStore(installation?.profileDir || dataDir);
  // Tipps, Sprüche und Videostatus der Figur in der gewählten Sprache; wirkt sofort nach einem Wechsel.
  const speech = createSpeech({ language: () => desktop.get().language });
  const packState = () => speech.run(() => grenadePacks.state());
  const lineupState = () => speech.run(() => lineupPractice.state());
  const pet = await createPet(installation?.profileDir || dataDir, { ...(now ? { now } : {}), speech });
  const tips = createGameTips({
    ...(now ? { now } : {}),
    speech,
    flavor: (category, text) => pet.flavor(category, text),
    radarPath,
    enabled: (id) => gsi.feature(id),
    insights: (steamId) => insights.get(steamId),
    lineups: (map, side) => (games.has("cs2") ? lineupPractice.proLineups(map, side) : []),
    grenades: grenadePacks,
    grenadeHold: () => gsi.grenadeHold,
  });
  // Dota 2: eigene GSI-Einstellungen (eigenes Token) im Unterordner, gleiche Regeln wie CS2.
  const dotaDir = path.join(installation?.profileDir || dataDir, "dota2");
  const dotaGsi = await createGsiSettings(dotaDir);
  const dotaTips = createDotaTips({
    ...(now ? { now } : {}),
    speech,
    flavor: (category, text) => pet.flavor(category, text),
    enabled: (id) => dotaGsi.feature(id),
  });
  let dotaError = "";
  async function syncDotaConfig() {
    dotaError = "";
    try {
      if (dotaGsi.enabled && games.has("dota2")) await installDotaGsiConfig(detected.dota2, dotaGsi.token);
      else await removeDotaGsiConfig(detected.dota2);
    } catch (error) {
      dotaError = error.message;
    }
  }
  if (dotaGsi.enabled) await syncDotaConfig();
  function dotaState() {
    return {
      enabled: dotaGsi.enabled,
      available: !!dotaGsiConfigPath(detected.dota2),
      error: dotaError,
      features: DOTA_FEATURES.map(({ id, label }) => ({ id, label, enabled: dotaGsi.feature(id) })),
      ...dotaTips.state(),
    };
  }
  /* Highlight-Video nach dem Match: standardmäßig an (seit 23.11.2026), fragt erst nach Matchende und geschlossenem CS2. */
  const demoFetch = createDemoFetch({ fetch: fetchDemo });
  // Fortnite-Paket: nur eigene Replay-Dateien aus dem festen Ordner, nie das laufende Spiel.
  const fortniteReplays = createFortniteReplays();
  const auto = await createAutoHighlights({
    dir: installation?.profileDir || dataDir,
    ...(now ? { now } : {}),
    isRunning: engineSystem.auto?.isRunning || (process.platform === "win32" ? isProcessRunning : async () => false),
    busy: () => active,
    defaultEnabled: cs2Defaults,
    fetchLatest: (options) => {
      if (!ownDownload()) throw new Error("Das automatische Video braucht den installierten Windows-Companion.");
      return (engineSystem.auto?.fetchLatest || downloadLatestDemo)({ ...options, cacheDir: engineCache, system: engineSystem.download });
    },
    openPage: (id) => {
      // Zuletzt verbundene TecMon-Seite öffnen; sie holt die Demo über die Bridge.
      const device = bridge.state().devices.at(-1);
      const page = `${device?.origin || "https://tecmon.online"}/games/cs2/replay?companion-auto=${id}#replay-load`;
      if (engineSystem.auto?.openPage) return engineSystem.auto.openPage(page);
      console.log("Browser öffnen:", page.replace(/\?.*$/, ""));
      openUrl(page);
    },
  });
  /* Noch nicht ausgewertete Matches: beim Schließen von CS2 „Stats hochladen?“ fragen (recent-matches-v1). */
  const autoBusy = () => {
    const s = auto.state();
    return Boolean(s.offer || (s.run && !["done", "error"].includes(s.run.status)));
  };
  const statsBacklog = await createStatsBacklog({
    dir: installation?.profileDir || dataDir,
    ...(now ? { now } : {}),
    isRunning: engineSystem.backlog?.isRunning || engineSystem.auto?.isRunning || (process.platform === "win32" ? isProcessRunning : async () => false),
    confirmStopped: engineSystem.backlog?.isRunning || engineSystem.auto?.isRunning || (process.platform === "win32" ? processQuery : async () => false),
    busy: () => active,
    blocked: autoBusy,
    ownCs2: () => ownCs2,
    listMatches: () => {
      if (!ownDownload()) throw new Error("Die Match-Liste braucht den installierten Windows-Companion.");
      return (engineSystem.backlog?.listMatches || listRecentMatches)({
        directory: path.join(dataDir, "Match-Infos"),
        cacheDir: engineCache,
        system: engineSystem.download,
      });
    },
    openPage: (allowed) => {
      const device = bridge.state().devices.at(-1);
      const page = `${device?.origin || "https://tecmon.online"}/games/cs2/replay?companion-stats=1#replay-stats`;
      if (engineSystem.backlog?.openPage) return engineSystem.backlog.openPage(page);
      console.log("Browser öffnen:", page.replace(/\?.*$/, ""));
      return openUrlChecked(page, spawn, allowed);
    },
  });
  const autoTimer = setInterval(() => {
    scenes.tick().catch(() => {});
    if (games.has("cs2")) auto.tick().catch(() => {});
    if (games.has("cs2") && installation) statsBacklog.tick().catch(() => {});
  }, engineSystem.auto?.every || 10_000);
  autoTimer.unref?.();
  let gsiError = "";
  function gsiWanted() { return gsi.enabled || auto.enabled || (overlay.get().enabled && overlay.get().autoSniper) || motionNeedsGsi(); }
  async function syncGsiConfig() {
    gsiError = "";
    try {
      // Rundentipps und Auto-Highlights lesen dieselbe GSI-Datei; sie bleibt, solange eins davon an ist.
      if (gsiWanted()) await installGsiConfig(detected.cs2, gsi.token);
      else await removeGsiConfig(detected.cs2);
    } catch (error) {
      gsiError = error.message;
    }
  }
  // Fehlt CS2 auf dem PC, gibt es nichts anzulegen; das ist kein Fehler der Rundentipps.
  if (gsiWanted() && detected.cs2) await syncGsiConfig();
  function gsiState() {
    const cs = tips.state();
    const dota = dotaGsi.enabled ? dotaTips.state() : null;
    // Die Figur zeigt die Tipps des Spiels, das zuletzt Daten geschickt hat.
    const dotaActive = !!dota?.connected && (!cs.connected || dota.lastSeen > cs.lastSeen);
    return {
      enabled: gsi.enabled,
      available: !!gsiConfigPath(detected.cs2),
      error: gsiError,
      features: FEATURES.map(({ id, label, notice }) => ({ id, label, enabled: gsi.feature(id), ...(notice ? { notice } : {}) })),
      insights: insights.summary(),
      ...cs,
      ...(dotaActive
        ? {
            dotaActive: true,
            quiet: dota.quiet,
            photo: null,
            // Eigene Nummern, damit die Figur Dota- und CS2-Tipps nicht verwechselt.
            tip: dota.tip ? { ...dota.tip, id: 1e9 + dota.tip.id } : cs.tip,
          }
        : {}),
    };
  }
  async function readGsiBody(req, res) {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 262144) {
        json(res, 413, { error: "Zu groß." });
        return null;
      }
    }
    try {
      return JSON.parse(body);
    } catch {
      json(res, 400, { error: "Ungültige Daten." });
      return null;
    }
  }
  async function dotaGsiRequest(req, res) {
    // Dota 2 schickt kein Origin; Browser-Anfragen tragen immer eins.
    if (req.method !== "POST" || req.headers.origin) return json(res, 403, { error: "Nur für Dota 2 vorgesehen." });
    const payload = await readGsiBody(req, res);
    if (!payload) return;
    if (!dotaGsi.matches(payload?.auth?.token)) return json(res, 401, { error: "Falsches Token." });
    // Zuschauer-/Replay-Daten (beide Teams) verwirft cleanDotaPayload; während einer Aufnahme nichts annehmen.
    const data = cleanDotaPayload(payload);
    if (dotaGsi.enabled && !active && data) dotaTips.ingest(data);
    return json(res, 200, { ok: true });
  }
  async function gsiRequest(req, res) {
    // CS2 schickt weder Origin noch Sitzungstoken; Browser-Anfragen tragen immer ein Origin.
    if (req.method !== "POST" || req.headers.origin)
      return json(res, 403, { error: "Nur für CS2 vorgesehen." });
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 262144) return json(res, 413, { error: "Zu groß." });
    }
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      return json(res, 400, { error: "Ungültige Daten." });
    }
    if (!gsi.matches(payload?.auth?.token)) return json(res, 401, { error: "Falsches Token." });
    // Während einer Demo-Aufnahme sendet CS2 die Daten des aufgenommenen Spielers: ignorieren.
    if (!active) scopeGsi.ingest(payload); else scopeGsi.clear();
    if (!active) chatTranslator.observeSide(payload);
    if (gsi.enabled && !active) tips.ingest(payload);
    if (!active && games.has("cs2")) auto.observe(payload);
    return json(res, 200, { ok: true });
  }
  /* Eigene TecMon-Engine: Download und Aufnahme ohne CS Demo Manager und ohne Datenbank. */
  const engineCache = installation ? path.join(path.dirname(installation.profileDir), "engine") : path.join(dataDir, "engine");
  // CS2-Chat-Übersetzer: liest nur console.log (-condebug), übersetzt lokal (Bergamot), nichts verlässt den PC.
  // Genauer Übersetzer (Nutzerentscheid 12.12.2026): Gemma über llama.cpp, nur als freiwilliger Download, sonst Bergamot.
  const gemma = await createGemma({ dir: engineCache, run: runTool, ...(engineSystem.gemma || {}) });
  let screenChat = null;
  chatTranslator = await createChatTranslator({
    precise: gemma,
    dir: installation?.profileDir || dataDir,
    cacheDir: engineCache,
    cs2Exe: detected.cs2,
    busy: () => active,
    defaultEnabled: cs2Defaults,
    // Moderation wie beim Chat aller Spiele (screenChat entsteht direkt danach, Aufruf erst bei neuen Zeilen).
    moderate: (name, text) => (screenChat ? screenChat.moderateCs2(name, text) : { text, keep: [], raw: false }),
    ...(engineSystem.chat || {}),
  });
  // Übungs-cfgs mit den aktuellen Tasten neu schreiben (Chat-Tasten oder CS2-Ordner können sich geändert haben).
  if (games.has("cs2")) lineupPractice.rewrite().catch(() => {});
  // Chat-Übersetzer für alle Spiele (Nutzerentscheid 12.12.2026): liest nur den markierten Chatbereich per Windows-Texterkennung.
  screenChat = await createScreenChat({
    dir: installation?.profileDir || dataDir,
    onChat: (chat) => chatTranslator.addChat(chat),
    // Nach dem Ausblenden eines Spielers seine schon gezeigten Zeilen sofort aus Overlay und Chat-Fenster nehmen.
    onBlocked: (test) => chatTranslator.forget(test),
    busy: () => active,
    ...(engineSystem.screenChat || {}),
  });
  /* Leistungs-Presets und Leistungstest (Nutzerwunsch 17.12.2026): stellen nur Figur, Übersetzerstufe und Lese-Pause um.
     Der Test misst nur und schlägt vor; umgestellt wird erst nach Klick. Nie während eines Spiels, einer Aufnahme oder
     eines Downloads. */
  const perf = await createPerformance({
    dir: installation?.profileDir || dataDir,
    current: () => {
      const d = desktop.get(), g = gemma.state();
      return {
        figure: { quality: d.quality, motion: d.motion, animate: d.animate, followMouse: d.followMouse, gameEconomy: d.gameEconomy },
        translator: { mode: g.mode, economyFast: g.economyFast },
        chat: { interval: screenChat.state().interval },
      };
    },
    ready: () => { const g = gemma.state(); return { exact: g.installed === true, balanced: g.balanced?.installed === true }; },
    applyPlan: async (plan) => {
      await desktop.set(plan.figure || {});
      const g = gemma.state();
      const mode = plan.translator?.mode;
      if (mode && mode !== g.mode) await gemma.setMode(mode).catch(() => {}); // Modell fehlt: Stufe bleibt
      if (typeof plan.translator?.economyFast === "boolean" && plan.translator.economyFast !== g.economyFast) await gemma.setEconomyFast(plan.translator.economyFast);
      if (plan.chat?.interval) await screenChat.setSettings({ interval: plan.chat.interval });
    },
    busy: () => {
      if (active) return "Gerade läuft eine Aufnahme, ein Download oder ein Update. Danach erneut versuchen.";
      if (figureGame.name && Date.now() - figureGameAt < 15_000) return `${figureGame.name} läuft. Den Leistungstest bitte vor dem Spiel starten.`;
      if (gemma.state().download) return "Ein Übersetzer-Modell wird gerade geladen. Danach erneut versuchen.";
      return "";
    },
    benchTranslator: async (key, samples) => {
      if (key === "fast") return chatTranslator.benchmark(samples);
      return gemma.benchmark(key === "exact" ? "model" : "balanced", samples, chatTranslator.state().language || "de");
    },
  });
  // Im Setup gewählt: einmal beim Start anwenden (Fehler stören den Start nicht).
  perf.applyPending().catch((error) => console.error(`Leistungs-Preset: ${error.message}`));
  // Scoreboard für alle Spiele (Nutzerentscheid 12.12.2026): eigene Scoreboard-Taste je Spiel, nur eigene Werte.
  const gameScoreboard = await createGameScoreboard({
    dir: path.join(installation?.profileDir || dataDir, "scoreboard"),
    paused: GAME_SCOREBOARD_PAUSED,
    ...(engineSystem.gameScoreboard || {}),
  });
  /** Skin-Tausch für Video-Szenen (skin-swap-v1): freiwilliges Addon, standardmäßig aus. */
  const skinSwap = await createSkinSwap({ dir: installation?.profileDir || dataDir });
  // Bis 0.40 nachgeladener fremder Rewriter: eigener Cache-Ordner, wird nicht mehr gebraucht.
  await rm(path.join(engineCache, "skin-swap"), { recursive: true, force: true }).catch(() => {});
  /** Agenten-Tausch (agent-swap-v1) mit dem mitgelieferten TecMon-Demo-Rewriter. */
  const agentSwap = await createAgentSwap({
    dir: installation?.profileDir || dataDir,
    ...(engineSystem.agentSwap || {}),
  });
  /**
   * HLAE vor jedem CS2-Start mit HLAE auf die Manifest-Version bringen. Alte
   * AfxHookSource2-Versionen brechen nach CS2-Updates mit „Problem in …ViewModel.cpp“
   * ab; die Ersteinrichtung lädt HLAE nur einmal. Einmal je Prozess, nach einem
   * Fehler beim nächsten Mal erneut; ein Fehler hält die Aufnahme nicht auf.
   */
  // Fehler der Prozessabfrage dürfen nie als „Spiel ist geschlossen“ gelten.
  async function externalBlocked() {
    if (videoTools.busy) return "Video-Werkzeuge werden gerade installiert.";
    if (clips.state().recording || clipBranding || demoFetch.running)
      return "Clip-Puffer, Verarbeitung oder Download läuft. Nach Abschluss erneut prüfen.";
    for (const name of ["cs2.exe", "hlae.exe", "ffmpeg.exe", "ffprobe.exe"]) {
      const output = await runTool("tasklist.exe", ["/fi", `imagename eq ${name}`, "/fo", "csv", "/nh"], { timeout: 15_000 });
      if (output.toLowerCase().includes(`"${name}"`)) return `${name} läuft. Update wartet auf das Programmende.`;
    }
    return "";
  }
  const external = engineSystem.externalUpdates || (installation?.hlaeExe && installation?.ffmpegExe && process.platform === "win32" && !engineSystem.recorder
    ? await createExternalUpdates({
      directory: installation.profileDir,
      manageMissing: false,
      blocked: externalBlocked,
      prepare: () => recoverExternalTools(root),
      installed: async (name) => name === "hlae"
        ? (existsSync(installation.hlaeExe) && existsSync(path.join(path.dirname(installation.hlaeExe), "x64", "AfxHookSource2.dll")) ? installedHlaeVersion(path.dirname(installation.hlaeExe)) : "")
        : ffmpegVersion(await runTool(installation.ffmpegExe, ["-version"], { timeout: 15_000 }).catch(() => "")),
      install: (name, item, progress) => {
        const expected = path.join(root, "tools", name, name === "hlae" ? "hlae.exe" : path.join("bin", "ffmpeg.exe"));
        const configured = name === "hlae" ? installation.hlaeExe : installation.ffmpegExe;
        if (path.resolve(configured).toLowerCase() !== path.resolve(expected).toLowerCase()) throw new Error("Eigener Tool-Pfad: bitte die verwaltete Installation verwenden.");
        return installExternalTool({ root, name, item, run: runTool, progress, canInstall: async () => !await externalBlocked() });
      },
    }) : null);
  let externalRequested = false;
  async function externalUpdateTick(options = {}) {
    if (!external) return null;
    externalRequested ||= options.force === true;
    if (active || externalBusy) return external.defer("Aufnahme oder Download läuft. Prüfung folgt nach Abschluss.");
    // Vor dem ersten await reservieren: parallele Jobs können keine Tools laden.
    active = externalBusy = true;
    try { const result = await external.run({ ...options, force: externalRequested }); if (!result.message.startsWith("Zurückgestellt:")) externalRequested = false; return result; }
    finally { active = externalBusy = false; }
  }
  let hlaeChecked = null;
  const ensureHlae = async (log) => {
    // Preserve the optional stats-only installation from setup.
    if (!installation || !existsSync(installation.hlaeExe)) return;
    if (external) {
      if (!external.state().auto) return;
      externalBusy = true;
    }
    try {
      if (external) {
        await external.run({ progress: log, force: true });
        // GitHub-API nicht erreichbar? Die im Companion geprüfte Mindestversion bleibt nutzbar.
        const reason = await externalBlocked();
        if (reason) { log(`Tool-Update wartet: ${reason}`); return; }
      }
      const update = engineSystem.hlaeUpdate || (installation && process.platform === "win32" ? updateHlae : null);
      if (!update || !installation) return;
      hlaeChecked ||= update({ root, hlaeExe: installation.hlaeExe, run: runTool, progress: log }).catch((error) => {
        hlaeChecked = null;
        throw error;
      });
      await hlaeChecked.catch((error) => log(`HLAE-Update fehlgeschlagen (${error.message}). Installierte Version bleibt erhalten; unter „Updates & Info“ erneut prüfen.`));
    } finally { if (external) externalBusy = false; }
  };
  /**
   * Video-Aufnahme nachinstallieren (Setup „Nur Stats und Tipps“, Nutzerwunsch 25.11.2026): HLAE und
   * FFmpeg nur aus dem Manifest vom Originalanbieter, SHA256 geprüft, wie bei der Einrichtung.
   * Fehlende Tools stehen in /api/state (`videoTools`); Aufnahmen melden sie über internalProblem().
   */
  const videoTools = { installed: { hlae: false, ffmpeg: false }, busy: false, message: "", error: "" };
  const readVideoTools = async () => {
    if (!installation) return;
    for (const [name, exe] of [["hlae", installation.hlaeExe], ["ffmpeg", installation.ffmpegExe]])
      videoTools.installed[name] = await stat(exe).then((s) => s.isFile(), () => false);
  };
  await readVideoTools();
  /* Spiel-Pakete mit dem Werkzeug-Paket „Highlights & Clips“ (Nutzerentscheid 13.12.2026): installiert, sobald FFmpeg da ist;
     mit CS2-Paket gehört HLAE dazu (`partial`, wenn es fehlt). Zustand nur aus den Programmdateien. */
  const gamesState = () => games.state().map((g) => g.kind !== "tools" ? g : {
    ...g,
    available: !!installation,
    installed: !!installation && videoTools.installed.ffmpeg,
    partial: !!installation && videoTools.installed.ffmpeg && games.has("cs2") && !videoTools.installed.hlae,
    busy: videoTools.busy,
  });
  const highlightTools = () => ["ffmpeg", ...(games.has("cs2") ? ["hlae"] : [])];
  /** Werkzeug-Paket entfernen: nur die eigenen Ordner tools/ffmpeg und tools/hlae, nie Videos oder fremde Pfade. */
  async function removeVideoTools() {
    if (!installation) throw new Error("Das Paket gibt es nur im installierten Windows-Companion.");
    if (active || externalBusy || videoTools.busy || clipBranding) throw new Error("Gerade läuft eine Aufnahme, ein Download oder ein Tool-Update. Danach erneut versuchen.");
    if (clips.state().enabled) await clips.setSettings({ enabled: false });
    active = externalBusy = true;
    try {
      // Nur die eigenen Ordner im Programmordner löschen, nie einen Pfad aus der Installationsdatei (PC-Test 13.12.2026).
      const tools = path.resolve(programDir, "tools");
      let skipped = 0;
      for (const [name, dir] of [["hlae", path.dirname(installation.hlaeExe)], ["ffmpeg", path.dirname(path.dirname(installation.ffmpegExe))]]) {
        if (path.resolve(dir) !== path.join(tools, name)) { skipped++; continue; }
        await rm(path.join(tools, name), { recursive: true, force: true });
      }
      return skipped;
    } finally {
      await readVideoTools().catch(() => {});
      active = externalBusy = false;
    }
  }
  function installVideoTools(names) {
    if (!installation) throw new Error("Die Video-Aufnahme gibt es nur im installierten Windows-Companion.");
    const install = engineSystem.videoTools || (process.platform === "win32" ? ensureVideoTools : null);
    if (!install) throw new Error("Die Video-Aufnahme gibt es nur unter Windows.");
    if (videoTools.busy) return;
    if (active || externalBusy) throw new Error("Gerade läuft eine Aufnahme, ein Download oder ein Tool-Update. Danach erneut versuchen.");
    active = externalBusy = true;
    Object.assign(videoTools, { busy: true, error: "", message: "Download wird vorbereitet …" });
    (async () => {
      try {
        await install(root, runTool, (message) => { videoTools.message = String(message).slice(0, 200); }, ...(names ? [names] : []));
        await readVideoTools();
        videoTools.message = names && !names.includes("hlae") ? "Highlights & Clips ist installiert." : "Video-Aufnahme ist installiert.";
      } catch (error) {
        videoTools.error = error?.message || "Installation fehlgeschlagen.";
        videoTools.message = "";
      } finally {
        await readVideoTools().catch(() => {});
        videoTools.busy = false;
        active = externalBusy = false;
      }
    })();
  }
  /** Updates ohne Klick installieren, sobald nichts läuft. Standardmäßig an, unter „Updates & Info“ abschaltbar. */
  const updatesFile = path.join(installation?.profileDir || dataDir, "updates.json");
  let autoInstall = true;
  try {
    autoInstall = JSON.parse(await readFile(updatesFile, "utf8")).auto !== false;
  } catch {
    /* Standard: automatisch */
  }
  const ownDownload = () =>
    !!installation && (process.platform === "win32" || !!engineSystem.download || downloadDemo !== downloadValveDemo);
  /** Grund, warum eine Aufnahme nicht geht; "" = bereit. */
  const recordingProblem = async (whole) => {
    for (const spec of recordedJobs(whole)) {
      const problem = await problemOf(spec);
      if (problem) return problem;
    }
    return "";
  };
  const problemOf = async (spec) =>
    !engineSystem.recorder
      ? await internalProblem(installation, detected.cs2, spec)
      : !installation
        ? "Aufnahmen brauchen den installierten Windows-Companion."
        : jobSlots(spec)
          ? ""
          : SLOTS_MISSING;
  const demoName = (code) => `match730_${decodeShareCode(code).matchId}.dem`;
  /** Kurze Prüfung statt neuem Download: vorhanden, nicht leer und wirklich eine entpackte CS2-Demo. */
  async function usableDemo(file) {
    const handle = await open(file, "r").catch(() => null);
    if (!handle) return false;
    try {
      const info = await handle.stat();
      const head = Buffer.alloc(8);
      const { bytesRead } = await handle.read(head, 0, 8, 0);
      return info.isFile() && info.size > 1024 && bytesRead === 8 && head.equals(Buffer.from("PBDEMS2\0"));
    } catch {
      return false;
    } finally {
      await handle.close().catch(() => {});
    }
  }
  /** Schon geladene Valve-Demo desselben Matches wiederverwenden (gleicher Dateiname aus der Match-ID). */
  async function knownDemo(code) {
    let name;
    try {
      name = demoName(code);
    } catch {
      return "";
    }
    const root = path.join(dataDir, "Downloads");
    for (const entry of await readdir(root, { withFileTypes: true }).catch(() => [])) {
      if (!entry.isDirectory() || !JOB_DIR.test(entry.name)) continue;
      const file = path.join(root, entry.name, name);
      if (await usableDemo(file)) return file;
    }
    return "";
  }
  /** `browserDemo`: Originaldemo, die die Webseite zum Sharecode mitgeschickt hat (demo-reuse-v1). */
  async function fetchJobDemo({ code, directory, entry, browserDemo = "" }) {
    const known = await knownDemo(code);
    if (known) {
      if (browserDemo) await rm(path.dirname(browserDemo), { recursive: true, force: true }).catch(() => {});
      // Die Löschfrist geladener Demos (scene-cleanup.mjs) zählt ab der letzten Nutzung.
      await utimes(known, new Date(), new Date()).catch(() => {});
      entry.log += "\nDemo dieses Matches liegt schon auf dem PC.";
      entry.engine = "tecmon";
      return known;
    }
    if (browserDemo) {
      // Unter der Match-ID ablegen: Der nächste Auftrag zu diesem Match findet sie dann ohne Übertragung.
      await mkdir(directory, { recursive: true });
      const file = path.join(directory, demoName(code));
      await rename(browserDemo, file);
      await rm(path.dirname(browserDemo), { recursive: true, force: true }).catch(() => {});
      entry.log += "\nDemo aus dem Browser übernommen, kein neuer Download.";
      entry.engine = "tecmon";
      return file;
    }
    if (!ownDownload()) throw new Error("Demo-Downloads brauchen den installierten Windows-Companion.");
    const demo = await downloadDemo({
      code,
      directory,
      cacheDir: engineCache,
      log: (message) => {
        entry.log += `\n${message}`;
      },
      system: engineSystem.download,
    });
    entry.engine = "tecmon";
    return demo;
  }
  /** Je Demo Share-Code und/oder mitgeschickte Datei (multi-demo-v1); ohne beides gibt es nichts aufzunehmen. */
  function demoSources(spec, ids) {
    if (ids !== undefined && (!Array.isArray(ids) || ids.length !== spec.demos.length || ids.some((id) => id !== null && typeof id !== "string")))
      throw new Error("Ungültige Demo-Liste.");
    const sent = (ids || []).filter(Boolean);
    if (new Set(sent).size !== sent.length) throw new Error("Ungültige Demo-Liste.");
    return spec.demos.map((d, i) => {
      if (!d.shareCode && !ids?.[i]) throw new Error("Sharecode oder die Originaldemo aus dem Browser fehlt.");
      return { code: d.shareCode || "", id: ids?.[i] || "" };
    });
  }
  function consumeDemos(owner, several) {
    browserFiles.check(owner, several.filter((d) => d.id).map((d) => d.id));
    return several.map((d) => (d.id ? browserFiles.consume(owner, d.id) : ""));
  }
  /** Lädt alle Demos nacheinander, bevor CS2 zum ersten Mal startet. Fehlt eine, steht an ihrer Stelle "". */
  async function fetchDemos(job, several, uploaded) {
    const found = [];
    for (const [index, { code }] of several.entries()) {
      job.demo = index + 1;
      if (!code) {
        found.push(uploaded[index]);
        continue;
      }
      const entry = { id: randomUUID(), code, status: "downloading", log: "", demo: "" };
      downloads.set(entry.id, entry);
      try {
        entry.demo = await fetchJobDemo({ code, directory: path.join(dataDir, "Downloads", entry.id), entry, browserDemo: uploaded[index] });
        entry.status = "done";
      } catch (error) {
        entry.status = "error";
        entry.log += `\n${error.message}`;
        skipDemo(job, index, error.message);
      }
      found.push(entry.demo);
    }
    job.demo = 0;
    if (!found.some(Boolean)) throw new Error(job.skipped[0]?.reason || "Keine der Demos ließ sich laden.");
    return found;
  }
  let pickingFile = false;
  const json = (res, code, value) => {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(value));
  };
  async function checkDemo(demo) {
    if (!path.isAbsolute(demo) || !/\.dem$/i.test(demo) || !(await stat(demo)).isFile())
      throw new Error("Bitte eine entpackte CS2-Demo (.dem) angeben.");
    const handle = await open(demo, "r");
    try {
      const header = Buffer.alloc(8);
      await handle.read(header, 0, 8, 0);
      if (header.toString() !== "PBDEMS2\0") throw new Error("Keine CS2-Demo.");
    } finally {
      await handle.close();
    }
  }
  /** `input.demo` = eine Demo; `input.demos` = bei mehreren je Demo ein Pfad oder "" für eine, die sich nicht laden ließ (multi-demo-v1). */
  async function record(job, input) {
    const demo = typeof input.demo === "string" ? input.demo : "";
    const problem = await recordingProblem(job.job);
    if (problem) throw new Error(problem);
    if (!input.demos) await checkDemo(demo);
    if (!installation) throw new Error("Für CS2-Videos wird der installierte Windows-Companion benötigt.");
    job.status = "preparing";
    job.log += "\nVersionierte TecMon-Visuals laden und feste SHA-256-Prüfsummen prüfen …";
    let assets = await loadAssets(path.join(installation.profileDir, "Branding"));
    const motion = await loadMotion(path.join(installation.profileDir, "Branding"));
    if (motion) assets = { ...assets, motion };
    else job.log += "\nAnimiertes Intro nicht erreichbar, statisches TecMon-Intro wird genutzt.";
    const output = path.join(dataDir, job.id);
    await mkdir(output, { recursive: true });
    if (input.demos) await recordDemos(job, input, output);
    else {
      await recordDemo(job, job.job, { demo, quality: input.quality, output });
      await writeFile(path.join(output, "tecmon-job.json"), JSON.stringify(job.job, null, 2));
    }
    return finishRecording(job, output, assets);
  }
  /**
   * Nimmt Demo für Demo auf, jede in ihrem eigenen Ordner, und legt danach alles zu einem Auftrag zusammen. Lässt sich eine Demo nicht
   * laden oder aufnehmen, entsteht das Video aus den übrigen; der Grund steht im Fortschritt.
   */
  async function recordDemos(job, { demos, quality }, output) {
    const whole = job.job, kept = [];
    let failed = 0, last = null;
    for (const [index, demo] of demos.entries()) {
      if (!demo) continue;
      if (failed >= GIVE_UP) {
        skipDemo(job, index, "Nach zwei Fehlern hintereinander hat TecMon CS2 nicht noch einmal gestartet.");
        continue;
      }
      job.demo = index + 1;
      const folder = path.join(output, demoDir(index));
      try {
        await checkDemo(demo);
        await mkdir(folder, { recursive: true });
        job.log += `\nDemo ${index + 1} von ${demos.length}`;
        await recordDemo(job, demoJob(whole, index).job, { demo, quality, output: folder });
        kept.push(index);
        failed = 0;
      } catch (error) {
        last = error;
        failed += 1;
        skipDemo(job, index, error.message);
        // Den Bericht behalten, die unfertigen Aufnahmen nicht.
        await rename(path.join(folder, "recording-diagnostics.txt"), path.join(output, `recording-diagnostics-${index + 1}.txt`)).catch(() => {});
        await rm(folder, { recursive: true, force: true }).catch(() => {});
      }
    }
    job.demo = 0;
    if (!kept.length) throw last || new Error("Keine der Demos ließ sich laden.");
    job.job = keepDemos(whole, kept);
    await writeFile(path.join(output, "tecmon-job.json"), JSON.stringify(job.job, null, 2));
    await collectTakes({ original: whole, job: job.job, kept, output, fileName: sequenceFile });
  }
  function skipDemo(job, index, message) {
    job.skipped.push({ demo: index + 1, reason: message });
    job.log += `\nDemo ${index + 1} fehlt im Video: ${message}`;
  }
  /** Eine Demo aufnehmen: `spec` ist ihr Auftrag, die Szenen liegen danach als einzelne MP4 in `output`. */
  async function recordDemo(job, spec, { demo, quality, output }) {
    // Agenten- und Skin-Tausch: Aufnahme aus einer umgeschriebenen Kopie, das Original bleibt unverändert.
    const skins = hasSkins(spec) && skinSwap.enabled;
    if (hasSkins(spec) && !skinSwap.enabled) job.log += "\nSkin-Tausch ist im Companion aus; das Video zeigt die echten Skins.";
    if ((hasAgents(spec) || skins) && job.status !== "recording") job.status = "preparing";
    const swapCopy = await agentSwap.rewrite(spec, {
      input: demo,
      original: demo,
      skins,
      log: (message) => {
        job.log += `\n${message}`;
      },
    });
    const source = swapCopy || demo;
    const config = path.join(output, "recording.json");
    const cameras = jobCameras(spec, randomUUID);
    if (cameras.length && !installation)
      throw new Error("Freecam-Kamerapunkte benötigen den installierten Windows-Companion.");
    const recording = recordingConfig(spec, source, output, quality, cameras);
    job.rawDir = recording.outputFolderPath;
    job.sceneCount = recording.sequences.length;
    recording.concatenateSequences = false; // Keep exact scene boundaries for player labels.
    if (installation)
      recording.ffmpegSettings = {
        ...recording.ffmpegSettings,
        customLocationEnabled: true,
        customExecutableLocation: installation.ffmpegExe,
      };
    await writeFile(config, JSON.stringify(recording, null, 2));
    {
      job.engine = "tecmon";
      job.status = "recording";
      job.log += "\nEigene TecMon-Aufnahme.";
      await ensureHlae((message) => {
        job.log += `\n${message}`;
      });
      const startedAt = Date.now();
      ownCs2 = true;
      try {
        await recordInternal({
          recording,
          job: spec,
          demo: source,
          installation,
          cs2Exe: detected.cs2,
          cameras,
          cacheDir: engineCache,
          log: (message) => {
            job.log += `\n${message}`;
          },
          system: engineSystem.recorder,
          hide: hiddenCapture.start,
          onHidden: (on) => {
            job.hidden = on;
          },
        });
      } catch (error) {
        let pluginLog = "";
        try {
          if (detected.cs2) pluginLog = await readFile(path.join(path.dirname(detected.cs2), "csdm.log"), "utf8");
        } catch {
          /* optional diagnostics */
        }
        const crash = await crashSince(detected.cs2, startedAt);
        // Den ursprünglichen Fehler erhalten; ein Dump ist allein keine Ursachenanalyse.
        await writeFile(path.join(output, "recording-diagnostics.txt"), [
          `Aufnahmestart: ${new Date(startedAt).toISOString()}`,
          `Fehler: ${error.message}`,
          `CS2-Fehlerbericht: ${crash || "keiner"}`,
          "", "Plugin-Protokoll:", pluginLog,
        ].join("\n"), "utf8").catch(() => {});
        throw new Error(recordingFailure(error, pluginLog, crash));
      } finally {
        ownCs2 = false;
        await agentSwap.cleanup(swapCopy);
      }
    }
  }
  /** Musik ist eine Zugabe: Lässt sich der Titel nicht laden, entsteht das Video ohne ihn, und der Grund steht im Protokoll. */
  async function openMusic(job) {
    const wish = job.job.branding.music;
    if (!wish) return null;
    job.log += "\nMusik wird geladen …";
    try {
      const main = await musicLibrary.open(wish.track);
      // Eigene Titel einzelner Abschnitte: Fehlt einer, läuft dort der Haupttitel.
      const scenes = job.job.sequences.map((s) => s.track);
      const more = new Map(await Promise.all([...new Set(scenes.filter(Boolean))].map(async (id) => {
        try { return [id, await musicLibrary.open(id)]; } catch (error) {
          job.log += `\nEin Titel ließ sich nicht laden, dort läuft der Haupttitel. ${error.message}`;
          return [id, main];
        }
      })));
      return more.size ? { ...main, scenes: scenes.map((id) => more.get(id) ?? main) } : main;
    } catch (error) {
      job.log += `\nDie Musik ließ sich nicht laden, das Video entsteht ohne sie. ${error.message}`;
      return null;
    }
  }
  async function finishRecording(job, output, assets) {
    // /bridge/video liest die fertige MP4 aus diesem Ordner.
    job.output = output;
    job.status = "branding";
    const final = await renderVideo({
      job: job.job,
      music: await openMusic(job),
      directory: output,
      assets,
      motion: assets.motion || null,
      ffmpeg: installation.ffmpegExe,
      launcher: path.join(root, "TecMon Companion.exe"),
      progress: (message) => {
        job.log += `\n${message}`;
      },
    });
    // Gegner-Sichten und Kinofahrten stecken im fertigen Video und sollen nicht als eigene Szenen übrig bleiben.
    const views = enemyTakes(job.job);
    for (const take of [...views, ...cinemaTakes(job.job, views.length)]) await rm(path.join(output, sequenceFile(take, take.number - 1)), { force: true }).catch(() => {});
    job.files = [path.relative(output, final)];
    if (!job.files.length) throw new Error("Keine MP4 erzeugt. Protokoll im Companion prüfen.");
    job.status = "done";
    job.scenes = await scenes.finished(job.id).catch(() => null);
    job.scenesAuto = scenes.state().auto;
  }
  async function readInput(req, limit = 65536) {
    if (req.method !== "POST" || req.headers["content-type"] !== "application/json")
      throw new Error("JSON-Auftrag erwartet.");
    let body = "";
    for await (const b of req) {
      body += b;
      if (body.length > limit) throw new Error("Auftrag zu groß.");
    }
    return JSON.parse(body);
  }
  async function video(res, job, index) {
    const file = job?.files?.[Number(index)];
    if (!file || job.status !== "done") return json(res, 404, { error: "Video nicht vorhanden." });
    const full = await realpath(path.join(job.output, file));
    const relative = path.relative(await realpath(job.output), full);
    if (relative.startsWith("..") || path.isAbsolute(relative))
      throw new Error("Ungültiger Videopfad.");
    res.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Disposition": 'attachment; filename="tecmon-highlight.mp4"',
    });
    return createReadStream(full)
      .on("error", () => res.destroy())
      .pipe(res);
  }
  async function bridgeRequest(req, res, url) {
    const source = req.headers.origin;
    if (!bridge.allowed(source)) return json(res, 403, { error: "Webseite nicht freigegeben." });
    res.setHeader("Access-Control-Allow-Origin", source);
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      if (!["GET", "POST"].includes(req.headers["access-control-request-method"]))
        return json(res, 403, { error: "Methode nicht erlaubt." });
      const headers = (req.headers["access-control-request-headers"] || "")
        .toLowerCase()
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (headers.some((h) => !["content-type", "x-tecmon-bridge-token"].includes(h)))
        return json(res, 403, { error: "Header nicht erlaubt." });
      res.setHeader("Access-Control-Allow-Methods", "GET, POST");
      res.setHeader("Access-Control-Allow-Headers", "content-type, x-tecmon-bridge-token");
      res.setHeader("Access-Control-Allow-Private-Network", "true");
      res.writeHead(204);
      return res.end();
    }
    if (req.method === "POST" && url.pathname === "/bridge/pair") {
      await readInput(req);
      return json(res, 201, bridge.pair(source));
    }
    if (req.method === "POST" && url.pathname === "/bridge/pair/poll") {
      const input = await readInput(req);
      return json(res, 200, bridge.poll(source, input.request));
    }
    const owner = bridge.authorize(source, req.headers["x-tecmon-bridge-token"]);
    if (!owner) return json(res, 401, { error: "Webseite zuerst im Companion verbinden." });
    if (req.method === "GET" && url.pathname === "/bridge/state")
      return json(res, 200, {
        version: VERSION,
        active,
        capabilities: ["browser-demo-v1",DEMO_REUSE_CAPABILITY,JOB_PROGRESS_CAPABILITY,...(installation ? [JOB_DELETE_CAPABILITY] : []),"xray-v1","insights-v1","insights-v2",DEMO_FETCH_CAPABILITY,...(games.has("cs2") ? [LINEUP_PRACTICE_CAPABILITY] : []),...(games.has("cs2") && cs2ProcessCheck() ? [CS2_RUNNING_CAPABILITY] : []),...(games.has("fortnite") ? [FORTNITE_REPLAYS_CAPABILITY] : []),...(installation ? [CLIP_CAPABILITY,MULTI_DEMO_CAPABILITY,"video-branding-v1","video-style-v1","video-filter-v1",FILTER_V2_CAPABILITY,"kill-badge-v1",EDIT_CAPABILITY,EDIT_V2_CAPABILITY,EDIT_V3_CAPABILITY,EDIT_V4_CAPABILITY,EDIT_V5_CAPABILITY,EDIT_V6_CAPABILITY,EDIT_V7_CAPABILITY,EDIT_V8_CAPABILITY,EDIT_V9_CAPABILITY,MOMENTS_CAPABILITY,SCENES_CAPABILITY,SCENES_LONG_CAPABILITY,ENEMY_VIEW_CAPABILITY,CINEMA_CAPABILITY,CINEMA_MORE_CAPABILITY,SHORT_HERO_CAPABILITY,TITLES_CAPABILITY,TITLES_V2_CAPABILITY,TITLES_V3_CAPABILITY,MUSIC_CAPABILITY,MUSIC_V2_CAPABILITY,"profile-badges-v1",BADGE_TIMES_CAPABILITY,"deathcam-label-v1","shorts-v1","input-overlay-v1","camera-points-v1",ENGINE_CAPABILITY,SCRIPT_CAPABILITY,SESSION_CAPABILITY,ANGLE_CAPABILITY,AUTO_CAPABILITY,...(games.has("cs2") ? [BACKLOG_CAPABILITY,STATS_PROGRESS_CAPABILITY] : []),SKIN_SETUP_CAPABILITY,...(skinSwap.enabled && agentSwap.available ? [SKIN_CAPABILITY,SKIN_KNIFE_CAPABILITY,SKIN_SIDE_CAPABILITY,SKIN_LEGACY_CAPABILITY,SKIN_STICKER_CAPABILITY,SKIN_VANILLA_CAPABILITY,SKIN_STICKER_PICK_CAPABILITY] : []),...(agentSwap.available ? [AGENT_CAPABILITY,SKIN_OTHERS_CAPABILITY,CHICKEN_CAPABILITY,CHICKEN_BREED_CAPABILITY] : [])] : [])],
      });
    // Liegt die Demo dieses Matches schon hier? Nur ja/nein, keine Pfade (demo-reuse-v1).
    if (req.method === "GET" && url.pathname === "/bridge/demo/known")
      return json(res, 200, { known: !!(await knownDemo(shareCode(url.searchParams.get("code")))) });
    // „CS2 ist noch offen“ im Startklar-Check der Webseite (cs2-running-v1): nur ja/nein, null = Prüfung nicht möglich.
    if (req.method === "GET" && url.pathname === "/bridge/cs2") {
      if (!games.has("cs2")) return json(res, 409, { error: "Das CS2-Paket ist im Companion nicht installiert." });
      const check = cs2ProcessCheck();
      return json(res, 200, { running: check ? await Promise.resolve(check("cs2.exe")).then(Boolean, () => null) : null });
    }
    // Skin-Tausch von der Webseite ein- und ausschalten (skin-swap-setup-v1); Einschalten nur mit bestätigtem Hinweis.
    if (url.pathname === "/bridge/skins" && (req.method === "GET" || req.method === "POST")) {
      if (!installation)
        return json(res, 409, { error: "Skin-Tausch braucht den installierten Windows-Companion." });
      if (req.method === "GET") return json(res, 200, { skins: skinSwap.state() });
      const input = await readInput(req, 1024);
      return json(res, 200, { skins: await skinSwap.set(input.enabled === true, input.accept) });
    }
    if (req.method === "POST" && url.pathname === "/bridge/insights") {
      const input = await readInput(req, 262144);
      if (!games.has("cs2")) return json(res, 409, { error: "Das CS2-Paket ist im Companion nicht installiert." });
      return json(res, 200, await insights.put(input));
    }
    // Lineups üben (lineup-practice-v1): nur Zahlen und feste Kennungen, der Companion schreibt daraus eigene cfg-Dateien.
    if (req.method === "POST" && url.pathname === "/bridge/lineup") {
      const input = await readInput(req, 16384);
      if (!games.has("cs2")) return json(res, 409, { error: "Das CS2-Paket ist im Companion nicht installiert." });
      try {
        const result = await lineupPractice.put(input);
        if (!result.written) return json(res, 409, { ...result, error: "CS2-Ordner nicht gefunden. Die Lineups sind gemerkt; im Companion unter Spiele › CS2 › Lineups üben weiter." });
        return json(res, 200, result);
      } catch (error) {
        return json(res, 400, { error: error.message || "Ungültige Lineups." });
      }
    }
    if (req.method === "GET" && url.pathname === "/bridge/clips") {
      if (!installation) return json(res, 409, { error: "Clips brauchen den installierten Windows-Companion." });
      return json(res, 200, { clips: await clips.list(), buffer: clips.state() });
    }
    if (req.method === "GET" && url.pathname === "/bridge/clip") {
      if (!installation) return json(res, 409, { error: "Clips brauchen den installierten Windows-Companion." });
      return await sendClip(res, url.searchParams.get("id"));
    }
    if (req.method === "POST" && url.pathname === "/bridge/clips/brand") {
      const input = await readInput(req, 4096);
      brandClip(String(input.id || ""), String(input.game || ""), String(input.title || ""));
      return json(res, 202, { id: input.id, status: "branding" });
    }
    // Letzte eigene Matches über Steam (recent-matches-v1): nur Match-Infos, keine Pfade, keine Demo.
    if (url.pathname.startsWith("/bridge/matches")) {
      if (!installation || !games.has("cs2")) return json(res, 409, { error: "Die Match-Liste braucht den installierten Windows-Companion mit CS2-Paket." });
      if (req.method === "POST" && url.pathname === "/bridge/matches/progress") {
        statsProgress.update(owner, await readInput(req, 1024));
        return json(res, 200, {ok:true});
      }
      if (req.method === "GET" && url.pathname === "/bridge/matches") return json(res, 200, statsBacklog.list());
      if (req.method === "POST" && url.pathname === "/bridge/matches/refresh") {
        await readInput(req, 256);
        return json(res, 200, await statsBacklog.refresh({ force: true }));
      }
      if (req.method === "POST" && url.pathname === "/bridge/matches/done") {
        const input = await readInput(req, 4096);
        return json(res, 200, await statsBacklog.markDone(input.matchIds));
      }
    }
    // Fortnite-Replays (fortnite-replays-v1): Liste ohne Pfade, Bytes unverändert zur Auswertung im Browser.
    if (req.method === "GET" && url.pathname.startsWith("/bridge/fortnite/")) {
      if (!games.has("fortnite")) return json(res, 409, { error: "Das Fortnite-Paket ist im Companion nicht installiert." });
      if (url.pathname === "/bridge/fortnite/replays") return json(res, 200, await fortniteReplays.list());
      if (url.pathname === "/bridge/fortnite/replay") return await fortniteReplays.send(res, url.searchParams.get("id"));
    }
    if (req.method === "GET" && url.pathname === "/bridge/auto") {
      const item = auto.ready(String(url.searchParams.get("id") || ""));
      return item ? json(res, 200, item) : json(res, 404, { error: "Kein automatisches Video vorbereitet." });
    }
    // Demo von Valve für die Webseite holen (demo-fetch-v1): spart der Webseite den Server-Umweg.
    if (req.method === "GET" && url.pathname === "/bridge/demo-fetch") {
      if (externalBusy) return json(res, 409, { error: "Externe Komponenten werden aktualisiert. Kurz warten." });
      if (appUpdating) return json(res, 409, { error: "Companion-Update läuft. Danach erneut versuchen." });
      return demoFetch.send(res, url.searchParams.get("url"));
    }
    if (req.method === "GET" && url.pathname === "/bridge/auto/demo") {
      const demo = auto.demoPath(String(url.searchParams.get("id") || ""));
      const info = demo ? await stat(demo).catch(() => null) : null;
      if (!info?.isFile()) return json(res, 404, { error: "Demo nicht vorhanden." });
      res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": info.size });
      return createReadStream(demo).on("error", () => res.destroy()).pipe(res);
    }
    if(req.method === "POST" && url.pathname === "/bridge/demo/start"){
      if(active || jobs.size>=100)throw new Error("Zuerst den laufenden Auftrag abschließen.");
      const input=await readInput(req);return json(res,201,await browserFiles.start(owner,input.size));
    }
    if(req.method === "POST" && url.pathname === "/bridge/demo/chunk"){
      if(active || req.headers["content-type"]!=="application/octet-stream")throw new Error("Demo-Übertragung derzeit nicht möglich.");
      return json(res,200,await browserFiles.chunk(owner,url.searchParams.get("id"),Number(url.searchParams.get("offset")),req));
    }
    if(req.method === "POST" && url.pathname === "/bridge/demo/cancel"){
      const input=await readInput(req);await browserFiles.cancel(owner,input.id);return json(res,200,{cancelled:true});
    }
    if (req.method === "GET" && ["/bridge/job", "/bridge/video"].includes(url.pathname)) {
      const job = jobs.get(url.searchParams.get("id"));
      if (!job || job.owner !== owner) return json(res, 404, { error: "Auftrag nicht vorhanden." });
      if (url.pathname === "/bridge/video") return video(res, job, url.searchParams.get("file"));
      return json(res, 200, {
        id: job.id,
        status: job.status,
        files: job.files.length,
        progress: jobProgress(job),
        ...(job.marks ? { marks: job.marks } : {}),
        error:
          job.status === "error"
            ? cleanReason(job.reason) ||
              "Lokaler Auftrag fehlgeschlagen. Protokoll im Companion prüfen (z. B. abgelaufene Demo oder Steam nicht angemeldet)."
            : undefined,
      });
    }
    if (req.method === "POST" && url.pathname === "/bridge/job/delete") {
      const input = await readInput(req, 1024);
      const job = jobs.get(typeof input?.id === "string" ? input.id : "");
      if (!job || job.owner !== owner) return json(res, 404, { error: "Auftrag nicht vorhanden." });
      if (job.status !== "done") return json(res, 409, { error: "Nur fertige Videos lassen sich löschen." });
      try {
        await scenes.removeJob(job.id);
      } catch (error) {
        return json(res, 409, { error: cleanReason(error.message) || "Video konnte nicht gelöscht werden." });
      }
      job.files = [];
      job.deleted = true;
      console.log(`Auftrag ${job.id}: Video nach dem Upload auf Wunsch gelöscht.`);
      return json(res, 200, { deleted: true });
    }
    if (req.method === "POST" && url.pathname === "/bridge/camera") return cameraRequest(req, res, owner);
    if (req.method !== "POST" || !["/bridge/download", "/bridge/capture"].includes(url.pathname))
      return json(res, 404, { error: "Nicht gefunden." });
    // Shorts mit Eingaben (input-overlay-v1) tragen je Szene einige Tausend Zahlen.
    const input = await readInput(req, url.pathname === "/bridge/capture" ? CAPTURE_BYTES : 65536);
    if (active) throw new Error("Auf deinem PC läuft bereits eine Aufnahme oder ein Download.");
    if (input.confirm !== true) throw new Error("Lokalen Download / Aufnahme bitte bestätigen.");
    if (jobs.size >= 100) throw new Error("Auftragsliste voll. Companion neu starten.");
    const capture = url.pathname === "/bridge/capture";
    const specification = capture ? validateJob(input.job) : null;
    const several = capture && specification.demos ? demoSources(specification, input.demoIds) : null;
    if (capture && !several && !specification.shareCode && typeof input.demoId!=="string" && typeof input.autoId!=="string")
      throw new Error("Sharecode oder die Originaldemo aus dem Browser fehlt.");
    const codes = several ? several.filter((d) => d.code).map((d) => d.code) : capture ? (specification.shareCode ? [specification.shareCode] : []) : matchDownloadRequest(input);
    if (downloads.size + codes.length > 100)
      throw new Error("Downloadliste voll. Companion neu starten.");
    const job = {
      id: randomUUID(),
      owner,
      job: specification || { title: "Match-Download", map: "", tickRate: 64, sequences: [] },
      status: "downloading",
      log: "",
      files: [],
      ...(several ? { demo: 0, demos: several.length, skipped: [] } : {}),
    };
    trackPhase(job);
    if (capture) {
      const problem = await recordingProblem(specification);
      if (problem) throw new Error(problem);
    } else if (!ownDownload()) throw new Error("Demo-Downloads brauchen den installierten Windows-Companion.");
    // Während der Prüfung kann ein Update `active` reserviert haben.
    if (active) throw new Error("Auf deinem PC läuft bereits eine Aufnahme, ein Download oder ein Update.");
    active = true;
    try {
      const withCode = capture && !!specification.shareCode;
      // Alle mitgeschickten Demos vorab prüfen und übernehmen: Passt eine nicht, beginnt der Auftrag gar nicht erst.
      const uploaded = several ? consumeDemos(owner, several) : null;
      const browserDemo = several || !capture || (withCode && typeof input.demoId !== "string") ? null
        : !withCode && typeof input.autoId === "string" ? auto.consume(input.autoId) : browserFiles.consume(owner,input.demoId);
      jobs.set(job.id, job);
      void (async () => {
        try {
          if (several) {
            const demos = await fetchDemos(job, several, uploaded);
            await record(job, { demos, quality: input.quality });
            return;
          }
          let demo=browserDemo;
          for (const code of codes) {
            const entry = { id: randomUUID(), code, status: "downloading", log: "", demo: "" };
            downloads.set(entry.id, entry);
            try {
              demo = await fetchJobDemo({
                code,
                directory: path.join(dataDir, "Downloads", entry.id),
                entry,
                browserDemo: withCode ? browserDemo : "",
              });
              entry.demo = demo;
              entry.status = "done";
            } catch (error) {
              entry.status = "error";
              entry.log += `\n${error.message}`;
              throw error;
            }
          }
          if (capture) await record(job, { demo, quality: input.quality });
          else job.status = "done";
        } catch (error) {
          job.reason = error.message;
          job.status = "error";
          job.log += `\n${error.message}`;
        } finally {
          active = false;
        }
      })();
      return json(res, 202, { id: job.id });
    } catch (error) {
      active = false;
      throw error;
    }
  }
  /**
   * „Kamera im Spiel setzen“: Demo laden (Sharecode oder aus dem Browser),
   * CS2 am Zeitpunkt öffnen, gemerkte Punkte als `marks` zurückgeben.
   */
  async function cameraRequest(req, res, owner) {
    const input = await readInput(req);
    if (active) throw new Error("Auf deinem PC läuft bereits eine Aufnahme oder ein Download.");
    if (input.confirm !== true) throw new Error("Start von CS2 bitte bestätigen.");
    if (!installation || (process.platform !== "win32" && !engineSystem.recorder))
      throw new Error("Kamera im Spiel setzen braucht den installierten Windows-Companion mit eigener TecMon-Engine.");
    if (!Number.isSafeInteger(input.tick) || input.tick < 0 || input.tick > 100_000_000) throw new Error("Ungültiger Zeitpunkt.");
    if (jobs.size >= 100) throw new Error("Auftragsliste voll. Companion neu starten.");
    const code = input.shareCode === undefined ? "" : shareCode(input.shareCode);
    if (!code && typeof input.demoId !== "string") throw new Error("Sharecode oder die Originaldemo aus dem Browser fehlt.");
    const job = {
      id: randomUUID(),
      owner,
      job: { title: "Kamera setzen", map: "", tickRate: 64, sequences: [] },
      status: "downloading",
      log: "",
      files: [],
    };
    trackPhase(job);
    active = true;
    try {
      const browserDemo = code && typeof input.demoId !== "string" ? null : browserFiles.consume(owner, input.demoId);
      jobs.set(job.id, job);
      void (async () => {
        try {
          let demo = browserDemo;
          if (code) {
            const entry = { id: randomUUID(), code, status: "downloading", log: "", demo: "" };
            downloads.set(entry.id, entry);
            demo = await fetchJobDemo({ code, directory: path.join(dataDir, "Downloads", entry.id), entry, browserDemo });
            entry.demo = demo;
            entry.status = "done";
          }
          job.status = "camera";
          job.engine = "tecmon";
          await ensureHlae((message) => {
            job.log += `\n${message}`;
          });
          ownCs2 = true;
          job.marks = await cameraSession({
            demo,
            tick: input.tick,
            installation,
            cs2Exe: detected.cs2,
            cacheDir: engineCache,
            log: (message) => {
              job.log += `\n${message}`;
            },
            system: engineSystem.recorder,
          });
          job.status = "done";
        } catch (error) {
          job.reason = error.message;
          job.status = "error";
          job.log += `\n${error.message}`;
        } finally {
          active = ownCs2 = false;
        }
      })();
      return json(res, 202, { id: job.id });
    } catch (error) {
      active = false;
      throw error;
    }
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    const origin = `http://127.0.0.1:${server.address()?.port}`;
    if (req.headers.host !== `127.0.0.1:${server.address()?.port}`)
      return json(res, 403, { error: "Nur im lokalen Companion verfügbar." });
    const url = new URL(req.url, origin);
    try {
      if (url.pathname.startsWith("/bridge/")) return await bridgeRequest(req, res, url);
      if (url.pathname === "/gsi/dota2") {
        if (!games.has("dota2")) return json(res, 409, { error: "Das Dota-2-Paket ist nicht installiert." });
        return await dotaGsiRequest(req, res);
      }
      if (url.pathname === "/gsi") {
        if (!games.has("cs2")) return json(res, 409, { error: "Das CS2-Paket ist nicht installiert." });
        return await gsiRequest(req, res);
      }
      if (req.headers.origin && req.headers.origin !== origin)
        return json(res, 403, { error: "Nur im lokalen Companion verfügbar." });
      if (req.method === "GET" && url.pathname === "/api/health")
        return json(res, 200, {
          app: "tecmon-companion",
          version: VERSION,
          instanceId: installation?.installationId || null,
        });
      const assets = {
        "/": ["index.html", "text/html; charset=utf-8"],
        "/activity.js": ["activity.js", "text/javascript; charset=utf-8"],
        "/app.js": ["app.js", "text/javascript; charset=utf-8"],
        "/throw-map.js": ["throw-map.js", "text/javascript; charset=utf-8"],
        "/grenade-packs.js": ["grenade-packs.js", "text/javascript; charset=utf-8"],
        ...Object.fromEntries(ATLAS_MAPS.map(id => [`/lineup-maps/${id}.webp`, [`lineup-maps/${id}.webp`, "image/webp"]])),
        "/lineup-atlas.js": ["lineup-atlas.js", "text/javascript; charset=utf-8"],
        "/crosshair-art.js": ["crosshair-art.js", "text/javascript; charset=utf-8"],
        "/crosshair-motion.js": ["crosshair-motion.js", "text/javascript; charset=utf-8"],
        "/menu.js": ["menu.js", "text/javascript; charset=utf-8"],
        "/i18n.js": ["i18n.js", "text/javascript; charset=utf-8"],
        // Sprachkataloge nur aus der festen Liste (UI_LANGUAGES), nie freie Pfade.
        ...Object.fromEntries(UI_LANGUAGES.filter((l) => l !== "de").map((l) => [`/i18n/${l}.json`, [`i18n/${l}.json`, "application/json; charset=utf-8"]])),
        "/style.css": ["style.css", "text/css; charset=utf-8"],
        "/cockpit.css": ["cockpit.css", "text/css; charset=utf-8"],
        "/wordmark.svg": ["wordmark.svg", "image/svg+xml"],
        "/logo.webp": ["logo.webp", "image/webp"],
        "/favicon.ico": ["favicon.ico", "image/x-icon"],
        ...Object.fromEntries(FIGURE_BASE_MODELS.map(({id})=>[`/figure-models/${id}.png`,[`figure-models/${id}.png`,"image/png"]])),
        // Spiel-Icons der Spielauswahl (Nutzerwunsch 13.12.2026), dieselben Dateien wie auf tecmon.online.
        "/game-icons/cs2.svg": ["game-icons/cs2.svg", "image/svg+xml"],
        "/game-icons/dota2.svg": ["game-icons/dota2.svg", "image/svg+xml"],
        "/game-icons/deadlock.svg": ["game-icons/deadlock.svg", "image/svg+xml"],
        "/game-icons/fortnite.svg": ["game-icons/fortnite.svg", "image/svg+xml"],
          "/desktop-avatar.png": ["desktop-avatar.png", "image/png"],
      };
      // Ohne Token nur bereits geprüfte Bilder aus dem kleinen Arbeitsspeicher abrufen.
      const atlas = req.method === "GET" && /^\/lineup-atlas\/([a-z0-9_-]+\.(?:png|webp))$/.exec(url.pathname);
      if (atlas) {
        const bytes = games.has("cs2") && lineupPractice.atlas.bytes(atlas[1]);
        if (!bytes) return json(res, 404, { error: "Bild noch nicht geladen." });
        res.writeHead(200, { "Content-Type": atlas[1].endsWith(".png") ? "image/png" : "image/webp", "Cache-Control": "private, max-age=3600" });
        return res.end(bytes);
      }
      // Bilder zu den Lineups: nur schon geladene, geprüfte Dateien aus der festen Liste (Bild-Tags senden kein Token).
      const shotFile = req.method === "GET" && /^\/lineup-shots\/([a-z0-9-]{1,40})-([ab])\.webp$/.exec(url.pathname);
      if (shotFile) {
        const bytes = games.has("cs2") ? await lineupPractice.shotBytes(shotFile[1], shotFile[2]) : null;
        if (!bytes) return json(res, 404, { error: "Bild noch nicht geladen." });
        res.writeHead(200, { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600" });
        return res.end(bytes);
      }
      // Bilder der Granaten-Pakete: nur geladene, beim Lesen erneut geprüfte Dateien aus der festen Liste.
      const packFile = req.method === "GET" && /^\/grenade-packs\/([a-z0-9-]{1,40}\.webp)$/.exec(url.pathname);
      if (packFile) {
        const bytes = await grenadePacks.bytes(packFile[1]);
        if (!bytes) return json(res, 404, { error: "Bild noch nicht geladen." });
        res.writeHead(200, { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600" });
        return res.end(bytes);
      }
      const catalogFile = req.method === "GET" && /^\/i18n\/([a-z]{2})\.js$/.exec(url.pathname);
      if (catalogFile && UI_LANGUAGES.includes(catalogFile[1]) && catalogFile[1] !== "de") {
        res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" });
        return res.end(catalogScript(await uiCatalog(catalogFile[1])));
      }
      if (req.method === "GET" && assets[url.pathname]) {
        const [file, mime] = assets[url.pathname];
        let body = await readFile(path.join(root, "public", file));
        if (file === "index.html") body = localizePage(body.toString().replace("__TOKEN__", token), desktop.get().language, await uiCatalog(desktop.get().language));
        res.writeHead(200, { "Content-Type": mime });
        return res.end(body);
      }
      if (req.headers["x-tecmon-token"] !== token)
        return json(res, 401, { error: "Companion neu öffnen." });
      if (req.method === "GET" && url.pathname === "/api/fortnite/replays") {
        if (!games.has("fortnite")) return json(res, 409, { error: "Das Fortnite-Paket ist nicht installiert." });
        return json(res, 200, await fortniteReplays.list());
      }
      if (req.method === "GET" && url.pathname === "/api/state")
        return json(res, 200, {
          detected,
          cs2Check,
          managed: !!installation,
          updates: { auto: autoInstall, available: !!installation, toolsBusy: externalBusy, appBusy: appUpdating, progress: appProgress, external: external?.state() || null },
          active,
          work: speech.run(() => workState(jobs)),
          hiddenCapture: hiddenCapture.state().enabled,
          statsActivity: statsProgress.state(),
          figurePaint: figurePaint.state(),
          figureModel: figureModel.state(),
          bridge: bridge.state(),
          gsi: gsiState(),
          auto: auto.state(),
          backlog: games.has("cs2") && installation ? statsBacklog.state() : null,
          skins: skinSwap.state(),
          dota: dotaState(),
          pet: pet.state(),
          games: gamesState(),
          clips: { ...clips.state(), branding: clipBranding },
          overlay: overlayState(),
          motionAutoSpray: motionSpray({ pattern: "auto" }),
          chat: chatOverlayState(),
          gameScoreboard: gameScoreboard.runtime(),
          screenChat: (() => { const s = screenChat.state(); return { enabled: s.enabled, pick: s.pick, find: s.pickFind, cover: s.pickCover, hotkey: s.hotkey, apps: screenChat.apps() }; })(),
          chatBubble: chatBubbleState(),
          desktop: desktop.get(),
          desktopRuntime: { ...desktopRuntime, connected: Date.now() - desktopRuntimeAt < 15_000, game: figureGame.name, gameWhy: figureGame.why, captureFailed: desktopCaptureFailed, cpu: Date.now() - desktopCpu.at < 15_000 ? desktopCpu.value : null },
          // Leistungstest: offene Messanfrage an die Figur ({ id } oder null).
          perfTest: perf.figureRequest(),
          performance: perf.state(),
          videoTools: installation ? { ...videoTools, installed: { ...videoTools.installed } } : null,
          downloads: [...downloads.values()],
          dataDir,
          jobs: [...jobs.values()].map(({ output: _output, ...j }) => j),
        });
      if (req.method === "GET" && url.pathname === "/api/performance") return json(res, 200, { performance: perf.state() });
      if (req.method === "GET" && url.pathname === "/api/figure-paint") return json(res, 200, figurePaint.get());
      if (req.method === "GET" && url.pathname === "/api/figure-packs") return json(res, 200, await figureSkinPacks.list());
      if (req.method === "GET" && url.pathname === "/api/figure-eyes") return json(res, 200, await figureEyePacks.list());
      if (req.method === "GET" && url.pathname === "/api/figure-eyes/face") return json(res, 200, figureEyePacks.face(url.searchParams.get("id")));
      if (req.method === "POST" && url.pathname === "/api/figure-eyes/install") return json(res, 200, await figureEyePacks.install((await readInput(req, 100)).id));
      if (req.method === "POST" && url.pathname === "/api/figure-eyes/remove") return json(res, 200, await figureEyePacks.remove((await readInput(req, 100)).id));
      if (req.method === "GET" && url.pathname === "/api/figure-packs/atlas") return json(res, 200, figureSkinPacks.atlas(url.searchParams.get("id")));
      if (req.method === "POST" && url.pathname === "/api/figure-packs/install") return json(res, 200, await figureSkinPacks.install((await readInput(req, 100)).id));
      if (req.method === "GET" && url.pathname === "/api/figure-model") return json(res, 200, figureModel.state());
      if (req.method === "POST" && url.pathname === "/api/figure-model/install") { const input=await readInput(req, 100); return json(res, 200, await figureModel.install(input.id)); }
      if (req.method === "POST" && url.pathname === "/api/figure-model/select") {
        const {id,withFace}=await readInput(req,100);
        if(withFace!==undefined&&typeof withFace!=="boolean")throw new Error("Ungültige Augen-Auswahl.");
        if(typeof id!=="string")throw new Error("Unbekanntes Basismodell.");
        if(desktopRuntime.studio && Date.now()-desktopRuntimeAt<15_000)throw new Error('Bitte das Malstudio zuerst speichern und schließen.');
        await figureModel.install(id);
        const faceId=figureModel.state().items.find(item=>item.id===id)?.facePack;
        let face;
        if(withFace && faceId){await figureEyePacks.install(faceId);face=figureEyePacks.face(faceId);}
        if(desktopRuntime.studio && Date.now()-desktopRuntimeAt<15_000)throw new Error('Bitte das Malstudio zuerst speichern und schließen.');
        await figurePaint.select(id,{face});return json(res,200,figureModel.state());
      }
      if (req.method === "POST" && url.pathname === "/api/figure-packs/remove") return json(res, 200, await figureSkinPacks.remove((await readInput(req, 100)).id));
      if (req.method === "POST" && url.pathname === "/api/figure-paint") return json(res, 200, await figureSkinPacks.save(await readInput(req, 700000)));
      if (req.method === "GET" && url.pathname === "/api/pet/quiz") return json(res, 200, speech.run(() => quizQuestion()));
      if (req.method === "GET" && url.pathname === "/api/crosshair") return json(res, 200, crosshairState());
      if (req.method === "GET" && url.pathname === "/api/game-scoreboard")
        return json(res, 200, { scoreboard: gameScoreboard.state(), snapshots: gameScoreboard.list().slice(0, 100) });
      if (req.method === "GET" && url.pathname === "/api/gemma") return json(res, 200, gemma.state());
      if (req.method === "GET" && url.pathname === "/api/gemma/devices") return json(res, 200, { devices: await gemma.devices(), gemma: gemma.state() });
      if (req.method === "GET" && url.pathname === "/api/screen-chat")
        return json(res, 200, { screen: screenChat.state(), chat: { language: chatTranslator.state().language, languages: chatTranslator.state().languages, engine: chatTranslator.state().engine, replyLanguage: chatTranslator.state().replyLanguage, bubble: chatTranslator.state().bubble, look: chatTranslator.state().look, colors: CHAT_COLORS, textures: CHAT_TEXTURES, fonts: desktopFonts }, gemma: gemma.state(), messages: chatTranslator.messages().filter((m) => m.source === "screen") });
      if (req.method === "GET" && url.pathname === "/api/grenades") {
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
        return json(res, 200, { grenades: packState(), feature: gsi.feature("grenades"), tips: gsiState().enabled, hold: gsi.grenadeHold, holds: GRENADE_HOLDS });
      }
      if (req.method === "GET" && url.pathname === "/api/lineups/atlas") {
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert.");
        return json(res, 200, { rows: atlasList(url.searchParams.get("map")) });
      }
      if (req.method === "GET" && url.pathname === "/api/lineups") {
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
        if (url.searchParams.get("refresh") === "1") await lineupPractice.refreshPro();
        // Bilder der gewählten Lineups nur laden, solange die Karte offen ist (sie fragt nur dann ab).
        void lineupPractice.loadShots()?.catch(() => {});
        return json(res, 200, { lineups: lineupState(), feature: gsi.feature("lineups") });
      }
      if (req.method === "GET" && url.pathname === "/api/chat") {
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
        if (chatTranslator.state().overlay) refreshWindowMode(true);
        return json(res, 200, { chat: { ...chatTranslator.state(), windowMode, textures: CHAT_TEXTURES, fonts: desktopFonts }, messages: chatTranslator.messages() });
      }
      if (req.method === "GET" && url.pathname === "/api/cfgs") return json(res, 200, cfgs.state(detected.cs2));
      if (req.method === "GET" && url.pathname === "/api/clips")
        return json(res, 200, { clips: await clips.list(), buffer: clips.state(), folder: clips.dir });
      if (req.method === "GET" && url.pathname === "/api/clips/devices")
        return externalBusy ? json(res, 409, { error: "Externe Komponenten werden aktualisiert." }) : json(res, 200, { devices: await clips.devices() });
      if (req.method === "GET" && url.pathname === "/api/videos")
        return json(res, 200, { videos: await recentVideos(), folder: dataDir });
      if (req.method === "GET" && url.pathname === "/api/scenes")
        return json(res, 200, { ...scenes.state(), jobs: await scenes.list(), demos: await scenes.demos() });
      if (req.method === "GET" && url.pathname === "/api/video")
        return await video(
          res,
          jobs.get(url.searchParams.get("job")),
          url.searchParams.get("file"),
        );
      if (req.method !== "POST" || req.headers["content-type"] !== "application/json")
        return json(res, 404, { error: "Nicht gefunden." });
      let body = "";
      for await (const b of req) {
        body += b;
        if (body.length > 65536) throw new Error("Auftrag zu groß.");
      }
      const input = JSON.parse(body);
      if (url.pathname === "/api/videos/open") {
        openPath(await videoPath(input.key), false);
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/capture/hidden") {
        await hiddenCapture.set(input.enabled);
        return json(res, 200, { ok: true, hiddenCapture: hiddenCapture.state().enabled });
      }
      if (url.pathname === "/api/scenes/decide") {
        const result = await scenes.decide(input.job, { mode: input.mode, keep: input.keep, remember: input.remember === true });
        const mb = (result.freed / 1e6).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        const message = input.mode === "all" ? "Alle Szenen bleiben." : input.mode === "temp" ? "Die Szenen bleiben 24 Stunden und werden dann gelöscht. Das Highlight bleibt."
          : result.later ? "Läuft gerade eine Aufnahme: die übrigen Szenen werden danach gelöscht." : result.failed ? `${result.failed} Szene(n) waren gesperrt und werden später gelöscht.` : `${Array.isArray(input.keep) && input.keep.length ? "Übrige Szenen" : "Alle Szenen"} gelöscht (${mb} MB frei). Das Highlight bleibt.`;
        return json(res, 200, { ok: true, message, jobs: await scenes.list(), ...scenes.state() });
      }
      if (url.pathname === "/api/scenes/remember") {
        await scenes.setRemember(input.remember);
        return json(res, 200, { ok: true, ...scenes.state() });
      }
      if (url.pathname === "/api/scenes/auto") {
        await scenes.setAuto(input.auto);
        return json(res, 200, { ok: true, ...scenes.state(), jobs: await scenes.list(), demos: await scenes.demos() });
      }
      if (url.pathname === "/api/scenes/leftover") {
        const result = await scenes.leftover(input.job, { keep: input.keep });
        const message = input.keep ? "Die Reste dieser Aufnahme bleiben." : result.failed ? "Einige Dateien waren gesperrt und werden später gelöscht." : "Reste der abgebrochenen Aufnahme gelöscht.";
        return json(res, 200, { ok: true, message, ...scenes.state(), jobs: await scenes.list(), demos: await scenes.demos() });
      }
      if (url.pathname === "/api/scenes/review") {
        const count = await scenes.review();
        return json(res, 200, { ok: true, count, message: count ? `${count} ältere Highlights mit Einzelszenen gefunden. Bitte oben wählen.` : "Keine älteren Einzelszenen gefunden.", jobs: await scenes.list() });
      }
      if (url.pathname === "/api/videos/folder") {
        if (input.key) openPath(await videoPath(input.key), true);
        else {
          await mkdir(dataDir, { recursive: true });
          openPath(await realpath(dataDir), false);
        }
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/clips/settings") {
        if (externalBusy) throw new Error("Externe Komponenten werden aktualisiert. Kurz warten.");
        // Ausschalten bleibt immer möglich; Einschalten erst nach dem Update (der Dienst endet gleich).
        if (appUpdating && input.enabled === true) throw new Error("Companion-Update läuft. Danach erneut versuchen.");
        const result = await clips.setSettings(input);
        return json(res, 200, { buffer: result, message: result.enabled ? `Clip-Puffer läuft. ${result.hotkey} speichert die letzten ${result.seconds} Sekunden.` : "Clip-Puffer aus. Der Zwischenspeicher wurde gelöscht." });
      }
      if (url.pathname === "/api/clips/save") {
        const saved = await clips.save(input.seconds);
        return json(res, 200, { ...saved, message: `Clip gespeichert (${saved.seconds} s).` });
      }
      if (url.pathname === "/api/clips/remove") {
        await clips.remove(String(input.id || ""));
        return json(res, 200, { clips: await clips.list() });
      }
      if (url.pathname === "/api/clips/brand") {
        brandClip(String(input.id || ""), String(input.game || ""), String(input.title || ""));
        return json(res, 202, { status: "branding" });
      }
      if (url.pathname === "/api/clips/open") {
        const file = clips.clipPath(String(input.id || ""), input.branded === true);
        if (!existsSync(file)) throw new Error("Clip nicht gefunden.");
        openPath(file, false);
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/clips/folder") {
        if (input.id) openPath(clips.clipPath(String(input.id)), true);
        else openPath(await realpath(clips.dir), false);
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/video-tools/install") {
        installVideoTools();
        return json(res, 200, { message: "Video-Aufnahme wird installiert …" });
      }
      if (url.pathname === "/api/games/install" && input.id === "highlights") {
        installVideoTools(highlightTools());
        return json(res, 200, { message: "Highlights & Clips wird installiert …", games: gamesState() });
      }
      if (url.pathname === "/api/games/remove" && input.id === "highlights") {
        if (input.confirm !== true) throw new Error("Entfernen bitte ausdrücklich bestätigen.");
        if (await removeVideoTools()) return json(res, 200, { message: "Die Video-Werkzeuge liegen in einem eigenen Ordner außerhalb von TecMon und wurden deshalb nicht gelöscht. Der Clip-Puffer ist aus.", games: gamesState() });
        return json(res, 200, { message: "Highlights & Clips entfernt. Clip-Puffer und Highlight-Videos gehen erst nach erneuter Installation wieder; deine Videos und Clips bleiben.", games: gamesState() });
      }
      if (url.pathname === "/api/games/install") {
        const id = String(input.id || "");
        const fresh = id === "cs2" && !games.has("cs2");
        await games.install(id);
        if (fresh) {
          // Neu installiertes CS2-Paket: wieder alle Standards an (außer Fadenkreuz-Overlay).
          await gsi.resetDefaults();
          await auto.setEnabled(true);
          await chatTranslator.setSettings({ enabled: true, bubble: true });
          if (detected.cs2) await syncGsiConfig();
          // Ist „Highlights & Clips“ schon da, gehört zu CS2 noch HLAE für die Demo-Aufnahme.
          if (installation && videoTools.installed.ffmpeg && !videoTools.installed.hlae) try { installVideoTools(["hlae"]); } catch { /* später über das Paket */ }
        }
        return json(res, 200, { message: "Paket installiert.", games: gamesState() });
      }
      if (url.pathname === "/api/games/remove") {
        if (input.confirm !== true) throw new Error("Entfernen bitte ausdrücklich bestätigen.");
        const id = String(input.id || "");
        if (id === "cs2") {
          await gsi.setEnabled(false);
          await auto.setEnabled(false);
          await statsBacklog.reset();
          await syncGsiConfig();
          await insights.clear();
          await crosshair.reset(detected.cs2, true);
          await cfgs.reset(detected.cs2);
          await chatTranslator.reset();
          await lineupPractice.remove();
          await grenadePacks.removeAll();
        }
        await games.remove(id);
        if (id === "cs2" && detected.cs2) await syncGsiConfig();
        if (id === "dota2") {
          await dotaGsi.setEnabled(false);
          await dotaGsi.setFeatures(Object.fromEntries(DOTA_FEATURES.map((f) => [f.id, true])));
          await syncDotaConfig();
        }
        return json(res, 200, { message: "Paket entfernt. Seine Daten wurden gelöscht.", games: gamesState(), gsi: gsiState() });
      }
      if (url.pathname.startsWith("/api/dota2/") && !games.has("dota2"))
        throw new Error("Das Dota-2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
      if (url.pathname === "/api/dota2/enable") {
        if (input.confirm !== true) throw new Error("Dota-2-Tipps bitte ausdrücklich einschalten.");
        if (!dotaGsiConfigPath(detected.dota2)) throw new Error("Dota 2 wurde auf diesem PC nicht gefunden.");
        await installDotaGsiConfig(detected.dota2, dotaGsi.token);
        await dotaGsi.setEnabled(true);
        dotaError = "";
        return json(res, 200, {
          message: "Dota-2-Tipps eingeschaltet. In Steam bei Dota 2 die Startoption -gamestateintegration setzen und das Spiel neu starten.",
          dota: dotaState(),
        });
      }
      if (url.pathname === "/api/dota2/disable") {
        await dotaGsi.setEnabled(false);
        await syncDotaConfig();
        return json(res, 200, { message: "Dota-2-Tipps ausgeschaltet.", dota: dotaState() });
      }
      if (url.pathname === "/api/dota2/features") {
        const known = new Set(DOTA_FEATURES.map((f) => f.id));
        const update = Object.fromEntries(
          Object.entries(input.features || {}).filter(([id, on]) => known.has(id) && typeof on === "boolean"),
        );
        await dotaGsi.setFeatures(update);
        return json(res, 200, { dota: dotaState() });
      }
      if (url.pathname.startsWith("/api/gsi/") || ["/api/crosshair/save", "/api/crosshair/cs2-save"].includes(url.pathname) || url.pathname.startsWith("/api/cfgs/")) {
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
      }
      if (url.pathname === "/api/gsi/enable") {
        if (input.confirm !== true) throw new Error("Rundentipps bitte ausdrücklich einschalten.");
        if (!gsiConfigPath(detected.cs2)) throw new Error("CS2 wurde auf diesem PC nicht gefunden.");
        await installGsiConfig(detected.cs2, gsi.token);
        await gsi.setEnabled(true);
        gsiError = "";
        return json(res, 200, {
          message: "Rundentipps eingeschaltet. Falls CS2 gerade läuft, das Spiel einmal neu starten.",
          gsi: gsiState(),
        });
      }
      if (url.pathname === "/api/figure-paint/open") return json(res, 200, {open:figurePaint.open()});
      if (url.pathname === "/api/desktop/settings") return json(res, 200, { desktop: await desktop.set(input) });
      if (url.pathname === "/api/desktop/runtime") {
        if (typeof input.economy === "boolean") gemma.setEconomy(input.economy);
        if (typeof input.game === "string" && (cleanGameApp(input.game) || !input.game))
          figureGame = { name: cleanGameApp(input.game), why: ["list", "store", "fullscreen", "marked", "rule"].includes(input.gameWhy) ? input.gameWhy : "" };
        if (typeof input.game === "string") figureGameAt = Date.now();
        // Stream-sicher: Die Figur meldet, ob Windows das Ausblenden aus Aufnahmen abgelehnt hat (älter als Windows 10 2004).
        if (typeof input.captureFailed === "boolean") desktopCaptureFailed = input.captureFailed;
        // Prozessoranteil der Figur (% eines Kerns), nur zur Anzeige im Leistungstest.
        if (Number.isFinite(input.cpu) && input.cpu >= 0 && input.cpu < 10000) desktopCpu = { value: Math.round(input.cpu * 10) / 10, at: Date.now() };
        if (Array.isArray(input.fonts)) desktopFonts = [...new Set(input.fonts.filter((f) => typeof f === "string" && FONT_FACE.test(f)))].sort((a, b) => a.localeCompare(b)).slice(0, 600);
        const chosen = desktop.get();
        if(input.studio===true && input.baseModel!==figurePaint.state().baseModel)throw new Error("Basismodell wurde gewechselt. Malstudio erneut öffnen.");
        if (input.key === chosen.menuKey && input.modifier === chosen.menuModifier) {
          desktopRuntime = { registered: input.registered === true, key: chosen.menuKey, modifier: chosen.menuModifier, studio: input.studio === true };
          desktopRuntimeAt = Date.now();
        }
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/pet/mode") return json(res, 200, { pet: await pet.setMode(String(input.mode || "")) });
      if (url.pathname === "/api/pet/interact") return json(res, 200, { pet: await pet.interact(String(input.action || "")) });
      if (url.pathname === "/api/pet/game") return json(res, 200, { pet: await pet.game(String(input.game || ""), { win: input.win === true, score: input.score }) });
      if (url.pathname === "/api/crosshair/profile") {
        const options = cleanOverlayOptions({ ...overlay.get(), ...input.overlay });
        const wasAuto = overlay.get().autoSniper;
        if (options.autoSniper && !games.has("cs2")) throw new Error("Für die Sniper-Automatik zuerst das CS2-Paket installieren.");
        await crosshair.save(input.crosshair);
        await overlay.configure(options);
        scopeGsi.clear();
        if (detected.cs2) await syncGsiConfig();
        return json(res, 200, { ...crosshairState(), message: options.autoSniper ? "Overlay gespeichert. Die Sniper-Automatik nutzt die eigene CS2-GSI-Konfiguration; keine Fadenkreuz-CFG geändert." : "Fadenkreuz und Overlay-Einstellungen gespeichert. Keine Fadenkreuz-CFG geändert." });
      }
      if (url.pathname === "/api/crosshair/gun") {
        // Nur der Name der eigenen aktiven Waffe aus der geprüften CS2-GSI, für den schnellen Wechsel des Musters.
        const m = crosshairMotion.get();
        return json(res, 200, { gun: !RECOIL_PAUSED && m.enabled && m.accepted && m.pattern === "auto" && games.has("cs2") && !active ? scopeGsi.state().gun : "" });
      }
      if (url.pathname === "/api/crosshair/motion") {
        const before = crosshairMotion.get().enabled;
        // „Einschalten“ für CS2: Sensitivity, m_yaw und m_pitch nur lesend aus CS2s Einstellungsdatei übernehmen.
        let readMessage = "";
        if (!RECOIL_PAUSED && input.readCs2 === true && games.has("cs2")) {
          const found = await readCs2Mouse();
          if (found) input.motion = { ...(input.motion || {}), ...Object.fromEntries(Object.entries(found).filter(([, v]) => v)) };
          readMessage = found?.sens ? ` Sensitivity ${(found.sens / 100).toFixed(2).replace(".", ",")} aus CS2 übernommen.` : " CS2-Sensitivity nicht gefunden, bitte selbst eintragen.";
        }
        const state = await crosshairMotion.update({ motion: input.motion, enabled: typeof input.enabled === "boolean" ? input.enabled : undefined, accept: input.accept, enableIfAccepted: input.enableIfAccepted === true });
        if (detected.cs2) await syncGsiConfig();
        const message = (state.enabled === before
          ? "Bewegtes Fadenkreuz gespeichert."
          : state.enabled
            ? (overlay.get().enabled ? "Bewegtes Fadenkreuz an. Es bewegt sich nur, wenn die gewählte App vorn liegt." : "Bewegtes Fadenkreuz an. Schalte zusätzlich das Fadenkreuz-Overlay ein.")
            : "Bewegtes Fadenkreuz aus. Die Figur hört spätestens nach wenigen Sekunden auf, Eingaben zu lesen.") + readMessage;
        return json(res, 200, { ...crosshairState(), message });
      }
      if (url.pathname === "/api/crosshair/cs2-sens") {
        // Nutzerentscheide 09./13.12.2026: nur sensitivity, m_yaw und m_pitch aus CS2s Einstellungsdatei lesen, nichts ändern.
        if (RECOIL_PAUSED) throw new Error("„Recoil nachzeichnen“ ist entfernt.");
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
        const found = await readCs2Mouse(), sens = found?.sens || null;
        return json(res, 200, sens
          ? { sens, yaw: found.yaw, pitch: found.pitch, message: `Sensitivity ${(sens / 100).toFixed(2).replace(".", ",")} aus deinen CS2-Einstellungen übernommen. Zum Behalten speichern.` }
          : { sens: null, message: "CS2-Sensitivity nicht gefunden. Starte CS2 einmal oder trage den Wert selbst ein." });
      }
      if (url.pathname === "/api/crosshair/runtime") {
        overlayRuntime = { connected: true, paused: input.paused === true, hotkey: typeof input.hotkey === "boolean" ? input.hotkey : null };
        overlayRuntimeAt = Date.now();
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/crosshair/cs2-save") {
        const result = await cs2Crosshair.save(input.crosshair, detected.cs2);
        return json(res, 200, {...crosshairState(), message:result.written
          ? `CS2-CFG gespeichert. In der CS2-Konsole laden: ${CROSSHAIR_EXEC}`
          : "CS2-Profil gespeichert, CS2-Ordner nicht gefunden. CFG herunterladen und selbst einfügen."});
      }
      if (url.pathname === "/api/crosshair/save") {
        const result = await crosshair.save(input.crosshair, detected.cs2);
        return json(res, 200, {
          ...crosshairState(),
          message: result.written
            ? `Fadenkreuz gespeichert. In CS2 einmal in die Konsole tippen: ${CROSSHAIR_EXEC}`
            : "Fadenkreuz gespeichert. CS2 wurde nicht gefunden: Befehle kopieren und in die CS2-Konsole einfügen.",
        });
      }
      if (url.pathname === "/api/gemma/mode") {
        const state = await gemma.setMode(input.mode);
        return json(res, 200, { gemma: state, message: state.mode === "exact" ? "Genau (Gemma) an. Bergamot springt bei Fehlern ein." : state.mode === "balanced" ? "Ausgewogen (Hy-MT3) an. Bergamot springt bei Fehlern ein." : "Schnell (Bergamot) an." });
      }
      if (url.pathname === "/api/performance/run") {
        // Läuft im Hintergrund (bis etwa eine Minute); die Seite fragt den Stand über GET /api/performance ab.
        if (!perf.state().running) perf.run().catch(() => {});
        return json(res, 200, { performance: perf.state(), message: "Leistungstest läuft …" });
      }
      if (url.pathname === "/api/performance/figure") return json(res, 200, { ok: perf.figureResult(input) });
      if (url.pathname === "/api/performance/apply") {
        const { performance: state } = await perf.apply(String(input.preset || ""));
        return json(res, 200, { performance: state, desktop: desktop.get(), gemma: gemma.state(), message: "Preset übernommen." });
      }
      if (url.pathname === "/api/performance/undo") return json(res, 200, { performance: await perf.undo(), desktop: desktop.get(), gemma: gemma.state(), message: "Vorherige Einstellungen wiederhergestellt." });
      if (url.pathname === "/api/gemma/economy") {
        const state = await gemma.setEconomyFast(input.on === true);
        return json(res, 200, { gemma: state, message: state.economyFast ? "Im Sparmodus beim Spielen übersetzt jetzt Schnell (Bergamot)." : `${state.engine} übersetzt auch im Sparmodus.` });
      }
      if (url.pathname === "/api/gemma/install") {
        const which = input.model === "balanced" ? "balanced" : "model";
        gemma.install(which).catch(() => {});
        return json(res, 200, { gemma: gemma.state(), message: which === "balanced" ? "Hy-MT3 wird geladen …" : "Gemma wird geladen …" });
      }
      if (url.pathname === "/api/gemma/device") {
        const state = await gemma.setDevice(input.device);
        return json(res, 200, { gemma: state, message: state.chosenDevice === "cpu" ? `${state.engine} läuft auf dem Prozessor (langsamer, ohne Grafikspeicher).` : gemma.lastIntegrated ? "Achtung: Eingebaute Grafik ist für laufenden Chat zu langsam. Zeilen, die länger warten, übersetzt Bergamot, sobald seine Sprachmodelle heruntergeladen sind." : state.chosenDevice ? "Die gewählte Grafikkarte wird genutzt." : "Die Grafikkarte wird automatisch gewählt." });
      }
      if (url.pathname === "/api/gemma/cancel") return json(res, 200, { gemma: gemma.cancel(), message: "Download wird abgebrochen. Erneutes Laden setzt ihn später fort." });
      if (url.pathname === "/api/gemma/remove") {
        const which = input.model === "balanced" ? "balanced" : "model";
        const state = await gemma.remove(which);
        return json(res, 200, { gemma: state, message: `${which === "balanced" ? "Hy-MT3" : "Gemma"} entfernt.${state.mode === "fast" ? " Bergamot übersetzt." : ""}` });
      }
      if (url.pathname === "/api/game-scoreboard/settings") {
        const state = await gameScoreboard.setSettings(input);
        return json(res, 200, { scoreboard: state, message: state.enabled ? (state.games.length ? "Scoreboard für alle Spiele an." : "An. Jetzt „Spiel hinzufügen“ drücken und ins Spiel wechseln.") : "Scoreboard für alle Spiele aus." });
      }
      if (url.pathname === "/api/game-scoreboard/game") {
        const game = await gameScoreboard.setGame(input);
        return json(res, 200, { scoreboard: gameScoreboard.state(), message: `${game.label}: Scoreboard mit ${game.key === "tab" ? "Tab" : game.key.toUpperCase()} ${game.mode === "toggle" ? "(Umschalten)" : "(Halten)"}${game.on ? "" : ", aus"}.` });
      }
      if (url.pathname === "/api/game-scoreboard/pick") {
        gameScoreboard.requestPick();
        return json(res, 200, { message: "In 5 Sekunden trägt TecMon das Spiel im Vordergrund ein: jetzt zum Spiel wechseln." });
      }
      if (url.pathname === "/api/game-scoreboard/remove-game") {
        await gameScoreboard.removeGame(input.app);
        return json(res, 200, { scoreboard: gameScoreboard.state() });
      }
      if (url.pathname === "/api/game-scoreboard/prepare") return json(res, 200, await gameScoreboard.prepare(input.app));
      if (url.pathname === "/api/game-scoreboard/read") {
        const snapshot = await gameScoreboard.read(input.app, input.folder);
        return json(res, 200, { snapshot, message: `${snapshot.label}: ${scoreboardSummary(snapshot.values)}` });
      }
      if (url.pathname === "/api/game-scoreboard/remove") {
        await gameScoreboard.remove(input.time);
        return json(res, 200, { snapshots: gameScoreboard.list().slice(0, 100) });
      }
      if (url.pathname === "/api/screen-chat/settings") {
        if (typeof input.language === "string") await chatTranslator.setLanguage(input.language);
        // Sprechblase auch ohne CS2-Paket schaltbar (gleiche Einstellung wie beim CS2-Chat).
        if (typeof input.bubble === "boolean") await chatTranslator.setBubble(input.bubble);
        // Schriftgröße, Schriftart, Farben und Hintergrund der Übersetzung (gleiche Gestaltung wie das CS2-Overlay).
        if (input.look && typeof input.look === "object" && !Array.isArray(input.look)) {
          await chatTranslator.setLook(input.look);
          if (Object.keys(input).length === 1) return json(res, 200, { screen: screenChat.state(), look: chatTranslator.state().look, message: "Aussehen gespeichert." });
        }
        const state = await screenChat.setSettings(input);
        if (input.blocked !== undefined || input.block !== undefined || input.unblock !== undefined)
          return json(res, 200, { screen: state, message: "Ausgeblendete Spieler gespeichert." });
        if (input.words !== undefined) return json(res, 200, { screen: state, message: "Ausdrücke gespeichert." });
        if (input.rules !== undefined || input.names !== undefined || input.ownColor !== undefined || input.mentionColor !== undefined || typeof input.mentionSound === "boolean")
          return json(res, 200, { screen: state, message: "Chatregeln gespeichert." });
        return json(res, 200, { screen: state, message: state.enabled ? (state.profiles.length ? "Chat-Übersetzer für alle Spiele an." : `An. Jetzt im Spiel ${state.hotkey} drücken und den Chat markieren.`) : "Chat-Übersetzer für alle Spiele aus." });
      }
      if (url.pathname === "/api/screen-chat/region") {
        const profile = await screenChat.setRegion(input);
        return json(res, 200, { profile, message: input.cover === true ? `Chatbereich für ${profile.label} gespeichert. Die Übersetzung liegt jetzt über dem Originalchat.` : `Chatbereich für ${profile.label} gespeichert.` });
      }
      if (url.pathname === "/api/screen-chat/pick") {
        const find = input.find === true;
        screenChat.requestPick({ find, cover: input.cover === true });
        return json(res, 200, { message: find ? "Jetzt zum Spiel wechseln: In 5 Sekunden sucht TecMon den Chat und zeigt dir den Rahmen zum Prüfen." : "In 5 Sekunden kannst du den Chat markieren: jetzt zum Spiel wechseln." });
      }
      // Chat-Finder (Nutzerwunsch 18.12.2026): nur die Figur fragt, direkt bevor sie den Bereichswähler zeigt.
      if (url.pathname === "/api/screen-chat/find") {
        const found = await screenChat.findChat({ app: input.app });
        return json(res, 200, { ...found, message: found.found ? `Chat gefunden (${found.lines} Zeilen). Rahmen prüfen und speichern.` : "Kein Chat erkannt. Schreib kurz etwas in den Chat oder warte auf eine Nachricht und suche erneut, oder zieh den Bereich selbst auf." });
      }
      if (url.pathname === "/api/screen-chat/test") return json(res, 200, screenChat.test(String(input.line || ""), String(input.app || "")));
      if (url.pathname === "/api/screen-chat/remove") return json(res, 200, { screen: await screenChat.removeProfile(input.app) });
      if (url.pathname === "/api/screen-chat/reply") {
        const result = await chatTranslator.translateOwn({ text: String(input.text || ""), to: String(input.to || "auto") });
        return json(res, 200, { reply: result, message: "Übersetzt. Mit Kopieren in die Zwischenablage legen und im Spiel einfügen." });
      }
      // Vor der CS2-Paketprüfung: auch der Chat aller Spiele (ohne CS2-Paket) verschiebt sein Overlay hier.
      if (url.pathname === "/api/chat/overlay-move") {
        const c = chatTranslator.state();
        // Auch für den Chat aller Spiele: dessen Overlay steht sonst fest unten mittig (Nutzermeldung 13.12.2026).
        const screen = screenChat.state();
        const cs2Ready = games.has("cs2") && c.enabled && c.overlay;
        if (!cs2Ready && !screen.enabled) throw new Error("Erst den Chat-Übersetzer und sein Overlay einschalten.");
        // Ohne markierten Bereich zeigt die Figur kein Overlay: nicht still mitzählen, sonst startet das Verschieben später unerwartet.
        if (!cs2Ready && !screenChat.apps().length) throw new Error("Erst einen Chatbereich markieren, dann lässt sich das Overlay verschieben.");
        // Nur zählen, wenn die Figur das Overlay gerade zeigen darf (sonst verschiebt sie nicht und der Knopf täte still nichts).
        // Nur im reinen CS2-Fall prüfen: mit Chat aller Spiele wählt die Figur ihr Overlay selbst (Browser vorn = kein Spiel vorn).
        if (!screen.enabled && !chatOverlayState().enabled) throw new Error("Das Overlay ist gerade aus (etwa CS2 im Fenstermodus statt randlos). Erst einschalten, dann verschieben.");
        chatMoveRequest += 1;
        return json(res, 200, { message: "Das Overlay steht jetzt auf dem Bildschirm: mit der Maus ziehen, auch auf einen zweiten Bildschirm. Rechtsklick oder Doppelklick speichert." });
      }
      if (url.pathname.startsWith("/api/grenades/")) {
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
        if (url.pathname === "/api/grenades/hold") {
          await gsi.setGrenadeHold(input.seconds);
          return json(res, 200, { hold: gsi.grenadeHold, message: "Gespeichert." });
        }
        const map = String(input.map || "");
        if (url.pathname === "/api/grenades/install") return json(res, 200, { grenades: speech.run(() => grenadePacks.install(map)), message: "Granaten-Paket wird geladen …" });
        if (url.pathname === "/api/grenades/remove") return json(res, 200, { grenades: (await grenadePacks.remove(map), packState()), message: "Granaten-Paket gelöscht." });
        if (url.pathname === "/api/grenades/practice") {
          const ids = grenadePacks.practice(map, input.side === "ct" ? "ct" : "t", input.n);
          const result = await lineupPractice.selectThrows(map, ids);
          const k = result.keys;
          return json(res, 200, { count: result.count, message: result.written ? `${result.count} Granaten bereit · ${k.jump}: zum Abwurf · ${k.next}: nächste · ${k.rethrow}: letzte Granate nochmal` : "Granaten gemerkt, aber der CS2-Ordner wurde nicht gefunden." });
        }
        throw new Error("Unbekannte Aktion.");
      }
      if (url.pathname.startsWith("/api/lineups/")) {
        if (!games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
        if (url.pathname === "/api/lineups/atlas/preview") {
          const name = await lineupPractice.atlas.preview(input);
          return json(res, 200, { url: "/lineup-atlas/" + name });
        }
        if (url.pathname === "/api/lineups/atlas/apply") {
          const result = await lineupPractice.selectThrows(input.map, input.ids);
          return json(res, 200, { lineups: lineupState(), written: result.written, count: result.count });
        }
        if (url.pathname === "/api/lineups/pick") {
          const result = await lineupPractice.pick({ map: String(input.map || ""), side: String(input.side || "") });
          const k = result.keys;
          return json(res, 200, { lineups: lineupState(), message: result.written ? `${result.count} Lineups bereit · ${k.jump}: erstes Lineup · ${k.next}: nächstes · ${k.rethrow}: letzte Granate nochmal` : "Lineups gemerkt, aber der CS2-Ordner wurde nicht gefunden." });
        }
        if (url.pathname === "/api/lineups/clear") return json(res, 200, { lineups: (await lineupPractice.clear(), lineupState()), message: "Übungs-Lineups gelöscht." });
        if (url.pathname === "/api/lineups/refresh") {
          const ok = await lineupPractice.refreshPro({ force: true });
          const state = lineupPractice.state();
          return json(res, 200, { lineups: state, message: ok ? "Pro-Lineups aktualisiert." : state.pro.error || "Pro-Lineups sind aktuell." });
        }
        if (url.pathname === "/api/lineups/launch") {
          // Nur der feste Steam-Link mit geprüften Startoptionen; Steam fragt selbst nach.
          if (process.platform !== "win32") throw new Error("Nur unter Windows mit Steam möglich.");
          const map = String(input.map || lineupPractice.state().map || "");
          if (!lineupPractice.state().maps.includes(map)) throw new Error("Bitte zuerst eine Karte wählen.");
          openUrl(lineupPractice.launchUrl(map));
          return json(res, 200, { message: "Steam startet CS2 mit einem Übungsserver auf dieser Karte. Bestätige die Rückfrage von Steam." });
        }
        throw new Error("Unbekannte Aktion.");
      }
      if (url.pathname.startsWith("/api/chat/") && !games.has("cs2"))
        throw new Error("Das CS2-Paket ist nicht installiert. Unter Spiele › Spiel-Pakete installieren.");
      if (url.pathname === "/api/chat/settings") {
        const state = await chatTranslator.setSettings(input);
        // Andere Chat-Tasten: die Übungs-Tasten weichen ihnen aus, darum die Übungs-cfgs neu schreiben.
        if (input.keys) lineupPractice.rewrite().catch(() => {});
        return json(res, 200, { chat: state, message: state.enabled ? "Chat-Übersetzer an. CS2 braucht -condebug in Steam unter Eigenschaften → Startoptionen (nicht in der CS2-Konsole)." : "Chat-Übersetzer aus." });
      }
      if (url.pathname === "/api/chat/launch") {
        // Steam-Link nur mit geprüften Startoptionen (cleanLaunchOptions). Steam zeigt selbst eine Rückfrage zu den Startoptionen.
        if (process.platform !== "win32") throw new Error("Nur unter Windows mit Steam möglich.");
        openUrl(chatTranslator.launchUrl());
        return json(res, 200, { message: `Steam startet CS2 mit ${chatTranslator.state().launchOptions}. Bestätige die Rückfrage von Steam.` });
      }
      if (url.pathname === "/api/chat/reply") {
        const result = await chatTranslator.reply({ text: String(input.text || ""), to: String(input.to || "auto"), team: input.team === true });
        return json(res, 200, { reply: result, message: result.written ? `Bereit: in CS2 ${result.key} drücken. Der Text ist auch in der Zwischenablage.` : "Übersetzt. Der Text ist in der Zwischenablage; CS2-cfg-Ordner nicht gefunden." });
      }
      if (url.pathname === "/api/crosshair/overlay") {
        const state = await overlay.set(input.enabled === true, input.accept);
        scopeGsi.clear();
        if (detected.cs2) await syncGsiConfig();
        return json(res, 200, {
          ...crosshairState(),
          message: state.enabled
            ? "Fadenkreuz-Overlay an. Ziel und Aussehen lassen sich unabhängig von CS2 einstellen."
            : "Fadenkreuz-Overlay aus.",
        });
      }
      if (url.pathname === "/api/cfgs/install") {
        const id = String(input.id || "").slice(0, 40);
        const result = await cfgs.install(id, typeof input.key === "string" ? input.key.slice(0, 20) : "", detected.cs2);
        return json(res, 200, {
          ...cfgs.state(detected.cs2),
          message: result.written
            ? `cfg gespeichert. In CS2 einmal in die Konsole tippen: ${result.exec}`
            : "cfg gemerkt. CS2 wurde nicht gefunden: Befehle kopieren und in die CS2-Konsole einfügen.",
        });
      }
      if (url.pathname === "/api/cfgs/remove") {
        await cfgs.remove(String(input.id || "").slice(0, 40), detected.cs2);
        return json(res, 200, { ...cfgs.state(detected.cs2), message: "cfg-Datei entfernt. Schon gesetzte Werte bleiben in CS2, bis du sie änderst." });
      }
      if (url.pathname === "/api/crosshair/import-cfg") {
        return json(res, 200, parseCrosshairConfig(input.text, input.crosshair));
      }
      if (url.pathname === "/api/crosshair/export-cfg") {
        return json(res, 200, {text:crosshairConfigText(input.crosshair), filename:"tecmon_crosshair.cfg"});
      }
      if (url.pathname === "/api/crosshair/decode") {
        const decoded = decodeCrosshairCode(typeof input.code === "string" ? input.code.slice(0, 64) : "");
        if (!decoded) throw new Error("Das ist kein gültiger CS2-Fadenkreuz-Code (CSGO-xxxxx-xxxxx-xxxxx-xxxxx-xxxxx).");
        return json(res, 200, { crosshair: decoded, commands: crosshairCommands(decoded) });
      }
      if (url.pathname === "/api/gsi/features") {
        const known = new Set(FEATURES.map((f) => f.id));
        const update = Object.fromEntries(
          Object.entries(input.features || {}).filter(([id, on]) => known.has(id) && typeof on === "boolean"),
        );
        await gsi.setFeatures(update);
        return json(res, 200, { gsi: gsiState() });
      }
      if (url.pathname === "/api/gsi/insights/clear") {
        await insights.clear();
        return json(res, 200, { message: "Übertragene Match-Auswertung gelöscht.", gsi: gsiState() });
      }
      if (url.pathname === "/api/auto/settings") {
        if (input.enabled === true && !games.has("cs2")) throw new Error("Das CS2-Paket ist nicht installiert.");
        if (input.enabled === true && !gsiConfigPath(detected.cs2)) throw new Error("CS2 wurde auf diesem PC nicht gefunden.");
        let state = await auto.setEnabled(input.enabled === true);
        await syncGsiConfig();
        if (state.enabled && gsiError) {
          state = await auto.setEnabled(false);
          await syncGsiConfig();
          throw new Error(`GSI-Datei konnte nicht angelegt werden: ${gsiError}`);
        }
        return json(res, 200, {
          auto: state,
          message: state.enabled
            ? "Nach jedem fertigen Match fragt TecMon, ob ein Highlight-Video entstehen soll. Falls CS2 gerade läuft, das Spiel einmal neu starten."
            : "Automatisches Highlight-Video aus.",
        });
      }
      if (url.pathname === "/api/skins/settings") {
        if (input.enabled === true && !installation) throw new Error("Skin-Tausch braucht den installierten Windows-Companion.");
        const state = await skinSwap.set(input.enabled === true, input.accept);
        return json(res, 200, {
          skins: state,
          message: state.enabled
            ? "Skin-Tausch an. Auf tecmon.online lassen sich jetzt im Demo-Manager Skins je Szene eintragen."
            : "Skin-Tausch aus. Das geladene Programm wurde entfernt.",
        });
      }
      if (url.pathname === "/api/backlog/settings") {
        if (typeof input.autoOpen === "boolean" && typeof input.ask !== "boolean") {
          const state = await statsBacklog.setAutoOpen(input.autoOpen);
          return json(res, 200, {
            backlog: state,
            message: state.autoOpen
              ? "Sind offene Matches bereit, öffnet TecMon „Meine Stats“ auf tecmon.online direkt zum Auswerten und Hochladen."
              : "TecMon fragt vorher „Stats hochladen?“ und öffnet die Seite erst nach „Ja“.",
          });
        }
        if (typeof input.ask !== "boolean") throw new Error("Ungültige Einstellung.");
        const state = await statsBacklog.setAsk(input.ask);
        return json(res, 200, {
          backlog: state,
          message: state.ask
            ? "Beim Schließen von CS2 fragt TecMon, ob offene Matches ausgewertet und die Stats hochgeladen werden sollen."
            : "TecMon fragt beim Schließen von CS2 nicht mehr nach Stats. Offene Matches stehen weiter auf tecmon.online.",
        });
      }
      if (url.pathname === "/api/backlog/open") {
        const result = await statsBacklog.openNow();
        return json(res, 200, { ...result, backlog: statsBacklog.state() });
      }
      if (url.pathname === "/api/backlog/answer") {
        const result = await statsBacklog.answer(String(input.id || ""), input.yes === true);
        return json(res, 200, { ...result, backlog: statsBacklog.state() });
      }
      if (url.pathname === "/api/auto/answer") {
        const result = await auto.answer(String(input.id || ""), input.yes === true, path.join(dataDir, "Auto-Demos"));
        return json(res, 200, { ...result, auto: auto.state() });
      }
      if (url.pathname === "/api/gsi/disable") {
        await gsi.setEnabled(false);
        await syncGsiConfig();
        return json(res, 200, { message: "Rundentipps ausgeschaltet.", gsi: gsiState() });
      }
      if (url.pathname === "/api/bridge/approve") {
        await bridge.approve(input.id);
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/bridge/revoke") {
        await bridge.revoke(input.id);
        return json(res, 200, { ok: true });
      }
      if (url.pathname === "/api/update/external/check") {
        if (!external) throw new Error("Externe Updates benötigen den installierten Windows-Companion.");
        // Nicht die komplette Paketinstallation in der HTTP-Anfrage abwarten.
        void externalUpdateTick({ force: true }).catch(console.error);
        return json(res, 202, { external: external.state() });
      }
      if (url.pathname === "/api/update/external/auto") {
        if (!external) throw new Error("Externe Updates benötigen den installierten Windows-Companion.");
        return json(res, 200, { external: await external.setAuto(input.auto) });
      }
      if (url.pathname === "/api/update/check") return json(res, 200, await findUpdate(VERSION));
      if (url.pathname === "/api/update/install") {
        if (!installation) throw new Error("Updates benötigen eine installierte Windows-Version.");
        if (active || input.confirm !== true)
          throw new Error("Zuerst Aufnahme/Download beenden und Update bestätigen.");
        active = appUpdating = true;
        updateProgress("checking");
        try {
          const blocked = await updateBlocker();
          if (blocked) {
            updateProgress("waiting", { message: `Update wartet: ${blocked}` });
            throw new Error(appProgress.message);
          }
          const update = await findUpdate(VERSION);
          if (!update.available) {
            active = appUpdating = false;
            appProgress = null;
            return json(res, 200, { message: "Companion ist aktuell." });
          }
          // Mit Hersteller-Updater nach dem (bis zu 15 min langen) Download erneut auf Spiel/Aufträge prüfen.
          const ready = async () => !await updateBlocker();
          if (!(await startUpdate(update, ready)))
            throw new Error("Update wartet: Zuerst Spiel, Clip-Puffer oder laufende Verarbeitung beenden.");
          // appUpdating bleibt bis zum Ende des Dienstes gesetzt: die Figur zeigt Wartung, keine Aufnahme.
          updateHandoff(server,res,onUpdateExit);
          return json(res, 200, {
            message: "Update geprüft. Companion startet nach der Aktualisierung neu.",
            latest:update.latest,
          });
        } catch (error) {
          if (appProgress?.phase !== "waiting") updateProgress("error", { message: error.message });
          active = appUpdating = false;
          console.error("Update:", error instanceof Error ? error.message : error);
          throw error;
        }
      }
      if (url.pathname === "/api/demos/download") {
        if (active) throw new Error("Zuerst die laufende Aufnahme oder den Download beenden.");
        if (input.confirm !== true)
          throw new Error("Lokalen Demo-Download bitte ausdrücklich bestätigen.");
        const codes = matchDownloadRequest(input);
        if (downloads.size + codes.length > 100)
          throw new Error("Downloadliste voll. Companion neu starten.");
        if (!ownDownload()) throw new Error("Demo-Downloads brauchen den installierten Windows-Companion.");
        // Vor dem ersten await reservieren: nie zwei Downloads gleichzeitig.
        active = true;
        try {
          const entries = codes.map((code) => ({
            id: randomUUID(),
            code,
            status: "queued",
            log: "",
            demo: "",
          }));
          for (const entry of entries) downloads.set(entry.id, entry);
          void (async () => {
            try {
              for (const entry of entries) {
                entry.status = "downloading";
                try {
                  entry.demo = await fetchJobDemo({
                    code: entry.code,
                    directory: path.join(dataDir, "Downloads", entry.id),
                    entry,
                  });
                  entry.status = "done";
                } catch (error) {
                  entry.status = "error";
                  entry.log += `\n${error.message}`;
                }
              }
            } finally {
              active = false;
            }
          })();
          return json(res, 202, { ids: entries.map((entry) => entry.id) });
        } catch (error) {
          active = false;
          throw error;
        }
      }
      if (url.pathname === "/api/pick") {
        const kinds = {
          demo: "--pick-demo",
          game: "--pick-game",
          folder: "--pick-folder",
        };
        const argument = kinds[input.kind];
        if (!argument || typeof argument !== "string") throw new Error("Ungültige Dateiauswahl.");
        if (pickingFile) throw new Error("Eine Dateiauswahl ist bereits geöffnet.");
        pickingFile = true;
        try {
          return json(
            res,
            200,
            JSON.parse(
              await runTool(path.join(root, "TecMon Companion.exe"), [argument], {
                timeout: 600000,
              }),
            ),
          );
        } finally {
          pickingFile = false;
        }
      }
      if (url.pathname === "/api/update/auto") {
        if (typeof input.auto !== "boolean") throw new Error("Ungültige Einstellung.");
        autoInstall = input.auto;
        await writeFile(updatesFile, JSON.stringify({ auto: autoInstall }));
        return json(res, 200, { auto: autoInstall });
      }
      if (url.pathname === "/api/import") {
        if (jobs.size >= 100) throw new Error("Auftragsliste voll. Companion neu starten.");
        if (input?.demos) throw new Error("Videos aus mehreren Demos startet die Webseite im Demo-Manager.");
        const job = {
          id: randomUUID(),
          job: validateJob(input),
          status: "ready",
          log: "",
          files: [],
        };
        jobs.set(job.id, job);
        return json(res, 201, { id: job.id });
      }
      if (url.pathname === "/api/start") {
        if (active) throw new Error("Es läuft bereits eine Aufnahme.");
        const job = jobs.get(input.id);
        if (!job || job.status !== "ready") throw new Error("Auftrag ist nicht bereit.");
        if (input.confirm !== true) throw new Error("Demo-Aufnahme bitte ausdrücklich bestätigen.");
        // Reserve before filesystem awaits, so two clicks cannot launch concurrent games.
        active = true;
        try {
          void record(job, input)
            .catch((error) => {
              job.status = "error";
              job.log += `\n${error.message}`;
            })
            .finally(() => {
              active = false;
            });
          return json(res, 202, { id: job.id });
        } catch (error) {
          active = false;
          throw error;
        }
      }
      if (url.pathname === "/api/shutdown") {
        if (active) throw new Error("Zuerst die laufende Aufnahme beenden.");
        await clips.stop();
        json(res, 200, { ok: true });
        server.close();
        return;
      }
      json(res, 404, { error: "Nicht gefunden." });
    } catch (err) {
      json(res, 400, { error: err.message || "Aktion fehlgeschlagen." });
    }
  });
  server.requestTimeout = 15000;

  /** Geprüftes Update herunterladen und den Updater starten; danach muss dieser Dienst enden. */
  async function startUpdate(update, ready = async () => true) {
    // Jeder Schritt landet im Protokoll (companion.log), damit ein hängendes Update nachvollziehbar ist.
    console.log(`Update ${update.latest}: lade Paket (${update.size} Bytes) …`);
    updateProgress("download", { total: update.size });
    let executable;
    try { executable = await fetchUpdate(root, update, undefined, undefined, ({phase, received, total}) => updateProgress(phase, {received, total})); }
    catch (error) { updateProgress("error", { message: error.message }); throw error; }
    // Der Download kann Minuten dauern: direkt vor der Übergabe erneut prüfen (etwa CS2 inzwischen gestartet).
    let proceed = false;
    try { proceed = await ready(); }
    finally { if (!proceed) await rm(executable, { force: true }).catch(() => {}); }
    if (!proceed) {
      updateProgress("waiting", {message: "Update wartet: Ein Spiel oder Auftrag wurde inzwischen gestartet. Nach dessen Ende erneut versuchen."});
      console.log(`Update ${update.latest}: verschoben, Spiel oder Auftrag läuft inzwischen.`);
      return false;
    }
    console.log(`Update ${update.latest}: starte Updater …`);
    updateProgress("install");
    const child = launchUpdate(executable);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Updater startet nicht.")), 30000);
      child.once("spawn", () => (clearTimeout(timer), resolve()));
      child.once("error", (error) => (clearTimeout(timer), reject(error)));
    });
    child.unref();
    console.log(`Update ${update.latest}: Updater läuft, Dienst beendet sich.`);
    return true;
  }
  /**
   * Automatische Updates: gleiche Prüfung wie der Knopf (stabiles Release,
   * Manifest, Größe, SHA-256). Nie während Download, Aufnahme oder Kamera-Sitzung;
   * dann beim nächsten Durchgang erneut.
   */
  let updateTimer = null;
  let pendingAppUpdate = null;
  let externalTimer = null;
  async function externalTimerTick() {
    externalTimer = null;
    try { await externalUpdateTick(); } catch (error) { console.error("Externe Updates:", error.message); }
    if (externalUpdate.every > 0 && server.listening) {
      externalTimer = setTimeout(externalTimerTick, externalUpdate.every);
      externalTimer.unref?.();
    }
  }
  /**
   * Ohne Hersteller-Updater (Stats-only-Einrichtung) prüfte das automatische Update nicht,
   * ob CS2 läuft: Der Companion verschwand dann mitten im Match für den Neustart.
   * Prozessabfragefehler verschieben das Update (wie bei externalBlocked()).
   */
  /** Prozessabfrage für cs2.exe (nur Prozessliste, kein Zugriff auf das Spiel); null, wo es sie nicht gibt. */
  function cs2ProcessCheck() {
    return engineSystem.auto?.isRunning || (process.platform === "win32" ? processQuery : null);
  }
  async function gameRunning() {
    const check = cs2ProcessCheck();
    if (!check) return false;
    try { return await check("cs2.exe"); } catch { return true; }
  }
  async function updateBlocker() {
    if (clipBranding || clips.state().recording || demoFetch.running)
      return "Clip-Puffer, Verarbeitung oder Download läuft. Nach Abschluss erneut versuchen.";
    try {
      if (external) return await externalBlocked();
      return await gameRunning() ? "CS2 läuft oder die Prozessprüfung ist fehlgeschlagen. Nach Spielende erneut versuchen." : "";
    } catch { return "Laufende Programme konnten nicht geprüft werden. Erneut versuchen."; }
  }
  async function autoUpdateTick() {
    updateTimer = null;
    let restarting = false;
    try {
      if (installation && autoInstall && !active) {
        const update = pendingAppUpdate || await findUpdate(VERSION);
        pendingAppUpdate = update.available ? update : null;
        const blocked = update.available ? await updateBlocker() : "";
        if (update.available && blocked && !active) updateProgress("waiting", {message: `Update wartet: ${blocked}`});
        if (update.available && !blocked && !active && !clips.state().recording && !clipBranding && !demoFetch.running) {
          active = appUpdating = true;
          try {
            console.log(`Automatisches Update auf ${update.latest} …`);
            // Erst die asynchrone Prüfung, dann die Zustände lesen (appUpdating sperrt neues Clip-Branding).
            const still = async () => !await updateBlocker() && autoInstall;
            if (await startUpdate(update, still)) {
              restarting = true;
              server.closeAllConnections();
              server.close();
              onUpdateExit?.();
            }
          } finally {
            if (!restarting) active = appUpdating = false;
          }
        }
      }
    } catch (error) {
      updateProgress("error", { message: error instanceof Error ? error.message : "Update fehlgeschlagen." });
      console.error("Automatisches Update:", error instanceof Error ? error.message : error);
    }
    if (!restarting && autoUpdate.every > 0) {
      // Offene Updates nach laufenden Aufträgen zeitnah erneut versuchen, ohne
      // die GitHub-Metadaten jede Minute erneut anzufragen.
      updateTimer = setTimeout(autoUpdateTick, autoInstall && (active || pendingAppUpdate) ? Math.min(60_000, autoUpdate.every) : autoUpdate.every);
      updateTimer.unref?.();
    }
  }
  if (installation && autoUpdate.first > 0) {
    updateTimer = setTimeout(autoUpdateTick, autoUpdate.first);
    updateTimer.unref?.();
  }
  if (installation) clips.resume();
  if (external && externalUpdate.first > 0) {
    externalTimer = setTimeout(externalTimerTick, externalUpdate.first);
    externalTimer.unref?.();
  }
  server.on("close", () => {
    clearInterval(autoTimer);
    clips.stop().catch(() => {});
    chatTranslator.close();
    gemma.close();
    screenChat.close();
    if (updateTimer) clearTimeout(updateTimer);
    if (externalTimer) clearTimeout(externalTimer);
  });
  return { server, token, autoUpdateTick, externalUpdateTick };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const installation = await readInstallation(root);
  const { server } = await createCompanion({
    installation,
    onUpdateExit: () => process.exit(0),
    // Zwei Minuten nach dem Start, danach alle sechs Stunden.
    autoUpdate: { first: 2 * 60_000, every: 6 * 60 * 60_000 },
    externalUpdate: { first: 30_000, every: 60_000 },
  });
  server.listen(31977, "127.0.0.1", () => {
    const url = "http://127.0.0.1:31977";
    console.log(`TecMon Companion: ${url}`);
    // Startdauer mitprotokollieren: Nach Updates/Windows-Start lädt der Virenscanner die Module langsam.
    console.log(`Bereit nach ${Math.round(process.uptime())} s (${new Date().toISOString()}).`);
    if (process.argv.includes("--open") && process.platform === "win32")
      spawn("explorer.exe", [url], { windowsHide: true, stdio: "ignore" }).unref();
  });
  server.on("error", (err) => {
    console.error(
      err.code === "EADDRINUSE" ? "Companion läuft bereits: http://127.0.0.1:31977" : err.message,
    );
    process.exitCode = 1;
  });
}
