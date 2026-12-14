import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { createCompanion } from "../server.mjs";
import { cleanMotion, createMotionSettings, DEFAULT_MOTION, MOTION_NOTICE, MOTION_NOTICE_VERSION, MOTION_RANGES } from "../crosshair-motion.mjs";
import { OVERLAY_NOTICE_VERSION } from "../crosshair.mjs";
import "../public/crosshair-motion.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const M = globalThis.TecMonMotion;
const run = (input, frames, p = { sway: 0 }) => { const s = M.create(); let out; for (let i = 0; i < frames; i++) out = M.step(s, typeof input === "function" ? input(i) : input, 1 / 60, p); return { s, out }; };

test("model: idle stays centered, mouse drags, fire kicks up, sprint opens, aiming hides", () => {
  const idle = run({}, 120).out;
  assert.ok(Math.abs(idle.x) < 0.01 && Math.abs(idle.y) < 0.01 && idle.spread < 0.01);
  assert.ok(run({ dx: 40 }, 6).out.x < -2, "mouse right drags the weapon left");
  assert.ok(run({ dy: 40 }, 6).out.y < -2, "mouse down drags the weapon up");
  const fire = run({ fire: true }, 12, { sway: 0, rpm: 600 });
  assert.ok(fire.out.y < -3 && fire.s.shots === 2, "600 rpm fires twice in 12 frames and kicks up");
  assert.ok(run({ fire: true }, 12, { sway: 0, recoil: 0, bloom: 0 }).out.y === 0, "recoil 0 never moves");
  const sprint = run({ w: true, shift: true }, 60).out, walk = run({ w: true }, 60).out;
  assert.ok(sprint.spread > walk.spread && walk.spread > 0);
  assert.equal(run({ ads: true }, 1).out.hidden, true);
  assert.equal(run({ ads: true }, 1, { sway: 0, hideOnAds: false }).out.hidden, false);
  const crouched = run((i) => ({ w: true, crouch: true, dx: i % 2 ? 8 : -8 }), 90).out, standing = run((i) => ({ w: true, dx: i % 2 ? 8 : -8 }), 90).out;
  assert.ok(crouched.spread < standing.spread, "crouching calms the weapon");
  // Fire released: recoil returns to the center.
  const back = M.create(); for (let i = 0; i < 12; i++) M.step(back, { fire: true }, 1 / 60, { sway: 0 });
  let after; for (let i = 0; i < 180; i++) after = M.step(back, {}, 1 / 60, { sway: 0 });
  assert.ok(Math.abs(after.y) < 0.5 && Math.abs(after.x) < 0.5);
});

test("model is bounded for extreme input and long frames", () => {
  const { out } = run({ dx: 1e9, dy: -1e9, fire: true, w: true, shift: true }, 300, { sway: 100, drag: 100, mouse: 100, walk: 100, sprint: 100, recoil: 100, bloom: 100, smooth: 0, rpm: 1200 });
  assert.ok(Math.abs(out.x) <= M.LIMIT && Math.abs(out.y) <= M.LIMIT && out.spread <= 40 && Number.isFinite(out.x));
  const s = M.create(); const big = M.step(s, { w: true }, 5, {}); assert.ok(Number.isFinite(big.x));
});

test("defaults match between browser model, settings module and native renderer", async () => {
  for (const [key, [, , value]] of Object.entries(MOTION_RANGES)) assert.equal(M.DEFAULTS[key], value, key);
  const cs = await readFile(path.join(here, "../windows/TecMon.cs"), "utf8");
  // dpi only feeds the mouse-distance hint on the page; the native model never needs it.
  for (const [key, [, , value]] of Object.entries(MOTION_RANGES)) if (key !== "dpi") assert.match(cs, new RegExp(`P\\(p,"${key}",${value}\\)`), key);
  // Only fixed virtual keys; no keyboard hook, no free key reading.
  assert.match(cs, /MotionKeys=\{0x57,0x41,0x53,0x44,0x10,0x11,0x43,0x01,0x02\}/);
  assert.doesNotMatch(cs, /SetWindowsHookEx|WH_KEYBOARD|WH_MOUSE|GetKeyboardState/);
  const keys = [...cs.matchAll(/Down\((0x[0-9A-F]+)\)/gi)].map((m) => m[1].toLowerCase());
  assert.ok(keys.length >= 9 && keys.every((k) => ["0x57", "0x41", "0x53", "0x44", "0x10", "0x11", "0x43", "0x01", "0x02"].includes(k)));
});

