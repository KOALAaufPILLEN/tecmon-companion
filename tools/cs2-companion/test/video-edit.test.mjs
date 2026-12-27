import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, readdir, readFile, utimes, writeFile } from "node:fs/promises";
import { analyzeSong, SONG_RATE } from "../song-beats.mjs";
import { rewindCuts } from "../rewind.mjs";
import { cleanEdit, editEffects, editGraph, editScenes, mixSong, planEdit, EDIT_STYLES, SLOW_LEVELS } from "../video-edit.mjs";
import { cleanSong, createSongLibrary, songFormat, SONG_KEEP, VIDEO_SONGS } from "../video-songs.mjs";
import { validateJob } from "../job.mjs";
import { jobProgress } from "../job-progress.mjs";
import { sha256, verifyBrandingPack } from "../branding-assets.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";

const OWN = "a".repeat(64);
const job = {
  format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_dust2", tickRate: 64,
  sequences: [
    { startTick: 640, endTick: 1152, steamId: "76561198000000000", playerName: "A", kills: [[904, 1, 1], [1010, 2, 0]] },
    { startTick: 2000, endTick: 2512, steamId: "76561198000000001", playerName: "B", kills: [[2264, 1, 1]] },
  ],
};

/** Künstlicher Song: Kick auf jedem Schlag, ab `drop` Sekunden deutlich lauter mit Bass. */
function beatTrack(bpm, seconds, drop) {
  const pcm = new Float32Array(Math.round(seconds * SONG_RATE));
  const step = 60 / bpm;
  for (let k = 0; k * step < seconds; k++) {
    const at = Math.round(k * step * SONG_RATE);
    const loud = k * step >= drop - 1e-6;
    for (let i = 0; i < 0.12 * SONG_RATE && at + i < pcm.length; i++) {
      const t = i / SONG_RATE;
      pcm[at + i] += (loud ? 0.8 : 0.25) * Math.sin(2 * Math.PI * 60 * t) * Math.exp(-t * 30) + (i < 60 ? 0.2 : 0) * (i % 2 ? 1 : -1);
    }
  }
  for (let i = Math.round(drop * SONG_RATE); i < pcm.length; i++) pcm[i] += 0.15 * Math.sin((2 * Math.PI * 55 * i) / SONG_RATE);
  return pcm;
}
/** Fertige Auswertung mit gleichmäßigen Schlägen, ohne Rechnen am Ton. */
const steady = (bpm, seconds, drops) => {
  const beats = Array.from({ length: Math.floor((seconds * bpm) / 60) }, (_, i) => (i * 60) / bpm);
  return { bpm, beats, downbeat: 0, end: beats.length - 4 - ((beats.length - 4) % 4), drops, level: 0.2, duration: seconds };
};

test("Tempo, Schläge und Drop kommen aus dem Ton", () => {
  for (const [bpm, drop] of [[128, 15], [174, 11.0345]]) {
    const song = analyzeSong(beatTrack(bpm, 40, drop));
    assert.ok(Math.abs(song.bpm - bpm) < 1, `${song.bpm} statt ${bpm}`);
    const step = 60 / bpm;
    for (const b of song.beats.slice(4, -4)) {
      const off = Math.abs(b / step - Math.round(b / step)) * step;
      assert.ok(off < 0.03, `Schlag ${b.toFixed(3)} liegt ${off.toFixed(3)} s daneben`);
    }
    assert.ok(song.drops.some((d) => Math.abs(song.beats[d] - drop) < 2 * step), "Drop gefunden");
  }
  assert.throws(() => analyzeSong(new Float32Array(SONG_RATE * 30)), /keine Schläge/, "Stille hat keinen Takt");
});

