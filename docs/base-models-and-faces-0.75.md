# Basismodelle und Gesichter · 0.75.0

Stand 15.12.2026: Fortsetzung von PR #209/#213, noch nicht gemergt oder veröffentlicht.
Die installierte Anwendung wird bei der Vorbereitung nicht verändert.

## Aktuelle Augenwahl

24 einfache LED-Sätze aus den bisherigen nativen Pixelvorlagen, passend zu Farbe und Charakter jeder aktuellen
Modellbasis. Keine zusätzlichen Münder. Leere Mund-/Sprechebenen erhalten die LED-Augenfarbe beim Sprechen;
Blinzeln und Blick bleiben aktiv. Original erhält eine angepasste Augenhöhe, Tiger eine eigene Position.
Die folgenden ausgearbeiteten Gesichter und die Classic-Mundkorrektur sind **zurückgestellt**: alle elf Paketstände,
Quellen, PNGs und Prompts bleiben erhalten, erscheinen aber nicht mehr in der normalen Downloadgalerie.
Bestehende Nutzerentwürfe bleiben erhalten; neue LED-Auswahl wird erst nach Speichern übernommen.
Spezifikation/Herkunft: `scripts/figure-3d/led-eyes-v1/`. Native Prüfung: `LedEyeSelfTest`.

## Modelle

16 weitere vom Nutzer bereits texturierte GLBs werden lokal auf ungefähr 24.000 Dreiecke reduziert:
Knochenkrone, Knochendrache, Cyber-Tiger Orange/Weiß, drei Mecha-Farben, Feuer-/Kupferphönix,
Industrie, Riff, Rosegold, Schuppenkamm, Schwarzer Wolf, Silber-Türkis und Skarabäus.
Quellen sind die bestehenden lokalen Meshy-Exporte; es wurden keine bezahlten Aufträge gestartet.
Die Originaldateien bleiben unverändert. SHA-256, Quellname, Vereinfachung und Visiererkennung stehen im Katalog.

Die sieben bisher vorbereiteten Meshy-Basen bekommen neue `…-v2`-IDs. Ihre bisherigen `…-v1`-Pakete bleiben
bytegleich im Katalog und unter „bisherige Version“ auswählbar. Jede UV-Version behält eine eigene Bemalung;
der Wechsel kopiert keine alten Malpixel auf ein anderes UV-Layout. Das bisherige Original-TecMon und seine
42 UV-Skins bleiben erhalten.

Einige Meshy-UVs legen kleine Flächen der Hülle auf dieselben Texturpixel wie das Visier. Ein bloßes Sperren
dieser Pixel ließ farbige Fragmente oder schwarze Dreiecke in den Augen zurück. Neue Pakete isolieren deshalb
die sichtbaren Glasdreiecke in einem eigenen Atlasstreifen. Geteilte Naht-Vertices werden dupliziert;
Positionen, Normalen und Dreiecksrichtung bleiben dabei erhalten. Gehäuse liegt im oberen 1024×752-Bereich,
das projizierte Gesicht im unteren Streifen mit Sicherheitsabstand. Die Laufzeittextur bleibt 1024².

Die Tiefenprüfung vergleicht auch mit benachbartem tatsächlich dunklem Glas. So werden davor liegende
weiße Zähne nicht als dunkle Glaslöcher aufgefüllt. Anders getöntes Glas kann die blaue Farbschwelle
abschalten; solche Kandidaten werden separat visuell geprüft. Rückseite und geschützte Flächen müssen
bei Blinzeln, eigenen Gesichtern, Sprechen und Bildprojektion unverändert bleiben.

Pakete kommen weiterhin aus festen Commit-URLs und gehashten `.part`-Dateien. Installer/Portable enthalten
vollständige Modelle. Im kleinen Updater liegen nur Katalog, Code und Vorschauen; fehlende Modelle werden
erst bei Auswahl geprüft geladen. Das Zeitlimit gilt pro vollständigem Modell.

## Zehn Gesichtssätze

Classic, Drache, Totenkopf, Kaiju, Tiger, Cyber, Knochendrache, Amethyst, Orbit und Säbelzahn liegen unter
„Augen & Münder“ neben den zehn bisherigen Augenpaketen. Neue IDs `face-…-v1` und das Format
`tecmon-face-layers` erhalten die alten Paketbytes. Neue Pakete enthalten drei 48×32-RGBA-Ebenen sowie
das abgeflachte Ruhegesicht. Der Dienst prüft Größe, Hash, Felder, Base64 und die genaue Übereinstimmung
der Ebenen mit dem abgeflachten Gesicht; der native Client prüft sie vor der Übernahme erneut.