test("settings: bounded integers, exe name only, notice required, survives restart", async (t) => {
  const clean = cleanMotion({ sway: 999, drag: -5, rpm: 5, recoil: "x", hideOnAds: "yes", app: "Bodycam-Win64-Shipping.exe", enabled: true, accepted: 9 });
  assert.equal(clean.sway, 100); assert.equal(clean.drag, 0); assert.equal(clean.rpm, 60); assert.equal(clean.recoil, DEFAULT_MOTION.recoil);
  assert.equal(clean.hideOnAds, true); assert.equal(clean.app, "bodycam-win64-shipping");
  assert.equal(clean.enabled, undefined); assert.equal(clean.accepted, undefined);
  for (const app of ["C:\\x\\game.exe", "a;b", "", "../x", ".exe", " .EXE "]) assert.throws(() => cleanMotion({ app }), /Exe-Namen/);
  assert.ok(MOTION_NOTICE.join(" ").includes("Schätzung") || MOTION_NOTICE.join(" ").includes("Nachahmung"));
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-motion-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let settings = await createMotionSettings(dir);
  assert.equal(settings.get().enabled, false, "off by default");
  await assert.rejects(settings.update({ enabled: true }), /Hinweis/);
  await settings.update({ motion: { recoil: 80 } });
  assert.equal(settings.get().enabled, false);
  await settings.update({ enabled: true, accept: MOTION_NOTICE_VERSION, motion: { app: "bodycam.exe" } });
  settings = await createMotionSettings(dir);
  assert.equal(settings.get().enabled, true); assert.equal(settings.get().recoil, 80); assert.equal(settings.get().app, "bodycam");
  await writeFile(path.join(dir, "crosshair-motion.json"), JSON.stringify({ enabled: true, accepted: MOTION_NOTICE_VERSION - 1 }));
  assert.equal((await createMotionSettings(dir)).get().enabled, false, "old consent never enables");
  // Ausschalten und gleichzeitiges Speichern: das spätere Speichern schaltet nicht wieder ein.
  await Promise.all([settings.update({ enabled: false }), settings.update({ motion: { recoil: 30 } })]);
  assert.equal(settings.get().enabled, false); assert.equal(settings.get().recoil, 30);
  assert.equal((await createMotionSettings(dir)).get().enabled, false);
  // „Für CS2 einrichten“: der Dienst entscheidet nach gespeicherter Zustimmung; ohne Zustimmung bleibt es aus.
  await settings.update({ motion: { exact: true }, enableIfAccepted: true });
  assert.equal(settings.get().enabled, true);
  const fresh = await createMotionSettings(await mkdtemp(path.join(tmpdir(), "tecmon-motion-")));
  await fresh.update({ motion: { exact: true }, enableIfAccepted: true });
  assert.equal(fresh.get().enabled, false); assert.equal(fresh.get().exact, true);
  await settings.update({ enabled: false });
  // Fehlgeschlagenes Speichern veröffentlicht keinen neuen Stand.
  const blocker = path.join(dir, "blocker");
  await writeFile(blocker, "x");
  const broken = await createMotionSettings(path.join(blocker, "sub"));
  await assert.rejects(broken.update({ enabled: true, accept: MOTION_NOTICE_VERSION }));
  assert.equal(broken.get().enabled, false);
});

