import test from "node:test";
import assert from "node:assert/strict";
import { validateJob, recordingConfig, needsScript } from "../job.mjs";
import { buildActions, jobSlots } from "../internal-recorder.mjs";
import { scriptPlan, scriptSource } from "../camera-script.mjs";
import { CINEMA_SHOTS, MAX_CINEMA, cinemaPieces, cinemaShots, cinemaTakes, cinemaWindow } from "../cinema-shots.mjs";
import { editGraph, editScenes, planEdit } from "../video-edit.mjs";

const ME = "76561198000000001";
const FOE = "76561198000000002";
const keys = (from, to, step = 4) => {
  const out = [];
  for (let t = from; t < to; t += step) out.push([t, t / 10, 5, 80, 10, 170 + (t - from) / 4, 60]);
  return [...out, [to, to / 10, 5, 80, 10, 170 + (to - from) / 4, 60]];
};
const crane = (extra = {}) => ({ shot: "crane", keys: keys(1106, 1207), ...extra });
/** Double Kill bei 2,0 und 2,8 s, dritter Kill bei 7 s. */
const scene = (extra = {}) => ({
  startTick: 1000, endTick: 1640, steamId: ME, playerName: "Me", slot: 2,
  kills: [[1128, 1, 0], [1179, 2, 1], [1448, 3, 0]], cinema: crane(), ...extra,
});
const job = (sequences = [scene()], extra = {}) => ({
  format: "tecmon-cs2-job", version: 1, title: "Test", map: "de_mirage", tickRate: 64, branding: { enabled: true }, sequences, ...extra,
});

test("Auftrag nimmt nur geprüfte Zahlen für eine bekannte Fahrt an", () => {
  assert.equal(validateJob(job()).sequences[0].cinema.keys.length, keys(1106, 1207).length);
  assert.equal(validateJob(job([scene({ cinema: undefined })])).sequences[0].cinema, undefined, "alte Webseiten senden nichts");
  assert.equal(validateJob(job(undefined, { short: true })).sequences[0].cinema, undefined, "im Short nicht");
  const bad = (change) => { const c = structuredClone(crane()); change(c); return c; };
  for (const cinema of [
    "kran", [], bad((c) => (c.shot = "__proto__")), bad((c) => (c.shot = "crane;quit")), bad((c) => (c.keys = c.keys.slice(0, 1))),
    bad((c) => (c.keys[2][1] = "1;quit")), bad((c) => (c.keys[2][3] = NaN)), bad((c) => (c.keys[2][1] = 70000)), bad((c) => (c.keys[2][4] = 90)),
    bad((c) => (c.keys[2][5] += 180)), bad((c) => (c.keys[2][6] = 5)), bad((c) => (c.keys[2][0] = c.keys[1][0])), bad((c) => c.keys[1].push(1)),
    { shot: "crane", keys: keys(990, 1090) }, { shot: "crane", keys: keys(1106, 1300) }, { shot: "orbit", keys: keys(1106, 1207) },
  ]) assert.throws(() => validateJob(job([scene({ cinema })])), undefined, JSON.stringify(cinema));
  assert.throws(() => validateJob(job([scene({ deathcam: "Foe" })])), undefined, "nie in einer Deathcam");
  assert.throws(() => validateJob(job([scene({ cuts: [{ tick: 1000, kind: "player" }, { tick: 1300, kind: "follow", distance: 160, height: 40, orbit: 0, angle: 0 }] })])), undefined, "nie neben einer eigenen Kamera");
  assert.throws(() => validateJob(job(Array.from({ length: MAX_CINEMA + 1 }, () => scene()))));
});

