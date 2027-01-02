import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { alignParts, beatClock, cleanMusic, createMusicLibrary, layMusic, MAX_SONGS, mixMusic, mixSongs, musicInput, MUSIC_CAPABILITY, MUSIC_V2_CAPABILITY, songFiles, songSpans, MUSIC_LEVELS, MUSIC_TRACKS } from "../video-music.mjs";
import { MUSIC_COMMIT } from "../video-music-tracks.mjs";
import { EDIT_STYLES, PLAIN_EDIT, planEdit } from "../video-edit.mjs";
import { findShot, onShots, SHOT_WINDOW } from "../shot-onset.mjs";
import { validateJob } from "../job.mjs";
import { jobProgress } from "../job-progress.mjs";
import { sha256, verifyBrandingPack } from "../branding-assets.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";

const job = {
  format: "tecmon-cs2-job", version: 1, title: "Highlights", map: "de_dust2", tickRate: 64,
  sequences: [
    { startTick: 640, endTick: 1152, steamId: "76561198000000000", playerName: "A", slot: 1, kills: [[832, 1, 0], [960, 2, 1]] },
    { startTick: 2000, endTick: 2448, steamId: "76561198000000001", playerName: "B", slot: 2, kills: [[2256, 1, 1]] },
  ],
};

test("Musik kommt nur als bekannte Kennung aus dem Auftrag", () => {
  assert.equal(MUSIC_CAPABILITY, "video-music-v1");
  assert.deepEqual(cleanMusic({ track: "dust-signal", level: "high", file: "C:\\x.mp3", url: "https://x" }), { track: "dust-signal", level: "high" });
  assert.deepEqual(cleanMusic({ track: "violet-run", level: "9" }), { track: "violet-run", level: "normal" });
  for (const bad of [null, "dust-signal", [], {}, { track: "__proto__" }, { track: "constructor" }, { track: "a;movie=x" }, { track: "../x" }]) assert.equal(cleanMusic(bad), null);
  assert.deepEqual(validateJob({ ...job, branding: { music: { track: "low-orbit" } } }).branding.music, { track: "low-orbit", level: "normal" });
  assert.equal(validateJob(job).branding.music, undefined, "ohne Auswahl bleibt das Video ohne Musik");
  assert.equal(validateJob({ ...job, branding: { edit: PLAIN_EDIT } }).branding.edit, undefined, "der neutrale Schnitt ist nicht wählbar");
});

test("Katalog: 22 Titel mit fester Datei, Größe, Prüfsumme und Takt; der Drop liegt etwa 16 Schläge nach dem Anfang", async () => {
  assert.equal(Object.keys(MUSIC_TRACKS).length, 22);
  assert.match(MUSIC_COMMIT, /^[0-9a-f]{40}$/);
  assert.notEqual(MUSIC_COMMIT, "0".repeat(40));
  const folder = new URL("../../../assets/video-music-v1/", import.meta.url);
  const files = (await readdir(folder)).filter((name) => name.endsWith(".m4a"));
  assert.deepEqual(files.sort(), Object.keys(MUSIC_TRACKS).map((id) => `${id}-v1.m4a`).sort());
  for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
    assert.match(id, /^[a-z]+(-[a-z]+)*$/);
    const bytes = await readFile(new URL(`${id}-v1.m4a`, folder));
    assert.equal(bytes.length, track.bytes, id);
    assert.equal(sha256(bytes), track.sha256, id);
    assert.ok(bytes.length < 2_000_000);
    assert.ok(track.bpm >= 90 && track.bpm <= 180 && track.seconds > 50 && track.level > 0.02 && track.level < 0.5, id);
    assert.ok(Math.abs(track.drop / (60 / track.bpm) - 16) < 0.3, `${id}: Drop bei ${track.drop} s`);
    // Elf geprüfte Akzente ab dem zweiten Drop; zwischen beiden Drops liegen ganze Takte, sonst springt eine Schleife aus dem Takt.
    assert.equal(track.hits.length, 11, id);
    track.hits.forEach((t, i) => assert.ok(t < track.seconds && (!i || t > track.hits[i - 1] + 0.3), `${id}: Akzent ${i + 1}`));
    const bars = (track.hits[0] - track.drop) / (240 / track.bpm);
    assert.ok(bars > 8 && Math.abs(bars - Math.round(bars)) * (240 / track.bpm) < 0.02, `${id}: ${bars} Takte zwischen den Drops`);
  }
});