test("model: fire cadence matches rpm regardless of frame rate, nothing builds up while released", () => {
  for (const [rpm, dt] of [[700, 1 / 60], [1200, 0.015], [600, 1 / 144], [60, 0.1]]) {
    const s = M.create();
    for (let i = 0; i < Math.round(6 / dt); i++) M.step(s, { fire: true }, dt, { sway: 0, rpm });
    assert.ok(Math.abs(s.shots - rpm / 10) <= 1, `${rpm} rpm at ${dt}: ${s.shots}`);
  }
  const s = M.create();
  for (let i = 0; i < 120; i++) M.step(s, {}, 1 / 60, { sway: 0 });
  M.step(s, { fire: true }, 1 / 60, { sway: 0 });
  assert.equal(s.shots, 1, "one shot after a pause, no burst");
  const late = M.create();
  M.step(late, {}, 1 / 60, { sway: 0, rpm: 1200 });
  M.step(late, { fire: true }, 0.09, { sway: 0, rpm: 1200 });
  assert.equal(late.shots, 1, "a long frame at the first press still fires once");
});

test("API: authenticated, game-independent, figure only gets motion when overlay and experiment are on", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "tecmon-motion-api-"));
  await writeFile(path.join(dir, "games.json"), JSON.stringify({ installed: {} }));
  const { server, token } = await createCompanion({ dataDir: dir, detectTools: async () => ({}) });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  t.after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { "x-tecmon-token": token, "content-type": "application/json" };
  const post = (route, body) => fetch(base + route, { method: "POST", headers, body: JSON.stringify(body) });
  assert.equal((await fetch(base + "/api/crosshair/motion", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, 401);
  const info = await (await fetch(base + "/api/crosshair", { headers })).json();
  assert.equal(info.motion.enabled, false); assert.equal(info.motion.noticeVersion, MOTION_NOTICE_VERSION); assert.equal(info.motion.app, "bodycam");
  assert.equal((await post("/api/crosshair/motion", { enabled: true })).status, 400);
  assert.equal((await post("/api/crosshair/motion", { motion: { app: "x;y" } })).status, 400);
  const on = await post("/api/crosshair/motion", { enabled: true, accept: MOTION_NOTICE_VERSION, motion: { recoil: 70 } });
  assert.equal(on.status, 200); assert.match((await on.json()).message, /Overlay/);
  let state = await (await fetch(base + "/api/state", { headers })).json();
  assert.equal(state.overlay.motion, null, "no input reading while the overlay is off");
  assert.equal((await post("/api/crosshair/overlay", { enabled: true, accept: OVERLAY_NOTICE_VERSION })).status, 200);
  state = await (await fetch(base + "/api/state", { headers })).json();
  assert.equal(state.overlay.motion.recoil, 70); assert.equal(state.overlay.motion.app, "bodycam");
  // Ohne CS2-Paket keine Mustertabelle und keine Waffe; der schnelle Waffenabruf meldet nur einen Namen.
  assert.equal(state.overlay.motion.sprays, undefined);
  assert.deepEqual(await (await post("/api/crosshair/gun", {})).json(), { gun: "" });
  await post("/api/crosshair/motion", { enabled: false });
  state = await (await fetch(base + "/api/state", { headers })).json();
  assert.equal(state.overlay.motion, null);
  const served = await fetch(base + "/crosshair-motion.js");
  assert.equal(served.status, 200); assert.match(await served.text(), /TecMonMotion/);
});