test("Eine Fahrt wird eine eigene Aufnahme ohne Ton, HUD und Waffe; danach ist alles wie vorher", () => {
  const enemies = [{ tick: 1448, steamId: FOE, playerName: "Foe", slot: 5 }];
  const spec = validateJob(job([scene({ enemies }), scene({ cinema: undefined })]));
  const recording = recordingConfig(spec, "C:\\a.dem", "C:\\Out", "1080p60");
  assert.deepEqual(recording.sequences.map((s) => s.number), [1, 2, 3, 4], "hinter den Gegner-Sichten");
  assert.deepEqual(cinemaTakes(spec, 1).map((t) => [t.scene, t.number, t.startTick, t.endTick]), [[0, 4, 1090, 1211]]);
  const plan = buildActions(recording, { tickRate: 64, slots: jobSlots(spec) });
  const of = (n) => plan.find((p) => p.actions.some((a) => a.cmd.includes(`/${n}-sequence`))).actions.map((a) => a.cmd);
  for (const cmd of ["cl_drawhud 0", "r_drawviewmodel 0", "r_dof_override 1", "mirv_streams record fps 240"]) assert.ok(of(4).includes(cmd), cmd);
  for (const cmd of ["cl_drawhud 1", "r_drawviewmodel 1", "r_dof_override 0", "mirv_streams record fps 60"]) assert.ok(of(1).includes(cmd), cmd);
  assert.equal(recording.sequences[3].recordAudio, false);
  const plain = buildActions(recordingConfig(validateJob(job([scene({ cinema: undefined })])), "C:\\a.dem", "C:\\Out", "1080p60"), { tickRate: 64, slots: jobSlots(spec) });
  assert.doesNotMatch(JSON.stringify(plain), /r_dof_override|cl_drawhud/, "ohne Fahrt bleiben alle Befehle wie bisher");
});

test("Das Kameraskript fährt genau durch die Punkte und steht schon im Vorlauf am Anfang", () => {
  const spec = validateJob(job());
  assert.ok(needsScript(spec));
  const plan = scriptPlan(spec);
  assert.equal(plan.scenes, 2);
  assert.deepEqual(plan.segments.map((s) => [s.scene, s.kind, s.from, s.to]), [[2, "cine", 1026, 1215]]);
  const source = scriptSource(plan);
  assert.ok(source.includes("cineView"));
  // Die Funktion so ausführen, wie sie im Skript steht.
  const body = source.slice(source.indexOf("function cineView"), source.indexOf("function pawnOf"));
  const spline = source.match(/function spline\([\s\S]*?\n  }/)[0];
  const view = new Function(`${spline}; ${body}; return cineView;`)();
  const [cine] = plan.segments;
  assert.deepEqual(view(cine, 1041), view(cine, cine.keys[0][0]), "vorher am ersten Punkt");
  for (const k of cine.keys) {
    const v = view(cine, k[0]);
    [v.x, v.y, v.z, v.rX, v.rY, v.fov].forEach((x, j) => assert.ok(Math.abs(x - k[j + 1]) < 1e-6));
    assert.equal(v.rZ, 0);
  }
  const bad = structuredClone(plan);
  bad.segments[0].keys[1][2] = "0);mirv.exec('quit'";
  assert.throws(() => scriptSource(bad));
});

test("Fehlen am Anfang der Aufnahme Bilder, bleibt der Schuss auf seinem Ton und nichts steht still", () => {
  const take = { shot: "orbit", startTick: 1084, endTick: 1123, keys: [[1100], [1121]] };
  const at = (tick) => (tick - 1000) / 64, room = { startTick: 1000, endTick: 1320 };
  const whole = cinemaWindow(take, room, 64, 39 / 64);
  assert.deepEqual([whole.from, whole.to, whole.window.from, whole.window.to], [at(1084), at(1123), at(1100), at(1121)]);
  const late = cinemaWindow(take, room, 64, 35 / 64);
  assert.equal(late.from, at(1088), "gezählt wird vom Ende");
  assert.equal(late.window.from, at(1100), "der Vorlauf fängt den Verlust auf");
  const short = cinemaWindow(take, room, 64, 20 / 64);
  assert.equal(short.window.from, short.from, "zu kurze Aufnahme: später beginnen statt Standbild");
  assert.equal(cinemaWindow(take, room, 64, 9).from, at(1084), "längere Datei verschiebt nichts nach vorn");
  const both = cinemaWindow(take, room, 64, 37 / 64, 318 / 64);
  assert.equal(both.from, at(1084), "fehlt vorn überall gleich viel, bleibt alles, wo es war");
  assert.equal(both.window.from, at(1098));
  const opening = cinemaWindow({ ...take, startTick: 1000, keys: [[1000], [1121]] }, room, 64, 122 / 64, 318 / 64);
  assert.ok(opening.window.from >= 0, "Anflug ab dem ersten Bild der Szene");
});