test("Eine Datei zählt nur mit passender Größe und Prüfsumme und wird danach nicht noch einmal geladen", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "tecmon-music-"));
  const bytes = Buffer.from("tonspur");
  const tracks = { probe: { bpm: 120, drop: 8, seconds: 60, level: 0.1, bytes: bytes.length, sha256: sha256(bytes) } };
  let answer = bytes, calls = 0;
  const request = async (url, options) => {
    calls++;
    assert.match(url, /^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[0-9a-f]{40}\/assets\/video-music-v1\/probe-v1\.m4a$/);
    assert.equal(options.redirect, "error");
    return new Response(answer);
  };
  const library = createMusicLibrary({ directory, request, tracks });
  await assert.rejects(library.open("fremd"), /Unbekannt/);
  await assert.rejects(library.open("__proto__"), /Unbekannt/);
  answer = Buffer.from("anderer");
  await assert.rejects(library.open("probe"), /Prüfsumme/);
  answer = Buffer.from("viel zu lange Datei");
  await assert.rejects(library.open("probe"), /größer/);
  assert.deepEqual(await readdir(directory), [], "Ungeprüftes landet nicht auf der Platte");
  answer = bytes;
  const [one] = await Promise.all([library.open("probe"), library.open("probe")]);
  assert.equal(calls, 3, "gleichzeitige Anfragen teilen sich einen Download");
  assert.equal(await readFile(one.file, "utf8"), "tonspur");
  await library.open("probe");
  assert.equal(calls, 3);
  await writeFile(one.file, "kaputt!");
  await library.open("probe");
  assert.equal(calls, 4, "eine veränderte Datei wird ersetzt");
});

const kills = (...times) => times.map((t, i) => ({ t, count: i + 1, finale: i === times.length - 1, series: false }));
const parts = [{ kind: "intro", duration: 5 }, { duration: 8, scene: 0 }, { kind: "switch", duration: 1.4 }, { duration: 10, scene: 1 }, { duration: 6.5, scene: 2 }, { duration: 4.7, scene: 3 }, { kind: "outro", duration: 5 }];
const scenes = [
  { kills: kills(3.1, 4.4), outside: [] },
  { kills: kills(3, 3.9, 4.1, 7.5), outside: [] },
  { kills: kills(3.3), outside: [], keepHead: true },
  { kills: [], outside: [] },
];

test("Der erste Kill liegt auf dem zweiten Drop, alle weiteren auf Akzent oder Schlag, und kein Bild fällt weg", () => {
  let strong = 0, total = 0;
  for (const track of Object.values(MUSIC_TRACKS))
    for (const edit of [PLAIN_EDIT, ...Object.keys(EDIT_STYLES).flatMap((style) => ["off", "some"].map((slow) => ({ style, slow })))]) {
      const label = `${track.title}, ${edit.style || "ohne Stil"}, Zeitlupe ${edit.slow}`;
      const without = planEdit({ parts, scenes, fps: 60, edit });
      const plan = planEdit({ parts, scenes, fps: 60, edit, music: track });
      const half = 30 / track.bpm;
      let at = 0;
      const hits = [];
      plan.parts.forEach((part) => { hits.push(...part.hits.map((h) => at + h.t)); at += part.duration; });
      assert.equal(hits.length, 7, label);
      const pieces = layMusic({ track, first: hits[0], duration: plan.duration, after: plan.parts[0].duration });
      const heard = (t) => { const p = pieces.findLast((q) => q.at <= t + 1e-6); return p.from + t - p.at; };
      assert.ok(Math.abs(heard(hits[0]) - track.hits[0]) < 1e-6, `${label}: Drop nicht auf dem ersten Kill`);
      // Akzente sind an der Stelle des Titels geprüft, die dort wirklich läuft.
      const off = hits.map((t) => Math.min(...track.hits.map((a) => Math.abs(a - heard(t))), Math.abs((t - hits[0]) / half - Math.round((t - hits[0]) / half)) * half));
      const on = off.filter((d) => d < 0.6 / 60).length;
      assert.ok(on >= 6 && plan.onBeat >= 6, `${label}: nur ${on} im Takt, geplant ${plan.onBeat}`);
      strong += plan.accents;
      total += hits.length;
      assert.ok(Math.abs(plan.duration / without.duration - 1) < 0.08, `${label}: ${without.duration} → ${plan.duration} s`);
      // Intro und Outro behalten ihr Tempo; jede Szene zeigt dieselben Sekunden der Aufnahme wie ohne Musik.
      for (const i of [0, 6]) assert.equal(plan.parts[i].duration, without.parts[i].duration, label);
      const span = (p) => [Math.min(...p.segments.map((s) => s.from)), Math.max(...p.segments.map((s) => s.to))];
      plan.parts.forEach((p, i) => span(p).forEach((v, k) => assert.ok(Math.abs(v - span(without.parts[i])[k]) < 0.05, label)));
      assert.equal(plan.parts.reduce((sum, p) => sum + p.frames, 0), Math.round(plan.duration * 60), label);
    }
  assert.ok(strong / total > 0.35, `nur ${strong} von ${total} auf einem Akzent`);
  assert.equal(planEdit({ parts, scenes, fps: 60, edit: PLAIN_EDIT }).onBeat, undefined);
});

