import test from "node:test";
import assert from "node:assert/strict";
import { CEILING, soundLayers } from "../video-sounds.mjs";
import { mixMusic, layMusic } from "../video-music.mjs";
import { MUSIC_TRACKS } from "../video-music-tracks.mjs";

/** Startwerte des Rauschens je Zeitpunkt (Samples): daran erkennt man, welche Fassung des Luftzugs wo liegt. */
const gusts = (ctx) => {
  const graph = soundLayers.whoosh.audio({ hits: [], slows: [], teases: [], duration: 6, ...ctx })("in", "out", "q").join(";");
  const seeds = [...graph.matchAll(/seed=(\d+)[^;]*?\[(qk\d+)v?w?l\]/g)].map(([, seed, id]) => [id.replace(/\D/g, ""), seed]);
  return [...graph.matchAll(/\[qg(\d+)_\d+\]volume=[\d.]+,adelay=(\d+)S/g)].map(([, g, at]) => ({ at: Number(at), seed: new Map(seeds).get(g) })).sort((a, b) => a.at - b.at);
};

test("Luftzug: Zwei Schnitte nacheinander klingen verschieden, beide Hälften eines Schnitts gleich", () => {
  const scenes = [0, 1, 2, 3, 4].map((index) => gusts({ index }));
  assert.equal(scenes[0].length, 1, "vor der ersten Szene ist kein Schnitt");
  for (let i = 1; i < scenes.length; i++) {
    const [start, end] = scenes[i];
    assert.ok(start.seed && end.seed);
    assert.equal(start.at, 0);
    assert.equal(start.seed, scenes[i - 1].at(-1).seed, "der Luftzug läuft über den Schnitt weiter");
    assert.notEqual(start.seed, end.seed, "der nächste Schnitt klingt anders");
  }
  assert.equal(new Set(scenes.flat().map((g) => g.seed)).size, 3);
});

test("Luftzug: Auch in einer Szene wiederholt sich nie dieselbe Fassung direkt hintereinander, und jeder Lauf klingt gleich", () => {
  const ctx = { index: 2, duration: 16, slows: [3, 6, 9].map((t) => ({ t, duration: 1 })) };
  const list = gusts(ctx);
  assert.equal(list.length, 5);
  list.slice(1).forEach((g, i) => assert.notEqual(g.seed, list[i].seed));
  assert.deepEqual(gusts(ctx), list);
});

test("Bass-Drop: Obertöne halten ihn auf Lautsprechern hörbar, die tiefen Bass nicht wiedergeben", () => {
  const graph = soundLayers.subdrop.audio({ index: 0, duration: 6, hits: [{ t: 2 }], slows: [{ t: 2.1, duration: 1 }], teases: [] })("in", "out", "q").join(";");
  for (const k of [3, 5, 7]) assert.ok(graph.includes(`sin(${k}*ld(0)`), `${k}. Oberton fehlt`);
  assert.ok(Number(/lowpass=f=(\d+)/.exec(graph)[1]) >= 2000, "der Tiefpass darf die Obertöne nicht wegnehmen");
});

test("Die letzte Stufe misst zwischen den Abtastwerten, lässt Luft für AAC und verschiebt den Ton nicht", () => {
  assert.match(CEILING, /^aresample=192000,alimiter=.*,aresample=48000$/);
  assert.ok(Number(/limit=([\d.]+)/.exec(CEILING)[1]) <= 10 ** (-1.5 / 20), "mindestens ein halbes dB unter dem Ziel von -1 dBTP");
  assert.match(CEILING, /level=false/);
  assert.match(CEILING, /latency=1/);
  const [id, track] = Object.entries(MUSIC_TRACKS)[0], music = { id, ...track };
  assert.ok(mixMusic({ track: music, level: "high", pieces: layMusic({ track: music, first: 1, duration: 8 }), duration: 8, hits: [1] }).endsWith(`${CEILING}[mix]`));
});