test("Zeitlupe nie langsamer, als echte Bilder da sind, und ohne Lücke", () => {
  for (const [shot, spec] of Object.entries(CINEMA_SHOTS)) {
    const to = 2 + spec.seconds[1];
    const pieces = cinemaPieces({ shot, from: 2, to }, [{ t: 2.1 }, { t: 2.2 }], 60);
    assert.equal(pieces[0].from, 2);
    assert.equal(pieces.at(-1).to, to);
    pieces.forEach((p, i) => {
      assert.ok(p.speed >= 60 / spec.fps && p.speed <= 1, shot);
      if (i) assert.equal(p.from, pieces[i - 1].to);
    });
  }
  const crane = cinemaPieces({ shot: "crane", from: 1.66, to: 3.23 }, [{ t: 1.93, tick: 2 }, { t: 2.74, tick: 2.8 }], 60);
  assert.deepEqual(crane.filter((p) => p.shot !== undefined).map((p) => p.shot), [1.93, 2.74], "Zeitlupe beginnt mit dem hörbaren Schuss");
});

test("Im Schnitt ersetzt die Fahrt nur ihr Stück, das TecMon-Overlay bleibt darüber und jeder Kill im Video", () => {
  const spec = validateJob(job());
  const window = { shot: "crane", from: 106 / 64, to: 207 / 64 };
  const cinema = { shot: "crane", from: 104 / 64, to: 209 / 64, input: "[2:v:0]" };
  for (const style of ["", "hard", "cinema", "replay", "comic", "stutter", "tempo", "split", "bw"]) {
    const edit = { style, slow: style ? "some" : "off" };
    const scenes = editScenes(spec).map((s) => ({ ...s, cinema: window }));
    const part = { kind: "scene-rewind", scene: 0, duration: 10, overlay: true, from: { video: "[g]", overlay: "[1:v]", audio: "[0:a]", cinema } };
    const plan = planEdit({ parts: [part], scenes, fps: 60, edit });
    const [p] = plan.parts;
    assert.equal(p.cines.length, 1, style);
    assert.equal(p.hits.length, 3, `${style}: kein Kill fehlt`);
    const own = p.segments.filter((s) => s.tag === "cine");
    assert.ok(Math.abs(own[0].from - window.from) < 0.02 && Math.abs(own.at(-1).to - window.to) < 0.02);
    p.segments.forEach((s, i) => i && !s.back && !p.segments[i - 1].back && assert.ok(Math.abs(s.from - p.segments[i - 1].to) < 0.02, `${style}: ohne Sprung`));
    const { graph } = editGraph(plan, [part], { edit, width: 1920, height: 1080 });
    const made = graph.split(";").flatMap((c) => c.match(/(\[[a-z]\w*\])+$/)?.[0].match(/\[\w+\]/g) ?? []);
    assert.equal(new Set(made).size, made.length, style);
    assert.doesNotMatch(graph, /NaN|undefined|Infinity/);
    assert.ok(graph.includes("[2:v:0]"));
    assert.ok(graph.lastIndexOf("[g0][h0]overlay") > graph.lastIndexOf("[k0"), "Overlay zuletzt");
    const shots = cinemaShots(p.segments, 60);
    assert.equal(shots.length, 2);
    assert.ok(shots[0].to <= shots[1].from, "kein Schuss doppelt");
  }
  // Ohne Aufnahme bleibt der Schnitt wie immer.
  const part = { kind: "scene-rewind", scene: 0, duration: 10, overlay: true, from: { video: "[g]", overlay: "[1:v]", audio: "[0:a]" } };
  const plan = planEdit({ parts: [part], scenes: editScenes(spec), fps: 60, edit: { style: "hard", slow: "some" } });
  assert.deepEqual(plan.parts[0].cines, []);
});
