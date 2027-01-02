/**
 * Eigene Aufnahme-Kette ohne CS-Demo-Manager-Programm und ohne Datenbank.
 *
 * Ablauf, Befehle und Dateiaufbau folgen CS Demo Manager 3.20.1
 * (MIT, Copyright AkiVer, https://github.com/akiver/cs-demo-manager):
 *   1. Aktionsdatei `<demo>.json` für das CS2-Plugin schreiben (wie eine VDM-Datei).
 *   2. Das offizielle, SHA-256-geprüfte CS2-Plugin in `game/csgo/csdm` einhängen.
 *   3. CS2 über HLAE starten; HLAE nimmt über seinen FFmpeg-Preset direkt MP4 auf.
 *   4. Je Szene Video und Ton zusammenführen, optional zu einem Video verbinden.
 *
 * Was CS Demo Manager aus seiner Datenbank liest (Spieler-Slots, Tickrate,
 * Kamerapunkte), steht hier schon im TecMon-Auftrag. Darum braucht dieser Weg
 * weder `csdm analyze` noch PostgreSQL.
 */
import net from "node:net";
import path from "node:path";
import { existsSync } from "node:fs";
import { readFile, writeFile, mkdir, rm, readdir, rename, stat } from "node:fs/promises";
import { spawn, execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { PLUGIN_REVISION, PLUGIN_SHA256 } from "./recording-engine.mjs";
import { needsScript } from "./job.mjs";
import { CINEMA_SLACK, cinemaCommands } from "./cinema-shots.mjs";
import { verifyCs2 } from "./cs2-verify.mjs";
import { recordMinutes } from "./scene-limit.mjs";
import { scriptPlan, scriptSource, parseMarks, MARK_COMMAND } from "./camera-script.mjs";
import { probeVideo } from "./video-branding.mjs";
import { inParallel, workSlots } from "./parallel.mjs";

export const ENGINE_CAPABILITY = "recorder-internal-v1";
const MIN_TICK = 96; // CSDM #1343: Befehle in den ersten ~1,5 s nach demo_gototick 0 gehen verloren.
const PLUGIN_FOLDER = "csdm"; // Name, unter dem das Plugin seine Aktionsdatei und csdm.log nutzt.
const GAMEINFO_LINE = "Game\tcsgo/csdm";
const tick = (t) => Math.max(MIN_TICK, Math.round(t));
/**
 * Sekunden zwischen Demo-Sprung und Aufnahme. CS2 baut nach einem Sprung alle Gefallenen der Runde neu auf und lässt sie noch
 * einmal umfallen; bei einer Sekunde Vorlauf war das am Szenenanfang zu sehen (Nutzervideo 29.12.2026, sie lagen nach rund 1,5 s).
 */
const SETTLE = 3;
const unix = (p) => p.replaceAll("\\", "/");
/** Eigene Dateipfade in Befehlen: keine Anführungszeichen, Trenner oder Zeilenumbrüche. */
const safePath = (p) => {
  const value = unix(p);
  if (/[";\r\n\0]/.test(value)) throw new Error("Ungültiger Pfad für das Kameraskript.");
  return value;
};
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export const sequenceName = (s) => `${s.number}-sequence`;
export const sequenceOutputFile = (folder, s) =>
  path.join(folder, `sequence-${s.number}-tick-${s.startTick}-to-${s.endTick}.mp4`);

/** Spieler-Slots (Wert für spec_player) aus dem Auftrag; fehlt einer, muss die Demo neu ausgewertet werden. */
export function jobSlots(job) {
  const slots = new Map();
  for (const s of job.sequences.flatMap((scene) => [scene, ...(scene.enemies || [])])) {
    if (!Number.isSafeInteger(s.slot)) return null;
    if (slots.has(s.steamId) && slots.get(s.steamId) !== s.slot) return null;
    slots.set(s.steamId, s.slot);
  }
  return slots;
}

/**
 * Musik-Kits stumm (Nutzerwunsch 26.12.2026, „führt zu Copyright-Strikes“): MVP-Hymne, Rundenstart
 * und -ende, Bomben- und Zehn-Sekunden-Musik, Deathcam- und Menümusik. Schüsse, Schritte und
 * Stimmen bleiben (`volume`, `snd_gamevolume` unverändert). Die Werte gelten nur in TecMons eigenem
 * CS2-Konfigurationsordner (USRLOCALCSGO, `configDir()`): die Einstellungen des Spielers bleiben
 * unberührt, auch wenn CS2 während der Aufnahme abstürzt.
 */
const MUSIC_BASE = [
  "snd_musicvolume", "snd_menumusic_volume", "snd_mvp_volume", "snd_roundstart_volume", "snd_roundend_volume",
  "snd_roundaction_volume", "snd_mapobjective_volume", "snd_tensecondwarning_volume", "snd_deathcamera_volume",
];
const MUSIC_MODES = ["", "_armsrace", "_casual", "_deathmatch", "_rush"];
export const MUTE_MUSIC = [
  ...MUSIC_BASE.flatMap((name) => (name === "snd_musicvolume" ? [name] : MUSIC_MODES.map((m) => name + m))).map((n) => `${n} 0`),
  "snd_mute_mvp_music_live_players 1",
];

/**
 * Aktionsdatei für das CS2-Plugin. Gleiche Befehlsfolge wie
 * createCs2VideoJsonFile() in CSDM 3.20.1 für HLAE + FFmpeg + Video.
 */
export function buildActions(recording, { tickRate, slots, cameras = [], script = "" }) {
  const sequences = [...recording.sequences].sort(
    (a, b) => a.startTick - b.startTick || a.number - b.number,
  );
  const ff = recording.ffmpegSettings;
  const out = [];
  let actions = [];
  const add = (t, cmd) => actions.push({ tick: tick(t), cmd });
  const rate = Math.round(tickRate);
  sequences.forEach((s, i) => {
    for (const cmd of [
      "sv_cheats 1",
      "volume 1",
      "cl_hud_telemetry_frametime_show 0",
      "cl_hud_telemetry_net_misdelivery_show 0",
      "cl_hud_telemetry_ping_show 0",
      "cl_hud_telemetry_serverrecvmargin_graph_show 0",
      "cl_trueview_show_status 0",
      "r_show_build_info 0",
      "mirv_streams record screen enabled 1",
      "cl_demo_predict 0",
      ...MUTE_MUSIC,
    ])
      add(1, cmd);
    // Das Kameraskript bleibt nach dem ersten Laden aktiv, auch über go_to_next_sequence.
    if (script && i === 0) add(1, `mirv_script_load "${safePath(script)}"`);
    add(1, `cl_draw_only_deathnotices ${s.showOnlyDeathNotices ? 1 : 0}`);
    add(1, `mirv_deathmsg lifetime ${s.deathNoticesDuration}`);
    add(1, "mirv_deathmsg filter clear");
    add(1, "tv_listen_voice_indices 0");
    add(1, "tv_listen_voice_indices_h 0");
    const setup = Math.max(1, s.startTick - rate);
    const folder = `${unix(recording.outputFolderPath)}/${sequenceName(s)}`;
    const preset = `csdmPreset${s.number}`;
    add(setup, `mirv_streams record startMovieWav ${s.recordAudio ? 1 : 0}`);
    add(setup, `mirv_streams record name "${folder}"`);
    add(setup, "mirv_deathmsg clear");
    add(setup, `spec_show_xray ${s.showXRay ? 1 : 0}`);
    add(setup, `mp_display_kill_assists ${s.showAssists ? 1 : 0}`);
    add(
      setup,
      `mirv_streams settings add ffmpeg ${preset} "-c:v ${ff.videoCodec} -pix_fmt yuv420p -crf ${ff.constantRateFactor} -colorspace smpte170m -color_primaries bt709 -color_trc bt709 -color_range tv {QUOTE}${folder}\\\\video.${ff.videoContainer}{QUOTE}"`,
    );
    add(setup, `mirv_streams record screen settings ${preset}`);
    add(setup, `mirv_streams record fps ${s.framerate ?? recording.framerate}`);
    // HUD, Waffe und Schärfentiefe nur anfassen, wenn der Auftrag Kinofahrten hat, und danach jedes Mal zurückstellen.
    if (sequences.some((q) => q.cinemaView)) for (const cmd of cinemaCommands(s.cinemaView ? s : null)) add(setup, cmd);
    // Das leere Bild für ein Heldenbild: dieselbe Kamera ohne Spieler.
    if (sequences.some((q) => q.plate)) add(setup, `r_drawcsplayers ${s.plate ? 0 : 1}`);
    add(Math.max(1, s.startTick - 4), "pause_playback");
    // CSDM #1238: erst zum Setup-Tick springen, dann spec_player, nie im selben Tick.
    const seek = tick(Math.max(1, s.startTick - SETTLE * rate - 1));
    add(1, `demo_gototick ${seek}`);
    // Nach dem Sprung die Auftragsnummer setzen. Die chronologische Reihenfolge der
    // Aufnahmen kann von der Reihenfolge des Schnitts auf der Website abweichen.
    const ready = Math.max(MIN_TICK + 1, setup + 1);
    if (script && sequences.length > 1) {
      if (!Number.isSafeInteger(s.number) || s.number < 1 || s.number > sequences.length)
        throw new Error("Ungültige Szenennummer.");
      add(Math.min(ready, s.startTick), `tecmon_scene_${s.number}`);
    }
    for (const c of s.playerCameras) {
      const slot = slots.get(c.playerSteamId);
      if (slot === undefined) throw new Error("Spieler-Slot fehlt im Auftrag.");
      // Nach einem Sprung (etwa vom Opfer zum Angreifer) schon vor pause_playback
      // auf den richtigen Spieler gehen. Den Startbefehl als Rückversicherung für
      // einen Respawn beibehalten. Spätere Schnitte niemals vorziehen.
      const preselect = Math.max(ready, s.startTick - Math.ceil(tickRate / 2));
      if (c === s.playerCameras[0] && c.tick === s.startTick && preselect < s.startTick - 4) {
        // Schon im Vorlauf dieselbe Sicht, damit sich die Gefallenen dort beruhigen, wo die Szene hinsieht.
        const early = seek + 2;
        if (early > MIN_TICK + 1 && early < preselect) {
          add(early, "spec_mode 1");
          add(early, `spec_player ${slot}`);
        }
        add(preselect, "spec_mode 1");
        add(preselect, `spec_player ${slot}`);
      }
      add(c.tick, "spec_mode 1");
      add(c.tick, `spec_player ${slot}`);
    }
    for (const ref of s.cameras) {
      const c = cameras.find((camera) => camera.id === ref.id);
      if (c) add(ref.tick, `spec_goto ${c.x} ${c.y} ${c.z} ${c.pitch} ${c.yaw}`);
    }
    add(setup, "mirv_deathmsg filter clear");
    if (s.playersOptions.length) add(setup, "mirv_deathmsg filter add block=1");
    for (const p of s.playersOptions) {
      add(setup, `mirv_replace_name byXuid add x${p.steamId} "${p.playerName}"`);
      if (p.showKill)
        add(
          setup,
          `mirv_deathmsg filter add attackerMatch=x${p.steamId} attackerIsLocal=${p.highlightKill ? 1 : 0} block=0`,
        );
    }
    add(s.startTick, "mirv_streams record start");
    add(s.endTick, "mirv_streams record end");
    if (recording.closeGameAfterRecording && i === sequences.length - 1) add(s.endTick + rate, "quit");
    else {
      add(s.endTick + rate, "go_to_next_sequence");
      out.push({ actions });
      actions = [];
    }
  });
  if (actions.length) out.push({ actions });
  return out;
}

/** CS2-Hauptordner aus dem Pfad der cs2.exe (…/game/bin/win64/cs2.exe). */
export function cs2Root(cs2Exe) {
  return path.resolve(path.dirname(cs2Exe), "..", "..", "..");
}

/** Plugin aus dem eigenen Cache, sonst einmalig vom unveränderlichen Upstream-Commit laden. */
export async function pluginBytes(cacheDir, request = fetch) {
  const file = path.join(cacheDir, `server-${PLUGIN_REVISION.slice(0, 12)}.dll`);
  try {
    const cached = await readFile(file);
    if (sha256(cached) === PLUGIN_SHA256) return cached;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const response = await request(
    `https://raw.githubusercontent.com/akiver/cs-demo-manager/${PLUGIN_REVISION}/static/cs2/server.dll`,
    { signal: AbortSignal.timeout(120000) },
  );
  if (!response.ok) throw new Error("CS2-Plugin konnte nicht geladen werden.");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 4 * 1024 * 1024) throw new Error("CS2-Plugin zu groß.");
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (sha256(bytes) !== PLUGIN_SHA256)
    throw new Error("Prüfsumme des CS2-Plugins stimmt nicht. Aufnahme abgebrochen.");
  await mkdir(cacheDir, { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, bytes);
  await rename(temporary, file);
  return bytes;
}

/** Plugin einhängen: Suchpfad in gameinfo.gi ergänzen, server.dll ablegen, altes Log löschen. */
export async function installPlugin(root, bytes) {
  const csgo = path.join(root, "game", "csgo");
  const gameinfo = path.join(csgo, "gameinfo.gi");
  const bin = path.join(csgo, PLUGIN_FOLDER, "bin");
  await rm(path.join(root, "game", "bin", "win64", "csdm.log"), { force: true });
  await mkdir(bin, { recursive: true });
  await writeFile(path.join(bin, "server.dll"), bytes);
  const content = await readFile(gameinfo, "utf8");
  if (content.includes(GAMEINFO_LINE)) return;
  if (!/Game\tcsgo(\r?\n)/.test(content)) throw new Error("Unbekannter Aufbau der gameinfo.gi. CS2 prüfen.");
  await writeFile(gameinfo, content.replace(/Game\tcsgo(\r?\n)/, `${GAMEINFO_LINE}$1\t\t\tGame\tcsgo$1`));
}

/**
 * Plugin wieder entfernen. Statt eine alte Sicherung zurückzuspielen (die ein
 * CS2-Update überschreiben würde) wird nur die eigene Zeile herausgenommen.
 */
export async function uninstallPlugin(root) {
  const csgo = path.join(root, "game", "csgo");
  const gameinfo = path.join(csgo, "gameinfo.gi");
  await rm(path.join(csgo, PLUGIN_FOLDER), { recursive: true, force: true });
  const content = await readFile(gameinfo, "utf8").catch(() => null);
  if (content?.includes(GAMEINFO_LINE))
    await writeFile(gameinfo, content.replace(/[ \t]*Game\tcsgo\/csdm\r?\n/, ""));
}

/** Aufrufparameter für HLAE, wie startCounterStrikeWithHlae() in CSDM. */
export function hlaeArgs({ hlaeExe, cs2Exe, demo, width, height, extra = "" }) {
  return [
    "-noGui",
    "-autoStart",
    "-noConfig",
    "-afxDisableSteamStorage",
    "-customLoader",
    "-hookDllPath",
    path.join(path.dirname(hlaeExe), "x64", "AfxHookSource2.dll"),
    "-programPath",
    cs2Exe,
    "-cmdLine",
    `-insecure -novid${extra} +playdemo "${demo}" -width ${width} -height ${height} -sw`,
  ];
}

/** HLAE findet FFmpeg über ffmpeg/ffmpeg.ini neben hlae.exe. */
export async function registerFfmpeg(hlaeExe, ffmpegExe) {
  const folder = path.join(path.dirname(hlaeExe), "ffmpeg");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, "ffmpeg.ini"), `[Ffmpeg]\nPath=${ffmpegExe}`, "utf8");
}

export function tasklist(image, execute = execFile) {
  return new Promise((resolve, reject) => {
    execute(
      "tasklist",
      ["/fi", `imagename eq ${image}`, "/fo", "csv", "/nh"],
      { windowsHide: true },
      (error, stdout) => {
        if (error) return reject(new Error(`Windows-Prozessliste konnte nicht gelesen werden (${image}). Der Aufnahmestatus ist unbekannt. Bitte erneut versuchen.`, { cause: error }));
        resolve(stdout.toLowerCase().includes(`"${image.toLowerCase()}"`));
      },
    );
  });
}

/**
 * CS2 öffnet bei jedem Start diesen Port für seine Entwicklerkonsole („VConComm“). Die Nummer steht fest in CS2. Geht das nicht,
 * bleibt CS2 in einem Fehlerfenster stehen und stürzt danach ab (Nutzermeldung 01.01.2027), darum wird vor dem Start geprüft.
 */
const CS2_PORT = 29000;
const PORT_TRIES = 10; // Sekunden: Nach einer vorigen Aufnahme gibt Windows den Port manchmal erst kurz danach frei.

/** Prozess-ID des Programms, das auf dem Port lauscht (`netstat -ano`, in jeder Windows-Sprache), sonst 0. */
export function listenerPid(netstat, port) {
  for (const line of String(netstat).split(/\r?\n/)) {
    const [proto, local, remote, , pid] = line.trim().split(/\s+/);
    if (proto === "TCP" && remote?.endsWith(":0") && (local === `0.0.0.0:${port}` || local === `127.0.0.1:${port}`)) return Number(pid) || 0;
  }
  return 0;
}

/** Nur auf 127.0.0.1, sonst fragt die Windows-Firewall nach. Sperren von Windows gelten für jede Adresse. */
const listenOnce = (port) =>
  new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen({ port, host: "127.0.0.1", exclusive: true }, () => probe.close(() => resolve()));
  });