Herunterladen verändert keinen Entwurf. Auswählen übernimmt das vollständige Gesicht als einen Schritt
für Rückgängig; Hülle, Materialien und Basismodell bleiben erhalten. Alle Ebenen lassen sich danach
unabhängig malen, leeren oder durch PNGs ersetzen. Speichern/Design-Export erhalten den Sprechmund.
Download entfernen lässt ausgewählte und gespeicherte Gesichter stehen.

Classic-Augen bleiben erhalten. Orbit hat blaue kosmische Augen ohne Goldringe. Classic, Cyber, weicher Tiger,
Amethyst und Orbit verwenden keine Zähne. Die beiden Mundzustände werden aus denselben Kieferteilen gebaut:
oben fest, unten beim Sprechen abgesenkt, im Ruhezustand hinter der oberen Lippe verdeckt. Es entstehen keine
neuen Zahnformen beim Öffnen. Keine Mikrofonabfrage oder Audio-Lippensynchronisation.

Lokale Einzel-PNGs und Vergleich mit Sprechvorschau:
`F:/CS2 HLTV/tecmon_faces_ready_v2/index.html`. Jeder der zehn Unterordner enthält `eyes.png`,
`mouth-rest.png`, `mouth-talk.png`, komplette Vorschauen und entsprechende `-48x32.png`-Dateien.
Bei voller Gesichtsfläche die Ausrichtungsoption eingeschaltet lassen. Die kleinen PNGs zeigen die tatsächlich
gespeicherte Schärfe. Originalquellen, Quell-Hashes und Kieferpositionen bleiben im Lieferordner erhalten;
Paketprovenienz unter `scripts/figure-3d/face-packs-v1/`.

## Prüfung

- `npm test` prüft Pakete/Hashes, Downloadgrenzen, Ebenen, Neustart und getrennte Bemalungen je UV-Version.
- `test_import_base_model.py` prüft unveränderte Geometrie, getrennte Naht-Vertices/UV-Bereiche und erhaltene Quellen.
- `BaseModelSelfTest` prüft Modellwahl, Animation, Rückseite, Bildprojektion, geschütztes Visier und Studio.
- `FaceLayerSelfTest` durchläuft den Ebenenpfad auf allen katalogisierten Modellen.
- `FacePackSelfTest` verwendet die tatsächlichen zehn Dateien: native Galerieauswahl, Hüllenerhalt,
  Rückgängig/Wiederholen, Speichern, Export sowie Ruhe/Sprechen/Blinzeln auf passenden Modellbasen.

Abgeschlossen: 395 Node-Tests (393 bestanden, zwei vorhandene übersprungen), zwei Python-Tests,
native Modell- und Ebenenprüfung auf allen 31 Katalogständen sowie die zehn tatsächlichen Gesichtspakete.
Alle 23 neuen/revidierten Modelle wurden vorn und hinten visuell geprüft. Geometrie kann Teile eines Gesichts
verdecken, beispielsweise die vorhandenen Fangzähne vor den Augen beim Wolf; diese Teile werden nicht entfernt.
Der lokale Update-Build ist 10.496.000 Bytes groß, unter dem 20-MB-Limit. Der optionale Demo-Rewriter fehlt
lokal; die Windows-CI baut ihn für die vollständige Paket-/Größenprüfung.

[Einzelbefunde und Hashes](companion-0.75-review/review.json),
[Modelle vorn](companion-0.75-review/models-front.jpg),
[Modelle hinten](companion-0.75-review/models-back.jpg),
[Gesichter in Ruhe und beim Sprechen](companion-0.75-review/faces-rest-talk.jpg).

Die Paketquellen sind an Commit `d9f9dd8f9f9bc7734ba76260380becd93314753b` gebunden.
Prüfung der tatsächlich hochgeladenen Downloads und GitHub-CI werden im PR ausgewiesen.

## Classic-Mundkorrektur

`face-classic-v2` ergänzt die zehn bisherigen Gesichtspakete (elf Paketstände). Ruhe zeigt ein einzelnes
Lächeln. Beim Sprechen bleiben die Mundwinkel verbunden, die Mitte öffnet sich; dieselbe Unterlippentextur
wird dafür schmaler und spaltenweise positioniert. Keine Änderung der Augen, kein neuer Bildgenerator-Auftrag.
Die alte Classic-Revision bleibt unverändert. PNG-Vorschau unter `01_classic_tecmon_v2/` im Lieferordner;
Reproduktion: `node scripts/revise-classic-mouth.mjs "F:/CS2 HLTV/tecmon_faces_ready_v2"`.
