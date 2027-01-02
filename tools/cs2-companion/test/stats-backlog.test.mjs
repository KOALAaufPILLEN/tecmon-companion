import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createStatsBacklog, CLOSE_DELAY_MS, POLL_MS, BACKLOG_CAPABILITY } from "../stats-backlog.mjs";
import { matchList, decodeShareCode } from "../valve-download.mjs";
import { encodeShareCode } from "../share-code.mjs";

const varint = (value) => {
  let v = BigInt(value);
  const out = [];
  do {
    let b = Number(v & 0x7fn);
    v >>= 7n;
    if (v) b |= 0x80;
    out.push(b);
  } while (v);
  return Buffer.from(out);
};
const field = (number, bytes) => Buffer.concat([varint((number << 3) | 2), varint(bytes.length), bytes]);
const LINK = "http://replay183.valve.net/730/003230642215713767580_1234567890.dem.bz2";

test("Sharecode aus Match-Infos: Match-ID, Reservierung und TV-Port, ohne Rundung", () => {
  const code = "CSGO-SZ3aW-WVPiy-6CLVO-5bVxy-zHJrP";
  const info = decodeShareCode(code);
  assert.equal(encodeShareCode({ matchId: info.matchId, outcomeId: info.outcomeId, tvPort: info.tvPort }), code);
  const buf = field(4, Buffer.concat([
    varint(1 << 3), varint(3230642215713767580n),
    varint(2 << 3), varint(1_700_000_000),
    field(3, Buffer.concat([varint(2 << 3), varint(27015), field(10, Buffer.from("de_mirage"))])),
    field(5, Buffer.concat([varint(1 << 3), varint(3230642215713768001n), field(3, Buffer.from(LINK))])),
  ]));
  const [m] = matchList(buf);
  assert.equal(m.matchId, "3230642215713767580");
  assert.equal(m.link, LINK);
  assert.equal(m.map, "de_mirage");
  const back = decodeShareCode(m.shareCode);
  assert.deepEqual(back, { matchId: "3230642215713767580", outcomeId: "3230642215713768001", tvPort: "27015" });
});

test("ohne TV-Port oder Reservierung kein erfundener Sharecode", () => {
  const buf = field(4, Buffer.concat([varint(1 << 3), varint(1n), field(5, field(3, Buffer.from(LINK)))]));
  assert.equal(matchList(buf)[0].shareCode, "");
});

async function setup(overrides = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-backlog-"));
  let t = 1_800_000_000_000;
  let running = true;
  let calls = 0;
  const opened = [];
  const backlog = await createStatsBacklog({
    dir,
    now: () => t,
    isRunning: async (exe) => exe === "cs2.exe" && running,
    listMatches: async () => {
      calls++;
      return [
        { matchId: "3230642215713767580", time: t / 1000 - 3600, link: LINK, shareCode: "", map: "de_mirage" },
        { matchId: "3230642215713767581", time: t / 1000 - 7200, link: LINK },
        { matchId: "999", time: t / 1000 - 90 * 86400, link: LINK },
        { matchId: "abc", time: 1, link: LINK },
      ];
    },
    openPage: () => opened.push(true),
    ...overrides,
  });
  return {
    dir,
    backlog,
    opened,
    get calls() { return calls; },
    advance: (ms) => (t += ms),
    setRunning: (v) => (running = v),
  };
}

test(`${BACKLOG_CAPABILITY}: fragt erst nach dem Schließen von CS2, mit offenen Matches`, async () => {
  const s = await setup();
  await s.backlog.setAutoOpen(false);
  await s.backlog.tick();
  assert.equal(s.backlog.state().offer, null, "CS2 läuft: keine Frage, keine Steam-Abfrage");
  assert.equal(s.calls, 0);
  s.setRunning(false);
  s.advance(POLL_MS);
  await s.backlog.tick();
  assert.equal(s.backlog.state().offer, null, "kurz warten, bis Steam den Coordinator freigibt");
  s.advance(CLOSE_DELAY_MS);
  await s.backlog.tick();
  const offer = s.backlog.state().offer;
  assert.equal(offer.count, 2, "zu alte und ungültige Matches fallen weg");
  const list = s.backlog.list();
  assert.deepEqual(list.matches.map((m) => m.matchId), ["3230642215713767580", "3230642215713767581"]);
  assert.equal(list.matches[0].time, 1_800_000_000_000 + POLL_MS + CLOSE_DELAY_MS - 3_600_000, "Zeit in ms");
  const answer = await s.backlog.answer(offer.id, true);
  assert.match(answer.message, /2 Matches/);
  assert.equal(s.opened.length, 1);
  await assert.rejects(s.backlog.answer(offer.id, true), /nicht mehr aktuell/);
  await rm(s.dir, { recursive: true, force: true });
});