const readCommand = (exe, args) =>
  new Promise((resolve, reject) => execFile(exe, args, { windowsHide: true, timeout: 10_000 }, (error, stdout) => (error ? reject(error) : resolve(stdout))));

/**
 * `null`, wenn der Port frei ist, sonst wer ihn hält. `reserved`: Windows selbst sperrt ihn, kein Programm benutzt ihn (Hyper-V, WSL und
 * Docker reservieren sich ganze Blöcke). Nur lesend; scheitert die Prüfung selbst, gilt der Port als frei.
 */
export async function portBlock(port, { listen = listenOnce, execute = readCommand } = {}) {
  const code = await listen(port).then(() => "", (error) => error.code || "");
  const pid = listenerPid(await execute("netstat", ["-ano", "-p", "TCP"]).catch(() => ""), port);
  if (pid) {
    const row = await execute("tasklist", ["/fi", `pid eq ${pid}`, "/fo", "csv", "/nh"]).catch(() => "");
    return { reserved: false, program: /^\s*"([^"]+)"/.exec(row)?.[1] || "", pid };
  }
  if (code === "EACCES") return { reserved: true };
  return code === "EADDRINUSE" ? { reserved: false, program: "", pid: 0 } : null;
}

/** Eine Zeile, höchstens 300 Zeichen: Die Webseite zeigt sie als Grund (`cleanReason()`). */
export function portProblem(block) {
  if (block.reserved)
    return `Windows sperrt den Port ${CS2_PORT}, ohne den CS2 nicht startet. CS2 wurde nicht gestartet. Starte den PC neu. Hilft das nicht, gib den Port frei: Anleitung im README des Companions unter „Port ${CS2_PORT}“.`;
  const who = block.program ? `${block.program.slice(0, 60)} (Prozess ${block.pid})` : "einem anderen Programm";
  return `Port ${CS2_PORT} ist von ${who} belegt, ohne ihn startet CS2 nicht. CS2 wurde nicht gestartet. Schließe das Programm und starte die Aufnahme erneut.`;
}

