import { test } from "node:test";
import assert from "node:assert/strict";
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