test("Der Knall bleibt in normalem Tempo, die Zeitlupe beginnt erst mit dem Treffer", () => {
  const heard = [{ ...scenes[0], kills: [{ t: 2.94, tick: 3, count: 1, finale: true }] }];
  for (const music of [null, MUSIC_TRACKS["fault-line"]]) {
    const [part] = planEdit({ parts: [{ kind: "scene", scene: 0, duration: 8 }], scenes: heard, fps: 60, edit: { style: "cinema", slow: "some" }, music }).parts;
    const speed = (s) => ((s.to - s.from) * 60) / s.frames;
    const shot = part.segments.find((s) => s.from <= 2.94 + 0.01 && s.to > 2.95);
    assert.ok(speed(shot) > 0.7, `Schuss mit Tempo ${speed(shot)}`);
    assert.ok(part.segments.some((s) => Math.abs(s.from - 3) < 0.03 && speed(s) < 0.5), "Zeitlupe ab dem Treffer");
    assert.ok(part.hits[0].slow > 0.5, "der Treffer kennt seine Zeitlupe");
  }
});

test("Das Tempo ändert sich nur wenig, und ein Ziel ohne erreichbaren Schlag bleibt einfach stehen", () => {
  const clock = beatClock({ bpm: 100, drop: 9.6, seconds: 60 });
  const pieces = [{ from: 0, to: 9, speed: 1 }];
  const [fitted] = alignParts({ items: [{ pieces, kills: kills(2.9, 3.05, 6.2), scene: true }], start: 0, clock });
  assert.equal(fitted.on, 2, "zwei Kills im selben Moment teilen sich einen Schlag");
  assert.ok(fitted.pieces.every((p) => p.speed > 0.77 && p.speed < 1.23));
  assert.ok(Math.abs(fitted.pieces[0].speed - 1) < 0.01, "bis zum ersten Kill bleibt das Tempo");
  const tiny = [{ from: 0, to: 0.05, speed: 1 }];
  assert.deepEqual(alignParts({ items: [{ pieces: tiny, kills: [], scene: true }], start: 0.1, clock }).map(({ on, pieces: p }) => [on, p.length]), [[0, 1]]);
  const mixed = alignParts({ items: [{ pieces: tiny, kills: [], scene: true }, { pieces, kills: kills(2.9), scene: true }], start: 0.1, clock });
  assert.equal(mixed[1].on, 1, "ein Teil ohne Ziel hält die anderen nicht auf");
});