function runFfmpeg(ffmpegExe, args, log) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegExe, ["-hide_banner", "-loglevel", "error", ...args], {
      shell: false,
      windowsHide: true,
    });
    let errors = "";
    child.stderr.on("data", (b) => {
      errors = (errors + b).slice(-4000);
    });
    child.once("error", reject);
    child.once("close", (code) => {
      if (code === 0) return resolve();
      log(errors);
      reject(new Error(`FFmpeg wurde mit Code ${code} beendet.`));
    });
  });
}

async function lastTake(folder) {
  const takes = (await readdir(folder, { withFileTypes: true }).catch(() => []))
    .filter((e) => e.isDirectory() && /^take\d+$/i.test(e.name))
    .map((e) => e.name)
    .sort();
  if (!takes.length) throw new Error("Raw files not found: HLAE hat keine Aufnahme angelegt.");
  return path.join(folder, takes.at(-1));
}

/** Compare the raw picture stream with the original half-open tick interval.
 * The recorder can round a few frames at either end. Never rescale event ticks
 * to the length of a truncated take or let an audio tail hide a missed kill.
 */
export function checkCaptureTiming(sequence, index, tickRate, { duration, fps, slack = 0 }) {
  const expected = (sequence.endTick - sequence.startTick) / tickRate;
  const tolerance = 4 / fps + 1 / tickRate + slack;
  const missing = sequence.kills?.find(([tick]) => tick < sequence.endTick &&
    (tick - sequence.startTick) / tickRate >= duration);
  const label = (sequence.deathcam ? "Deathcam" : "Szene") + " " + (index + 1);
  const detail = `${label} · Ticks ${sequence.startTick}–${sequence.endTick} · Soll ${expected.toFixed(3)} s · Bildspur ${duration.toFixed(3)} s`;
  if (missing || Math.abs(duration - expected) > tolerance)
    throw new Error(detail + (missing ? ` · Treffer bei Tick ${missing[0]} fehlt.` : " · Dauer weicht vom Demo-Auftrag ab.") +
      " Die Rohaufnahmen bleiben zur Prüfung mindestens 24 Stunden erhalten.");
  return detail;
}