test("CS2 für die eigene Aufnahme ist kein Match: danach geht kein Browser auf", async () => {
  let own = true;
  const s = await setup({ ownCs2: () => own });
  const later = async () => { for (let i = 0; i < 4; i++) { s.advance(POLL_MS + CLOSE_DELAY_MS); await s.backlog.tick(); } };
  await later();
  s.setRunning(false);
  own = false;
  await later();
  assert.equal(s.opened.length, 0);
  assert.equal(s.backlog.state().offer, null);
  assert.equal(s.calls, 0);
  // Eine Prozessabfrage, die erst nach dem Ende der Aufnahme antwortet, zählt auch nicht.
  let answer = null;
  const slow = await setup({ ownCs2: () => own, isRunning: () => new Promise((resolve) => (answer = resolve)) });
  const pending = slow.backlog.tick();
  own = true;
  answer(true);
  await pending;
  own = false;
  const next = slow.backlog.tick();
  slow.advance(POLL_MS);
  const after = slow.backlog.tick();
  answer(false);
  await Promise.all([next, after]);
  assert.equal(slow.opened.length, 0);
  // Ein vorher beendetes Match geht durch die Aufnahme nicht verloren.
  s.setRunning(true);
  await later();
  s.setRunning(false);
  s.advance(POLL_MS);
  await s.backlog.tick();
  own = true;
  await later();
  assert.equal(s.opened.length, 0);
  own = false;
  await later();
  assert.equal(s.opened.length, 1);
});

test("erledigte Matches werden nicht mehr angeboten und bleiben gespeichert", async () => {
  const s = await setup();
  s.setRunning(false);
  await s.backlog.refresh({ force: true });
  await s.backlog.markDone(["3230642215713767580", "3230642215713767581"]);
  assert.equal(s.backlog.state().open, 0);
  await assert.rejects(s.backlog.markDone(["12; rm"]), /Ungültige/);
  await assert.rejects(s.backlog.markDone(new Array(51).fill("1")), /Ungültige/);
  const saved = JSON.parse(await readFile(path.join(s.dir, "stats-backlog.json"), "utf8"));
  assert.deepEqual(saved.done.sort(), ["3230642215713767580", "3230642215713767581"]);
  // CS2 auf und zu: alles erledigt, also keine Frage.
  s.setRunning(true);
  s.advance(POLL_MS);
  await s.backlog.tick();
  s.setRunning(false);
  s.advance(POLL_MS);
  await s.backlog.tick();
  s.advance(CLOSE_DELAY_MS + 60_000);
  await s.backlog.tick();
  assert.equal(s.backlog.state().offer, null);
  await rm(s.dir, { recursive: true, force: true });
});

test("abschaltbar, gedrosselt und nicht bei laufendem CS2 oder Aufnahme", async () => {
  let busy = false;
  const s = await setup({ busy: () => busy });
  await assert.rejects(s.backlog.refresh({ force: true }), /CS2 schließen/);
  s.setRunning(false);
  busy = true;
  await assert.rejects(s.backlog.refresh({ force: true }), /Aufnahme/);
  busy = false;
  await s.backlog.refresh({ force: true });
  await s.backlog.refresh();
  await s.backlog.refresh({ force: true });
  assert.equal(s.calls, 1, "boiler-writter nicht bei jedem Klick");
  await s.backlog.setAsk(false);
  s.setRunning(true);
  await s.backlog.tick();
  s.setRunning(false);
  s.advance(POLL_MS + CLOSE_DELAY_MS);
  await s.backlog.tick();
  s.advance(POLL_MS);
  await s.backlog.tick();
  assert.equal(s.backlog.state().offer, null, "ausgeschaltet: keine Frage");
  const reopened = await createStatsBacklog({ dir: s.dir, listMatches: async () => [] });
  assert.equal(reopened.ask, false, "Einstellung bleibt gespeichert");
  await reopened.reset();
  const fresh = await createStatsBacklog({ dir: s.dir, listMatches: async () => [] });
  assert.equal(fresh.ask, true);
  assert.equal(fresh.list().matches.length, 0);
  await rm(s.dir, { recursive: true, force: true });
});

