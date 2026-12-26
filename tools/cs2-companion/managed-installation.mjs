import path from "node:path";
import net from "node:net";
import { readFile, writeFile, mkdir, access, unlink, readdir, rename } from "node:fs/promises";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { ensureVideoTools } from "./download-tools.mjs";
import { verifyCs2 } from "./cs2-verify.mjs";
import { createGamePackages, GAME_CATALOG } from "./games.mjs";
import { createDesktopSettings, UI_LANGUAGES, UI_MODES } from "./desktop-settings.mjs";
import { requestGemmaInstall } from "./chat-gemma.mjs";
import { requestSetupPreset } from "./performance.mjs";

/**
 * Antworten aus den Setup-Fragen (Nutzerwunsch 25.11.2026). Ohne Angabe gilt das alte Verhalten:
 * Videotools laden, Spiel-Pakete und Ansicht unverändert. „Nur Stats und Tipps“ (`videoTools: false`)
 * lädt weder HLAE noch FFmpeg (FFmpeg früher nur fürs Wardogs-Paket, seit 0.71.4 entfernt).
 */
export function setupToolNames(options = {}) {
  if (options.videoTools === false) return [];
  // Ohne CS2 (Setup seit 0.72.1: Clip-Puffer für andere Spiele) nur FFmpeg; HLAE nimmt nur CS2-Demos auf.
  return Array.isArray(options.games) && !options.games.includes("cs2") ? ["ffmpeg"] : ["hlae", "ffmpeg"];
}

/**
 * Spiel-Pakete und Ansicht aus dem Setup in den Profilordner schreiben. Spiel-Pakete nur bei der
 * ersten Einrichtung (games.json fehlt): Später entfernt man Pakete im Companion, der dabei auch
 * ihre Dateien aufräumt. Eine gewählte Ansicht startet das Einsteiger-Tutorial (tutorial = 0).
 */
export async function applySetupChoices(profileDir, options = {}) {
  if (Array.isArray(options.games)) {
    const fresh = await access(path.join(profileDir, "games.json")).then(() => false, () => true);
    if (fresh) {
      const games = await createGamePackages(profileDir);
      for (const game of GAME_CATALOG) {
        if (game.status !== "available" || game.kind === "tools") continue; // Werkzeug-Paket: videoTools im Setup
        if (options.games.includes(game.id)) await games.install(game.id);
        else await games.remove(game.id);
      }
    }
  }
  // Seit 0.72.2: Das Setup startet den Clip-Puffer nie von selbst, auch nicht mit einem behaltenen Profil (Neuinstallation,
  // Setup-Wiederholung). „Ohne Clip-Puffer“ muss ihn abschalten; mit FFmpeg schaltet man ihn danach selbst ein (Setup-Text).
  if (typeof options.videoTools === "boolean") await pauseClipBuffer(profileDir);
  if (UI_MODES.includes(options.ui)) await (await createDesktopSettings(profileDir)).set({ ui: options.ui, tutorial: 0 });
  // Sprache aus der ersten Setup-Seite; unbekannte Werte ändern nichts.
  if (UI_LANGUAGES.includes(options.language)) await (await createDesktopSettings(profileDir)).set({ language: options.language });
  // Genauer (Gemma, rund 5 GB) oder ausgewogener Übersetzer (Hy-MT3): nur vormerken. Der Companion lädt nach dem
  // Start im Hintergrund, damit ein Abbruch die Installation nie scheitern lässt; nachholen und löschen in den Einstellungen.
  // Ausdrücklich „Schnell“ (false) nimmt eine Vormerkung aus einem abgebrochenen früheren Setup zurück; fehlt das Feld, bleibt alles.
  if (options.gemma === true || options.gemma === "balanced" || options.gemma === false)
    await requestGemmaInstall(path.join(path.dirname(profileDir), "engine"),
      options.gemma === true ? "model" : options.gemma === "balanced" ? "balanced" : false);
  // Leistung (Nutzerwunsch 17.12.2026): nur vormerken, der Companion stellt beim ersten Start um („auto“ = nach Hardware).
  if (typeof options.performance === "string") await requestSetupPreset(profileDir, options.performance);
  // „Ich streame“: TecMon fehlt in Aufnahmen und Streams. Fehlt das Feld (ältere Setups), bleibt alles.
  if (typeof options.streamSafe === "boolean") await (await createDesktopSettings(profileDir)).set({ streamSafe: options.streamSafe });
}

async function pauseClipBuffer(profileDir) {
  const file = path.join(profileDir, "clips.json");
  let saved;
  try {
    saved = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    // Keine oder kaputte Datei: der Clip-Puffer startet ohnehin aus. Andere Lesefehler brechen das Setup ab.
    if (error?.code === "ENOENT" || error instanceof SyntaxError) return;
    throw error;
  }
  if (!saved || typeof saved !== "object" || saved.enabled !== true) return;
  // Atomar wie clips.mjs: ein Abbruch darf die übrigen Clip-Einstellungen nicht zerstören.
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, JSON.stringify({ ...saved, enabled: false }, null, 2));
    await rename(temp, file);
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}