test("Song und Edit-Stil nehmen nur bekannte Kennungen aus dem Auftrag", () => {
  assert.deepEqual(cleanEdit({ style: "hard", slow: "all", filter: "movie=x" }), { style: "hard", slow: "all" });
  assert.deepEqual(cleanEdit({ style: "clean", slow: "9" }), { style: "clean", slow: "off" });
  for (const bad of [null, "hard", [], {}, { style: "__proto__" }, { style: "constructor" }]) assert.equal(cleanEdit(bad), null);
  assert.deepEqual(cleanSong({ source: "catalog", id: "neolith", level: "high", url: "http://x" }), { source: "catalog", id: "neolith", level: "high" });
  assert.deepEqual(cleanSong({ source: "own", id: OWN }), { source: "own", id: OWN, level: "normal" });
  for (const bad of [null, [], { source: "catalog", id: "constructor" }, { source: "own", id: "..\\x" }, { source: "own", id: OWN + "0" }, { source: "url", id: "neolith" }])
    assert.equal(cleanSong(bad), null);
  const branding = (b) => validateJob({ ...job, branding: b }).branding;
  const both = branding({ music: { track: "dnb" }, song: { source: "catalog", id: "mta" }, edit: { style: "cinema" } });
  assert.deepEqual([both.music, both.song.id, both.edit.style], [undefined, "mta", "cinema"], "der Song ersetzt die berechnete Musik");
  assert.equal(branding({ music: { track: "dnb" }, song: { source: "catalog", id: "x" } }).music.track, "dnb");
  assert.deepEqual([branding({}).song, branding({}).edit], [undefined, undefined], "ältere Aufträge bleiben gleich");
});

const parts = [
  { kind: "rewind-intro", duration: 5 },
  { kind: "scene", scene: 0, duration: 14 },
  { kind: "switch", duration: 1.1 },
  { kind: "scene", scene: 1, duration: 9 },
  { kind: "scene", scene: 2, duration: 8 },
  { kind: "outro", duration: 5 },
];
const scenes = [
  { kills: [{ t: 5.3, count: 1, headshot: true }, { t: 7.9, count: 2, headshot: false }, { t: 8.1, count: 3, headshot: false }], keepHead: false },
  { kills: [{ t: 3.3, count: 1, headshot: false }], keepHead: true },
  { kills: [], keepHead: false },
];

test("Kills liegen auf Schlägen, keiner fällt weg, und die Bilder gehen genau auf", () => {
  for (const bpm of [95, 128, 174])
    for (const slow of SLOW_LEVELS) {
      const song = steady(bpm, 150, [64, 160]);
      const plan = planEdit({ parts, scenes, fps: 60, edit: { style: "hard", slow }, song });
      const hits = plan.parts.flatMap((p) => p.hits.map((h) => ({ ...h, at: p.start + h.t })));
      assert.equal(hits.length, 4, "jeder Kill bleibt im Video");
      const half = 30 / bpm;
      for (const h of hits.filter((x) => x.onBeat)) {
        const songTime = h.at + plan.offset;
        assert.ok(Math.abs(songTime / half - Math.round(songTime / half)) * half <= 1.01 / 60, `Kill bei ${h.at} neben dem Schlag`);
      }
      assert.ok(hits.filter((h) => h.onBeat).length >= 3, `${bpm}/${slow}`);
      let frames = 0;
      for (const [i, p] of plan.parts.entries()) {
        assert.equal(p.segments.reduce((s, x) => s + x.frames, 0), p.frames);
        assert.ok(Math.abs(p.start - frames / 60) < 1e-9);
        for (const [k, s] of p.segments.entries()) {
          assert.ok(s.from >= -1e-9 && s.to <= parts[i].duration + 1e-6 && s.to > s.from);
          if (k) assert.ok(Math.abs(s.from - p.segments[k - 1].to) < 1e-6, "in der Szene fehlt nichts");
        }
        frames += p.frames;
      }
      assert.ok(plan.parts[3].segments[0].from < 0.35, "vom Kamera-Intro fehlt höchstens ein Augenblick");
      assert.equal(hits.some((h) => h.slow > 0), slow !== "off");
    }
});