test("Bridge: Match-Liste, erledigt melden und Frage beim Schließen von CS2", async (t) => {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { once } = await import("node:events");
  const { createCompanion } = await import("../server.mjs");
  const dir = await mkdtemp(path.join(os.tmpdir(), "tecmon-backlog-server-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const cs2Exe = path.join(dir, "cs2", "game", "bin", "win64", "cs2.exe");
  await mkdir(path.dirname(cs2Exe), { recursive: true });
  await writeFile(cs2Exe, "");
  await mkdir(path.join(dir, "cs2", "game", "csgo", "cfg"), { recursive: true });
  const installation = {
    dataDir: path.join(dir, "data"),
    profileDir: path.join(dir, "private", "profile"),
    hlaeExe: path.join(dir, "hlae.exe"),
    ffmpegExe: path.join(dir, "ffmpeg.exe"),
    cs2Exe,
  };
  await mkdir(installation.profileDir, { recursive: true });
  let cs2 = true;
  let clock = Date.now();
  const opened = [];
  const { server, token } = await createCompanion({
    verifyGame: async (file) => ({ ok: true, reason: "", path: file }),
    installation,
    detectTools: async () => ({ cs2: cs2Exe }),
    now: () => clock,
    engineSystem: {
      auto: { every: 5, isRunning: async () => false },
      download: { isRunning: async () => false },
      backlog: {
        isRunning: async (image) => image === "cs2.exe" && cs2,
        openPage: (page) => opened.push(page),
        listMatches: async () => [{ matchId: "3230642215713767580", time: Math.round(clock / 1000) - 600, link: LINK }],
      },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const origin = "https://tecmon.online";
  let grant = "";
  const post = (route, body) =>
    fetch(base + route, {
      method: "POST",
      headers: { Origin: origin, "content-type": "application/json", "x-tecmon-bridge-token": grant },
      body: JSON.stringify(body),
    });
  const local = (route, body) =>
    fetch(base + route, {
      method: body === undefined ? "GET" : "POST",
      headers: { "x-tecmon-token": token, "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const pending = await (await post("/bridge/pair", {})).json();
  const state = await (await local("/api/state")).json();
  await local("/api/bridge/approve", { id: state.bridge.pending[0].id });
  grant = (await (await post("/bridge/pair/poll", { request: pending.request })).json()).token;
  const headers = { Origin: origin, "x-tecmon-bridge-token": grant };

  const caps = (await (await fetch(base + "/bridge/state", { headers })).json()).capabilities;
  assert.ok(caps.includes(BACKLOG_CAPABILITY));
  assert.equal((await fetch(base + "/bridge/matches", { headers: { Origin: origin } })).status, 401, "nur mit Bridge-Token");
  const refused = await post("/bridge/matches/refresh", {});
  assert.match((await refused.json()).error, /CS2 schließen/);

  assert.equal((await (await local("/api/backlog/settings", { autoOpen: false })).json()).backlog.autoOpen, false);
  // CS2 wird geschlossen: nach kurzer Wartezeit holt TecMon die Liste und fragt.
  await new Promise((r) => setTimeout(r, 30));
  cs2 = false;
  let offer = null;
  for (let i = 0; i < 300 && !offer; i++) {
    clock += 5_000;
    offer = (await (await local("/api/state")).json()).backlog?.offer;
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.ok(offer, "Stats hochladen?");
  assert.equal(offer.count, 1);
  const list = await (await fetch(base + "/bridge/matches", { headers })).json();
  assert.deepEqual(list.matches.map((m) => [m.matchId, m.link, m.done]), [["3230642215713767580", LINK, false]]);
  assert.equal(JSON.stringify(list).includes(dir), false, "keine Pfade");
  assert.equal((await local("/api/backlog/answer", { id: offer.id, yes: true })).status, 200);
  assert.deepEqual(opened, [`${origin}/games/cs2/replay?companion-stats=1#replay-stats`]);
  assert.equal((await post("/bridge/matches/done", { matchIds: ["3230642215713767580"] })).status, 200);
  assert.equal((await (await local("/api/state")).json()).backlog.open, 0);
  assert.equal((await post("/bridge/matches/done", { matchIds: ["x"] })).status >= 400, true);
  assert.equal((await local("/api/backlog/settings", { ask: false })).status, 200);
  assert.equal((await (await local("/api/state")).json()).backlog.ask, false);
});

test("Jetzt auswerten öffnet die Seite immer, auch ohne bekannte offene Matches", async () => {
  const s = await setup();
  const empty = await s.backlog.openNow();
  assert.equal(s.opened.length, 1);
  assert.match(empty.message, /Meine Stats/);
  s.opened.length = 0;
  s.setRunning(false);
  await s.backlog.refresh({ force: true });
  const result = await s.backlog.openNow();
  assert.equal(s.opened.length, 1);
  assert.match(result.message, /tecmon\.online/);
});

test("Automatisch öffnen: ist die Liste bereit, öffnet TecMon „Meine Stats“ ohne Frage", async () => {
  const s = await setup();
  assert.equal(s.backlog.state().autoOpen, true, "Standard an");
  await s.backlog.tick();
  s.setRunning(false);
  s.advance(POLL_MS);
  await s.backlog.tick();
  s.advance(CLOSE_DELAY_MS);
  await s.backlog.tick();
  assert.equal(s.backlog.state().offer, null, "keine Frage");
  assert.equal(s.opened.length, 1, "Seite geöffnet");
  assert.equal(s.backlog.state().opened.count, 2);
  s.advance(11 * 60_000);
  assert.equal(s.backlog.state().opened, null, "Hinweis verfällt");
  await s.backlog.setAutoOpen(false);
  const saved = JSON.parse(await readFile(path.join(s.dir, "stats-backlog.json"), "utf8"));
  assert.equal(saved.autoOpen, false);
  await rm(s.dir, { recursive: true, force: true });
});

test("Automatisch öffnen nur, wenn während der Steam-Abfrage nichts dazwischenkam (Review 04.12.2026)", async () => {
  const list = (t) => [{ matchId: "3230642215713767580", time: t / 1000 - 3600, link: LINK }];
  const closeCs2 = async (s) => {
    await s.backlog.tick();
    s.setRunning(false);
    s.advance(POLL_MS);
    await s.backlog.tick();
    s.advance(CLOSE_DELAY_MS);
    await s.backlog.tick();
  };
  // CS2 startet neu, während Steam die Liste liefert: kein Browser.
  let during = () => {};
  const restart = await setup({ listMatches: async () => { during(); return list(1_800_000_000_000); } });
  during = () => restart.setRunning(true);
  await closeCs2(restart);
  assert.equal(restart.opened.length, 0, "CS2 läuft wieder");
  // Abgeschaltet während der Abfrage: kein Browser, keine Frage.
  const off = await setup({ listMatches: async () => { await off.backlog.setAsk(false); return list(1_800_000_000_000); } });
  await closeCs2(off);
  assert.equal(off.opened.length, 0, "abgeschaltet");
  assert.equal(off.backlog.state().offer, null);
  // Steam-Fehler: nur die Frage aus der bisherigen Liste, nie automatisch öffnen.
  let fail = false;
  const broken = await setup({ listMatches: async () => { if (fail) throw new Error("Steam weg"); return list(1_800_000_000_000); } });
  broken.setRunning(false);
  await broken.backlog.refresh({ force: true });
  broken.setRunning(true);
  broken.advance(60_000);
  fail = true;
  await closeCs2(broken);
  assert.equal(broken.opened.length, 0, "kein automatisches Öffnen nach Fehler");
  assert.ok(broken.backlog.state().offer, "stattdessen die Frage");
  for (const s of [restart, off, broken]) await rm(s.dir, { recursive: true, force: true });
});

test("Letzte CS2-Prüfung, Paket-Entfernen und gleichzeitiges Speichern (Review 04.12.2026)", async () => {
  const list = (t) => [{ matchId: "3230642215713767580", time: t / 1000 - 3600, link: LINK }];
  const closeCs2 = async (s) => {
    await s.backlog.tick();
    s.setRunning(false);
    s.advance(POLL_MS);
    await s.backlog.tick();
    s.advance(CLOSE_DELAY_MS);
    await s.backlog.tick();
  };
  // Abgeschaltet während der letzten Prozessabfrage: kein Browser.
  let off;
  off = await setup({
    listMatches: async () => list(1_800_000_000_000),
    confirmStopped: async () => { await off.backlog.setAsk(false); return false; },
  });
  await closeCs2(off);
  assert.equal(off.opened.length, 0, "abgeschaltet während der Prozessabfrage");
  assert.equal(off.backlog.state().offer, null);
  // Abfragefehler bei der letzten Prüfung zählt als „CS2 läuft“.
  const failing = await setup({ listMatches: async () => list(1_800_000_000_000), confirmStopped: async () => { throw new Error("tasklist"); } });
  await closeCs2(failing);
  assert.equal(failing.opened.length, 0, "Abfragefehler = läuft");
  assert.equal(failing.backlog.state().offer, null);
  // CS2-Paket entfernt, während Steam noch liefert: nichts übernehmen, nichts öffnen, keine Datei.
  let removed;
  removed = await setup({ listMatches: async () => { await removed.backlog.reset(); return list(1_800_000_000_000); } });
  await closeCs2(removed);
  assert.equal(removed.opened.length, 0, "nach Entfernen nichts öffnen");
  assert.equal(removed.backlog.list().matches.length, 0);
  await assert.rejects(readFile(path.join(removed.dir, "stats-backlog.json"), "utf8"));
  // Abschalten während eine Abfrage speichert: die Datei behält „aus“.
  let release;
  const slow = await setup({ listMatches: () => new Promise((r) => { release = () => r(list(1_800_000_000_000)); }) });
  slow.setRunning(false);
  const pending = slow.backlog.refresh({ force: true });
  await new Promise((r) => setImmediate(r));
  const saves = [slow.backlog.setAutoOpen(false)];
  release();
  saves.push(pending);
  await Promise.all(saves);
  const saved = JSON.parse(await readFile(path.join(slow.dir, "stats-backlog.json"), "utf8"));
  assert.equal(saved.autoOpen, false);
  assert.equal(saved.matches.length, 1);
  for (const s of [off, failing, removed, slow]) await rm(s.dir, { recursive: true, force: true });
});

test("Startet kein Browser, kommt statt „geöffnet“ die Frage (Review 04.12.2026)", async () => {
  for (const failing of [async () => false, () => { throw new Error("kein Browser"); }]) {
    const s = await setup({ openPage: failing });
    await s.backlog.tick();
    s.setRunning(false);
    s.advance(POLL_MS);
    await s.backlog.tick();
    s.advance(CLOSE_DELAY_MS);
    await s.backlog.tick();
    assert.equal(s.backlog.state().opened, null, "nicht als geöffnet melden");
    assert.ok(s.backlog.state().offer, "stattdessen fragen");
    await rm(s.dir, { recursive: true, force: true });
  }
});

test("Paket-Entfernen während der CS2-Prüfung vor der Steam-Abfrage legt nichts wieder an (Review 04.12.2026)", async () => {
  let s;
  let calls = 0;
  s = await setup({ isRunning: async () => { await s.backlog.reset(); return false; }, listMatches: async () => { calls++; return []; } });
  await s.backlog.refresh({ force: true });
  assert.equal(calls, 0, "keine Steam-Abfrage nach dem Entfernen");
  await assert.rejects(readFile(path.join(s.dir, "stats-backlog.json"), "utf8"));
  await rm(s.dir, { recursive: true, force: true });
});

test("Meldet die Webseite während der letzten CS2-Prüfung alles erledigt, öffnet TecMon nichts (Review 04.12.2026)", async () => {
  let s;
  s = await setup({
    listMatches: async () => [{ matchId: "3230642215713767580", time: 1_800_000_000 - 3600, link: LINK }],
    confirmStopped: async () => { await s.backlog.markDone(["3230642215713767580"]); return false; },
  });
  await s.backlog.tick();
  s.setRunning(false);
  s.advance(POLL_MS);
  await s.backlog.tick();
  s.advance(CLOSE_DELAY_MS);
  await s.backlog.tick();
  assert.equal(s.opened.length, 0, "nichts mehr offen");
  assert.equal(s.backlog.state().opened, null);
  assert.equal(s.backlog.state().offer, null);
  await rm(s.dir, { recursive: true, force: true });
});

test("Paket-Entfernen während der Prozessabfrage im Tick übernimmt keinen alten Zustand (Review 04.12.2026)", async () => {
  let s;
  let resetting = false;
  s = await setup({ isRunning: async () => { if (resetting) { resetting = false; await s.backlog.reset(); } return true; } });
  resetting = true;
  await s.backlog.tick();
  // Nach dem Entfernen läuft CS2 nicht: ohne übernommenes „lief“ gibt es kein Schließen und nichts zu öffnen.
  s.setRunning?.(false);
  assert.equal(s.backlog.state().offer, null);
  assert.equal(s.opened.length, 0);
  await rm(s.dir, { recursive: true, force: true });
});
