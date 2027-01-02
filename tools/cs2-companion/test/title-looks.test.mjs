import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { verifyBrandingPack, sha256 } from "../branding-assets.mjs";
import { TITLE_SECONDS } from "../input-overlay.mjs";
import { validateJob } from "../job.mjs";
import { renderRewind } from "../rewind.mjs";
import { readRewindFiles } from "../rewind-renderer.mjs";
import { cleanTeam, cleanTitles, teamScene, titleLook, titleSeconds, titleSound, TITLE_LOOKS } from "../title-looks.mjs";
import { cleanTitleMap, mapStats, MAP_KILLS, MAP_PATH } from "../title-map.mjs";
import { TITLE_TEAMS } from "../title-teams.mjs";
import { renderBranding, sequenceFile } from "../video-branding.mjs";

const job = {
  format: "tecmon-cs2-job",
  version: 1,
  title: "Highlights",
  map: "de_dust2",
  tickRate: 64,
  sequences: [{ startTick: 128, endTick: 256, playerName: "A", steamId: "76561198000000000", kills: [[192, 1, 1]] }],
};

test("title looks: only known ids, intro and outro chosen separately, never switched off", () => {
  assert.deepEqual(cleanTitles({ intro: "scope", outro: "holo" }), { intro: "scope", outro: "holo" });
  assert.deepEqual(cleanTitles({ intro: "flash" }), { intro: "flash", outro: "rewind" });
  assert.deepEqual(cleanTitles({ intro: "../x.js", outro: "flash", extra: 1 }), { intro: "rewind", outro: "flash" });
  for (const none of [undefined, null, "scope", [], ["scope"], {}, { intro: "rewind", outro: "rewind" }, { intro: "constructor", outro: 3 }])
    assert.equal(cleanTitles(none), null);
  const branding = (titles) => validateJob({ ...job, branding: { enabled: false, intro: false, outro: false, titles } }).branding;
  assert.deepEqual(branding({ intro: "holo", outro: "none" }).titles, { intro: "holo", outro: "rewind" });
  assert.equal(branding({ intro: "none" }).titles, undefined);
  assert.equal(branding({ intro: "none" }).intro, true);
  assert.equal(branding({ intro: "none" }).outro, true);
  assert.equal(titleLook({}, "intro"), "rewind");
  assert.equal(titleLook({ titles: { outro: "nope" } }, "outro"), "rewind");
});

test("title looks: length, module and sound of every look are in the checked pack", async () => {
  const files = await readRewindFiles();
  const draw = files.get("draw.js").toString();
  assert.deepEqual(Object.keys(TITLE_LOOKS), ["rewind", "scope", "holo", "flash", "map", "team"], "nur anhängen");
  for (const [look, seconds] of Object.entries(TITLE_LOOKS)) {
    // Nur das Team-Intro hat kein eigenes Outro.
    assert.deepEqual(Object.keys(seconds), look === "team" ? ["intro"] : ["intro", "outro"]);
    for (const kind of Object.keys(seconds)) {
      // Shorts reservieren 2 × TITLE_SECONDS, länger darf kein Look sein. Ganze Bilder bei 30 und 60 fps.
      assert.ok(seconds[kind] >= 2 && seconds[kind] <= TITLE_SECONDS);
      assert.ok(Math.abs(seconds[kind] * 30 - Math.round(seconds[kind] * 30)) < 1e-9);
      const sound = files.get(titleSound(look, kind));
      assert.ok(sound?.length > 20_000, titleSound(look, kind));
      const head = sound.indexOf("mvhd");
      assert.ok(Math.abs(sound.readUInt32BE(head + 20) / sound.readUInt32BE(head + 16) - titleSeconds(look, kind)) < 0.06, "Ton so lang wie das Bild");
    }
    if (look === "rewind") continue;
    assert.ok(draw.includes(`${look}: "./${look}.js"`));
    const code = files.get(look + ".js").toString();
    const [, times] = /export const SECONDS = \{ ([^}]+) \}/.exec(code);
    assert.deepEqual(Object.fromEntries(times.split(", ").map((t) => t.split(": ")).map(([k, v]) => [k, Number(v)])), { ...seconds });
    assert.doesNotMatch(code, /https?:|Math\.random|Date\.now|performance\.now/, "gleiches Bild bei jedem Lauf, nichts von außen");
  }
});