test("spray pattern: holding fire walks the weapon's real pattern, release returns, sizes follow recoil", async () => {
  const { sprayFor, SPRAY_CHOICES, SPRAY_RPM, cleanMotion } = await import("../crosshair-motion.mjs");
  const { SPRAY_PATTERNS } = await import("../spray-patterns.mjs");
  for (const id of Object.keys(SPRAY_PATTERNS)) assert.ok(SPRAY_RPM[id] >= 500 && SPRAY_RPM[id] <= 900, id);
  assert.equal(sprayFor("auto", "weapon_ak47").label, "AK-47");
  assert.equal(sprayFor("auto", "weapon_knife"), null, "no pattern for weapons without spray");
  assert.equal(sprayFor("", "weapon_ak47"), null, "generic mode ignores GSI");
  assert.equal(sprayFor("weapon_m4a1", "weapon_ak47").weapon, "weapon_m4a1", "fixed weapon wins");
  assert.equal(sprayFor("../x"), null);
  assert.equal(cleanMotion({ pattern: "weapon_ak47" }).pattern, "weapon_ak47");
  assert.equal(cleanMotion({ pattern: "evil" }).pattern, "auto");
  assert.ok(SPRAY_CHOICES.includes("") && SPRAY_CHOICES.includes("auto"));
  const ak = sprayFor("weapon_ak47"), p = { sway: 0, bloom: 0, smooth: 0, recoil: 50, spray: ak };
  // 600 rpm: 30 shots in 3 s. After the 10th shot the crosshair sits at the 11th impact point.
  const s = M.create(); let out;
  for (let i = 0; i < 168; i++) out = M.step(s, { fire: true }, 1 / 60, p);
  assert.ok(out.y < -150 && out.y >= -M.SPRAY_LIMIT, "AK climbs high");
  // Magazin leer: nach 30 Schuss (= Musterlänge) zählt die gehaltene Taste nicht weiter, der Punkt geht zur Mitte.
  for (let i = 0; i < 240; i++) out = M.step(s, { fire: true }, 1 / 60, p);
  assert.equal(s.shots, ak.points.length, "no shots past the magazine");
  assert.ok(s.empty && Math.abs(out.y) < 1, "empty magazine returns to centre while held");
  // Sichtbarer Mauszeiger (Kaufmenü, Scoreboard): Linksklick ist kein Schuss.
  const menu = M.create(); for (let i = 0; i < 60; i++) out = M.step(menu, { fire: true, cursor: true }, 1 / 60, p);
  assert.equal(menu.shots, 0);
  const mid = M.create(); for (let i = 0; i < 59; i++) out = M.step(mid, { fire: true }, 1 / 60, p);
  assert.equal(mid.shots, 10);
  assert.ok(Math.abs(out.x - ak.points[10][0]) < 5 && Math.abs(out.y - ak.points[10][1]) < 5, "follows the point of the next bullet");
  const half = M.create(); for (let i = 0; i < 59; i++) out = M.step(half, { fire: true }, 1 / 60, { ...p, recoil: 25 });
  assert.ok(Math.abs(out.y - ak.points[10][1] / 2) < 5, "recoil scales the pattern");
  const cs = await readFile(path.join(here, "../windows/TecMon.cs"), "utf8");
  let back; for (let i = 0; i < 240; i++) back = M.step(mid, {}, 1 / 60, p);
  assert.ok(Math.abs(back.y) < 1, "release returns");
  M.step(mid, { fire: true }, 1 / 60, p);
  assert.equal(mid.sprayShot, 1, "after a long pause a new burst starts at the first shot");
  // Kurze Pause wie in CS2: der Rückstoß ist nur teilweise abgeklungen, der nächste Feuerstoß macht mitten im Muster weiter.
  const tap = M.create(); for (let i = 0; i < 59; i++) M.step(tap, { fire: true }, 1 / 60, p);
  for (let i = 0; i < 6; i++) M.step(tap, {}, 1 / 60, p);
  M.step(tap, { fire: true }, 1 / 60, p);
  assert.ok(tap.sprayShot > 2 && tap.sprayShot <= 10, `short pause resumes mid-pattern (${tap.sprayShot})`);
  assert.equal(M.resumeShot(ak.points, 0, 1), 0);
  assert.equal(M.resumeShot(ak.points, ak.points[6][1], 1), 6);
  assert.match(cs, /ResumeShot\(points,KickY/);
  assert.match(cs, /SprayShot>=points\.Count-1\)\)\{if\(!Empty\)Shots\+=1;Empty=true;break;\}/);
  assert.match(cs, /if\(i\.Cursor\)i\.Fire=false;/);
  assert.match(cs, /GetCursorInfo/);
  assert.match(cs, /SprayLimit=220/); assert.equal(M.SPRAY_LIMIT, 220);
});

