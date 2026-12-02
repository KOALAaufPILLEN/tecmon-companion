# Callout-Korrektur zu PR #156

Stand 30.11.2026, vorbereitet für 0.64.1. Die sechs Kartensätze aus #156 wurden gegen die
lokal installierten Karten und Radarbilder geprüft. Keine Spielarchive oder Radarbilder im Repo.

Der bisherige Code verwendete die Ursprünge der `env_cs_place`-/`func_bomb_target`-Entities.
Diese können neben ihrem Bereich liegen. Der eigentliche Bereich steckt als lokale
PHYS-Kollisionsgeometrie im referenzierten Modell. Ein identischer Ursprung bedeutet daher
auch nicht, dass zwei Bereiche denselben Ort haben.

| Beispiel | Bisher, 1024er-Radar | Korrigiert | Abstand |
| --- | --- | --- | --- |
| Overpass A | 347, 201 | 508, 220 | 162 px |
| Overpass Upper Park | 282, 785 | 263, 521 | 265 px |
| Cache B | 352, 675 | 355, 831 | 156 px |
| Train B | 676, 825 | 556, 826 | 120 px |

Die neuen Anker verwenden einen tatsächlichen konvexen Hüllenschwerpunkt nahe dem
volumengewichteten Zentrum der zugehörigen Bereiche. Entity-Skalierung und Source-Pitch/Yaw/Roll
werden berücksichtigt. Bei Nuke und Vertigo wird auf die bisher vorgesehene Radar-Etage begrenzt;
der Vertigo-T-Spawn liegt unten und wird entsprechend markiert. Spawns kommen weiter aus dem
Mittel der echten Spieler-Spawnpunkte.

Auf Cache sind **Cubby, A Stairs, CT Lane und Connector** wieder enthalten. Ihre gemeinsamen
Entity-Ursprünge waren kein Grund zum Weglassen: Sie besitzen verschiedene lokale Kollisionshüllen.

Die Bezeichnungen stammen von Valve-Ortsbereichen. Sie entsprechen nicht überall den üblichen
Community-Synonymen: Anubis `Water` liegt tatsächlich hinter CT; das mittlere Wasser ist `Canal`.
Die Punkte wurden deshalb nicht nach Vermutung an einen anderen Ort verschoben.

## Nachvollziehen

[map-callouts-review.json](map-callouts-review.json) enthält je Anker Welt- und Radarpunkt,
Entity-Kennung, lokalen Schwerpunkt und SHA-256 des Bereichsmodells sowie der Entity-Datei.
Die lokalen Prüfbilder zeigten vorherige Punkte rot und korrigierte grün. Alle sechs Karten wurden
visuell geprüft; die vier zusätzlichen Cache-Anker getrennt verglichen. Bilder bleiben lokal.

```powershell
python scripts/extract-map-callouts.py --cli <Source2Viewer-CLI.exe> --game <game/csgo> --work <Arbeitsordner> --output <audit.json>
# MAP_SPOTS aus map-spots.mjs als JSON exportieren, dann:
python scripts/build-map-callouts.py --audit <audit.json> --before <MAP_SPOTS.json>
python scripts/test-map-callouts.py
node --test tools/cs2-companion/test/map-spots.test.mjs
```

Die Extraktion ist ausschließlich ein Entwicklungswerkzeug. Companion-Laufzeit, Downloads,
GSI-Grenzen und Bridge-Capabilities bleiben unverändert. Ohne lokales Radarbild weiterhin nur Text.

## Office, Italy und Arms Race (0.64.2, 02.12.2026)

`cs_office`, `cs_italy`, `ar_baggage`, `ar_shoots` und `ar_shoots_night` besitzen ebenfalls
`env_cs_place`-Bereiche. Ihre Entity-Ursprünge stehen in der Entity-Datei als Text (`"x y z"`) statt
als Zahlenliste; der erste Durchlauf für 0.62.1 hatte sie deshalb übersehen.

Die Anker folgen dem obigen Verfahren (transformierte PHYS-Hüllen, Hüllenschwerpunkt nahe dem
volumengewichteten Zentrum). Berechnet wurden sie mit einem eigenen KV3-/PHYS-Leser statt mit dem
Source2Viewer-CLI; als Probe ergab derselbe Leser für Cache exakt die Anker oben. Einige PHYS-Blöcke
dieser Karten liegen im KV3-Format v4. Spawns kommen aus dem Mittel der echten Spawnpunkte.
Shoots Night verwendet dieselbe Overview und dieselben Bereiche wie Shoots.

Grenzen: Die fünf Karten sind noch nicht auf Radarbildern visuell geprüft und stehen nicht in
`map-callouts-review.json`. Auf Baggage liegen Upper Catwalk und Upper Conveyor direkt über Mid
Carousel; Todespunkte ohne Höhe können dort keinem Stockwerk sicher zugeordnet werden.
Ohne Callouts bleiben Eldorado, `rush_001` und Pool Day (keine Ortsbereiche) sowie Debris und
Poseidon (keine Radar-Overview).