test("Lange Videos springen am Satzende zum ersten Drop zurück und bleiben im Takt", () => {
  const plain = { bpm: 120, drop: 8, seconds: 60 };
  for (const track of [plain, { ...plain, hits: [32, 34, 36.1] }])
    for (const [first, duration] of [[8.4, 30], [6, 20], [14, 40], [9, 400], [120, 300], [0.5, 3]]) {
      const drop = track.hits?.[0] ?? track.drop;
      const pieces = layMusic({ track, first, duration });
      assert.ok(pieces[0].at <= 0.5, "höchstens kurze Stille am Anfang");
      assert.ok(Math.abs(pieces.at(-1).at + pieces.at(-1).to - pieces.at(-1).from - duration) < 1e-6);
      pieces.forEach((p, i) => {
        assert.ok(p.from >= 0 && p.to <= track.seconds && p.to > p.from);
        if (i) assert.ok(Math.abs(p.at - (pieces[i - 1].at + pieces[i - 1].to - pieces[i - 1].from)) < 1e-6 && Math.abs(p.from - track.drop) < 0.03);
        // Jede Stelle des Titels bleibt im selben Takt wie der erste Kill.
        const bars = (first - p.at - (drop - p.from)) / 2;
        assert.ok(Math.abs(bars - Math.round(bars)) < 1e-6);
      });
    }
});

test("Im Intro läuft keine Musik: sie setzt mit der ersten Szene ein, der zweite Drop liegt auf dem ersten Kill", () => {
  for (const track of Object.values(MUSIC_TRACKS))
    for (const after of [2.6, 5])
      for (const wait of [0.4, 1.2, 2.6, 5, 7.9, 14, 31, 55]) {
        const first = after + wait, duration = first + 40;
        const end = duration - 5;
        const pieces = layMusic({ track, first, duration: end, after });
        const [{ at, from }] = pieces;
        assert.ok(at >= after && at <= after + 0.5, `${track.title}: Einsatz bei ${at} s, Intro bis ${after} s`);
        const bars = (first - at - (track.hits[0] - from)) / (240 / track.bpm);
        if (from < track.hits[0]) assert.ok(Math.abs(bars - Math.round(bars)) < 1e-6);
        // Kommt der erste Kill, bevor der Titel bis zum zweiten Drop gespielt hat, liegt genau dort der Drop.
        if (wait <= track.hits[0]) assert.ok(Math.abs(bars) < 1e-6, `${track.title}: Drop nicht auf dem ersten Kill nach ${wait} s`);
        const graph = mixMusic({ track, level: "normal", pieces, duration, hits: [first], titles: [{ from: 0, to: after }, { from: duration - 5, to: duration }] });
        assert.ok(graph.includes(`adelay=${Math.round(at * 1000)}:all=1`));
        assert.ok(graph.includes(`*gte(t,${after})+0.58*lt(t,${after}))*(1-min(1,max(0,(t-`), "der Ton des Intros bleibt so laut wie ohne Musik");
        // Im Outro läuft keine Musik (Nutzer, 31.12.2026): sie ist mit dem Ende der letzten Szene ganz ausgeblendet.
        const [, fade, size] = /,afade=t=out:st=([\d.]+):d=([\d.]+),asetpts=N\/SR\/TB,asetnsamples/.exec(graph);
        assert.ok(Math.abs(Number(fade) + Number(size) - end) < 1e-3 && Number(size) <= 1.6 + 1e-6 && Number(size) >= 0.4 - 1e-6, `${fade} + ${size}, Ende ${end}`);
        assert.ok(pieces.every((p) => p.at + p.to - p.from <= end + 1e-6));
      }
});

/** Leise Grundgeräusche mit lauten, schnell abklingenden Schüssen bei `shots` (Sekunden), 48 kHz mono 16 Bit. */
function recording(seconds, shots) {
  const pcm = Buffer.alloc(seconds * 96000);
  let seed = 7;
  const noise = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < seconds * 48000; i++) {
    const loud = shots.reduce((sum, t) => (i / 48000 >= t ? sum + 0.7 * Math.exp(-(i / 48000 - t) * 45) : sum), 0.02);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, loud * noise() + 0.1 * Math.sin(i / 90))) * 32000), i * 2);
  }
  return pcm;
}