/** Je Szene HLAE-Video mit Spielton zusammenführen (wie generateVideoWithFFmpeg in CSDM). */
export async function encodeSequences(recording, ffmpegExe, log = () => {}, ffmpeg = runFfmpeg, slots = workSlots()) {
  const ff = recording.ffmpegSettings;
  // Erst alle Rohdateien prüfen, bevor die erste Szene fertig wird und ihren Rohordner verliert.
  const takes = await inParallel(slots, recording.sequences, async (s) => {
    const folder = path.join(recording.outputFolderPath, sequenceName(s));
    const video = path.join(folder, `video.${ff.videoContainer}`);
    if (!existsSync(video)) throw new Error("Raw files not found: Szene ohne Video.");
    let wav = s.recordAudio ? path.join(await lastTake(folder).catch((error) => { if (s.cinemaView) return folder; throw error; }), "audio.wav") : "";
    // Einer Kinofahrt fehlt ohne Ton nur der genaue Abgleich; daran darf das Video nicht scheitern.
    if (wav && !existsSync(wav)) {
      if (!s.cinemaView) throw new Error("Raw files not found: Szene ohne Ton.");
      wav = "";
    }
    return { folder, video, wav, output: sequenceOutputFile(recording.outputFolderPath, s) };
  });
  const files = await inParallel(slots, takes, async ({ folder, video, wav, output }) => {
    await ffmpeg(ffmpegExe, wav
      ? ["-y", "-i", video, "-i", wav, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", ff.audioCodec, "-b:a", `${ff.audioBitrate}K`, output]
      : ["-y", "-i", video, "-c", "copy", "-map", "0:v:0", output], log);
    await rm(folder, { recursive: true, force: true });
    return output;
  });
  if (!recording.concatenateSequences || files.length < 2) return files;
  const list = path.join(recording.outputFolderPath, "videos.txt");
  await writeFile(list, files.map((f) => `file '${f.replaceAll("'", "'\\''")}'`).join("\n"), "utf8");
  const final = path.join(recording.outputFolderPath, "tecmon-highlight.mp4");
  await ffmpeg(ffmpegExe, ["-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", final], log);
  await Promise.all([list, ...files].map((f) => rm(f, { force: true })));
  return [final];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * CS2 über HLAE mit der Demo starten und warten, bis CS2 wieder geschlossen ist. `hide()` liefert bei eingeschaltetem Schalter den
 * Helfer aus hidden-capture.mjs. Er ist eine Zugabe: Geht das Verstecken nicht, läuft die Aufnahme sichtbar.
 */
async function playInCs2({ installation, cs2Exe, demo, width, height, extra = "", system, log, label, limit = 90, hide = () => null, onHidden = () => {} }) {
  const isRunning = system.isRunning || tasklist;
  const launch = system.launch || ((exe, args, env) => spawn(exe, args, { shell: false, windowsHide: true, env }));
  const wait = system.sleep || sleep;
  // Direkt vor dem Start noch einmal prüfen: nur die echte, aufgelöste cs2.exe von Valve starten.
  const check = await (system.verifyCs2 || verifyCs2)(cs2Exe);
  if (!check.ok) throw new Error(`CS2 wird nicht gestartet: ${check.reason}`);
  cs2Exe = check.path;
  const port = system.portBlock || (process.platform === "win32" ? portBlock : async () => null);
  for (let tries = 1, block; (block = await port(CS2_PORT)); tries++) {
    if (tries === 1) log(`Port ${CS2_PORT} ist noch nicht frei, kurz warten …`);
    if (tries > PORT_TRIES) throw new Error(portProblem(block));
    await wait(1000);
  }
  const helper = hide();
  const hidden = !!helper && (await helper.ready);
  if (helper && !hidden) log("CS2 lässt sich auf diesem PC nicht verstecken, die Aufnahme läuft sichtbar.");
  try {
    log("CS2 über HLAE starten …");
    const env = {
      ...process.env,
      USRLOCALCSGO: configDir(installation),
    };
    if (hidden) extra += helper.args();
    const child = launch(installation.hlaeExe, hlaeArgs({ hlaeExe: installation.hlaeExe, cs2Exe, demo, width, height, extra }), env);
    const hlaeCode = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", resolve);
    });
    if (hlaeCode !== 0) throw new Error(`HLAE wurde mit Code ${hlaeCode} beendet.`);
    await wait(2000);
    if (!(await isRunning("cs2.exe"))) throw new Error("CS2 ist nicht gestartet. HLAE-/Plugin-Protokoll prüfen.");
    onHidden(hidden);
    log(hidden ? "CS2 nimmt versteckt auf …" : label);
    const deadline = Date.now() + limit * 60 * 1000;
    while (await isRunning("cs2.exe")) {
      if (Date.now() > deadline) throw new Error("Zeitlimit erreicht. CS2 bitte schließen.");
      await wait(2000);
    }
  } finally {
    onHidden(false);
    const report = await helper?.finish();
    if (report) log(`Fenster von CS2: ${report.shown ? "wieder gezeigt" : report.hidden ? "versteckt" : "nicht gefunden"}, ${(report.seenMs / 1000).toFixed(1)} s auf dem Bildschirm, ${(report.frontMs / 1000).toFixed(1)} s im Vordergrund.`);
  }
}