export async function readInstallation(root) {
  try {
    const config = JSON.parse(await readFile(path.join(root, "installation.json"), "utf8"));
    return config.format === "tecmon-installation-v1" ? config : null;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export function runTool(
  exe,
  args,
  { env = process.env, input, timeout = 120000, detachedStreams = false } = {},
) {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, args, {
      shell: false,
      windowsHide: true,
      env,
      ...(detachedStreams ? { stdio: "ignore" } : {}),
    });
    let stdout = "",
      stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`${path.basename(exe)}: Zeitlimit erreicht.`));
    }, timeout);
    child.stdout?.on("data", (data) => {
      stdout = (stdout + data).slice(-200000);
    });
    child.stderr?.on("data", (data) => {
      stderr = (stderr + data).slice(-10000);
    });
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else {
        const error = new Error(`${path.basename(exe)}: ${stderr || stdout || `Code ${code}`}`);
        error.exitCode = code;
        reject(error);
      }
    });
    child.stdin?.on("error", () => {});
    child.stdin?.end(input);
  });
}

export async function availablePort(preferred) {
  if (!Number.isInteger(preferred) || preferred < 1024 || preferred > 65400)
    throw new Error("Ungültiger lokaler Port.");
  for (let port = preferred; port < preferred + 100; port++) {
    const free = await new Promise((resolve) => {
      const server = net.createServer();
      server.once("error", () => resolve(false));
      server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
    });
    if (free) return port;
  }
  throw new Error("Kein freier lokaler Port gefunden.");
}

/**
 * Einrichtung der Windows-Installation: Ordner, HLAE und FFmpeg. Seit 0.40 ohne
 * CS Demo Manager und ohne PostgreSQL; ein Passwort braucht es nicht mehr.
 * Ältere Installationen behalten ihre Einträge in installation.json.
 */
export async function setupManagedInstallation(root, options, progress = () => {}) {
  if (options.acceptLicenses !== true)
    throw new Error("Bitte die Lizenzhinweise im Setup bestätigen.");
  if (typeof options.dataDir !== "string") throw new Error("Bitte einen Datenordner auswählen.");
  if (!path.isAbsolute(options.dataDir) || !path.isAbsolute(root))
    throw new Error("Bitte vollständige lokale Ordnerpfade auswählen.");
  if (options.dataDir === root || options.dataDir.startsWith(root + path.sep))
    throw new Error("Datenordner muss außerhalb des Programmordners liegen.");
  if (options.cs2Exe) {
    // Nur eine echte cs2.exe von Valve eintragen (Links aufgelöst, Steam-Ordner, Signatur).
    const check = await verifyCs2(options.cs2Exe);
    if (!check.ok) throw new Error(`Gewählte cs2.exe abgelehnt: ${check.reason}`);
    options = { ...options, cs2Exe: check.path };
  }
  const privateDir = path.join(options.dataDir, "TecMon-Private");
  const configFile = path.join(root, "installation.json");
  let previous = await readInstallation(root);
  const pendingFile = path.join(root, "installation.pending.json");
  if (!previous)
    try {
      previous = JSON.parse(await readFile(pendingFile, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  if (previous && previous.dataDir !== options.dataDir)
    throw new Error(
      "Bei einer bestehenden Installation bitte den bisherigen Datenordner verwenden.",
    );
  const config = previous || {
    format: "tecmon-installation-v1",
    version: "0.77.0",
    installationId: randomUUID(),
    dataDir: options.dataDir,
    profileDir: path.join(privateDir, "csdm-user"),
    hlaeExe: path.join(root, "tools", "hlae", "hlae.exe"),
    ffmpegExe: path.join(root, "tools", "ffmpeg", "bin", "ffmpeg.exe"),
    outputDir: path.join(options.dataDir, "Videos"),
    cs2Exe: options.cs2Exe || "",
  };
  if (!config.installationId) config.installationId = randomUUID();
  const tools = setupToolNames(options);
  if (tools.length) await ensureVideoTools(root, runTool, progress, tools);
  else progress("Video-Aufnahme wird nicht installiert (nur Stats und Tipps). Später in den Einstellungen nachinstallierbar.");
  if (tools.includes("hlae")) await access(config.hlaeExe);
  if (tools.includes("ffmpeg")) await access(config.ffmpegExe);
  try {
    const entries = await readdir(privateDir);
    if (entries.length && !entries.includes("tecmon-data.marker"))
      throw new Error(
        "Der private Datenordner enthält fremde Dateien. Bitte einen anderen Datenordner auswählen.",
      );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  await mkdir(privateDir, { recursive: true });
  await writeFile(path.join(privateDir, "tecmon-data.marker"), "TecMon private data v1\n");
  progress("Privaten Datenordner vorbereiten …");
  await runTool(path.join(root, "TecMon Companion.exe"), ["--private", privateDir]);
  await writeFile(pendingFile, JSON.stringify(config, null, 2));
  for (const dir of [config.profileDir, config.outputDir, path.join(privateDir, "hlae-config")])
    await mkdir(dir, { recursive: true });
  if (options.cs2Exe) config.cs2Exe = options.cs2Exe;
  if (typeof options.demoDir === "string" && path.isAbsolute(options.demoDir)) config.demoDir = options.demoDir;
  if (tools.includes("ffmpeg")) {
    progress("Videotools testen …");
    await runTool(config.ffmpegExe, ["-version"]);
  }
  await applySetupChoices(config.profileDir, options);
  await writeFile(configFile, JSON.stringify(config, null, 2));
  await unlink(pendingFile).catch(() => {});
  progress("Einrichtung abgeschlossen.");
  return config;
}