test("Gemessen wird der hörbare Schuss vor dem Kill-Tick, auch im Dauerfeuer; Unklares bekommt den Vorsprung der anderen", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.004, `${a} statt ${b}`);
  const pcm = recording(6, [1.75, 1.85, 1.95, 2.05, 4 - 0.034]);
  near(findShot(pcm, 2), -0.05);
  near(findShot(pcm, 4), -0.034);
  assert.equal(findShot(pcm, 3), null, "ohne Schuss wird nichts erfunden");
  assert.equal(findShot(pcm, 0.01), null);
  assert.equal(findShot(pcm, 9), null);
  assert.equal(findShot(Buffer.from("kaputt"), 2), null);
  assert.ok(SHOT_WINDOW[1] - SHOT_WINDOW[0] < 0.09, "nur ein Schuss einer AK passt hinein");
  const { measured, scenes: found } = onShots([{ kills: kills(2, 3, 4), outside: [1] }, { kills: kills(1) }], [pcm, null]);
  assert.equal(measured, 2);
  [1.95, 2.966, 3.966].forEach((t, i) => near(found[0].kills[i].t, t));
  near(found[1].kills[0].t, 0.966);
  assert.deepEqual(found[0].outside, [1]);
  assert.equal(found[0].kills[2].finale, true);
  near(onShots([{ kills: kills(1) }], [null]).scenes[0].kills[0].t, 0.95);
});

test("Der Mischgraph kennt nur Zahlen und feste Lautstärken", () => {
  const track = { bpm: 120, drop: 8, seconds: 60, level: 0.137 };
  for (const level of [...MUSIC_LEVELS, "0,movie=x"]) {
    const graph = mixMusic({ track, level, pieces: layMusic({ track, first: 8.4, duration: 90 }), duration: 90, hits: [8.4, 12], titles: [{ from: 0, to: 5 }] });
    assert.doesNotMatch(graph, /NaN|Infinity|undefined|movie/);
    assert.match(graph, /alimiter=.*\[mix\]$/);
  }
  assert.doesNotMatch(mixMusic({ track, level: "low", pieces: layMusic({ track, first: 0, duration: 9 }), duration: 9, hits: [] }), /NaN|undefined/);
  assert.deepEqual(musicInput({ file: "a.m4a" }), ["-protocol_whitelist", "file,pipe", "-f", "mov", "-i", "a.m4a"]);
});

test("Das Video entsteht mit Musik im Takt; scheitert die Mischung, entsteht es ohne sie", async () => {
  const pack = verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url)));
  for (const broken of [false, true]) {
    const dir = await mkdtemp(path.join(tmpdir(), "tecmon-music-"));
    const spec = validateJob({ ...job, branding: { music: { track: "neon-override", level: "low" } } });
    for (let i = 0; i < 2; i++) await writeFile(path.join(dir, sequenceFile(spec.sequences[i], i)), "source " + i);
    const song = path.join(dir, "titel.m4a");
    await writeFile(song, "tonspur");
    const log = [], mixes = [];
    let last;
    await renderBranding({
      job: spec, directory: dir, assets: pack, progress: (m) => log.push(m),
      music: { id: "neon-override", bpm: 128, drop: 7.49, seconds: 60, level: 0.137, file: song, sha256: sha256(Buffer.from("tonspur")) },
      probe: async (file) => ({ width: 1280, height: 720, fps: 60, duration: /scene-1|source-1|-2-/.test(path.basename(String(file))) ? 7 : 8, audio: true }),
      execute: async (request) => {
        for (const file of request.files) assert.equal(sha256(await readFile(file.path)), file.sha256);
        last = request;
        if (request.args.includes("[mix]")) {
          const graph = await readFile(path.join(request.cwd, request.args[request.args.indexOf("-/filter_complex") + 1]), "utf8");
          mixes.push(graph);
          if (broken) throw new Error("Filter fehlt");
        }
        await writeFile(request.args.at(-1), "encoded fixture");
      },
    });
    assert.equal(mixes.length, 1);
    assert.match(mixes[0], /volume='\(0\.65\+0\.35\*/);
    const [, outroFade, outroSize] = /,afade=t=out:st=([\d.]+):d=([\d.]+),asetpts=N\/SR\/TB,asetnsamples/.exec(mixes[0]);
    assert.ok(Number(outroSize) <= 1.6 && Number(outroFade) > 0, "die Musik endet vor dem Outro");
    const [, intro] = /\+0\.35\*lt\(t,([\d.]+)\)/.exec(mixes[0]);
    const [, delay] = /adelay=(\d+):all=1/.exec(mixes[0]);
    assert.ok(Number(intro) > 2 && Number(delay) >= Math.floor(intro * 1000), "die Musik wartet das Intro ab");
    assert.ok(log.some((m) => /^Musik im Takt: \d von 3 Kills .* Akzent/.test(m)), log.join("\n"));
    assert.ok(log.some((m) => /^Schüsse in der Tonspur: 0 von 3/.test(m)), "ohne lesbare Tonspur entsteht das Video trotzdem");
    assert.equal(last.args.includes("[mix]"), !broken);
    assert.ok(last.args.includes("copy"), "das Bild wird nicht noch einmal komprimiert");
    assert.equal(log.some((m) => /ohne sie/.test(m)), broken);
  }
  assert.match(jobProgress({ status: "branding", log: "Musik wird geladen …" }).detail, /Musik/);
  assert.match(jobProgress({ status: "branding", log: "Szenen werden bildgenau zusammengefügt und mit der Musik gemischt …" }).detail, /Musik gemischt/);
});