/** Ganzer Weg bis zum Zeichnen: liefert Zeichenplan, Ton und Länge von Intro und Outro. */
async function titles(branding) {
  const directory = await mkdtemp(path.join(tmpdir(), "tm-titles-"));
  const clean = validateJob({ ...job, branding });
  await writeFile(path.join(directory, sequenceFile(clean.sequences[0], 0)), "mock-source");
  const plans = {}, sounds = {}, lengths = {};
  await renderBranding({
    job: clean,
    directory,
    assets: verifyBrandingPack(await readFile(new URL("../branding/TecMon-Branding-v3.json", import.meta.url))),
    rewind: (options) => renderRewind({ ...options, edge: "fixture", draw: async ({ plan, output }) => {
      plans[plan.kind] = plan;
      await writeFile(output, "checked");
      return { path: output, sha256: sha256("checked") };
    } }),
    probe: async () => ({ width: 1920, height: 1080, duration: 2, fps: 60, audio: false }),
    progress: (message) => assert.doesNotMatch(message, /nicht verfügbar/),
    execute: async ({ args, files: inputs }) => {
      const output = args.at(-1);
      if (output.endsWith(".jpg")) {
        const jpeg = Buffer.alloc(64, 0xff);
        jpeg[1] = 0xd8;
        return writeFile(output, jpeg);
      }
      const sound = inputs.find((f) => /rewind-(intro|outro)\.m4a$/.test(f.path));
      if (sound) {
        const kind = /(intro|outro)\.m4a$/.exec(sound.path)[1];
        sounds[kind] = sound.sha256;
        lengths[kind] = Number(args[args.indexOf("-t") + 1]);
      }
      await writeFile(output, "mp4");
    },
  });
  return { plans, sounds, lengths };
}

test("title looks: the chosen looks, their length and their sound reach the renderer", async () => {
  const files = await readRewindFiles();
  const { plans, sounds, lengths } = await titles({ titles: { intro: "flash", outro: "holo" } });
  assert.equal(plans.intro.scene.look, "flash");
  assert.equal(plans.outro.scene.look, "holo");
  assert.deepEqual([plans.intro.frames, plans.outro.frames], [156, 300]);
  assert.deepEqual(lengths, { intro: 2.6, outro: 5 });
  assert.deepEqual(sounds, { intro: sha256(files.get("flash-intro.m4a")), outro: sha256(files.get("holo-outro.m4a")) });
});

/** Kleine erfundene Karte: 12 × 12 Felder, ein Weg, zwei Kills. */
const map = () => ({
  cols: 12, rows: 12, cell: 40, rise: 100, floor: Buffer.alloc(144, 1).toString("base64"),
  path: [[20, 20, 0], [100, 100, 10]], start: 45, end: [100, 100, 10, 90], kills: [[100, 100, 10, 300, 100, 10, 1], [200, 200, 0, 200, 260, 0, 0]],
});

test("Holo-Karte: nur Zahlen in festen Grenzen, sonst keine Karte", () => {
  assert.deepEqual(cleanTitleMap({ ...map(), name: "Spieler", text: "<b>" }), map(), "Unbekanntes fällt weg");
  const wrong = {
    cols: 500, rows: 7, cell: 40.5, rise: 0, start: 360, floor: Buffer.alloc(143, 1).toString("base64"), path: Array(MAP_PATH + 1).fill([20, 20, 0]),
    end: [100, 100, 10], kills: Array(MAP_KILLS + 1).fill([100, 100, 10, 300, 100, 10, 1]),
  };
  for (const [key, value] of Object.entries(wrong)) assert.equal(cleanTitleMap({ ...map(), [key]: value }), null, key);
  for (const path of [[], [[20, 20]], [[20, 20, "0"]], [[-1, 20, 0]], [[481, 20, 0]]]) assert.equal(cleanTitleMap({ ...map(), path }), null);
  assert.equal(cleanTitleMap({ ...map(), kills: [[100, 100, 10, 300, 100, 10, 2]] }), null);
  assert.equal(cleanTitleMap({ ...map(), floor: "https://example.com/karte.png" }), null);
  assert.equal(cleanTitleMap({ ...map(), floor: Buffer.alloc(144).toString("base64") }), null, "leere Karte");
  for (const value of [null, undefined, [], "karte"]) assert.equal(cleanTitleMap(value), null);
});

test("Holo-Karte: Zahlen im Outro kommen aus den gezeigten Kills", () => {
  assert.deepEqual(mapStats(map()), { kills: 2, headshots: 1, longest: 5 });
  assert.deepEqual(mapStats({ kills: [] }), { kills: 0, headshots: 0, longest: 0 });
});