/** Eigener CS2-Konfigurationsordner (USRLOCALCSGO), getrennt von den Einstellungen des Nutzers. */
const configDir = (installation) => path.join(path.dirname(installation.profileDir), "hlae-config");

/**
 * Komplette Aufnahme. `system` lässt sich für Tests ersetzen
 * (Prozessliste, Prozessstart, FFmpeg, Plugin-Download).
 */
export async function recordInternal({
  recording,
  job,
  demo,
  installation,
  cs2Exe,
  cameras = [],
  cacheDir,
  log = () => {},
  system = {},
  hide,
  onHidden,
}) {
  const isRunning = system.isRunning || tasklist;
  const slots = jobSlots(job);
  if (!slots) throw new Error("Spieler-Slots fehlen im Auftrag.");
  if (!cs2Exe || !existsSync(cs2Exe)) throw new Error("CS2 wurde nicht gefunden.");
  for (const exe of [installation.hlaeExe, installation.ffmpegExe])
    if (!existsSync(exe)) throw new Error(`${path.basename(exe)} fehlt. Companion-Einrichtung reparieren.`);
  if (!(await isRunning("steam.exe"))) throw new Error("Steam läuft nicht. Steam starten und anmelden.");
  if (await isRunning("cs2.exe")) throw new Error("CS2 läuft bereits. Bitte CS2 schließen und erneut starten.");
  const root = cs2Root(cs2Exe);
  const actionsFile = `${unix(demo)}.json`;
  const scriptFile = needsScript(job) ? `${unix(demo)}.tecmon-camera.js` : "";
  if (scriptFile) {
    await writeFile(scriptFile, scriptSource(scriptPlan(job)), "utf8");
    log("Kameraskript für Kamerafahrten und Verfolger-Kamera geschrieben.");
  }
  const actions = buildActions(recording, { tickRate: job.tickRate, slots, cameras, script: scriptFile });
  await writeFile(actionsFile, JSON.stringify(actions, null, 2));
  log("Aufnahmeplan für das CS2-Plugin geschrieben.");
  const bytes = system.plugin ? await system.plugin() : await pluginBytes(cacheDir, system.request);
  try {
    await installPlugin(root, bytes);
    await registerFfmpeg(installation.hlaeExe, installation.ffmpegExe);
    await playInCs2({ installation, cs2Exe, demo, width: recording.width, height: recording.height, system, log, label: "CS2 nimmt auf …", hide, onHidden, limit: recordMinutes(recording.sequences, job.tickRate) });
  } finally {
    await uninstallPlugin(root).catch(() => {});
    await rm(actionsFile, { force: true }).catch(() => {});
    if (scriptFile) await rm(scriptFile, { force: true }).catch(() => {});
  }
  const rawVideo = (s) => path.join(recording.outputFolderPath, sequenceName(s), "video." + recording.ffmpegSettings.videoContainer);
  const scenes = recording.sequences.filter((s) => !s.enemyView && !s.cinemaView);
  // Check all takes before encodeSequences removes any raw recording. Keep
  // older installations without the separate probe tool usable.
  const probe = system.probeVideo ??
    (existsSync(path.join(path.dirname(installation.ffmpegExe), "ffprobe.exe")) ? probeVideo : null);
  if (probe) {
    const infos = await inParallel(workSlots(), scenes, async (s) => {
      const file = rawVideo(s);
      if (!existsSync(file)) throw new Error(`Raw files not found: Szene ${s.number} ohne Video.`);
      return probe(installation.ffmpegExe, file);
    });
    scenes.forEach((s, i) => log(checkCaptureTiming(job.sequences[s.number - 1], s.number - 1, job.tickRate, infos[i])));
  } else log("Kein FFprobe verfügbar. Die Bilddauer konnte nicht mit den Demo-Ticks verglichen werden.");
  // Gegner-Sichten und Kinofahrten sind eine Zugabe: Fehlt eine, entsteht das Video trotzdem.
  const views = recording.sequences.filter((s) => s.enemyView || s.cinemaView);
  const good = await inParallel(workSlots(), views, async (s) => {
    try {
      if (!existsSync(rawVideo(s))) throw new Error("Aufnahme fehlt");
      if (probe) {
        const { duration, fps } = await probe(installation.ffmpegExe, rawVideo(s));
        // Mehr Bilder je Sekunde machen den Anfang der Aufnahme nicht genauer als bei einer normalen Szene.
        checkCaptureTiming({ startTick: s.startTick, endTick: s.endTick }, s.number - 1, job.tickRate, { duration, fps: Math.min(fps, 60), slack: s.cinemaView ? CINEMA_SLACK : 0 });
      }
      return true;
    } catch (error) {
      log(`Eine ${s.cinemaView ? "Kinofahrt" : "Gegner-Sicht"} fehlt im Video: ${error.message}`);
      return false;
    }
  });
  for (const [kind, label] of [["enemyView", "Gegner-Sichten"], ["cinemaView", "Kinofahrten"]]) {
    const all = views.map((s, i) => s[kind] && [good[i]]).filter(Boolean).flat();
    if (all.length) log(`${label} aufgenommen: ${all.filter(Boolean).length} von ${all.length}.`);
  }
  log("Szenen mit FFmpeg zusammenführen …");
  return encodeSequences({ ...recording, sequences: [...scenes, ...views.filter((_, i) => good[i])] }, installation.ffmpegExe, log, system.ffmpeg);
}

