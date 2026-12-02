import { test } from "node:test";
import assert from "node:assert/strict";
import {readFile} from 'node:fs/promises';
import { MAP_SPOTS, radarPoint, nearestSpot } from "../map-spots.mjs";

test("alle Karten haben gültige Radarwerte, Spots im Radar und eindeutige Namen", () => {
  for (const [id, map] of Object.entries(MAP_SPOTS)) {
    assert.ok(map.name, id);
    assert.ok(map.radar.unitsPerPx > 0, id);
    const labels = map.spots.map((s) => s.label);
    assert.equal(new Set(labels).size, labels.length, `${id}: doppelte Namen`);
    for (const s of map.spots) {
      assert.ok(s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 1, `${id} ${s.label}`);
      assert.ok(["site", "spawn", "spot"].includes(s.kind), `${id} ${s.label}`);
    }
    for (const side of ["T", "CT"]) for (const hot of map[side]) assert.ok(labels.includes(hot), `${id} ${side} ${hot}`);
  }
});

test("Karten aus den CS2-Dateien sind vorhanden", () => {
  for (const id of ["de_nuke", "de_overpass", "de_train", "de_vertigo", "de_anubis", "de_cache", "de_ancient_night"])
    assert.ok(MAP_SPOTS[id]?.spots.some((s) => s.kind === "site"), id);
  for (const id of ["cs_office", "cs_italy", "ar_baggage", "ar_shoots", "ar_shoots_night"]) {
    assert.ok(MAP_SPOTS[id]?.spots.filter((s) => s.kind === "spawn").length === 2, id);
    assert.ok(MAP_SPOTS[id].spots.filter((s) => s.kind === "spot").length >= 5, id);
  }
});

test("Spots der unteren Ebene zählen nicht für Todeszonen", () => {
  const nuke = MAP_SPOTS.de_nuke;
  const decon = nuke.spots.find((s) => s.label === "Decon");
  assert.equal(decon.lower, true);
  const spot = nearestSpot(nuke.spots, { x: decon.x, y: decon.y });
  assert.notEqual(spot?.label, "Decon");
  assert.equal(nearestSpot(nuke.spots, { x: 559 / 1024, y: 580 / 1024 })?.label, "Hut Roof");
});

test("Spielkoordinaten landen auf dem passenden Callout", () => {
  // Mittelpunkt des Bereichs „Secret“ auf Nuke aus der Karte (1512.5, -2125)
  const point = radarPoint(MAP_SPOTS.de_nuke.radar, 1512.5, -2125);
  assert.equal(nearestSpot(MAP_SPOTS.de_nuke.spots, point)?.label, "Secret");
});

test('PR #156: Bombenplätze liegen auf den Kollisionshüllen statt auf Entity-Ursprüngen', () => {
  const pixel = (map, label) => {const s=MAP_SPOTS[map].spots.find(s=>s.label===label);return [Math.round(s.x*1024),Math.round(s.y*1024)];};
  // Native PHYS convex-hull centres, checked against the locally installed radar art.
  assert.deepEqual(pixel('de_overpass','A'), [508,220]);
  assert.deepEqual(pixel('de_cache','B'), [355,831]);
  assert.deepEqual(pixel('de_train','B'), [556,826]);
  assert.deepEqual(pixel('de_overpass','Upper Park'), [263,521]);
});

test('Cache: gleicher Ursprung bedeutet nicht gleicher Ort', () => {
  const spots=MAP_SPOTS.de_cache.spots;
  for(const [a,b] of [['Cubby','A Stairs'],['CT Lane','Connector']]){
    const first=spots.find(s=>s.label===a),second=spots.find(s=>s.label===b);
    assert.ok(first&&second);assert.notDeepEqual([first.x,first.y],[second.x,second.y]);
  }
});

test('Vertigo-T-Spawn gehört zur unteren Etage und wird nicht auf dem Hauptradar eingeblendet', () => {
  assert.equal(MAP_SPOTS.de_vertigo.spots.find(s=>s.label==='T').lower,true);
  assert.equal(MAP_SPOTS.de_vertigo.spots.find(s=>s.label==='CT').lower,undefined);
});

test('Jeder korrigierte Anker besitzt einen nachvollziehbaren Weltpunkt und Modell-Nachweis', async () => {
  const review=JSON.parse(await readFile(new URL('../../../docs/map-callouts-review.json',import.meta.url)));
  for(const [id,map] of Object.entries(review.maps)){
    assert.match(map.entitiesSha256,/^[a-f0-9]{64}$/);
    assert.equal(map.spots.length,MAP_SPOTS[id].spots.length);
    for(const entry of map.spots){
      const actual=MAP_SPOTS[id].spots.find(s=>s.label===entry.label);
      const point=radarPoint(map.radar,...entry.world);
      assert.ok(Math.abs(point.x-actual.x)<=0.001&&Math.abs(point.y-actual.y)<=0.001,id+' '+entry.label);
      if(entry.kind!=='spawn'){
        assert.match(entry.modelSha256,/^[a-f0-9]{64}$/);
        assert.equal(entry.localCenter.length,3);assert.ok(entry.model.endsWith('.vmdl'));
      }
    }
  }
});