test("CS2-exact: impact from CS2 angles, aim mark from sensitivity, same constants natively", async () => {
  const { sprayFor, cleanMotion } = await import("../crosshair-motion.mjs");
  const ak = sprayFor("weapon_ak47");
  const base = { exact: true, smooth: 100, sens: 100, spray: ak, sway: 100, walk: 100, drag: 100, bloom: 100 };
  const cs0 = await readFile(path.join(here, "../windows/TecMon.cs"), "utf8");
  // Exact mode ignores the estimated walk/sway/drag motion and the recoil slider.
  const s = M.create(); let out;
  for (let i = 0; i < 59; i++) out = M.step(s, { fire: true, w: true, shift: true, dx: 0 }, 1 / 60, { ...base, recoil: 5 });
  const deg = ak.points[10][1] / M.UNITS_PER_DEGREE * (1 - M.VIEW_TRACKING);
  const want = Math.tan(deg * Math.PI / 180) * 540 / 0.75;
  assert.ok(Math.abs(out.y - want) < 3 && out.spread === 0, `impact ${out.y} ≈ ${want}`);
  assert.ok(out.anchor, "aim mark only while firing");
  // Perfect compensation (pull down/sideways by the full pattern angle) puts the aim mark on the impact point.
  const sens = 250, t = M.create(); let last = [0, 0];
  for (let i = 0; i < 60 * 2; i++) {
    const o = M.step(t, { fire: true }, 1 / 60, { ...base, sens });
    const thX = t.thX / M.UNITS_PER_DEGREE, thY = t.thY / M.UNITS_PER_DEGREE;
    const counts = [(-thX - (-last[0])) / (M.M_YAW * sens / 100), (-thY - (-last[1])) / (M.M_YAW * sens / 100)];
    last = [thX, thY];
    t.aimX += counts[0] * M.M_YAW * sens / 100; t.aimY += counts[1] * M.M_YAW * sens / 100;
    out = o;
  }
  out = M.step(t, { fire: true, dx: 0, dy: 0 }, 0, { ...base, sens });
  assert.ok(Math.abs(out.ax - out.x) < 2 && Math.abs(out.ay - out.y) < 2, `mark ${out.ax},${out.ay} on impact ${out.x},${out.y}`);
  // Raw mouse counts move the mark by counts × 0.022 × sensitivity degrees.
  const u = M.create(); M.step(u, { fire: true }, 1 / 60, { ...base, spray: null, sens: 200 });
  out = M.step(u, { fire: true, dx: 100 }, 1 / 60, { ...base, spray: { points: [[0, 0]], rpm: 600 }, sens: 200 });
  assert.ok(Math.abs(out.ax - Math.tan(-100 * 0.022 * 2 * Math.PI / 180) * 720) < 2, "100 counts at sens 2 = 4.4°");
  // 4:3 stretched widens horizontal pixels by aspect × 0.75; released fire hides the mark and returns.
  assert.ok(Math.abs(M.toPx(1, 16 / 9 * 0.75) / M.toPx(1, 1) - 4 / 3) < 1e-9);
  for (let i = 0; i < 240; i++) out = M.step(t, {}, 1 / 60, base);
  assert.ok(!out.anchor && Math.abs(out.y) < 1);
  // m_pitch aus CS2 (Nutzerentscheid 13.12.2026): 0,0165 statt 0,022 bewegt senkrecht nur 75 %.
  const v = M.create(); M.step(v, { fire: true }, 1 / 60, { ...base, spray: { points: [[0, 0], [0, 0]], rpm: 600 } });
  out = M.step(v, { fire: true, dy: 100 }, 1 / 60, { ...base, spray: { points: [[0, 0], [0, 0]], rpm: 600 }, pitch: 1650 });
  assert.ok(Math.abs(out.ay - Math.tan(-100 * 0.0165 * Math.PI / 180) * 720) < 2, "pitch 0.0165");
  assert.match(cs0, /MouseDeg\(P\(p,"pitch",2200\)\)/);
  // Mouse distance for the UI: 1° at sens 1 and 800 dpi = 1/0.022 counts = 0.144 cm.
  assert.ok(Math.abs(M.mouseCm(1, 100, 800) - 2.54 / 0.022 / 800) < 1e-9);
  assert.deepEqual([cleanMotion({ sens: 0 }).sens, cleanMotion({ sens: 99999 }).sens, cleanMotion({ dpi: 50 }).dpi], [1, 2000, 100]);
  assert.equal(cleanMotion({}).exact, false, "bodycam setups keep the estimated motion");
  const cs = await readFile(path.join(here, "../windows/TecMon.cs"), "utf8");
  assert.match(cs, /UnitsPerDegree=18\.5,ViewTracking=0\.45,MYaw=0\.022,TanHalfVfov=0\.75,AimLimit=240,AimMaxDeg=45,ExactRecover=8;/);
  assert.equal(M.EXACT_RECOVER, 8);
  assert.equal(M.UNITS_PER_DEGREE, 18.5); assert.equal(M.VIEW_TRACKING, 0.45); assert.equal(M.M_YAW, 0.022);
});