/** Ist alles für den eigenen Weg vorhanden? */
export const SLOTS_MISSING =
  "Dem Auftrag fehlen die Spieler-Slots (ältere Auswertung). Demo auf tecmon.online neu auswerten und erneut senden.";

/** Grund, warum die TecMon-Aufnahme nicht laufen kann; "" = alles da. */
export async function internalProblem(installation, cs2Exe, job) {
  if (!installation) return "Aufnahmen brauchen den installierten Windows-Companion.";
  if (process.platform !== "win32") return "Aufnahmen gibt es nur unter Windows.";
  if (!jobSlots(job)) return SLOTS_MISSING;
  if (!cs2Exe || !existsSync(cs2Exe)) return "CS2 wurde nicht gefunden.";
  for (const exe of [installation.hlaeExe, installation.ffmpegExe])
    if (!(await stat(exe).then((s) => s.isFile(), () => false)))
      return "Die Video-Aufnahme ist auf diesem PC noch nicht installiert. Im Companion unter Spiele › Spiel-Pakete „Highlights & Clips“ installieren.";
  return "";
}

export async function internalReady(installation, cs2Exe, job) {
  return !(await internalProblem(installation, cs2Exe, job));
}

/**
 * „Kamera im Spiel setzen“: Demo in CS2 am gewünschten Tick öffnen und
 * anhalten. Der Nutzer fliegt mit der HLAE-Freikamera (`mirv_input camera`,
 * WASD, R/F hoch/runter) und merkt Punkte mit F8 oder `tecmon_mark`. Nach dem
 * Schließen von CS2 liest der Companion die Punkte aus `console.log`.
 * Läuft mit eigenem CS2-Konfigurationsordner, die Tastenbelegung des Nutzers
 * bleibt unberührt.
 */