test("Ohne Song bleibt das Tempo gleich, Zeitlupe gibt es nur auf Wunsch", () => {
  const off = planEdit({ parts, scenes, fps: 60, edit: { style: "clean", slow: "off" } });
  assert.ok(Math.abs(off.duration - 42.1) < 0.02);
  const few = planEdit({ parts, scenes, fps: 60, edit: { style: "clean", slow: "few" } });
  assert.ok(few.duration > off.duration + 0.8);
  assert.deepEqual(few.parts.flatMap((p) => p.hits.map((h) => h.slow > 0)), [false, false, true, true]);
});

test("Kurzer Song springt im Takt zurück und reicht bis zum Videoende", () => {
  const song = steady(120, 40, [16]);
  const long = [{ kind: "scene", scene: 0, duration: 130 }];
  const plan = planEdit({ parts: long, scenes: [{ kills: [{ t: 60, count: 1, headshot: false }], keepHead: true }], fps: 30, song });
  assert.ok(plan.grid.pieces.length > 2);
  assert.ok(plan.grid.times.every((t, i, l) => !i || Math.abs(t - l[i - 1] - 0.5) < 1e-6), "gleichmäßig über den Sprung");
  const last = plan.grid.pieces.at(-1);
  assert.ok(last.at + last.to - last.from >= plan.duration);
});

test("Der Graph besteht nur aus festen Filtern; Blitze kommen höchstens dreimal je Sekunde", () => {
  const song = steady(128, 150, [64]);
  for (const style of Object.keys(EDIT_STYLES))
    for (const [width, height] of [[1920, 1080], [1080, 1920]]) {
      const edit = { style, slow: "all" };
      const plan = planEdit({ parts, scenes, fps: 60, edit, song });
      const { graph, duration, starts } = editGraph(plan, parts, { edit, width, height });
      assert.equal(duration, plan.duration);
      assert.equal(starts.length, parts.length);
      assert.doesNotMatch(graph, /NaN|undefined|Infinity|movie|https?:|tmix/);
      assert.match(graph, /concat=n=6:v=1:a=1\[v\]\[a\]$/);
      assert.equal(/\[t1\]overlay/.test(graph), EDIT_STYLES[style].bars && width > height, "Kinobalken nur im Querformat");
      const mix = mixSong(graph, 6, song, plan, "0,movie=x");
      assert.match(mix, /\[6:a\].*alimiter=limit=0\.95:level=disabled\[mix\]$/);
      assert.doesNotMatch(mix, /movie/);
    }
  const close = { hits: Array.from({ length: 6 }, (_, i) => ({ t: 1 + i * 0.1, count: i + 1, slow: 0 })), duration: 4 };
  const { filters } = editEffects({ part: close, style: "hard", fps: 60, width: 1920, height: 1080, index: 0 });
  const flash = filters.match(/eq=brightness='min\(0\.6,(.*?)\)':eval/)[1].match(/gte\(t,([\d.]+)\)/g).map((x) => Number(x.slice(6, -1)));
  assert.ok(flash.every((t, i) => !i || t - flash[i - 1] >= 0.33));
});

test("TecMon-Overlay läuft im Takt mit und liegt unverändert über Effekten und Kinobalken", () => {
  const song = steady(128, 150, [64]);
  const layered = parts.map((p) => (p.kind === "scene" ? { ...p, overlay: true } : p));
  const at = layered.findIndex((p) => p.overlay);
  const edit = { style: "hard", slow: "all" };
  const plan = planEdit({ parts: layered, scenes, fps: 60, edit, song });
  const { graph } = editGraph(plan, layered, { edit, width: 1920, height: 1080 });
  const steps = graph.split(";");
  const layer = steps.find((s) => s.startsWith(`[${at}:v:1]`));
  assert.doesNotMatch(layer, /perspective|eq=|hue|vignette|gblur/);
  const clock = (step) => step.match(/setpts='([^']+)'/)[1];
  assert.equal(clock(layer), clock(steps.find((s) => s.startsWith(`[${at}:v:0]`))), "gleiches Tempo wie das Spiel");
  assert.ok(steps.includes(`[g${at}][h${at}]overlay=0:0:eof_action=repeat,format=yuv420p[v${at}]`), "zuletzt aufgelegt");
  // Scheitert der Edit, setzt auch der einfache Schnitt das Overlay wieder ein.
  assert.match(rewindCuts(layered, 60, { width: 1920, height: 1080 }).graph, new RegExp(`\\[g${at}\\]\\[h${at}\\]overlay=0:0`));
});