test("scope GSI reports only the local player's active weapon name", async () => {
  const { createScopeGsi } = await import("../scope-gsi.mjs");
  const g = createScopeGsi(() => 1000);
  const base = { provider: { appid: 730, steamid: "7656" }, map: { name: "de_dust2" }, player: { steamid: "7656", activity: "playing", team: "T", state: { health: 100 } } };
  g.ingest({ ...base, player: { ...base.player, weapons: { a: { name: "weapon_ak47", state: "active" }, b: { name: "weapon_glock", state: "holstered" } } } });
  assert.equal(g.state().gun, "weapon_ak47"); assert.equal(g.state().active, false);
  g.ingest({ ...base, player: { ...base.player, steamid: "999", weapons: { a: { name: "weapon_ak47", state: "active" } } } });
  assert.equal(g.state().gun, "", "spectated players never count");
});

test("Recoil nachzeichnen entfernt: keine Muster, kein CS2-genau, in CS2 keine Bewegung (Nutzerwunsch 14.12.2026)", async () => {
  const M = await import("../crosshair-motion.mjs");
  assert.equal(M.RECOIL_PAUSED, true);
  for (const app of ["cs2", "CS2.exe", " cs2"]) assert.equal(M.cs2MotionApp(app), true, app);
  for (const app of ["bodycam", "", null]) assert.equal(M.cs2MotionApp(app), false, String(app));
  const src = await readFile(new URL("../server.mjs", import.meta.url), "utf8");
  assert.match(src, /motionOn = on && m\.enabled && m\.accepted && !\(RECOIL_PAUSED && cs2MotionApp\(m\.app\)\)/);
  assert.match(src, /RECOIL_PAUSED \? \{ exact: false, pattern: "" \}/);
  assert.match(src, /const motionSpray = \(m\) => RECOIL_PAUSED \? null/);
});

test("Figur liest Prozessnamen nur aus dem Zwischenspeicher, nie je Mausmeldung frisch (PC-Messung 14.12.2026)", async () => {
  const cs = await readFile(new URL("../windows/TecMon.cs", import.meta.url), "utf8");
  const wanted = cs.slice(cs.indexOf("bool MotionWanted()"), cs.indexOf("bool MotionAllowed()"));
  assert.match(wanted, /ProcName\.Of\(id\)/);
  assert.doesNotMatch(wanted, /GetProcessById/);
  assert.match(cs, /static class ProcName/);
  assert.match(cs, /internal const double MotionCatchUp=1\.0;/);
});