export async function cameraSession({ demo, tick: startTick, installation, cs2Exe, cacheDir, log = () => {}, system = {} }) {
  const isRunning = system.isRunning || tasklist;
  if (!Number.isSafeInteger(startTick) || startTick < 0 || startTick > 100_000_000) throw new Error("Ungültiger Zeitpunkt.");
  if (!cs2Exe || !existsSync(cs2Exe)) throw new Error("CS2 wurde nicht gefunden.");
  if (!existsSync(installation.hlaeExe)) throw new Error("hlae.exe fehlt. Companion-Einrichtung reparieren.");
  if (!(await isRunning("steam.exe"))) throw new Error("Steam läuft nicht. Steam starten und anmelden.");
  if (await isRunning("cs2.exe")) throw new Error("CS2 läuft bereits. Bitte CS2 schließen und erneut starten.");
  const root = cs2Root(cs2Exe);
  const logs = [path.join(root, "game", "csgo", "console.log"), path.join(configDir(installation), "console.log")];
  // Nur neue Zeilen lesen: bestehende console.log nie löschen.
  const offsets = await Promise.all(logs.map((f) => stat(f).then((s) => s.size, () => 0)));
  const actionsFile = `${unix(demo)}.json`;
  const scriptFile = `${unix(demo)}.tecmon-camera.js`;
  await writeFile(scriptFile, scriptSource({ v: 1, tickRate: 64, segments: [] }), "utf8");
  const at = tick(startTick);
  const actions = [
    {
      actions: [
        { tick: MIN_TICK, cmd: "sv_cheats 1" },
        { tick: MIN_TICK, cmd: "volume 0.3" },
        { tick: MIN_TICK, cmd: `mirv_script_load "${safePath(scriptFile)}"` },
        { tick: MIN_TICK, cmd: `bind "F8" "${MARK_COMMAND}"` },
        { tick: MIN_TICK, cmd: `demo_gototick ${at}` },
        { tick: at + 8, cmd: "demo_pause" },
        { tick: at + 8, cmd: "mirv_input camera" },
        { tick: at + 8, cmd: 'echo "TecMon: Mit WASD fliegen, R/F hoch/runter, Pfeiltasten schauen. F8 merkt den Punkt. CS2 schließen, wenn fertig."' },
      ],
    },
  ];
  await writeFile(actionsFile, JSON.stringify(actions, null, 2));
  const bytes = system.plugin ? await system.plugin() : await pluginBytes(cacheDir, system.request);
  try {
    await installPlugin(root, bytes);
    await playInCs2({
      installation,
      cs2Exe,
      demo,
      width: 1280,
      height: 720,
      extra: " -condebug",
      system,
      log,
      label: "CS2 ist offen: Kamera platzieren und mit F8 merken, danach CS2 schließen.",
      limit: 60,
    });
  } finally {
    await uninstallPlugin(root).catch(() => {});
    await rm(actionsFile, { force: true }).catch(() => {});
    await rm(scriptFile, { force: true }).catch(() => {});
  }
  let text = "";
  for (let i = 0; i < logs.length; i++) {
    const content = await readFile(logs[i]).catch(() => null);
    if (content && content.length > offsets[i]) text += content.subarray(offsets[i]).toString("utf8") + "\n";
  }
  const marks = parseMarks(text);
  log(marks.length ? `${marks.length} Kamerapunkt(e) übernommen.` : "Kein Kamerapunkt gemerkt.");
  return marks;
}
