# Kleine LED-Gesichter · Modellprüfung

Stand 15.12.2026, PR #233, noch nicht veröffentlicht oder installiert.

Die 23 zusätzlichen Modellbasen verwenden kleinere LED-Augen mit Pupille, Farbrand und Lichtreflex,
kleine Ruhe-/Sprechmünder sowie passende Brauen und selektive Fangzähne. Das bestehende Original-TecMon
ist ausdrücklich ausgenommen: sein aktuell aktives Originalgesicht bleibt erhalten. Ausgearbeitete Gesichter
und die ersten einfachen LED-Entwürfe bleiben samt Paketbytes, PNGs und Quellen erhalten, vorerst verborgen.

## Sichtprüfung auf den tatsächlichen Modellen

Die [Frontübersicht](companion-0.75-review/detailed-led-models.jpg) und die
[Drehansichten](companion-0.75-review/detailed-led-models-angle.jpg) bestehen aus nativen Renderbildern.
Amethyst, Orbit und die Mechas behalten den kleinen LED-Ausdruck der technischen Originalreferenz;
Pupillen und Ränder geben Struktur innerhalb des verfügbaren Rasters. Phoenix/Drache bleiben warm,
Tiefsee/Riff türkis, Rosegold rosa, Knochenmodelle kühl, Wolf blau. Alle 23 wurden vorn und bei 35° geprüft.

Die plastischen Zähne verdeckten zunächst Teile der Tiger-/Wolf-Augen. Angepasste feste Rasterpositionen
lösen das: Tiger-Zentren x=17/30, Wolf x=13/34, übrige x=15/32. Beim Tiger bleibt y um zwei Zeilen versetzt.
Der Knochenkronen-Mund sitzt eine Zeile höher. Geometrie und Originaltexturen werden dabei nicht verändert.
Die endgültige Fassung passt in die Visieröffnungen; eine erneute vollständige Bildgenerierung ist dafür
nicht erforderlich. Kleine Fangzahn-Akzente bleiben zusätzlich zur vorhandenen Modellgeometrie dezent.

## Pixel-Lock und Herkunft

- 48×32 RGBA je Ebene, Alpha ausschließlich 0/255; nur nearest-neighbour, kein subpixelweiches Vergrößern.
- Jedes Auge samt Braue höchstens 9×9 Rasterpunkte; Mund höchstens 8×6. Rechte Augen spiegeln dieselben
  linken Quellpixel. Modellabhängige Positionen stehen in `scripts/figure-3d/led-eyes-v2/specs.json`.
- Oberlippe bleibt in beiden Mundzuständen identisch. Derselbe Unterlippenstreifen öffnet sich mit festen
  Mundwinkeln. Fangwurzeln bleiben identisch, derselbe Quellfarbwert bildet die sichtbaren Spitzen.
- `generation.json` enthält den vollständigen Prompt-Satz des eingebauten `image_gen`; fünf Quell-PNGs,
  `pixel-lock.json` und `provenance.json` sichern Quellen, Grenzen und Hashes. Kein CLI-Ersatzgenerator.
- Paketquellen sind an Commit `b81459292c22f80abaada1ad7605a915d4db2843` gebunden. Frühere Paketbytes
  bleiben unverändert. Die Bildquelle darf mehr Details zeigen als die tatsächlich gespeicherten Raster-PNGs.

## Prüfung und lokale Vorschau

398 Node-Tests: 396 bestanden, zwei vorhandene übersprungen. Zusätzliche Regressionen sichern das feste
Raster, Mundgrenzen, Fangwurzeln und den unveränderten aktiven Original-Entwurf beim Paketdownload.
`LedEyeSelfTest` prüft alle 23 tatsächlichen Dateien auf passenden Basen: Ruhe/Sprechen/Blinzeln/Blick,
Rückseite, Galerie, Erhalt von Modell/Hülle, Undo/Redo, Speichern und Design-Export.

`F:/CS2 HLTV/tecmon_led_faces_v2/index.html` zeigt die nativen Ansichten und exportiert die tatsächlichen
48×32-PNGs. Die bisher geöffnete `tecmon_faces_ready_v2/index.html` zeigt ebenfalls diese neue Fassung;
beide früheren Entwurfsstände bleiben über Archivlinks erreichbar. Die Windows-CI prüft den vollständigen
Updater mit Demo-Rewriter; der frühere lokale Updater-Build enthält diese letzten Änderungen noch nicht.