test("Mehrere Titel in einem Video: jeder Abschnitt hat seinen Drop auf seinem ersten Kill (video-music-v2)", () => {
  const song = (id) => ({ ...MUSIC_TRACKS[id], id });
  const [main, second] = [song("black-ice"), song("brass-knuckles")];
  const music = { ...main, scenes: [main, main, second, second] };
  const spans = songSpans(parts, music);
  assert.deepEqual(spans.map(({ track, first, end }) => [track.id, first, end]), [["black-ice", 1, 4], ["brass-knuckles", 4, 6]]);
  const plan = planEdit({ parts, scenes, fps: 60, edit: { style: "mix", slow: "some", fx: ["teal", "drop"] }, music });
  assert.equal(plan.parts.flatMap((p) => p.hits).length, 7, "kein Kill fällt weg");
  const starts = [0];
  plan.parts.forEach((p) => starts.push(starts.at(-1) + p.duration));
  const hits = plan.parts.flatMap((p, i) => p.hits.map((h) => starts[i] + h.t));
  const songs = spans.map(({ track, first, end }) => {
    const after = starts[first], until = starts[end], lead = hits.find((t) => t >= after && t < until);
    const pieces = layMusic({ track, first: lead, duration: until, after });
    assert.ok(pieces[0].at >= after - 1e-9 && Math.abs(pieces.at(-1).at + pieces.at(-1).to - pieces.at(-1).from - until) < 1e-6, "ein Titel bleibt in seinem Abschnitt");
    const p = pieces.findLast((q) => q.at <= lead + 1e-6);
    assert.ok(Math.abs(p.from + lead - p.at - track.hits[0]) < 1e-6, `${track.id}: Drop auf dem ersten Kill`);
    return { track, pieces };
  });
  assert.ok(plan.parts[1].rhythm.lead && plan.parts[4].rhythm.lead && !plan.parts[3].rhythm.lead);
  assert.ok(Math.abs(plan.parts[4].rhythm.beat - 60 / second.bpm) < 1e-9);
  const graph = mixSongs({ songs, level: "normal", duration: plan.duration, hits, titles: [{ from: 0, to: 5 }] });
  assert.match(graph, /\[1:a\][^;]*asplit=\d+\[m0\]/);
  assert.match(graph, /\[2:a\]/);
  assert.match(graph, /\[s0\]\[s1\]amix=inputs=2:duration=longest:normalize=0\[music\]/);
  // Kommt ein Titel zweimal vor, ist er trotzdem nur ein Eingang; wechselt es zu oft, läuft der Haupttitel durch.
  assert.equal(songFiles([...songs, songs[0]]).length, 2);
  const many = Array.from({ length: MAX_SONGS + 1 }, (_, scene) => ({ scene, duration: 5 }));
  assert.equal(songSpans(many, { ...main, scenes: many.map((_, i) => (i % 2 ? second : main)) }).length, 1);
  // Aus dem Auftrag nur bekannte Kennungen, und nur neben einer gewählten Musik.
  const withTracks = (music) => validateJob({ ...job, branding: music ? { music } : {}, sequences: job.sequences.map((s, i) => ({ ...s, track: ["neon-override", "../x"][i] })) }).sequences.map((s) => s.track);
  assert.deepEqual(withTracks({ track: "black-ice" }), ["neon-override", undefined]);
  assert.deepEqual(withTracks({ track: "neon-override" }), [undefined, undefined]);
  assert.deepEqual(withTracks(null), [undefined, undefined]);
  assert.equal(MUSIC_V2_CAPABILITY, "video-music-v2");
});