test("Kills und Vorlauf kommen aus dem geprüften Auftrag", () => {
  const list = editScenes(validateJob(job));
  assert.deepEqual(list[0].kills.map((k) => [k.t, k.count, k.headshot]), [[4.125, 1, true], [5.78125, 2, false]]);
  assert.equal(list[0].keepHead, false);
  const cut = (tick) => editScenes({ tickRate: 64, sequences: [{ startTick: 0, kills: [[200, 1, 0]], cuts: [{ kind: "follow", tick }] }] })[0].keepHead;
  assert.deepEqual([cut(0), cut(210)], [true, false], "nur eine Kamera vor dem ersten Kill hält den Vorlauf");
});

test("Freie Songs werden nur mit passender Größe und Prüfsumme benutzt", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "tecmon-songs-"));
  const asked = [];
  const library = createSongLibrary({
    directory, ffmpeg: "ffmpeg.exe",
    run: async () => assert.fail("eine falsche Datei darf nie bis FFmpeg kommen"),
    request: async (url, options) => { asked.push([url, options.redirect]); return new Response(Buffer.from("falsch")); },
  });
  await assert.rejects(library.open({ source: "catalog", id: "neolith" }), /Prüfsumme/);
  assert.match(asked[0][0], /^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[0-9a-f]{40}\/assets\/video-songs-v1\/neolith-v1\.m4a$/);
  assert.equal(asked[0][1], "error");
  assert.deepEqual(await readdir(directory), []);
  assert.ok(await library.has({ source: "catalog", id: "neolith" }));
  assert.equal(await library.has({ source: "own", id: OWN }), false);
  for (const s of Object.values(VIDEO_SONGS)) assert.ok(/^[0-9a-f]{64}$/.test(s.sha256) && s.bytes < 6_000_000 && s.title && s.artist);
});

test("Eigene Songs: Format aus dem Inhalt, nur Messwerte zurück, begrenzte Anzahl", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "tecmon-songs-"));
  let seconds = 40;
  const library = createSongLibrary({
    directory, ffmpeg: "ffmpeg.exe",
    run: async (exe, args) => {
      assert.equal(args[args.indexOf("-protocol_whitelist") + 1], "file,pipe");
      assert.equal(args[args.indexOf("-f") + 1], "mp3");
      await writeFile(args.at(-1), Buffer.alloc(Math.round(seconds * SONG_RATE) * 4));
    },
    analyze: async () => steady(128.4, 40, [16, 48]),
  });
  await assert.rejects(library.put(Buffer.from("<html>kein Song</html>")), /MP3-, M4A-/);
  assert.equal(songFormat(Buffer.from("#EXTM3U\nhttp://x")), null, "Listen mit Adressen sind keine Songs");
  const bytes = Buffer.from("ID3 eigener Song");
  const put = await library.put(bytes);
  assert.deepEqual(put, { id: sha256(bytes), duration: 40, bpm: 128, drops: [7.5, 22.4] });
  const open = await library.open({ source: "own", id: put.id });
  assert.equal(open.sha256, put.id);
  await writeFile(open.file, "ID3 ausgetauscht");
  await assert.rejects(library.open({ source: "own", id: put.id }), /neu auswählen/);
  seconds = 5;
  await assert.rejects(library.put(Buffer.from("ID3 zu kurz")), /zwischen 20 Sekunden und 10 Minuten/);
  seconds = 40;
  for (let i = 0; i < SONG_KEEP + 3; i++) {
    const next = await library.put(Buffer.from("ID3 Song " + i));
    await utimes(path.join(directory, "eigene", next.id + ".mp3"), 1000 + i, 1000 + i);
  }
  assert.ok((await readdir(path.join(directory, "eigene"))).length <= SONG_KEEP);
});