test("Holo-Karte: ohne brauchbare Karte bleibt der bisherige Look, mit Karte erreicht sie das Zeichnen", async () => {
  const files = await readRewindFiles();
  assert.equal(titleLook(validateJob({ ...job, branding: { titles: { intro: "map", outro: "map" } } }).branding, "intro"), "rewind");
  assert.equal(titleLook(validateJob({ ...job, branding: { titles: { intro: "map" }, map: { ...map(), cols: 1 } } }).branding, "intro"), "rewind");
  const { plans, sounds, lengths } = await titles({ titles: { intro: "map", outro: "map" }, map: map() });
  assert.equal(plans.intro.scene.look, "map");
  assert.deepEqual(plans.intro.scene.ground.path, map().path);
  assert.equal(plans.intro.scene.stats, undefined, "das Intro verrät das Ergebnis nicht");
  assert.deepEqual(plans.outro.scene.stats, { kills: 2, headshots: 1, longest: 5 });
  assert.deepEqual(lengths, TITLE_LOOKS.map);
  assert.deepEqual(sounds, { intro: sha256(files.get("map-intro.m4a")), outro: sha256(files.get("map-outro.m4a")) });
});

test("Team-Intro: nur ein Name als Text und ein Logo aus der festen Liste", () => {
  assert.deepEqual(cleanTeam({ name: " Furia ", logo: "furia", foe: { name: "Vitality", logo: "vitality" }, url: "https://example.com" }),
    { name: "FURIA", logo: "furia", foe: { name: "VITALITY", logo: "vitality" } });
  for (const logo of ["../furia", "furia.svg", "https://example.com/x.svg", "constructor", "__proto__", 3, null])
    assert.deepEqual(cleanTeam({ name: "Meine Jungs", logo }), { name: "MEINE JUNGS" });
  for (const none of [null, undefined, "FURIA", [], {}, { name: "" }, { name: 5 }, { name: "---" }, { name: "x".repeat(201) }]) assert.equal(cleanTeam(none), null);
  assert.equal(cleanTeam({ name: "A\u202eB\n\tC" }).name, "A B C", "keine Steuerzeichen, keine gedrehte Schrift");
  assert.equal([...cleanTeam({ name: "Ä".repeat(40) }).name].length, 24);
  assert.equal(cleanTeam({ name: "FURIA", foe: { name: "furia" } }).foe, undefined, "nie gegen sich selbst");
  assert.equal(teamScene(cleanTeam({ name: "FURIA", logo: "furia" })).tone, TITLE_TEAMS.furia.tone);
  assert.match(teamScene(cleanTeam({ name: "Unbekannt" })).tone, /^#[0-9a-f]{6}$/);
});

test("Team-Intro: jedes Logo liegt geprüft im Paket und enthält nichts Aktives oder von außen", async () => {
  const files = await readRewindFiles();
  assert.ok(Object.keys(TITLE_TEAMS).length >= 61, "nur anhängen");
  for (const id of Object.keys(TITLE_TEAMS)) {
    const svg = files.get(`teams/${id}.svg`)?.toString();
    assert.ok(svg && /<svg width="\d+" height="\d+" viewBox="[-\d. ]+"/.test(svg), id);
    assert.ok(!/<(script|image|style|text|foreignObject|use|a)\b|\son\w+=|href=|<!ENTITY[^>]*\b(SYSTEM|PUBLIC)\b/i.test(svg), id + ": nur gezeichnete Formen");
  }
});

test("Team-Intro: ohne Team und als Outro bleibt der bisherige Look, mit Team erreicht es das Zeichnen", async () => {
  const look = (branding, kind) => titleLook(validateJob({ ...job, branding }).branding, kind);
  const team = { name: "Furia", logo: "furia", foe: { name: "Gegner" } };
  assert.equal(look({ titles: { intro: "team" } }, "intro"), "rewind");
  assert.equal(look({ titles: { intro: "team" }, team: { name: "!!" } }, "intro"), "rewind");
  assert.equal(look({ titles: { intro: "team", outro: "team" }, team }, "outro"), "rewind");
  assert.equal(validateJob({ ...job, branding: { titles: { intro: "scope" }, team } }).branding.team, undefined, "nur mit diesem Intro");
  const files = await readRewindFiles();
  const { plans, sounds, lengths } = await titles({ titles: { intro: "team", outro: "scope" }, team });
  assert.equal(plans.intro.scene.look, "team");
  assert.deepEqual(plans.intro.scene.team, { ...teamScene(cleanTeam(team)), map: plans.intro.scene.team.map, players: ["A"] });
  assert.deepEqual(plans.intro.scene.team.foe, { name: "GEGNER", logo: false, rim: false });
  assert.equal(plans.outro.scene.team, undefined);
  assert.deepEqual(lengths, { intro: 5, outro: 5 });
  assert.deepEqual(sounds, { intro: sha256(files.get("team-intro.m4a")), outro: sha256(files.get("scope-outro.m4a")) });
});