test("Fehler beim Lesen verraten keine lokalen Pfade", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "tecmon-songs-"));
  const library = createSongLibrary({ directory, ffmpeg: "x", run: async () => { throw new Error("C:\\Users\\x\\Songs kaputt"); } });
  await assert.rejects(library.put(Buffer.from("ID3 kaputt")), (e) => e.message === "Der Song lässt sich nicht lesen.");
  assert.deepEqual(await readdir(path.join(directory, "eigene")), []);
});

test("Branding schneidet auf den Song, mischt ihn gesperrt dazu und fällt bei Fehlern zurück", async () => {
  const pack = verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)));
  async function run(branding, { song = null, fail = () => false } = {}) {
    const dir = await mkdtemp(path.join(tmpdir(), "tecmon-edit-"));
    await mkdir(dir, { recursive: true });
    const spec = validateJob({ ...job, branding });
    for (let i = 0; i < 2; i++) await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
    const log = [], finals = [];
    if (song) { song.file = path.join(dir, "song.m4a"); await writeFile(song.file, "song"); song.sha256 = sha256(Buffer.from("song")); }
    await renderBranding({
      job: spec, directory: dir, assets: pack, song, progress: (m) => log.push(m),
      probe: async () => ({ width: 1280, height: 720, fps: 30, duration: 8, audio: true }),
      execute: async (request) => {
        const g = request.args.indexOf("-/filter_complex");
        for (const file of request.files) assert.equal(sha256(await readFile(file.path)), file.sha256);
        if (path.basename(request.args.at(-1)) === "tecmon-highlight.mp4") {
          const name = g > 0 ? request.args[g + 1] : "concat";
          finals.push({ name, args: request.args, files: request.files, graph: g > 0 ? await readFile(path.join(request.cwd, name), "utf8") : "" });
          if (fail(name)) throw new Error("Filter fehlt");
        }
        await writeFile(request.args.at(-1), "encoded fixture");
      },
    });
    return { log, finals };
  }
  const song = () => ({ demuxer: "mov", analysis: steady(128, 120, [32]) });
  const branding = { song: { source: "catalog", id: "neolith" }, edit: { style: "hard", slow: "few" } };
  const good = await run(branding, { song: song() });
  assert.equal(good.finals.length, 1);
  const [f] = good.finals;
  assert.ok(f.args.includes("[mix]") && f.files.some((x) => x.path.endsWith("song.m4a")));
  assert.match(f.graph, /perspective=.*sidechaincompress=/);
  assert.ok(good.log.some((m) => /3 von 3 Kills/.test(m)), good.log.join("\n"));
  assert.match(jobProgress({ status: "branding", log: good.log.at(-1) }).detail, /Takt|zusammengefügt/);
  const simple = await run(branding, { song: song(), fail: (name) => name === "edit-0.graph" });
  assert.deepEqual(simple.finals.map((x) => x.name), ["edit-0.graph", "edit-1.graph"], "zweiter Versuch ohne Effekte, aber mit Song");
  assert.doesNotMatch(simple.finals[1].graph, /perspective=/);
  const plain = await run(branding, { song: song(), fail: (name) => name.startsWith("edit-") });
  assert.doesNotMatch(plain.finals.at(-1).name, /^edit-/, "das Video entsteht in jedem Fall");
  const silent = await run({ edit: { style: "cinema", slow: "all" } });
  assert.ok(silent.finals[0].args.includes("[a]"));
  const computed = await run({ edit: { style: "clean" }, music: { track: "dnb", level: "low" } });
  assert.ok(computed.finals[0].args.includes("edit-0.wav"));
  const old = await run({});
  assert.equal(old.finals[0].name, "concat");
  assert.ok(!old.log.some((m) => /Edit-Stil|Song/.test(m)));
});
