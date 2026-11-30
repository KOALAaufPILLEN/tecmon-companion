# TecMon Companion

## Neu in 0.61.0 · Mehr Spielraum im Malstudio und Startfix (30.11.2026)

Stand: [#153](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/153) ist gemergt (`22de3bf`).
GitHub-Prüfungen unter Windows und Ubuntu erfolgreich, einschließlich erweitertem nativem Studiotest
und Update-Test. Release-Build startet automatisch; Veröffentlichung und Installation separat prüfen.
280 Node-Tests bestanden, 2 umgebungsbedingt übersprungen; Versionsprüfung, C#5-Build, vollständiger nativer
Studiotest mit Endcode 0 und isolierter Update-Test erfolgreich. 2D-Pinsel/Bild lokal ca. 1–2 ms, UV ca. 2,8 ms;
Update weiterhin unter 20 MB. Beide GitHub-Testläufe für den gemergten Stand sind grün.

- Acht anpassbare Modell-Effektmischungen: Matt, Chrom, Neon, Keramik, Comic, Pastell, Dunkel und
  Keine Effekte. Dazu ein Zufallsmix aus den vorhandenen Reglern. Undo/Redo erhält genau denselben Mix;
  die Vorlagen ändern weder Bemalung noch Augen, Teilgestaltung oder Strichgeometrie.
- Sechs 3D-Strich-Vorlagen (Neon, Plasma, Regenbogen, Feuer, Eis, Schweben). Farbe, zweite Farbe,
  Stärke, Tempo, Form und Breite lassen sich ausdrücklich auf den letzten oder auf alle vorhandenen
  Striche anwenden. Undo/Redo und Design-Export bleiben erhalten. Vorschau pausieren/fortsetzen
  betrifft nur das Studio; der gespeicherte Entwurf wird dadurch nicht geändert.
- Pinsel für Hülle und Augen bis 48; 3D-Striche bleiben auf die gültigen Breiten 1–12 begrenzt.
- Alle 16 Muster erscheinen jetzt auch in den sechs 2D-Ansichten und der UV-Abwicklung. Atlas, Einfärbung
  und triplanare Musterfarben verwenden denselben Farbpfad wie 3D. Geometrie und Grundfarben bleiben
  gecacht; ein Pinselzug berechnet keine Muster oder Beleuchtung neu. Materialglanz und Licht in 3D prüfen.
- Lokale Oberflächen wie Matt und Chrom bestimmen jetzt auch ihre Rauheit bei der Beleuchtung.
  Nach einem Materialwechsel wird dieser Cache erneuert. Globale Material-/Rauheitsregler haben Vorrang.
- Nativer Test: alle Muster, Mustergröße und Cache-Rücksetzen; lokale Materialien, acht Effektvorlagen,
  sechs Strichvorlagen, vorhandene Striche, eingefrorene Vorschau, Undo/Redo und Speicher-Rundwege.

Die Desktopfigur wurde vom Startfenster mit `ShowDialog()` geöffnet. Das seit 0.60.0 gewünschte
Ausblenden beim Öffnen des Malstudios beendete dadurch den modalen Dialog; der Startcode entsorgte
anschließend Figur, Tray und Studio. Die Figur wird jetzt nichtmodal angezeigt. Der Startcode wartet
ausdrücklich auf `FormClosed`, sodass Verbergen und Wiederanzeigen das Programm weiterlaufen lassen.

Der native Studiotest prüft jetzt auch den echten Starthelfer zusammen mit `OpenPaintStudio()`:
Studio öffnen, erneut aufrufen, schließen und erneut öffnen; die Figur bleibt erhalten, wird im Studio
ausgeblendet und danach wieder sichtbar. Erst tatsächliches Schließen der Figur beendet ihre Lebensdauer.
Die bisherigen Tests prüften die Pause separat und hatten diesen modalen Startablauf nicht abgedeckt.
Bemalungen, Einstellungen und Speicherformat bleiben unverändert; keine neue Bridge-Capability.

## Neu in 0.60.0 · Direkt in sechs 2D-Ansichten malen (29.11.2026)

Stand: [#152](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/152) ist gemergt (`27e7487`).
GitHub-Prüfungen unter Windows und Ubuntu grün, einschließlich nativem Malstudio und isoliertem Update-Test.
Release-Build startet automatisch; Veröffentlichung und Installation sind separat zu prüfen.
Validierung: 280 Node-Tests bestanden, 2 umgebungsbedingt übersprungen; C#5-Build, nativer Malstudio-
und Desktop-Interaction-Test sowie isolierter Update-Test erfolgreich. Update bleibt unter dem 20-MB-Limit.

- **Hülle bemalen → 2D-Ansichten** startet mit Vorn. Links, Hinten, Rechts, Oben und Unten sind direkt
  auswählbar. Der Pinsel trifft die sichtbare Oberfläche und schreibt in dieselbe Textur wie die UV-Abwicklung;
  beim Wechsel zum Modell bleiben die Striche an ihrem Ort. Teilwahl, Radierer, Deckkraft, Undo/Redo und
  bestehende Bemalungen bleiben erhalten. **Flach (UV)** und die frei drehbare 3D-Ansicht bleiben verfügbar.
- Während das Malstudio geöffnet ist, pausiert die Desktopfigur einschließlich Bewegung, Rendering und
  eigener Sprechblasen. Beim Schließen kehrt sie in ihren vorherigen Sichtbarkeitszustand zurück.
  Lokaler Dienst, Aufträge und Spiel-Overlays bleiben aktiv. Nur **Speichern** übernimmt den Entwurf.
- Die 2D-Zuordnung zum Modell wird einmal berechnet; beim Malen werden nur die Textur und deren Bild
  aktualisiert. Im lokalen Windows-Test: 1,3–1,9 ms pro Pinsel-/Bildaktualisierung, UV ca. 2,8 ms.
  Das sind Messwerte dieses PCs, keine allgemeine Bildratenzusage. Materialglanz und Modell-Effekte bleiben
  in der 3D-Vorschau sichtbar; die 2D-Ansichten zeigen Oberflächenfarben ohne neue Beleuchtungsberechnung.
- Absturz unter **Modell-Effekte → Material** behoben: Das Auswahlmenü wurde während `Closed` entsorgt,
  bevor WinForms mit seinem Fenster fertig war (`ObjectDisposedException: ContextMenuStrip`). Es bleibt
  jetzt bis zum Schließen des Studios bestehen. Alle acht Materialien wiederholt über das native Menü geprüft,
  einschließlich Schließen, Wiederöffnen, Undo/Redo und Speichern.
- Originales TecMon-Logo im Studiokopf, eigenes Fenstersymbol sowie lila/goldene Kopfkante ergänzt.
  `PaintStudioSelfTest.cs` ist Teil der Windows-CI; es prüft alle Ansichten, Speicher-Rundweg und Materialmenü.
  Der Desktop-Interaction-Test prüft die Figurpause und das Wiederherstellen vorheriger Sichtbarkeit.

## Neu in 0.59.0 · 26 Skins als nachladbare Pakete (29.11.2026)

Stand: über [#151](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/151) gemergt (d24b628), GitHub-Prüfungen unter Windows und Ubuntu grün. Release-Auslieferung und Installation separat prüfen.

Fortsetzung am 29.11.2026: Alle 26 Bildquellen sind vorhanden und die Pakete vollständig neu gebacken.
`npm test`: 280 bestanden, 2 umgebungsbedingt übersprungen, keine Fehler (282 insgesamt).
Windows/.NET-C#5-Kompilierung, nativer Malstudio-Selbsttest und isolierter Update-Test erfolgreich.
Der Render-Cache wird auch bei wiederhergestellter Bemalung und ausgetauschten Pakettexturen erneuert;
der Selbsttest vergleicht gecachte Pinsel-/Reset-Bilder mit vollständigen Neuberechnungen.
Der Bemal-Bogen-Rundweg erreicht 93,93 % direkte Abdeckung, mittlere Farbabweichung 2,04/255.
Der Paketaufbau lehnt fehlende Quellen ab und ersetzt den Katalog erst nach vollständigem Aufbau atomar.
Native Galerieknöpfe (Download, Auswahl, Undo/Redo, Speichern und Entfernen) erfolgreich geprüft.
Alle 26 Skins vorn, seitlich, hinten und flach gesichtet; Einzelbefunde mit Paket-/Bild-Hashes und
Prüfbögen stehen in [`review.json`](scripts/figure-3d/skin-packs-v2/review.json).
PNG-Transparenz für alle vier nativen Modellwinkel automatisch geprüft. Die Galerie beginnt direkt
mit den Skin-Karten; „Original wiederherstellen“ bleibt rechts erreichbar.
Zwei lokale ZIP-Sammlungen sind unter `output/skin-packs-v2/TecMon-Klassiker-v2.zip` (15) und
`TecMon-Entdecker-v2.zip` (11 einschließlich Knochenkrone) vorbereitet. Release-Auslieferung und Installation separat prüfen.

- Die bisherigen 15 Themen werden anhand des neuen sechsseitigen Bemal-Bogens neu erstellt. Dazu kommen
  Tiefsee, Wüstenrelikt, Kobaltporzellan, Kupferwerk, Neonwelle, Reaktorkern, Smaragdkäfer, Gewitter, Nachtgold und Opaltraum.
  Auf weiteren Nutzerwunsch kommt **Knochenkrone** hinzu: aufgesprühte silberne Schädelmaske, Knochen-Schablonen,
  dunkle Krieger-Akzente und rote/lila Sprühfarbe auf der vorhandenen Modellhülle.
- Im vorhandenen Malstudio unter **Designs**: native Modellvorschau ansehen, **Download**, anschließend
  **Auswählen** und bei Bedarf weiter bemalen. Erst **Speichern** übernimmt den Entwurf für die Figur.
  **Entfernen** deinstalliert das jeweilige Paket. Eigene Pinselstriche, Augen, globale Effekte und andere
  Materialien bleiben erhalten; Verweise auf den entfernten Atlas werden aus der gespeicherten Gestaltung entfernt.
- Heruntergeladen werden ausschließlich feste 1024²-JPEG-Atlanten mit kataloggebundener SHA-256 und Größenprüfung.
  Die 26 neuen Kennungen werden angehängt; alte Bemalungen und die bisherigen Atlanten bleiben kompatibel.
  Neue Atlanten liegen außerhalb des Modell-/Updatepakets. Kleine native Vorschauen sind mit der Anwendung verfügbar.
- Die unveränderten Imagegen-Bögen und vollständigen Prompts stehen in `scripts/figure-3d/skin-packs-v2/`.
  Große PNG-Quellen liegen dort verlustfrei als kleine Archivteile; `restore_skin_sources.py` stellt die Originale
  mit SHA-256-Prüfung wieder her. Der Paketbau führt diesen Schritt automatisch aus und erhält vorhandene Originale.
  `build_skin_packs.py` überträgt sie per Tiefenpuffer auf die echten Modellteile. Eine Hintergrundmaske an der
  Silhouette verhindert dunkle Hintergrundreste an Ohrkanten; fehlende Randfarben stammen nur aus demselben Teil.
  Schwarze Gestaltung im Inneren bleibt erhalten. Visier, echte Leuchtflächen und Modellgitter bleiben geschützt.
- Erzeugen: `python scripts/figure-3d/build_skin_packs.py --cache-model`, anschließend
  `TecMon Companion.exe --figure-pack-preview <Prüfordner> <assets/figure-skins-v2>` und
  `python scripts/figure-3d/finalize_skin_packs.py`. Die Galerie-Vorschauen entstehen ausschließlich aus dem
  nativen Renderer, nicht aus den KI-Bögen. Front, Seite, Rückseite, flache Ansicht, Ohren und Transparenz prüfen.
  Prüfstand in `scripts/figure-3d/skin-packs-v2/review.json`; automatische Ergebnisse ersetzen keine Sichtprüfung.
- Downloadquelle nach Veröffentlichung: feste Dateien unter `assets/figure-skins-v2/` im Companion-Repository.
  Die Dateien stehen seit Merge #151 auf main; die Anwendung benötigt Companion 0.59.0.
  Die vorbereiteten ZIP-Sammlungen sind zum Weitergeben/Sichern; ein ZIP-Import ins Malstudio wird nicht behauptet.

## Neu in 0.58.1 · Designs passen auf das 3D-Modell (29.11.2026)

Stand: über [#149](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/149) gemergt (`d1dc645`), CI unter Windows und Ubuntu grün. Release-Auslieferung und Installation sind separat zu prüfen.

- **Ursache:** Die 15 Design-Atlanten aus 0.58.0 wurden 1:1 aus den Bildgenerator-Vorlagen gepackt. Ein 2D-Bildgenerator
  kennt die 3D-Nachbarschaft der UV-Inseln nicht: Inseln sind um einige Pixel verrutscht (bis etwa 90 px), kleine
  Teile fehlen (3–6 % der Fläche schwarz), zwischen den Inseln liegt Schwarz, und Muster enden an jeder Naht.
  Auf dem Modell gab das schwarze Ränder, falsche Farben auf falschen Teilen und abreißende Muster.
- **Lösung:** `scripts/figure-3d/fit_designs.py` backt jeden Atlas auf die echte UV-Abwicklung: Jeder Texel kennt
  3D-Position, Normale und Teil (gleiche Regeln wie `Classify()`). Aus dem KI-Bild kommen nur die Farben je Teil,
  das Muster läuft triplanar in 3D über die Nähte, Fugen und Kanten stammen aus der Originaltextur. Ränder werden
  12 px aufgefüllt. Die PNG-Vorlagen und `prompts.json` bleiben unverändert als Farbquelle und Herkunftsnachweis.
- **Vorlage zum Selbstgestalten:** `python scripts/figure-3d/uv_template.py <Ordner>` erzeugt aus dem Modellgitter
  eine Malvorlage (1024², Original mit Umrissen), eine beschriftete Übersicht (2048², Teil-ID und Name auf jedem
  Stück), eine Kennfarben-Karte und eine Legende mit Lage am Körper. Die Nummern sind die Teil-IDs des Malstudios.
- **Bemal-Bogen:** `python scripts/figure-3d/paint_sheet.py export <Ordner>` zeigt die Figur in sechs Ansichten
  (vorn, links, hinten, rechts, oben, unten) ohne Licht, jedes Teil am Stück und beschriftet. `paint_sheet.py import
  <bild> <atlas>` überträgt einen bemalten Bogen exakt auf die Textur (je Texel die Ansicht mit dem geradesten Blick,
  Verdecktes per Tiefenpuffer ausgeschlossen). Rundweg mit der Originaltextur: 94 % direkt gesehen, mittlere
  Abweichung 2/255. Eigene Bögen im Companion laden geht noch nicht.
- **Gesicht und Rahmen getrennt:** Gesperrt ist nur noch der Visier-Umriss aus dem Grundgesicht (`LearnVisor()`).
  Bisher sperrte das ganze Gesichts-Rechteck der Textur auch Teile von Stirnrahmen und Kinnschutz; die Grenze lief
  dort als gerade Linie quer durch den Rahmen.
- **Glanz ist kein Licht:** Goldgelbe Stellen im Leuchtbild (etwa vorn auf der Finne) sind eingebackene Reflexionen
  und zählen jetzt zur Fläche darunter, nicht mehr zu „16 Gesichtslicht“. Bekommt eine Fläche ein Design, Muster,
  Farbe oder Bemalung, verschwindet dieser alte Glanz; ohne Gestaltung sieht die Figur aus wie bisher.
- **Ring, Kamm und Ohren am Stück:** Der goldene Ring hinten um das Gehäuselicht ist jetzt durchgehend
  „19 Zierleisten hinten“ (vorher mittendrin „4 Kamm“ und ein dunkler Fleck als Rückenschale). Der Kamm zählt vorn
  bis zu seiner Unterkante als Kamm (vorher unten Stirnrahmen), und Ansatz sowie dunkle Innenfläche beider Ohren gehören zum Ohr.
  Eingeteilt wird dort nach Lage im Modell, damit abgenutztes oder dunkles Gold im richtigen Teil bleibt.
- **Kaiju:** Die Zähne sitzen jetzt rund um die Maulöffnung (Stirnrahmen und Kinnschutz), Spitzen zeigen in die Öffnung.
- Muster leicht weichgezeichnet und Leerfläche einfarbig, damit das Update unter 20 MB bleibt (Atlanten zusammen
  5,76 MB statt 5,63 MB). Geprüft im Renderer unter Linux (Mono/xvfb, vorn/Seite/hinten/UV); echtes Windows offen.

## Neu in 0.58.0 · Imagegen-UV-Designs und aufklappbare Teilgruppen (28.11.2026)

Stand: [#147](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/147) ist gemergt (`1ca9752`),
GitHub-Prüfungen unter Windows und Ubuntu einschließlich nativem Update-Test erfolgreich.
Release-Build, Update-Auslieferung und installierte Version sind separat zu prüfen.
Unter echtem Windows kompiliert; native Modell-/Malstudio- und Overlay-Selbsttests erfolgreich. `npm test`: 276 bestanden,
2 umgebungsbedingt übersprungen, keine Fehler. Release-Build und Installation sind separat zu prüfen.
Der isolierte native Update-Test erhält Nutzerdaten und bestehende Einstellungen; kompakte JPEG-Laufzeitkopien
der unveränderten PNG-Quellen halten das Update innerhalb des 20-MB-Limits älterer Companions.

- **Overlay-Taste frei wählen (29.11.):** unter Overlays → Fadenkreuz → Bildschirm, Position & Taste eine
  einzelne Taste oder Taste mit Strg/Alt/Umschalt/Windows auswählen. Strg+Alt bleibt ebenfalls möglich;
  vorhandene F9/F10/F11-Profile behalten diese Kombination. Windows-Tastenkonflikte werden angezeigt.
  Ein Druck pausiert, der nächste gibt die Anzeige frei; Abfragen des lokalen Dienstes setzen die Pause nicht zurück.
- **Optionale CS2-Sniper-Automatik:** zeigt das eingeschaltete Overlay nur bei eigener aktiver AWP, SSG 08,
  SCAR-20 oder G3SG1. Nur authentifizierte offizielle GSI, Abgleich mit der eigenen SteamID; kein Zuschauer,
  keine Gegnerdaten, keine Zoom-Erkennung. Waffenwechsel, Tod, Menü und ausbleibende Daten blenden aus.
  Auch ohne Rundentipps bleibt die eigene GSI-Konfiguration dafür erhalten. Automatik ist standardmäßig aus;
  sie umgeht weder die Overlay-Zustimmung noch eine Hotkey-Pause. Im Automatikmodus nur über CS2 im Vordergrund.
- **Vollbild-Grenze:** Figur, Sprechblasen und Fadenkreuz bleiben separate Windows-Fenster. Randloses Vollbild
  ist der unterstützte Weg; echtes exklusives Vollbild kann diese Fenster verdecken. Keine Hooks oder Injektion,
  keine Zusicherung für Anti-Cheat-/Turnierregeln. Ein echter Spiel-/Mehrmonitor-Test bleibt zusätzlich erforderlich.

![Die 15 neuen Designs plus Original im echten 3D-Renderer](docs/figure-designs-0.58.0.png)

- **Alle 15 Designs neu mit dem internen Imagegen:** eigene vollständige 1024²-UV-Atlanten anhand der
  flachen Originalvorlage. Die Inseln für Ohren, Rahmen, Platten und Ringe werden dadurch gezielt gestaltet.
  Die fertigen Designs verwenden diese Atlanten; die bisherigen 16 Muster bleiben zusätzlich zum freien Malen.
- **Kaiju bleibt ein Monster:** ausdrücklich gewählte erste Variante mit Zähnen, grünen Schuppen, Originalaugen
  und Metallohren. Die Gesichtsteile und Hülle sind matt, die Ohrpanzer metallisch. Keine zahnlose Ersatzvariante.
- **Erst Bereich wählen:** Gesicht, Ohren und Gehäuse sind als Buttons auswählbar; das separate Plus öffnet die
  Unterteile. Zum Beispiel Stirnrahmen/Kinnschutz, linkes/rechtes Ohr oder Rückenschale und Leuchtflächen.
  Ganze Gruppe wählen oder darin nur ein Teil bearbeiten. Der Zustand bleibt beim Wechsel des Malwegs erhalten.
- **Einzelne Materialien:** Oberflächen, Farbe, Muster und Pinsel beachten dieselben Teilgrenzen. Alte Sammelstile
  werden beim Laden auf die einzelnen Flächen verteilt, damit Rücksetzen oder Ändern eines Ohres die anderen
  Bereiche nicht mitändert. Die Augen behalten ihren eigenen Editor und ihre Ausdrücke.
- **Modell-Effekte für die ganze Figur:** eigener Reiter mit Helligkeit, Kontrast, Sättigung, Leuchtstärke und
  Materialauswahl: Original, Metall, Matt, Glanz, Chrom, Comic, Kunststoff und Keramik. Unter „Mehr Material
  und Licht“ zusätzlich Rauheit, Metallanteil und violettes Kantenlicht. „Original“ erhält die Materialien der
  einzelnen Teile. Effekte gehören zum Design, bleiben nach Neustart erhalten und unterstützen Rückgängig/
  Wiederholen. Zurücksetzen entfernt nur die globalen Effekte. Kein neuer Animationsprozess.
- **Flach und 3D:** die flache Ansicht zeigt das gewählte Design und dieselben Masken wie der 3D-Pinsel.
  Front, Seite, Rückseite und UV-Ansicht aller Designs im nativen Selbsttest geprüft; auch Gruppenisolation,
  ältere Ohrmaterialien, Design-Dateien und Speicher-Roundtrip geprüft.
- **Lokal und nachbearbeitbar:** Quellen und vollständige Prompts in `scripts/figure-3d/designs/`; Dateien und
  Kennungen sind fest vorgegeben. `figure-paint.json` bleibt Version 1, optionales Teilfeld `uv` ergänzt den
  Atlas. Alte Bemalungen laden weiter; neue Teil-IDs benötigen Companion 0.58. Kein Nachladen aus dem Netz.
  PNGs werden nach Bedarf decodiert, nicht pro Frame. Das Modellgitter bleibt unverändert.

Nach Änderungen an den UV-Bildern: `python scripts/figure-3d/pack_designs.py` (Pillow). Der Befehl prüft Größe,
Hashes und Modellgitter; ein kompletter Modell-Neubau mit `model.py` nimmt die Atlanten ebenfalls mit auf.
Ein Design wählen ist weiterhin nur ein Entwurf. Erst **Speichern** übernimmt es für die Companion-Figur.

## Neu in 0.57.0 · Malstudio: Teile, Muster, fertige Designs und Design-Dateien (28.11.2026)

Stand: [#144](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/144) ist gemergt (`47cbe9d`), Companion-Checks unter Windows und Ubuntu erfolgreich. Release-Build, Update-Auslieferung und Installation sind separat zu prüfen.
Nur unter Linux/Mono gebaut und mit dem Selbsttest (`--figure-paint-selftest`) geprüft, **nicht auf echtem Windows**.

- **Jedes Teil einzeln:** Die Hülle ist in Teile zerlegt: Gold, Platten (die schwarzen), Ohren, Kamm, Seitenringe,
  Leuchten, Fugen und Visierglas. Der Pinsel färbt mit gewähltem Teil nur dort, mit sauberer Kante; vorher blieben
  manche Flächen unbemalbar, weil nur „metallische“ Stellen zählten. Unter dem Mauszeiger steht, welches Teil dort liegt.
- **Gestaltung je Teil:** einfärben (Kanten und Glanz bleiben), Oberfläche (Original, Metall, Matt, Glanz, Chrom, Comic),
  16 Muster mit Größe und Leuchtstärke (Carbon, Waben, Cyber, Kaiju, Lava, Drache, Schatten, Anime, Sakura, Manga,
  Tarnung, Galaxie, Holo, Eis, Tiger, Gebürstet). Die Muster sind eigene, mit einem Bildgenerator erzeugte nahtlose
  Texturen im Modellpaket der Figur; kein Nachladen.
- **Pinsel:** Deckkraft, Pipette (I), Teil-Auswahl auch im flachen Malweg.
- **3D-Striche:** 11 Effekte (neu Pulsieren, Lauflicht, Feuer, Flackern, Verlauf, Schweben), dazu Stärke, Tempo,
  Form (gleich, spitz, Tropfen) und eine zweite Farbe. Strg+Klick überträgt die Einstellungen auf einen vorhandenen Strich.
- **Eigene Augen sitzen richtig:** Das Raster liegt jetzt auf dem Bereich der Original-Augen statt auf dem ganzen Visier
  und hat dessen Seitenverhältnis; vorher wirkten gemalte Augen verschoben. Neue Vorlagen: Anime, Cyber, Schlitz, Böse,
  Kristall, Flamme, Schatten.
- **Reiter „Designs“:** 15 fertige Designs mit passenden Augen (Cyberpunk, Kaiju, Schattenjäger, Anime, Sakura, Manga,
  Vulkan, Drache, Frost, Galaxie, Holo, Tiger mit Schnurrhaaren, Carbon Racer, Tarnung, Waben-Mech) plus „Original“.
  Ein Klick übernimmt sie als Entwurf; erst „Speichern“ gilt für die Figur.
- **Teilen:** „Als Datei speichern …“ schreibt eine `.tecmon-design`-Datei (JSON, höchstens 2 MB, nur Zahlen, Base64
  und feste Muster-Kennungen), „Design-Datei laden …“ prüft sie und zeigt sie als Entwurf. So lassen sich Designs
  weitergeben oder später auf tecmon.online anbieten.
- `figure-paint.json` bleibt Version 1 und wird nur ergänzt (`pp`, `parts`, Strichfelder `fs`, `sp`, `tp`, `c2`);
  ältere Bemalungen laden unverändert.
- Die fertigen Designs liegen zusätzlich als Dateien mit Vorschaubild im Website-Repo unter `public/companion/designs/`
  (noch nicht auf einer Seite verlinkt, werden noch überarbeitet).

## Neu in 0.56.0 · Malstudio neu, eigene Augen, 3D-Striche und Augen zur Maus (28.11.2026)

Stand: [#142](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/142) ist gemergt (`7e895f8`).
Die Funktionen sind nur unter Linux/Mono gebaut und mit dem Modell-Selbsttest geprüft, **nicht auf echtem Windows**.

Das **Malstudio** (TecMon → TecMon gestalten, Schnellmenü „Bemalen“) ist neu aufgebaut:

- **Zwei Reiter:** „Hülle bemalen“ und „Augen entwerfen“.
- **Drei Malwege für die Hülle:** „Auf dem Modell“ (3D, Drehen und Neigen per Regler oder rechter Maustaste),
  „Flach (Vorlage)“ (die ausgebreitete Hülle, hell = bemalbar) und **„3D-Striche“**: freie Linien, die als
  Röhren im Raum an TecMon hängen, etwa Schnurrhaare oder Antennen. Sie drehen sich mit der Figur und werden
  korrekt verdeckt. Radierer entfernt einen ganzen Strich.
  Striche haften an der Figur und können einen **Effekt** bekommen: Leuchten, Wackeln (schwingt wie Schnurrhaare),
  Regenbogen oder Funkeln. Der Effekt gilt für neue Striche, Strg+Klick ändert einen vorhandenen. Effekte laufen nur
  in der vollen 3D-Darstellung mit Animation, im Sparmodus und beim Spielen stehen sie still.
- **Eigene Augen:** 48×32-LED-Raster mit Spiegeln, Vorlagen (Rund, Herz, Stern, Pixel, Katze) und Live-Vorschau.
  Sie ersetzen das Grundgesicht, Seitenblicke, Fokus und Blinzeln (staucht die Augen). Gefühle wie Lachen,
  Reden oder Schlafen behalten ihr LED-Gesicht. „Original“ holt die normalen Augen zurück.
- **Farbwahl:** Farbfeld mit Farbtonleiste, Hex-Eingabe, TecMon-Palette und „Zuletzt benutzt“.
- Schärfere Vorschau (dreifache Auflösung), Pinselkreis, weiche Pinselkanten, „Ganz einfärben“,
  Rückgängig und Wiederholen je Strich (30 Schritte), Strg+Z/Strg+Y/Strg+S, E für Radierer, Mausrad für die Pinselgröße,
  mitwachsendes Fenster.
- **Behobene Fehler:** Neben der Pinselgröße stand „Drehen“. Rückgängig speicherte auch Klicks ohne Wirkung.
  Die Vorschau war nur 200×130 Pixel groß. Maximieren zerlegte das Layout. Nach einem Neustart der Figur
  konnte das Studio ungefragt aufgehen.

Alles bleibt lokal in `figure-paint.json`: Bemalung 256×256 RGBA wie bisher, optional `face` (48×32 RGBA) und
`strokes` (höchstens 64 Striche, 256 Punkte je Strich, 4.096 Punkte insgesamt, nur Zahlen im Bereich ±3, optional `fx` 0–4).
Ältere Companions lesen die Bemalung weiter und ignorieren die neuen Felder.

**Augen folgen der Maus:** Zusätzlich zur Kopfdrehung rutschen Augen und Mund im Visier zum Mauszeiger; der
goldene Rahmen bleibt stehen. Der Mausblick ist jetzt standardmäßig an. Bestehende Einstellungen bekommen
das einmal (`lookDefaults`), danach gilt, was man selbst schaltet. Es gelten weiter dieselben Grenzen:
Spiel, Flug, Sprechen, Schlaf und Aufnahme haben Vorrang, und es gibt keinen Maus-Hook.

**Energie-Snack:** Neue Interaktion „Snack“ (Schnellmenü, Figurmenü, Companion-Seite). Sie lädt 25 Energie auf,
auch wenn TecMon müde ist. Ab 90 Energie meldet TecMon „satt“. Sprüche gibt es für alle vier Persönlichkeiten.

Vergleich mit NekoGPT (Steam-Seite): Übernommen wurden nur Ideen wie Futter-System, Anpassen des Modells und
Linien am Modell, keine Inhalte oder Assets. KI-Chat, Stimme und Bildschirm-Sehen sind bewusst nicht eingebaut,
weil sie Cloud-Dienste oder ein Mitlesen des Bildschirms bräuchten. Dafür ist eine eigene Nutzerentscheidung nötig.

Keine neue Bridge-Capability; `/api/figure-paint` nimmt jetzt bis zu 700 KB an.

## Neu in 0.55.0 · Malstudio, Mausblick und Arbeitsstatus (28.11.2026)

Stand: [#140](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/140) ist gemergt (`3939084`), Companion-Checks erfolgreich. Begleitende Website [#219](https://github.com/KOALAaufPILLEN/tecmon/pull/219) ebenfalls gemergt (`853e0554`). Release-Build und Installation sind separat zu prüfen.

Unter **TecMon → TecMon gestalten** öffnet „TecMon bemalen“ ein eigenes Windows-Malstudio:
Modell drehen, auf die sichtbare Metallhülle malen, Farbe/Pinselgröße wählen, radieren,
bis zu 20 Schritte rückgängig machen und zurücksetzen. Erst **Speichern** übernimmt
den Entwurf. Die lokale UV-Bemalung in `figure-paint.json` bleibt nach Neustarts und
Updates erhalten; Visier und Gesicht bleiben frei. Auch die sparsame Darstellung
zeigt sie mit begrenzt zwischengespeicherten Modellansichten. Keine Cloud-Übertragung.
Das Schnellmenü bietet unter TecMon zusätzlich „Bemalen“.

**Mausblick** ist separat schaltbar und standardmäßig aus: sanft begrenzte Drehung
und Neigung am Desktop. Spiel, Flugrichtung, Sprechen, Schlaf und Aufnahme haben
Vorrang; „Bewegt sich“ aus stoppt auch den Mausblick. Kein Maus-Hook, keine Eingaben
an Spiele und keine Bildschirmaufnahme dafür.

Eine feste untere **Statusleiste** bleibt auf allen Menüseiten sichtbar: offene Stats,
Steam-Abfrage, Browser-Auswertung, Demo-Download, Auto-Highlights, Video-Aufnahme,
Video-/Clip-Branding und Werkzeugwartung. Messbarer Parserfortschritt erscheint als
Prozentbalken, andere Schritte als unbestimmter Balken. Fehler und ausbleibende
Browser-Rückmeldungen bleiben sichtbar. „Match gefunden“ startet selbst keine Analyse;
die autorisierte Auswertung läuft weiterhin im offenen TecMon-Browser.

**Neue Bridge-Capability:** `stats-progress-v1`, mit installiertem CS2-Paket:
`POST /bridge/matches/progress` nimmt nur Laufkennung, feste Phase, Zähler und optional
Prozent an (1 KB Limit, Origin + Bridge-Token). Keine Demo, Pfade oder Zugangsdaten.
Nach 30 Sekunden ohne Heartbeat wird ein laufender Browser-Auftrag als pausiert
markiert; flüchtige Statusmeldungen verfallen nach 30 Minuten. „Speichern“ bedeutet
lokal speichern/Upload vormerken, keine behauptete Serverbestätigung. Ältere Webseiten
und Companions funktionieren ohne diese optionale Capability weiter.

Prüfung: Companion-Tests, nativer C#-Build und isolierter Modelltest für Bemalung,
Drehung, Gesicht, Reset und begrenzten Mausblick; Footer und Schalter im Browser.
Echte Steam-Auswertung, fertiges Highlight-Video und installierter Release noch
nicht Ende zu Ende geprüft. Zugehörige Website-Änderung ist separat erforderlich.

## Neu in 0.54.1 · Spielinternes CS2-Fadenkreuz an der richtigen Stelle (28.11.2026)

Stand: [#139](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/139) ist gemergt
(`1d98fa9`); alle Windows-/Linux-Checks grün. Release-Build für 0.54.1 läuft
separat; lokale Installation noch nicht bestätigt.

**Herstellerprüfung:** Das native Einstellungsfenster bleibt beim Prüfen/Installieren
externer Werkzeuge offen. `updates.toolsBusy` unterscheidet die Wartung von einer
Aufnahme; die gemeinsame Auftragssperre bleibt aktiv. Tray und Status nennen die
Werkzeugprüfung korrekt. Nativer Windows-Test bestätigt offenes Popup während
und nach der Prüfung sowie Ausblenden beim folgenden Aufnahmebeginn.

Aufklappbare Bereiche haben geometrisch zentrierte Plus-/Minus-Punkte im TecMon-Stil,
Hover und Tastaturfokus. „Für Fortgeschrittene“ erscheint nur, wenn im
gewählten Spiel tatsächlich eine sichtbare Karte darunter vorhanden ist.

Unter **Spiele → Counter-Strike 2 → CS2-Fadenkreuz** stehen Vorschau und die
Regler für Länge, Abstand, Dicke, Farbe, Punkt, T-Form und Umriss direkt oben.
Feinabstimmung und CFG-/Code-Import sind darunter eingeklappt. CFG-Datei laden
oder Befehle einfügen; nur unterstützte klassische Fadenkreuzwerte übernehmen,
andere Befehle ignorieren und nicht ausführbare Werte melden. Maximal 64 KB,
Rundungen auf Editor-Schrittweiten sichtbar. Neue CS2-Codeformate weiter nicht unterstützt.

CS2-Entwurf und gespeichertes CS2-Profil sind vom Windows-Overlay getrennt;
beim ersten Laden bisherige klassische Werte als Ausgangspunkt verwenden.
CFG herunterladen, Befehle kopieren oder bewusst als `tecmon_crosshair.cfg`
in den gefundenen CS2-Ordner schreiben; im Spiel selbst mit `exec tecmon_crosshair`
laden. Keine fremde CFG überschreiben und keine Spiel-Eingaben. Unter Overlays
führt bei CS2 ein direkter Link zum CS2-Bereich. Keine neue Bridge-Capability.

Validierung: 261 Node-Tests erfolgreich, zwei bestehende Symlink-Tests übersprungen;
Versionen konsistent. Im Browser echten CFG-Dateiimport und CS2-Regler geprüft;
API-Test schreibt die eigene CFG und bestätigt die Trennung zum Overlay-Profil.
Ein echter CS2-Durchlauf und vollständiger Installer-Test stehen noch aus.

![CS2-Regler zuerst](docs/screenshots/cs2-crosshair-config-0.54.1.png)

## Neu in 0.54.0 · Fadenkreuz-Studio und eigenes Menü-Popup (28. November 2026)

Stand: [#138](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/138) ist gemergt
(`a91a568`); alle Windows-/Linux-Checks erfolgreich. Automatischer Release-Build
für 0.54.0 separat; lokale Installation noch nicht bestätigt. Keine neue
Bridge-Capability, bestehende Capability-Tabelle unverändert.

- **Spiele zuerst:** Spiel wählen, dann höchstens fünf sichtbare Vorlagen. 22 statische
  Vorlagen für CS2, Valorant, Apex, Fortnite, Deadlock, Gears of War und Wardogs.
  Die übrigen sechs Plattform-Spiele bleiben mit einem Hinweis ohne Vorlage auswählbar.
  Spielauswahl filtert nur die Liste; Vorlage bewusst übernehmen und speichern.
- **Fadenkreuz-Studio:** „Selbst anpassen“ mit allen bisherigen Optionen und „Eigenes Design“
  für PNG-Import oder selbst gezeichnete Pixel. Stift, Radierer, Pipette, Farbe,
  Pixel-Deckkraft, Spiegelung in beiden Achsen, Rückgängig/Wiederholen, mittiges
  Anpassen des Rasters und PNG-Export. Vorschau, Gesamtdurchsichtigkeit, Größe,
  Drehung und Bildschirmversatz; eigene Bilder sind ausschließlich für das Overlay.
- **Lokal gespeichert:** PNGs bis 2 MB/512 × 512 werden im Browser auf höchstens
  64 × 64 Pixel vorbereitet. Der Companion speichert nur geprüfte RGBA-Pixel im
  Profil; native Anzeige ohne PNG-Decoder oder Dateipfade. Transparenz bleibt erhalten.
  Klassische Form und eigenes Design bleiben beim Umschalten verfügbar.
- **Menü als Popup:** eigenes verschiebbares Fenster ohne Sprechblasen-Spitze,
  unabhängig von der Figur. Maus und Tray bleiben; unter „Einstellungen → Menü &
  Sprechblasen“ lässt sich eine einzelne Taste oder Zusatztaste + Taste auswählen.
  Windows registriert nur diese Kombination, ohne Tastatur-Hook. Belegte oder
  reservierte Kombinationen werden sichtbar gemeldet. Erneut drücken, Esc oder × schließt.
- **TecMons eigene Sprechblase** bleibt neben der Figur. Wählbar: nur Figur,
  nur CS2-Bildschirm oder Figur plus Kopie auf dem anderen CS2-Bildschirm.
  Keine Kopie auf demselben Monitor. Sprüche/Tipps behalten ihre bisherige Dauer;
  der übersetzte Spielerchat behält seine eigenen Einstellungen.

Prüfung: 255 Node-Tests erfolgreich, zwei bestehende Symlink-Tests übersprungen;
Windows-C#-5-Build und eigene native Tests für Pixel/Alpha, Hotkey-Konflikte,
Popup, Sprechblasen und Fokuswechsel. Im Browser PNG importiert, gezeichnet,
gespeichert und exportiert; Export-RGBA identisch zum Import. Kein laufendes CS2
oder echter Zwei-Monitor-Spieldurchlauf getestet. Keine neue Bridge-Capability.
[Details und Bedienung](docs/companion-studio-0.54.md).

## Neu in 0.53.1 · Chat als ganze Nachricht übersetzen (27. November 2026)

Stand: [#137](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/137) ist gemergt
(`cb54cd5`); Windows- und Linux-Checks erfolgreich. Release-Veröffentlichung läuft
separat; lokale Installation noch nicht bestätigt. Keine neue Bridge-Capability,
die Capability-Tabelle bleibt unverändert.

- Gedehnte Wörter wie `heeeelp`, `pleeease`, `merhabaaaa` oder `даааавай` werden
  vor Spracherkennung und Übersetzung vorsichtig aufbereitet. Echte Doppelbuchstaben,
  mehrdeutige Wörter, Handles und Links bleiben dabei erhalten. Der Originalchat bleibt sichtbar.
- Das Modell erhält die **gesamte Chatnachricht** einschließlich ihrer Sätze in einem Aufruf.
  Bekannte englische Gaming-Wendungen werden davor im Satz verständlicher formuliert:
  `Don't push alone, wait for the team.` ergibt im echten Test
  „Nicht allein angreifen, auf das Team warten.“; `I was flashed` wird als Blendung verstanden.
  Dieselbe Vorbereitung gilt für eigene übersetzte Antworten.
- Bloß korrigierte Schreibweise gilt nicht als erfolgreiche Übersetzung. Smileys bleiben erhalten.
  Alles läuft weiter lokal mit denselben geprüften Modellen, ohne zusätzliche Downloads oder Cloud-Dienst.

247 Tests bestanden (darunter 22 Übersetzer-Tests), zwei bestehende Symlink-Tests
übersprungen; Versionsprüfung erfolgreich. Echte lokale Modelltests mit synthetischen Nachrichten;
Beispiele und verbleibende Qualitätsgrenzen stehen im
[Prüfbericht](docs/chat-translation-check-2026-11-27.md). Die Wendungen sind eine begrenzte
Hilfe für das vorhandene Modell, kein universelles Sprachverständnis.

## Neu in 0.53.0 · Ein Menü überall (27. November 2026)

Alle Menüs folgen jetzt einem Aufbau ([Konzept mit Vorher/Nachher](docs/companion-menu-konzept-0.53.html)):

- **Sechs Bereiche, feste Reihenfolge:** Start, Spiele, Videos, Overlays, TecMon, Einstellungen.
  Das gilt im Rechtsklick-Menü, am Tray-Symbol, im Linksklick-Fenster (klein und groß) und neu
  auch auf der Companion-Seite im Browser.
- **Neues Schnellmenü:** Rechtsklick auf Figur oder Tray zeigt je Bereich eine Zeile mit einer
  Direktaktion (CS2-Rundentipps, Clip-Puffer, Witz/Trick/Anstupsen, Bewegung). Ein Klick auf den
  Bereichsnamen öffnet ihn im Fenster. Die lange Windows-Liste „Alle Optionen“ entfällt.
- **Einfach/Erweitert sortiert nicht mehr um:** Zusätzliche Karten stehen unter „Für Fortgeschrittene“
  am Ende des Bereichs. Clip-Puffer, Fadenkreuz und Quiz sind jetzt auch in „Einfach“ sichtbar.
- **Feste Kartennamen** mit Zustand rechts („an“, „aus“, „Level 4“) statt wechselnder Überschriften.
- **Eckige Schalter** im TecMon-Stil statt runder Pillen, Status als Raute.
- **Fix Sprechblase:** Witze und Tipps werden nicht mehr vom Menü verdeckt. Findet die Blase keinen
  freien Platz, liegt sie über dem Menü (ohne Fokuswechsel) und verschwindet per Klick.
- Behoben nebenbei: „Highlights“ im Schnellmenü führte zu den Spiel-Paketen; das alte Menü zeigte
  Dota 2 als „geplant“.

Prüfung: 245 Node-Tests, C#-5-Build mit `mcs`, nativer Bewegungs-Selbsttest (inkl. Schnellmenü-Höhe)
unter Linux/Xvfb, Schnellmenü als Bild gerendert, Companion-Seite und Fenster im Browser geprüft.
Auf einem Windows-PC mit installiertem Update noch nicht geprüft. Keine neue Bridge-Capability.

## Gemergt in 0.52.0 · Das echte Companion-Cockpit

Der bisherige Entwurf ist jetzt im Linksklick-Fenster umgesetzt: TecMon;
Spiele & Tipps; Aufnahmen; Demos & Stats; Overlays & Chat; Clips & Galerie; System.
Spieleinstellungen und Paketverwaltung nach CS2, Dota 2, Wardogs; weitere Pakete
bleiben erreichbar. Dunkle/lila Auswahl mit Goldkontur aus dem Figurenmenü.
Vorhandene Karten, Eingaben und Bestätigungen bleiben unverändert verbunden;
Unterpunkte starten geschlossen, direkte Sprünge öffnen den passenden Bereich.
↔ im Fensterkopf wechselt zwischen kompakter Ansicht und großem Cockpit, begrenzt
auf den Monitor. [#134](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/134)
ist gemergt (`1f5fbd0`); Windows-/Linux-Checks und 241 Node-Tests erfolgreich.
Der automatische Release läuft separat; fertige Veröffentlichung und lokale
Installation sind hier noch nicht bestätigt.

**Bewegungskorrektur 0.51.1:** [#133](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/133)
ist gemergt (`941913c`), Windows-/Linux-Checks erfolgreich; Release und lokale
Installation separat prüfen.

## Gemergt in 0.51.1 · Ruhiger Flug und zuverlässiges Loslassen

- Blickrichtung folgt der tatsächlichen Flugrichtung, auch bei langsamem Flug;
  keine wechselnde Richtung durch gerundete 0-/1-Pixel-Schritte.
- Ruhigere Schwebeanimation, keine Neigung aus Pixelsprüngen oder beim Andocken.
  Drehung nähert sich ohne Federüberschwingen dem Ziel.
- Mausfang endet auch bei verlorenem Capture oder außerhalb losgelassener Taste.
  Nach dem Verschieben 1,25 Sekunden freie Andockphase trotz Maus über der Figur.
- Änderungen und native Regressionstests in #133 gemergt; lokale Installation nicht nachgewiesen.

**Merge-Stand, 26. November 2026:** Companion 0.51.0 ist mit
[#132](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/132) gemergt
(`4916a5d`), Windows- und Linux-Checks erfolgreich. Der Release-Workflow läuft
separat; ein fertiges Update oder die Installation auf dem Nutzer-PC ist damit
noch nicht nachgewiesen. Prognose-Webseite
[#211](https://github.com/KOALAaufPILLEN/tecmon/pull/211) ist gemergt und produktiv.

## Neu in 0.51.0 · Metallfigur, Bewegungsmodi und sichtbare Sprechblasen

- Stillstand, Chillig und Hyperaktiv ersetzen „Umherfliegen“. Randflug hält die
  Spielmitte frei, automatische Drehungen/Schwenks/Nicken nur in ruhigen Situationen.
- Metallmaterial mit klareren Reflexen im vorhandenen 3D-Renderer und in allen
  96 vorgerenderten sparsamen Ansichten; LEDs und Originalfigur bleiben erhalten.
- Beim erkannten Spielstart optional vorübergehend sparsam (20 Animationstakte/s),
  kurze Verwandlung mit Drehung/Funken und zweiteiligem Spruch im sicheren Moment.
  Gewählte Darstellung bleibt gespeichert und kehrt nach Spielende zurück.
- Sprechblasen weichen Einstellungen/Schnellmenü aus; Kategorien und Unterkarten
  starten zugeklappt. Häufige Figurenaktionen direkt im kürzeren Schnellmenü; alle
  bisherigen Funktionen weiterhin über vollständiges Menü/Fenster erreichbar.
- Interaktiver Menüentwurf mit zwei Anordnungen, sieben Bereichen und abgeglichenem
  Funktionsinventar. Der große Menüumbau ist ein Entwurf, keine installierte Oberfläche.
  „Spiele & Tipps“ ist nach CS2, Dota 2 und Wardogs sortiert, mit Paketverwaltung
  beim jeweiligen Spiel. Kompaktes Menü neben der Figur, großes Cockpit als Erweiterung.
  Ausgewählte Menüpunkte übernehmen die dunklen/lila TecMon-Menüknöpfe mit Goldkontur;
  geöffnete Unterpunkte bekommen einen passenden lila/goldenen Kopf.

Details, Grenzen und Tests: [Figur und Menü](docs/companion-motion-and-menu.md).


**Merge-Stand, 25. November 2026:** [#129](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/129)
ist gemergt (Code `2323691`, Merge `718783a`): Companion 0.50.2 mit automatischen
Hersteller-Updates für vorhandene HLAE-/FFmpeg-Werkzeuge. Die Einrichtung aus 0.50.0
und „Jetzt auswerten“ aus 0.50.1 bleiben erhalten. 236 Node-Tests bestanden, zwei
übersprungen, Windows- und Linux-CI grün. Der Installer-Release-Build läuft separat;
Veröffentlichung und Installation sind damit noch nicht bestätigt. Keine neue Bridge-Capability.
Website [#199](https://github.com/KOALAaufPILLEN/tecmon/pull/199) (aktuelle Major-Prognose)
und [#201](https://github.com/KOALAaufPILLEN/tecmon/pull/201) (sichtbarer Importstart) sind gemergt.
Arcade #31 bleibt ausdrücklich ausgeschlossen. Vollständige CS2-Aufnahme mit dem neuen Updater noch nicht geprüft.

## Neu in 0.50.2 · Automatische Updates externer Werkzeuge

Integration mit Einrichtung 0.50.0: Die Auswahl „Nur Stats und Tipps“ bleibt erhalten.
Fehlende Video-Werkzeuge werden nicht automatisch nachinstalliert. Erst nach der
gewählten Nachinstallation werden sie in Hersteller-Updates einbezogen. Während
der Nachinstallation starten weder Aufnahmen noch parallele Werkzeug-Updates.
Version 0.50.2 enthält beide Funktionen; Veröffentlichung und Installation separat prüfen.

Unter **Updates & Info → Externe Komponenten** sind Versionen, offene Updates,
Fehler und der letzte Prüflauf sichtbar. HLAE und FFmpeg werden 30 Sekunden nach
dem Start, alle sechs Stunden und vor einer Aufnahme/Kamera-Sitzung beim Hersteller
geprüft. Standardmäßig an, abschaltbar; ein Knopf prüft und aktualisiert sofort.
Fehlgeschlagene oder zurückgestellte Updates werden nach fünf Minuten erneut geprüft.
Downloads sind auf 30 Mbit/s begrenzt.

Nur stabile Original-Releases aus den beiden festgelegten Repositories, mit exaktem
Dateinamen, Größenlimit und GitHub-Asset-SHA-256. FFmpeg wird vor dem Austausch mit
Video-/Audio-Encodern getestet. Solange CS2/HLAE/FFmpeg, der Clip-Puffer oder eine
Verarbeitung laufen, wird nur geprüft. Die Installation wartet. Alte Tools bleiben
bei Fehlern erhalten; unterbrochene Ordnerwechsel werden beim nächsten inaktiven Lauf
wiederhergestellt. Der Companion beendet dafür kein Spiel.

Node.js, Aufnahme-Plugin, Rewriter, Übersetzer und dessen kompatible Sprachmodelle
bleiben an das automatische Companion-Release gebunden. Fehlende Modelle/Downloader
werden weiterhin bei Bedarf mit festen Prüfsummen geladen. Visual C++ wird durch
Windows beziehungsweise das Setup verwaltet, Steam/CS2 und das Browser-Add-on durch
ihre eigenen Updatewege. Die Übersicht nennt diese Grenzen ausdrücklich. Keine
neue Bridge-Capability.

Geprüft: 228 Node-Tests bestanden, zwei Integrationstests übersprungen. Echte
Herstellerabfrage sowie isolierter Download, SHA-256, Installation und Encoder-Test
von FFmpeg 9.1 auf F: erfolgreich. Browser-Übersicht, Schalter mit Neuladen und manuelle Hintergrundprüfung geprüft.
Keine vollständige CS2-Aufnahme mit diesem Updater geprüft. Der Release-Publisher wiederholt vorübergehende Fehler begrenzt;
der erste Veröffentlichungsversuch von 0.49.2 scheiterte nach erfolgreichem Build
beim GitHub-Release-Anlegen mit HTTP 500. Merge und Veröffentlichung getrennt prüfen.


## Neu in 0.50.1 · „Jetzt auswerten“ für offene Matches

Die Companion-Seite und das Figurmenü (Games → CS2) nannten offene Matches, boten aber keinen Weg
dorthin. Neu ist der Knopf **„Jetzt auswerten“** (`POST /api/backlog/open`, nur lokale Oberfläche):
Er öffnet wie „Ja“ auf die Frage „Stats hochladen?“ tecmon.online mit `?companion-stats=1`, wo der
Browser bis zu 10 offene Matches lädt, auswertet und nur die Zahlen hochlädt. Die Demos bleiben nur im
Arbeitsspeicher des Browsers und werden nirgends gespeichert, also auch nicht nachträglich gelöscht.
Keine neue Bridge-Capability; passt zur Website-Änderung, die Fortschritt und Ergebnis direkt in
„Noch nicht ausgewertet“ zeigt. Stand 25.11.2026: mit #127 gemergt, mit echtem Windows-Companion noch nicht geprüft.
## Neu in 0.50.0 · Einfacher für Einsteiger (Nutzerwunsch 25.11.2026, PR offen)

- **Setup mit Fragen statt Pfad-Formular.** Der Installer fragt Schritt für Schritt:
  1. Welche Spiele (CS2, Dota 2, Wardogs)?
  2. Nur mit CS2: **Videos und Stats (mit Demo-Manager)** oder **Nur Stats und Tipps (reine Auswertung)**.
     „Nur Stats und Tipps“ lädt kein HLAE und kein FFmpeg (FFmpeg nur, wenn Wardogs gewählt ist, weil das Scoreboard-Foto es braucht).
  3. Ansicht **Einfach** (empfohlen) oder **Erweitert**.
  4. Zusammenfassung, Lizenzen; Speicherorte nur nach „Speicherorte ändern …“.
  Die Antworten gehen als `games`, `videoTools` und `ui` an `install-backend.mjs`. Spiel-Pakete setzt das Setup nur bei der
  ersten Einrichtung; ältere Setups ohne diese Felder verhalten sich wie bisher (alles laden, Ansicht unverändert).
- **Einstellungen-Karte** (`#figur`, im Fenster unter „Einstellungen“): Ansicht Einfach/Erweitert, Rundgang starten,
  Video-Aufnahme nachinstallieren und die Figur-Schalter. „Einstellungen öffnen“ im Figurmenü führte vorher ins Leere.
- **Ansicht „Einfach“:** nur das Nötigste mit kurzen Erklärungen. Ausgeblendet sind Skin-Tausch, Configs, Clip-Puffer,
  Fadenkreuz-Overlay, Quiz, Tipp-Optionen und der Bereich „Erweitert“; das Schnellmenü (Rechtsklick) zeigt weniger Kacheln
  und Schalter, „Alle Optionen …“ bleibt. Umschalten in den Einstellungen oder im Schnellmenü unter „Ansicht“.
  Gespeichert als `ui` in `desktop.json`; ältere Installationen ohne Feld bleiben bei „Erweitert“.
- **Rundgang beim ersten Start:** Nach dem Setup öffnet die Figur das Fenster, TecMon erklärt in einer Sprechblase über
  dunklem Overlay Schritt für Schritt Verbindung, Aufnahme, Highlights, Rundentipps, Chat-Übersetzer, Videos und
  Einstellungen (nur vorhandene Karten). Beenden mit Esc oder „Beenden“; erneut über „Rundgang starten“ oder das Figurmenü.
  Gespeichert als `tutorial` in `desktop.json` (Stand `TUTORIAL_VERSION` = 1).
- **Video-Aufnahme nachinstallieren:** `POST /api/video-tools/install` lädt HLAE und FFmpeg wie das Setup aus dem Manifest
  (SHA256 geprüft), Status in `/api/state` unter `videoTools`. Fehlen die Tools, meldet eine Aufnahme das mit Hinweis
  auf die Einstellungen. Keine neue Bridge-Capability; die Webseite braucht keine Änderung.

Geprüft: 225 Node-Tests, C#-5-Build mit `mcs`, Setup-Seiten als Vorschau (`--setup-preview <Ordner>`) und die
Companion-Seite (Fenster und Browser) mit Playwright. Auf einem echten Windows-PC (Installation, WebView2-Fenster,
Schnellmenü) noch nicht geprüft.

## Neu in 0.49.2 · HLAE für CS2 1.42.0.1

HLAE 2.193.2 mit AfxHookSource2 0.42.2 behebt die veraltete Aufnahme-Komponente
bei CS2 1.42.0.1 (Fehler `addresses.cpp:177`). Das geprüfte Publisher-Archiv
ist mit fester SHA-256 im Manifest hinterlegt. Bestehende Installationen ziehen
die Version vor dem nächsten HLAE-Start nach. CS2 vorher selbst schließen.
Keine neue Bridge-Capability; die Webseite benötigt keine Codeänderung.

Quelle: [advancedfx v2.193.2](https://github.com/advancedfx/advancedfx/releases/tag/v2.193.2).
Geprüft: 217 Node-Tests erfolgreich, zwei Integrationstests übersprungen. Auf dem
Windows-PC wurde HLAE bei geschlossenem CS2 aktualisiert und anhand der
Publisher-Prüfsumme sowie der installierten Dateien geprüft; alte Version gesichert.
Ein vollständiger Aufnahmedurchlauf mit dieser Version ist noch nicht geprüft.

## 0.49.1 · Fadenkreuz-Optionen (gemergt mit [#123](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/123), 24. November 2026)

T-Form ist direkt in der Formauswahl verfügbar. Das T-Häkchen schaltet auch einen
zuvor gewählten Kreis auf T um; Formauswahl und Häkchen bleiben synchron. Bei einer
Punktvorlage stellt die Wahl von Kreuz/T eine sichtbare Armlänge wieder her. Nur
passende Regler sind aktiv: Länge/Abstand beim Kreuz, Radius beim Kreis, Punktgröße
mit eingeschaltetem Punkt, Umrissdicke mit Umriss. Umrissdicke 0 zeichnet auch nativ
keinen Rand mehr. Änderungen wie bisher speichern; Overlay bleibt standardmäßig aus.

Geprüft: 217 Node-Tests erfolgreich, zwei Integrationstests übersprungen; vier neue
Tests der echten Browser-Handler. Browser: Kreis → T, Speichern und Neuladen;
echter WinForms-Test: T-Arme, Null-Umriss, Fokus, Durchklicken, Filter und Hotkeys.
Gemergt und als [v0.49.1](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.49.1)
veröffentlicht: Release-Bau erfolgreich, Setup- und Update-EXE am 24.11.2026 vorhanden.
Bestehende Installationen müssen das Update installieren; die lokale Browser-Testseite
allein aktualisiert keinen installierten Launcher.

Das lokale Windows-Programm zu [TecMon](https://tecmon.online). Der Companion läuft auf deinem PC, macht aus deinen CS2-Demos fertige Highlight-Videos in echter Spielgrafik und begleitet dich als kleine TecMon-Figur auf dem Desktop: mit Rundentipps, Clip-Puffer, Fadenkreuz, Configs und Minispielen.

Alles Schwere passiert lokal: Demo laden, in CS2 aufnehmen, Branding, MP4. Die Webseite steuert nur und lädt das fertige Video auf Wunsch hoch.

**Download:** [tecmon.online/companion](https://tecmon.online/companion) · [neuestes GitHub-Release](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest)

**Stand dieser Übersicht:** 30. November 2026: Companion 0.61.0 aus [#153](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/153) ist gemergt (`22de3bf`), Windows-/Ubuntu-Prüfungen grün: Startfix beim Öffnen des Malstudios, acht Modell-Effektmischungen, Zufallsmix, sechs Strich-Vorlagen, größere Pinsel, Vorschau-Pause und passende Muster in 2D/UV/3D. Keine neue Bridge-Capability; Release-Auslieferung und Installation separat prüfen. Bisheriger Website-Stand vom 28. November 2026: Website [#227](https://github.com/KOALAaufPILLEN/tecmon/pull/227) ist gemergt (Merge `7e5fa5a`): TecMon-Badges an Stats-Profilen (Admin, Staff, Verified, Alpha/Beta Tester, Banned), vergeben nur vom Betreiber über die per Steam verknüpfte ID; keine Companion-Änderung, keine neue Capability. Davor: Companion 0.55.0 aus [#140](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/140) und Website [#219](https://github.com/KOALAaufPILLEN/tecmon/pull/219) sind gemergt. Neue optionale Capability `stats-progress-v1`; alle bisherigen Capabilities bleiben erhalten. Malstudio und Mausblick betreffen nur die lokale Windows-Figur. Veröffentlichung und Installation getrennt prüfen.

**Bisheriger Verlauf, 25. November 2026:** Version 0.50.1 ist mit [#127](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/127) gemergt: Knopf „Jetzt auswerten“ für offene Matches, passend zu Website [#200](https://github.com/KOALAaufPILLEN/tecmon/pull/200) (gemergt); keine neue Capability, Release-Build startet mit dem Merge. Davor: Version 0.50.0 ist mit [#128](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/128) gemergt (Code `e6df87f`, Merge `64fed27`): Setup-Fragen im Installer, Ansicht Einfach/Erweitert, Rundgang, Video-Aufnahme nachinstallierbar. Keine neue Bridge-Capability, keine Website-Änderung; Release-Build startet mit dem Merge, Veröffentlichung unter Releases prüfen. Echte Installation unter Windows noch nicht geprüft. Davor: Version 0.49.2 ist mit [#126](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/126) gemergt: HLAE 2.193.2 für CS2 1.42.0.1, keine neue Capability. Veröffentlichung nach Merge separat prüfen. Davor: 23. November 2026: Version 0.49.0 ist mit [#121](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/121) gemergt (Code `b657a77`, Merge `f777692`): universelles Fadenkreuz-Overlay, siehe unten. Windows- und Ubuntu-Checks grün; Veröffentlichung wird separat durch den Release-Workflow geprüft. Davor: 0.48.6 mit [#118](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/118): Übersetzer-Worker startet bei neuen Sprachen neu, höchstens vier Modelle im Speicher, Zeitlimit und Neustart nach Speicherfehlern. Davor: Version 0.48.5 ist mit [#117](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/117) gemergt (Merge `2e15d53`, 23.11.2026): In CS2 alles standardmäßig an außer Fadenkreuz-Overlay, Tipps auf dem CS2-Bildschirm; mit laufendem CS2 noch nicht geprüft. Davor: Version 0.48.4 ist mit [#115](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/115) gemergt (Merge `fb16f7f4`, 23.11.2026, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): Chat-Übersetzer behält Smileys, unverändert zurückgegebene Texte (Dialekt) gelten nicht als übersetzt; mit der Engine auf einem Windows-PC geprüft, keine neue Capability. Davor: Version 0.48.3 ist mit [#113](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/113) gemergt (Merge `e050dc2b`, 23.11.2026, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): HLAE 2.193.1 für CS2 1.42 behebt „AfxHookSource2: Problem in …ViewModel.cpp:75“ beim Aufnehmen und „Kamera im Spiel setzen“, bestehende Installationen ziehen HLAE vor dem nächsten CS2-Start mit HLAE nach; mit echtem CS2 unter Windows noch nicht geprüft. Davor: Version 0.48.2 ist mit [#112](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/112) gemergt (Merge `d6140fdd`, 23.11.2026, Release-Build startet automatisch): Die Einrichtung bricht nicht mehr ab, wenn Windows die Ausführung von PowerShell-Skripts sperrt (Entpacken und Wardogs-Texterkennung per `-EncodedCommand` statt `.ps1`-Datei); auf einem PC mit gesperrter Skriptausführung noch nicht geprüft. Beide ohne neue Capability und ohne Website-Änderung. Davor: Version 0.48.1 ist mit [#110](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/110) gemergt (Merge `56ed0e0c`, 23.11.2026, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): Chat-Übersetzer erkennt Englisch von türkischer Tastatur und türkischen Chat-Slang, schreibt Satzanfänge vor dem Übersetzen groß (keine doppelten Ausgaben mehr); mit der echten Engine auf einem Windows-PC geprüft, im laufenden Match noch nicht. Keine neue Capability. Davor: Version 0.48.0 ist mit [#108](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/108) gemergt (Merge `64e11a62`, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): offene Matches erkennen und beim Schließen von CS2 „Stats hochladen?“ fragen, Capability `recent-matches-v1`, passend zu Website [#178](https://github.com/KOALAaufPILLEN/tecmon/pull/178) (gemergt). Mit echtem Steam-Konto unter Windows noch nicht geprüft. Davor gemergt: 0.47.0 (Chat-Übersetzer mit 56 Sprachen, Modelle werden beim ersten Auftauchen einer Sprache geladen und behalten; 0.46.9: Russisch mit Umschrift in Klammern wird erkannt, kyrillische Zeichen an Lesegrenzen bleiben heil; 0.46.8: Chat-Overlay und Chat-Fenster einstellbar; 0.46.7: Chat-Übersetzung hing unter Windows, behoben; 0.46.6: Chat-Übersetzungen auf Wunsch in TecMons Sprechblase oder einem frei verschiebbaren Chat-Fenster, eine Zeile je Nachricht; 0.46.5: Team-Chat mit Ortsangabe wird erkannt; 0.46.4: Chat-Übersetzer mit Türkisch und Polnisch, holt nach dem Neustart die letzten zwei Minuten nach; 0.46.3 mit verschiebbarem, durchsichtigem Chat-Overlay und Figur-Fix nach Updates ist gemergt), Dokumentation 22. November 2026. Release v0.46.0 ist veröffentlicht (22.11.2026 nach den Build-Fixes #95–#97: Entpacken ohne `Expand-Archive`, FFmpeg 8.1.2 aus festem gyan.dev-Release). Companion [#93](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/93) (Chat-Übersetzer für CS2, keine neue Bridge-Capability) ist gemergt. Website [#164](https://github.com/KOALAaufPILLEN/tecmon/pull/164) (Lineup-Karten mit Stellplatz-Zoom und Radar überall) ist gemergt und braucht keine Companion-Änderung. Website [#162](https://github.com/KOALAaufPILLEN/tecmon/pull/162) (Deep-Stats-Grafiken: Trefferzonen-Körper, Waffenbalken, Spray-Kurve, Lineup-Mini-Radar) ist gemergt und braucht keine Companion-Änderung; `insights-v1`/`-v2` bleiben unverändert. Website [#155](https://github.com/KOALAaufPILLEN/tecmon/pull/155) (Stats nach Gegner-Niveau und Major-Gegnerstärke) und [#154](https://github.com/KOALAaufPILLEN/tecmon/pull/154) (Leetify-Vergleich im eigenen Stil) sind gemergt und brauchen keine Companion-Änderung; `insights-v1`/`-v2` bleiben unverändert, Ränge gehen nicht an den Companion. Website #159 (Teamlogos und Teamfarben in den Major-Stats) ist gemergt und braucht keine Companion-Änderung. Website #156 (Lineup- und Kill-Karte, Lineup-Videos) ist gemergt und braucht keine Companion-Änderung. Companion [#83](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/83) ist gemergt: Wardogs-Scoreboard-Foto mit lokaler Windows-Texterkennung sowie Clip-Puffer-Fixes und Strg+Alt+T. Die Wardogs-Erkennung wurde noch nicht mit Windows-OCR auf einem echten PC geprüft; die Webseite nutzt `scoreboard-v1` noch nicht. Website #138–#143 (Major-Stats, Ordnerimport, Cookie-/Casino-Einwilligung, Rechtstexte und eigene CS2-Stats), #144 (Hotkey-Texte) und #145 (Importzähler) sind gemergt. Diese Website-Änderungen benötigen kein neues Companion-Release; Capabilities und `insights-v1`/`-v2` bleiben gleich. Version 0.44.1 ist mit #78 gemergt und veröffentlicht. Der Release-Status von 0.45.0 ist unter Releases zu prüfen. Website [#146](https://github.com/KOALAaufPILLEN/tecmon/pull/146) (Browser-Add-on 0.3.0), [#147](https://github.com/KOALAaufPILLEN/tecmon/pull/147) (Stats-Adresse und Steam-Profil) und [#150](https://github.com/KOALAaufPILLEN/tecmon/pull/150) (fortsetzbare Zahlen-Uploads, Pro-Import-Abgleich, Steam-ID plus 16-Byte-Matchcode-Hash) sind gemergt; Website-Code `2b1de4e2`. Der gemeinsame Website-Stand besteht 625 Website- und 35 Legacy-Companion-Tests, Typecheck und Produktions-Build. Keine neue Companion-Version oder Capability nötig; Pro-Demos und eigene Valve-Demos werden im Browser ausgewertet, die Demo-Dateien bleiben lokal. Companion-Dokumentation #84/#85 ist gemergt. Arcade-PR #31 der Webseite bleibt ausdrücklich offen. Ein Merge belegt kein Produktions-Deployment; echte angemeldete Produktions-Uploads sind nicht geprüft.

## Neu in 0.49.0 · Universelles Fadenkreuz-Overlay (gemergt mit #121)

Unter **Werkzeuge → Fadenkreuz-Overlay**, zusätzlich im Figur-/Tray-Menü und Schnellzugriff.
Kein CS2-Paket, keine CS2-Installation und keine GSI nötig. Das Overlay bleibt standardmäßig
**aus**; der erweiterte Hinweis (Version 2) muss auch nach früherer Zustimmung erneut bestätigt werden.

- **Aussehen:** fünf Vorlagen, Kreuz/T-Form, Kreis, optionaler Mittelpunkt, Farbe,
  Deckkraft, Länge, Abstand, Dicke, schwarzer Umriss, Kreisradius, Punktgröße,
  Skalierung 0,5–4 und Drehung 0–180°. Alles statisch; kein Recoil-/Bewegungs-Tracking.
- **Position:** Mitte des aktiven Client-Fensters, Hauptbildschirm oder Monitor 1–8
  (`Screen.AllScreens`-Reihenfolge), X/Y-Versatz ±2000 px. Optional nur bei einem
  bestimmten Vordergrund-Programm (Exe-Name ohne Pfad). Fehlender Monitor blendet aus.
- **Bedienung:** speichern, dann einschalten. Strg+Alt+F9, F10 oder F11 blendet vorübergehend
  aus/ein; alternativ keine Taste registrieren. Tastenkonflikte und fehlende Verbindung zur
  nativen Figur werden angezeigt. Standard in den Editor laden und anschließend speichern.
- **Erhalten:** `crosshair.json` und `crosshair-overlay.json` über Neustarts und beim Entfernen
  des CS2-Pakets. Globales Speichern verändert keine Spiel-Dateien. CS2-Code-Import, Befehle
  kopieren und ausdrücklicher CS2-cfg-Export bleiben im optionalen CS2-Abschnitt; Kreis,
  Drehung und Bildschirmversatz sind reine Overlay-Einstellungen.
- **Windows:** eigenes, transparentes, durchklickbares und nicht aktivierendes Fenster.
  Kein Hook, keine Injektion, kein Lesen von Spielspeicher und keine simulierten Eingaben.
  Fenster/randloses Vollbild nutzen; exklusives Vollbild funktioniert nicht zuverlässig.
  Keine Freigabe/Garantie für VAC, FACEIT, andere Anti-Cheats oder einzelne Spiele.
- **Geprüft:** Node/API-Tests, Speicherung/Neustart, Einwilligungsmigration, ohne CS2-Paket,
  Paketentfernung ohne Verlust globaler Einstellungen; nativer C#-Build und Windows-Test
  von Alpha, Fokus, Durchklicken, Zentrierung, Versatz, Formen, App-/Monitor-Filter,
  Hotkey-Konflikt und Pause/Fortsetzen. Browser-Editor ohne CS2-Paket einschließlich
  Speichern und Neuladen geprüft. Nicht in jedem Spiel, mit mehreren physischen Monitoren
  oder mit FACEIT geprüft. Keine neue Bridge-Capability; Webseite unverändert.

- [Was der Companion kann](#was-der-companion-kann)
- [So fängst du an](#so-fängst-du-an)
- [Sicherheit und Daten](#sicherheit-und-daten)
- [Windows herunterladen](#windows-herunterladen)
- [Für Entwickler](#für-entwickler)
- [TecMon-Stil](#tecmon-stil)
- [Lizenzen und Herkunft](#lizenzen-und-herkunft)
- [Versionsverlauf](#versionsverlauf)

## Neu in 0.48.6 · 23. November 2026 (gemergt mit #118, Merge `752e30c4`)

Chat-Übersetzer stürzt nicht mehr mit „Failed to allocate memory“ ab:

- Kommt eine neue Sprache dazu, startet TecMon den Übersetzer-Worker frisch, statt alle Modelle im selben Worker neu zu laden. Vorher wuchs der Speicher mit jeder Sprache, bis die Übersetzung abbrach.
- Höchstens vier Sprachmodelle bleiben gleichzeitig geladen, die zuletzt benutzten. Die Dateien bleiben im Cache, nur der Arbeitsspeicher wird frei.
- Hängt oder stürzt eine Übersetzung ab, startet der Worker beim nächsten Satz neu (Zeitlimit 60 Sekunden). Die eine Zeile bleibt als Fehler stehen, der Chat läuft weiter.
- Auf einem Windows-PC mit der echten Engine geprüft: sieben Sprachen im Wechsel, zweimal hintereinander, Speicher stabil bei rund 550 MB, alle Zeilen übersetzt. Im laufenden Match noch nicht geprüft.

## Neu in 0.48.5 · 23. November 2026 (gemergt mit #117)

In CS2 ist jetzt alles von Anfang an eingeschaltet, nur das Fadenkreuz-Overlay nicht:

- Rundentipps mit allen Funktionen, auch die Bomben-Anzeige (Timer, Defuse-Check). Spielst du FACEIT oder Turniere, schalte die Bomben-Anzeige unter „Rundentipps“ aus; dort verbieten die Regeln solche Hilfen.
- Highlight-Video nach dem Match, Chat-Übersetzer mit Chat in TecMons Sprechblase und „Stats hochladen?“ beim Schließen von CS2.
- Bestehende Installationen bekommen diese Standards nach dem Update einmal. Was du danach selbst ausschaltest, bleibt aus. Einzeln abgeschaltete Tipp-Arten bleiben ebenfalls aus. Hast du den Chat schon im Overlay oder Fenster, kommt keine zweite Anzeige in der Sprechblase dazu.
- Chat-Overlay, Chat-Fenster und Skin-Tausch brauchen weiter deinen bestätigten Hinweis. Der Clip-Puffer gehört nicht zum CS2-Paket und bleibt aus, weil er dauerhaft den Bildschirm aufnimmt.
- Rundentipps erscheinen jetzt auf dem Bildschirm, auf dem CS2 läuft. Steht die Figur auf einem anderen Monitor, kommt die Sprechblase unten rechts auf dem CS2-Bildschirm.
- Grenze: Auf einem Windows-PC mit laufendem CS2 noch nicht geprüft.

## Neu in 0.48.4 · 23. November 2026 (gemergt mit #115)

Chat-Übersetzer, nach den Chatzeilen eines weiteren Matches nachgebessert und auf dem PC mit der Engine geprüft:

- Smileys wie „:D“, „xD“, „<3“ oder Emoji am Anfang und Ende bleiben erhalten. Vorher ließ das Modell sie weg („… in deiner Sprache:“ statt „… in deiner Sprache :D“).
- Gibt das Modell einen Text unverändert zurück, etwa bei Dialekt wie „gristdi oide wuaschthaud“, steht er nicht mehr als „übersetzt“ da. TecMon zeigt dann einfach das Original.
- Mehr deutsche Chatwörter („gegen“, „ficken“, „servus“ …). Sie gelten jetzt als Deutsch und werden nicht übersetzt.
- Grenzen: CS2-Rufe wie „1 low“, „molotov“ und lateinisch geschriebenes Russisch („pidarazi“) bleiben bewusst unübersetzt.

## Neu in 0.48.3 · 23. November 2026 (gemergt mit #113)

Fehlerbehebung für Aufnahmen und „Kamera im Spiel setzen“:

- **„Error - AfxHookSource2: Problem in …\\ViewModel.cpp:75“ behoben:** Das CS2-Update 1.42.0.0 vom 20.11.2026 passt nicht mehr zu HLAE 2.193.0 (AfxHookSource2 0.42.0). Der Companion liefert jetzt HLAE 2.193.1 (AfxHookSource2 0.42.1, „Adjusted to CS2 update (1.42.0.0)“) mit fester SHA-256 aus.
- **HLAE wird bei bestehenden Installationen nachgezogen:** Bisher lud der Companion HLAE nur bei der Ersteinrichtung; ein Companion-Update ließ die alte Version liegen. Jetzt prüft er vor dem ersten CS2-Start mit HLAE die installierte Version (`changelog.xml`) gegen `dependency-manifest.json` und ersetzt nur eine ältere oder unbekannte Version, vom Originalanbieter, mit SHA-256-Prüfung; eine neuere bleibt. Schlägt der Download fehl, bleibt die alte HLAE unverändert, das Protokoll nennt den Fehler und die Aufnahme versucht es trotzdem.
- Grenzen: HLAE läuft weiterhin nur bei der Offline-Demo-Wiedergabe (Aufnahme, Kamera setzen), nie im Live-Match. Nach künftigen CS2-Updates kann AfxHookSource2 wieder brechen, bis advancedfx eine angepasste Version veröffentlicht und sie hier eingetragen ist. Mit echtem CS2 unter Windows noch nicht geprüft.

## Neu in 0.48.2 · 23. November 2026 (gemergt mit #112)

Fehlerkorrektur für die Einrichtung:

- Auf PCs, auf denen die Ausführung von PowerShell-Skripts gesperrt ist (Execution Policy „Restricted“, „AllSigned“ oder per Gruppenrichtlinie), brach die TecMon Einrichtung beim Entpacken von HLAE und FFmpeg mit „unpack-tools.ps1 kann nicht geladen werden … UnauthorizedAccess“ ab. Als Administrator starten half nicht.
- Der Companion startet PowerShell jetzt nie mehr mit einer Skriptdatei (`-File`), sondern übergibt das Skript als `-EncodedCommand` (`powershell.mjs`). Die Sperre gilt nur für Skriptdateien. Pfade gehen über Umgebungsvariablen bzw. das Arbeitsverzeichnis, nie in den Skripttext. Das gilt auch für die Wardogs-Texterkennung.
- `unpack-tools.ps1` wird nicht mehr aufgerufen und bleibt nur für ältere Update-Programme im Paket.
- Grenzen: Auf einem Windows-PC mit gesperrter Skriptausführung noch nicht geprüft; geprüft mit Unit-Tests. Keine neue Capability.

## Neu in 0.48.1 · 23. November 2026 (gemergt mit #110)

Chat-Übersetzer, nach echten Chatzeilen aus einem Match nachgebessert und auf dem PC mit der Engine geprüft:

- Englisch von einer türkischen Tastatur („fuck your aımbot“, „why cheatıng“) gilt jetzt als Englisch und wird richtig übersetzt (vorher Türkisch, Ergebnis „a-mbot“).
- Türkischer Chat-Slang wird erkannt: „naber“, „anani sikeyim“, „amk“, „kanka“ und Ähnliches blieben vorher unübersetzt. Abkürzungen wie „naber“, „slm“, „tşk“ schreibt TecMon vor dem Übersetzen aus („naber“ → „Was ist los?“).
- Klein geschriebene Fragen wie „nasılsın?“ ergaben doppelte Ausgaben („Wie bist du? Wie ist“). Satzanfänge werden vor dem Übersetzen groß geschrieben; auch ein zweiter Satz nach „?“ wird jetzt übersetzt.
- Callouts mit Endung („B ye“) werden als „B'ye“ gelesen („Gehen wir zu B“ statt „essen B“).
- Grenzen: Die Qualität hängt an den Firefox-Modellen. Umgangssprache klingt manchmal steif („Wie bist du?“, „Ficken Sie“).

## Neu in 0.48.0 · 22. November 2026 (gemergt mit #108)

- **Noch nicht ausgewertete Matches:** Der Companion fragt über dein angemeldetes Steam die letzten Matches deines Kontos ab (boiler-writter ohne Match-Angaben, nur Match-Infos, keine Demo) und merkt sich Match-ID, Zeit, Valve-Link und den daraus gebildeten Sharecode in `stats-backlog.json`. Die Webseite zeigt diese Liste unter „Meine Stats“ → „Noch nicht ausgewertet“, lädt die Demos selbst (Browser-Add-on oder `demo-fetch-v1`), wertet sie im Browser aus und lädt nur die Zahlen hoch. Danach meldet sie die Matches als erledigt.
- **„Stats hochladen?“ beim Schließen von CS2:** Schließt du CS2 und sind Matches offen, fragt die Figur in einem eigenen TecMon-Fenster, das CS2 keinen Fokus nimmt. Bei „Ja“ öffnet sich die zuletzt verbundene TecMon-Seite mit `?companion-stats=1` und wertet bis zu 10 Matches am Stück aus. Erkannt wird das Schließen nur über die Windows-Prozessliste (`tasklist`, höchstens alle 20 Sekunden), ohne GSI und ohne Zugriff auf den Spielprozess. Standardmäßig an, abschaltbar auf der Companion-Seite, im Schnellmenü und unter „Games → CS2“.
- **Bridge (`recent-matches-v1`):** `GET /bridge/matches` (nur Match-Infos, keine Pfade), `POST /bridge/matches/refresh` (neu bei Steam nachsehen, nur ohne laufendes CS2, höchstens alle 30 Sekunden auf Knopfdruck, sonst alle 5 Minuten) und `POST /bridge/matches/done` (bis 50 Match-IDs). Nur mit installiertem Companion und CS2-Paket; beim Entfernen des Pakets wird `stats-backlog.json` gelöscht.
- **Grenzen:** Steam liefert nur die letzten Matches, Valve löscht Demos nach einigen Wochen; ältere Matches werden nicht angeboten. Der Sharecode wird aus Match-ID, Reservierungs-ID und TV-Port der Match-Infos gebildet und nur gesetzt, wenn alle drei vorhanden sind. Mit einem echten Steam-Konto unter Windows ist der Ablauf noch nicht geprüft.

## Neu in 0.47.0 · 22. November 2026

- **Chat-Übersetzer mit 56 Sprachen:** Neben Deutsch, Englisch, Spanisch, Französisch, Italienisch, Portugiesisch, Russisch, Ukrainisch, Bulgarisch, Tschechisch, Estnisch, Türkisch und Polnisch jetzt auch Afrikaans, Albanisch, Arabisch, Aserbaidschanisch, Baskisch, Belarussisch, Bengalisch, Bosnisch, Chinesisch (vereinfacht), Dänisch, Finnisch, Galicisch, Griechisch, Gujarati, Hebräisch, Hindi, Indonesisch, Isländisch, Japanisch, Kannada, Katalanisch, Koreanisch, Kroatisch, Lettisch, Litauisch, Malaiisch, Malayalam, Marathi, Niederländisch, Norwegisch, Persisch, Rumänisch, Schwedisch, Serbisch, Slowakisch, Slowenisch, Tagalog, Tamil, Telugu, Thailändisch, Uigurisch, Ungarisch, Urdu und Vietnamesisch. Grundlage sind alle Firefox-Übersetzungsmodelle des Release-Kanals (Stand 22.11.2026), jede Datei mit fester SHA-256 und Größe.
- **Laden bei Bedarf:** Ein Modell wird erst geladen, wenn die Sprache im Chat auftaucht oder du in sie antwortest, und danach im Cache behalten. Japanisch, Koreanisch und Chinesisch sind mit rund 60 MB je Richtung die größten.
- **Spracherkennung:** Andere Schriften (Arabisch, Hebräisch, Griechisch, Thai, Koreanisch, Japanisch, Chinesisch, indische Schriften, Kyrillisch) erkennt TecMon an den Zeichen, lateinische Sprachen an typischen Wörtern und Buchstaben. Bosnisch wird nicht automatisch erkannt (zu nah an Kroatisch und Serbisch), lässt sich aber als Antwort- und eigene Sprache wählen. Die Sprachliste auf der Companion-Seite ist alphabetisch.
- **Grenzen:** Die Erkennung kurzer Nachrichten bleibt eine Schätzung; Unklares bleibt im Original. Übersetzt wird zwischen zwei Nicht-Englisch-Sprachen über Englisch.

## Neu in 0.46.9 · 22. November 2026

- **Russisch wird übersetzt, auch mit Umschrift:** „Ты хороший игрок. (Ty khoroshiy igrok)“ galt wegen der lateinischen Umschrift als Polnisch und kam nicht richtig an. Überwiegt Kyrillisch deutlich (mindestens 6 kyrillische Buchstaben und mindestens halb so viele wie lateinische), gilt die Nachricht jetzt als kyrillische Sprache.
- **Kyrillisch und Emojis bleiben heil:** Fiel ein mehrbytiges Zeichen genau zwischen zwei Lesevorgänge der console.log, wurde es zerstört. Der Companion hält angefangene Zeichen jetzt bis zum nächsten Lesen zurück.

## Neu in 0.46.8 · 22. November 2026

- **Chat-Overlay und Chat-Fenster einstellbar.** Auf der Companion-Seite unter dem Chat-Overlay: Breite (15–70 % des Bildschirms), Zeilen (1–15), Schriftgröße (10–32 px bei 1080p, wächst mit der Auflösung), Schriftfarbe (Weiß, Gold, Lila, Grün, Cyan, Rot), Hintergrund (0–100 %) und nach wie vielen Sekunden eine Nachricht verschwindet (5–600). Gilt für Overlay und Chat-Fenster. Nur geprüfte Zahlen und feste Farben, gespeichert in `chat-translate.json`.

## Neu in 0.46.7 · 22. November 2026

- **Übersetzung hing bei „wird übersetzt …“.** Bergamot 0.4.9 sucht seine `.wasm` unter Windows unter einem kaputten Pfad (`C:\C:\…`), der Übersetzer startete deshalb nie. Der Companion ersetzt nach der Prüfsummen-Prüfung genau diese eine Zeile im Worker (`fileURLToPath`) und lädt die Engine einmal neu. Auf einem echten Windows-PC mit dem Englisch→Deutsch-Modell geprüft.

## Neu in 0.46.6 · 22. November 2026

- **Chat in der Sprechblase.** Statt oder zusätzlich zum Overlay zeigt TecMon neue übersetzte Chatnachrichten in einer eigenen Sprechblase neben der Figur, eine Zeile je Nachricht: „Name [CT]: Nachricht“ (Team T/CT, „Alle“ im Allchat, † für Tote), höchstens vier Zeilen. Die Blase verschwindet nach ein paar Sekunden und nimmt CS2 nie den Fokus. Unabhängig von den Rundentipps und ihrer Ruhephase; steht gerade ein Tipp, rückt der Chat darüber. Schalter auf der Companion-Seite und im Figurmenü unter CS2, standardmäßig aus.
- **Eigenes Chat-Fenster.** Beim eingeschalteten Chat-Overlay gibt es die Wahl „Als eigenes Chat-Fenster“: ein TecMon-Fenster mit den letzten 8 Nachrichten der letzten 5 Minuten, das man jederzeit mit der Maus irgendwohin zieht, auch auf einen zweiten Bildschirm. Es steht nur, solange CS2 läuft, fängt in seiner Fläche die Maus, aber nie den Fokus. Die Position bleibt gespeichert.
- **Overlay einzeilig.** Auch das Overlay zeigt jetzt „Name [CT]: Nachricht“ in einer Zeile, Name und Team in Gold.

## Neu in 0.46.5 · 22. November 2026

- **Team-Chat wird übersetzt.** CS2 schreibt im Team-Chat den Ort mit „﹫“ (U+FE6B) statt „@“ hinter den Namen, etwa `[T] Name﹫T Start: text`. Diese Zeilen fielen bisher durch, darum blieb die Liste trotz Chat leer. Jetzt erkennt der Companion „﹫“, „@“ und „＠“; geprüft an einer echten `console.log` vom 22.11.2026.

## Neu in 0.46.4 · 22. November 2026

- **Chat-Übersetzer kann Türkisch und Polnisch:** Die Modelle stammen aus den Firefox-Übersetzungen (Release-Kanal), mit fester Prüfsumme wie alle anderen. Vorab mit der eingebauten Engine geprüft: „3 kişi ile mi oynayacağız“ wird zu „We're gonna play with 3 people“, „Dobra robota, idziemy na B“ zu „Good job, we're going to B“. Die Spracherkennung kennt jetzt türkische und polnische Wörter und Buchstaben (ı, ş, ğ, ł, ą …). Das polnische Modell ist mit rund 37 MB größer als die anderen.
- **Großbuchstaben:** Rufe wie „AFERİN SANA“ werden vor dem Übersetzen klein geschrieben, sonst ließen die Modelle sie unverändert.
- **Fix: Chat kam nie an.** CS2 schreibt die console.log mit Windows-Zeilenenden (`\r\n`). Das übrig gebliebene `\r` ließ die Chat-Erkennung jede Zeile verwerfen, deshalb blieb „Noch keine Chatnachrichten“ stehen, obwohl CS2 schrieb. Gefunden mit der echten console.log, jetzt mit Test abgedeckt.
- **Nach einem Neustart:** Der Companion holt die Chatzeilen der letzten zwei Minuten aus der console.log nach. Bisher war die Liste nach einem Update oder Neustart leer, bis jemand neu schrieb.
- Am echten CS2-Chat geprüft: Das Zeilenformat (`11/22 19:35:48  [ALL] Name‎ [DEAD]: Text`) wird richtig gelesen. Die Übersetzung im laufenden Spiel ist auf dem PC noch nicht bestätigt.

## Neu in 0.46.3 · 22. November 2026

- **Figur nach dem Update wieder da:** Nach einem Update startete der Updater den Companion im eigenen Prozess, und dem Updater fehlen seit 0.46.2 die Figur-Grafiken; TecMon blieb dann unsichtbar, bis man den Companion neu startete. Ab dem Update auf 0.46.3 startet der Updater die installierte App als eigenes Programm. Das Update auf 0.46.3 selbst läuft noch mit dem alten Updater: danach den Companion einmal über das Tray-Symbol beenden und neu starten.
- **Chat-Overlay durchsichtig und unten:** Nachrichten und Kopfzeile haben nur noch einen Hauch Hintergrund, die Schrift einen dunklen Schatten. Standardplatz ist ganz unten mittig am CS2-Bildschirm, zwischen Lebens- und Munitionsanzeige.
- **Chat-Overlay verschiebbar, auch auf einen zweiten Bildschirm:** „Overlay verschieben“ auf der Companion-Seite oder im Figurmenü (Games → CS2) zeigt das Overlay mit einer Beispielzeile; mit der Maus ziehen, Rechtsklick oder Doppelklick speichert. Die Position steht in `desktop.json` (`chatPos`) und bleibt über Neustarts und Updates; „Unten mittig zurücksetzen“ stellt den Standard wieder her. Sichtbar bleibt es weiter nur, solange CS2 im Vollbild-Fenstermodus vorn liegt; auf einem echten PC noch nicht geprüft.

## Neu in 0.46.2 · 22. November 2026

- **Update-Fix:** Die Update-EXE von 0.46.1 war 21,3 MB groß; installierte Companions laden höchstens 20 MB und meldeten „Ungültiges Update-Paket“. Der äußere Updater enthält jetzt keine Figur-Grafiken mehr (die stecken in der App im Paket), der Release-Build bricht ab, sobald die Update-EXE über 20 MB liegt. Neue Companions erlauben bis 40 MB.
- Wer schon „Ungültiges Update-Paket“ gesehen hat: Mit 0.46.2 klappt das normale Update wieder. Inhaltlich gleich wie 0.46.1.

## Neu in 0.46.1 · 22. November 2026

- **Chat-Overlay sichtbarer:** Solange das Overlay an ist, steht links unten über dem CS2-Chat dauerhaft eine schmale Kopfzeile „TECMON CHAT · übersetzt automatisch → DE“. Fehlt das Chat-Log (CS2 ohne `-condebug` gestartet) oder lädt gerade ein Sprachmodell, steht das dort in Gold. Neue Nachrichten erscheinen darüber, schon übersetzt, und bleiben 30 statt 20 Sekunden stehen.
- **Klarer, warum nichts zu sehen ist:** Die Karte sagt, wenn das Overlay aus ist oder CS2 im echten Vollbild bzw. im Fenster läuft (dort kann kein Overlay erscheinen). Beim Einschalten des Übersetzers öffnet sich gleich der Overlay-Hinweis zum Bestätigen.
- Die Sprache jeder Nachricht erkennt TecMon wie bisher selbst und übersetzt automatisch; die Karte sagt das jetzt ausdrücklich.
- **Noch nicht geprüft:** Lage und Größe der Kopfzeile auf einem echten Windows-PC mit CS2.

## Neu in 0.46.0 · 22. November 2026 (gemergt mit #93)

### CS2: Chat-Übersetzer, offline und kostenlos

- **Chat lesen:** Mit der Steam-Startoption `-condebug` (Steam → Rechtsklick auf CS2 → Eigenschaften → Startoptionen; in der CS2-Konsole ist es kein Befehl, auch `con_logfile` gibt es in CS2 nicht) schreibt CS2 seine Konsole in `game/csgo/console.log`. Der Companion liest nur diese Datei mit, erkennt Chatzeilen (alle, Team, tot, Ort) und übersetzt sie in deine Sprache. Kein Eingriff ins Spiel, keine simulierten Tasten.
- **Ein Klick statt Steam-Einstellung:** „CS2 mit Chat-Übersetzer starten“ öffnet `steam://run/730//+cl_input_enable_raw_keyboard true -condebug/` (URL-kodiert, Standard `CHAT_LAUNCH_OPTIONS`; eigene Startoptionen nur durch `cleanLaunchOptions()`: `-name`, `+name`, einfache Werte, `-condebug` immer dabei); Steam fragt einmal nach, die Steam-Einstellungen bleiben unverändert.
- **Lokal statt Cloud:** Übersetzt wird mit Bergamot, der freien Übersetzung aus Firefox, direkt auf deinem PC. Es kostet nichts und keine Nachricht verlässt den PC. Beim ersten Mal lädt der Companion die Engine (npm-Paket, feste Prüfsumme) und je Sprachrichtung ein Modell (rund 13 MB Download, 22 MB entpackt, feste SHA-256). Sprachen: Deutsch, Englisch, Spanisch, Französisch, Italienisch, Portugiesisch, Russisch, Ukrainisch, Bulgarisch, Tschechisch, Estnisch (andere Paare über Englisch). Polnisch, Türkisch, Chinesisch und weitere fehlen noch und bleiben im Original. Die Qualität liegt unter großen Cloud-Diensten.
- **Antworten:** In TecMon auf Deutsch schreiben, Zielsprache wählen (Standard: Sprache der letzten fremden Nachricht). Der Text landet in der Zwischenablage und in einer eigenen cfg; nach einmal `exec tecmon_chat_keys` schickt CS2 ihn auf Tastendruck (Standard F7 alle, F8 Team) per `say`/`say_team` ab.
- **Overlay über dem Chat:** Optional als durchklickbares TecMon-Fenster links unten über dem CS2-Chat, nur im Vollbild-Fenstermodus, nach bestätigtem Hinweis (wie das Fadenkreuz-Overlay).
- Geprüft: Parser, Spracherkennung, cfg-Bereinigung, Prüfsummen und Ablauf per Test; echte Übersetzung Russisch/Englisch → Deutsch und Deutsch → Englisch mit der echten Engine unter Node. **Noch nicht geprüft:** echte CS2-`console.log` (das genaue Zeilenformat stammt aus Beschreibungen, nicht aus einer eigenen Datei), Overlay und `say` mit Umlauten/Kyrillisch auf einem Windows-PC.

### Release-Build repariert

- Der Windows-Release-Build schlug seit dem 21.11.2026 im Installationstest fehl, deshalb gab es keine Releases für 0.45.0 und 0.46.0 (letztes veröffentlichtes Release: 0.44.1). Ursache: `unpack-tools.ps1` nutzte `Expand-Archive`; aus PowerShell 7 gestartet lädt Windows PowerShell dann das falsche Archiv-Modul („Cannot find an overload for ExtractToDirectory“). Jetzt entpackt das Skript direkt mit `System.IO.Compression.ZipFile`. Das betraf auch die Erstinstallation von HLAE/FFmpeg auf PCs, auf denen der Companion aus PowerShell 7 heraus gestartet wurde.
- FFmpeg kommt jetzt aus einem festen Release-Tag (gyan.dev 8.1.2 full_build über den GitHub-Spiegel GyanD/codexffmpeg, feste SHA-256; FFmpeg 9 kennt das genutzte `-filter_complex_script` nicht mehr). Der bisherige FFmpeg-Builds-Autobuild war gelöscht (404); Autobuilds verschwinden nach einigen Wochen, feste Release-Tags bleiben.

## Website: Lineup- und Kill-Karte · 21. November 2026

Website [#156](https://github.com/KOALAaufPILLEN/tecmon/pull/156) ist gemergt: Lineup-Karte (weißer Punkt am Abwurf, weißer Strich zur Landestelle, auch Decoys), Zeus-, Messer- und Waffen-Kills auf der Karte und Lineup-Szenen im Demo-Manager. Die Granaten-Kamera kann nach der Landung auf der Smoke bleiben, bis sie verschwindet. Für den Companion ist das ein normaler `path`-Kameraschnitt (`camera-script-v1`, höchstens 8 Punkte): keine neue Version, keine neue Capability. Mit einer echten CS2-Aufnahme ist die neue Kameraeinstellung noch nicht geprüft; ohne `camera-script-v1` nimmt der Companion wie bisher die Egoansicht.

## Website: Browser-Add-on 0.3.0 · 20. November 2026

[Website-PR #146](https://github.com/KOALAaufPILLEN/tecmon/pull/146) ist gemergt. Das Browser-Add-on (im Website-Repo, kein Companion-Release) übernimmt drei Wege ohne Companion: „In TecMon analysieren“ neben jedem Replay-Link auf der eigenen Steam-CS2-Spieldatenseite (Übergabe nur an den vom Add-on geöffneten TecMon-Tab, einmal, 2 Minuten), Sharecode per Rechtsklick und ein Popup mit Schnellzugriff. Neue Rechte nur `contextMenus` und in Chromium `storage`. Am Companion ändert sich nichts: Rundentipps/GSI, Overlay, Aufnahme, Clip-Puffer, Skin-/Agenten-Tausch und cfg-Dateien bleiben hier. Ein echter Lauf auf steamcommunity.com sowie Firefox-Signatur und Safari-Build stehen aus.

## Website: Major- und Team-Stats · 19. November 2026

[Website-PR #138](https://github.com/KOALAaufPILLEN/tecmon/pull/138) ist gemergt. Unter CS2 führt eine eigene Einstiegsseite mit sechs Major- und 57 Teamlogos zu den jeweiligen Stats. Die Ansichten nutzen Team-/Majorfarben und einen Sternenhintergrund, zum Beispiel Singapur Rot-Weiß, FURIA Schwarz-Weiß und 9z Silber-Lila.

Gezeigt werden Begegnungen, historische Besetzungen sowie Team- und Spieler-Deep-Stats. Spieler-Overall zählt die erfassten Majors auch bei Teamwechseln. Ausschließlich Stats: keine Demo-Downloads, Replays oder Videos in diesem Bereich. Demos werden lokal ausgewertet; der geschützte Betreiber-Upload speichert die numerischen Ergebnisse aller Spieler beider Teams in Cloudflare D1. Ein echter Upload zu D1 ist weiterhin separat zu prüfen. Für den Companion ändern sich weder Version noch Capabilities; ein neues Companion-Release ist dafür nicht erforderlich.

## Neu in 0.45.0 · 20. November 2026

### Wardogs: Scoreboard-Foto mit lokaler Texterkennung

Wardogs hat keine offizielle Schnittstelle, keine Game State Integration und keine Replays. Das Wardogs-Paket (unter „Games“ installieren) liest deshalb nur ein Bildschirmfoto aus:

- **Strg+Alt+S** drücken und **Tab** halten. TecMon macht 4 Sekunden lang Bildschirmfotos (FFmpeg `ddagrab`, wie beim Clip-Puffer) und nimmt das Foto, auf dem das Scoreboard zu sehen ist. Die Reihenfolge ist egal.
- Die **Texterkennung von Windows** (Windows.Media.Ocr über Windows PowerShell) liest das Foto lokal aus. Es wird nichts heruntergeladen und nichts ins Internet geschickt. Die Fotos werden direkt danach gelöscht.
- Gespeichert werden nur die Werte der **eigenen Zeile**, erkannt am Ingame-Namen: in der Wardogs-„PUNKTELISTE“ verdientes Geld, Tötungen, Assists, Todesfälle und Wiederbelebungen, dazu der Kontostand oben rechts. Ist der Name nicht lesbar, findet TecMon die eigene Zeile über die RELAY-Kennung (nur wenn genau eine Zeile passt). Fehlt eine Geld-Spalte (andere Spiele), gilt ein „$…“ aus dem HUD. Die Werte liegen in `wardogs/scoreboard-stats.json` (höchstens 500 Fotos).
- Die Companion-Seite zeigt die letzten Fotos mit der Differenz zum vorigen Foto. Für Match-Stats also zu Rundenbeginn und am Ende ein Foto machen.
- Standardmäßig aus. Der Hotkey wird nur angemeldet, solange die Funktion an ist. Entfernen des Pakets löscht Einstellungen und Werte.
- Bridge `scoreboard-v1`: `GET /bridge/scoreboard` gibt der Webseite nur Zeit, Werte und Erkennungs-Sicherheit, keine Bilder.
- Abgestimmt auf echte Wardogs-Screenshots (20. November 2026): deutsche und abgeschnittene Spaltenköpfe, zweizeilige Kopfzeile, „$“, das die Texterkennung als „8“ oder „s“ liest. Geprüft mit nachgebautem Layout und einer Texterkennung unter Linux, noch nicht mit der Windows-Texterkennung auf einem echten PC.
- Grenzen: Die Texterkennung kann einzelne Ziffern falsch lesen, besonders kleine Nullen. Was nicht lesbar ist, fehlt im Ergebnis und wird nicht als 0 gespeichert.

### Clip-Puffer


- **Neuer Hotkey Strg+Alt+T** (T wie TecMon) statt Strg+Alt+C zum Speichern eines Clips.
- **Lesbare Fehler in der Figur.** Rechtsklick-Menü und Strg+Alt+T zeigten bei einem Fehler nur „(400) Ungültige Anforderung“. Jetzt erscheint der Grund aus dem lokalen Dienst, etwa „Der Clip-Puffer ist aus“ oder die FFmpeg-Meldung. Das gilt für alle Aktionen der Figur.
- **Neustart nach Absturz.** Steigt FFmpeg mitten im Spiel aus (zum Beispiel wenn ein Spiel Auflösung oder Vollbildmodus wechselt), startet der Puffer nach 3 Sekunden selbst neu, höchstens 5-mal in 10 Minuten. Strg+Alt+T sagt in der Zwischenzeit, dass der Puffer gerade neu startet.
- **Kaputte Tonquelle.** Lässt sich die gewählte Tonquelle (etwa ein deaktivierter „Stereomix“) nicht öffnen, nimmt der Puffer ohne Ton auf und meldet das, statt gar nicht zu starten.
- **Schalter bleibt ehrlich.** Startet die Aufnahme beim Einschalten nicht, bleibt der Clip-Puffer aus, statt dauerhaft „startet …“ zu zeigen.

## Neu in 0.44.1 · 19. November 2026

- **Demo-Download über die Webseite repariert:** In `createCompanion()` überschrieb die interne Sharecode-Funktion `fetchDemo` den gleichnamigen HTTP-Zugriff der Browser-Bridge. Trotz Verbindung und funktionierendem Valve-Link erschien dadurch „Valves Replay-Server ist nicht erreichbar“. Die interne Funktion heißt jetzt `fetchJobDemo`; die Bridge verwendet wieder den HTTP-Zugriff. Kein Server-Proxy und keine geänderten Valve-URL-Freigaben.
- Der Regressionstest koppelt einen Browser, lädt eine gepackte Testdemo über `/bridge/demo-fetch`, prüft die unveränderten Bytes und stellt sicher, dass kein Sharecode-Auftrag gestartet wird. Der gemeldete echte Valve-Link wurde außerdem über eine frisch gekoppelte, isolierte Companion-Bridge mit HTTP 200 und BZh9-Signatur geprüft und danach clientseitig abgebrochen; ein vollständiger echter Match-Download ist dadurch noch nicht bestätigt.
- **Für bestehende Installationen:** Companion aktualisieren. Erneutes Koppeln allein repariert die fehlerhafte ältere Version nicht.
- **Website, eigener Änderungsstand:** YouTube-Uploads setzen keinen Discord-Webhook voraus; auch ein fehlerhafter optionaler Discord-Versand lässt das fertige YouTube-Ergebnis bestehen. Der Demo-Assistent bietet eine direkt erreichbare lokale Dateiauswahl ohne Add-on/Companion sowie Verbindungsbedienung bei Steam und Sharecodes. Die Webseite muss dafür ebenfalls den neuen Stand erhalten.

## Änderungen vom 18. November 2026

**Bereits auf `main`:**

- [#68](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/68): README auf 0.42.1 gebracht; TecMon-Stil und Pflege beider READMEs als Arbeitsregel festgehalten.
- 0.42.2: [#70](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/70) bringt die Companion-Seite in den TecMon-Stil mit neuer 3D-Figur; [#73](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/73) korrigiert alte Waffenmodelle und Handschuhe weiterer Agenten.
- 0.43.0, [#74](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/74): GSI-Live-Anzeigen, Bomben-Auswertung, kürzere Tipp-Verfallszeiten, GSI-Heartbeat und Cobblestone-Unterstützung. Die Bomben-Anzeige ist standardmäßig ausgeschaltet.
- 0.43.1, [#76](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/76): Cobblestone mit 19 Radar-Callouts, Bombenplätzen und Spawns.
- 0.44.0, [#75](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/75): flüssige GLB-Figur, gespeicherte Figur-Einstellungen, Windows-Autostart und kompaktes Linksklick-Menü; Änderungen aus 0.43.0 und 0.43.1 übernommen.
- Webseite: [#119](https://github.com/KOALAaufPILLEN/tecmon/pull/119) schaltet den Demo-Dateitransfer über Vercel ab; #126/#129 aktualisieren Companion-Dokumentation und Design, #127/#128 CS2-Kartenpools und Cobblestone mit Voxel-Karte, Radar und Taktikboard. [#130](https://github.com/KOALAaufPILLEN/tecmon/pull/130) erhält Companion-Downloadfehler und startet den Worker erst nach dem Download; [#131](https://github.com/KOALAaufPILLEN/tecmon/pull/131) zeigt kopierbare Valve-Links und vermeidet leere Download-Tabs.

**Mit Website-[#132](https://github.com/KOALAaufPILLEN/tecmon/pull/132):** Browser-Erweiterung 0.2.0, lokale Demo-Downloads, Browser-Logos und Testpakete unter `/companion#browser-erweiterung` sowie das Freigeben eigener Steam-Bot-Sitzungen nach Metadatenabfragen. Companion-[#77](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/77) dokumentiert diese Website-Änderungen und die neuen Regeln; es ist kein neues Companion-Programmrelease.

**Eigener Steam-Verlauf und Countdown, ebenfalls Website-#132:** Add-on 0.2.0 liest den eigenen angemeldeten Steam-Browser-Verlauf mit SteamID-Prüfung und direkten Demo-Links. Bei vorübergehenden Bot-Fehlern wird nach einem sichtbaren 10-Sekunden-Countdown erneut versucht, höchstens dreimal und mit Abbruch. Hinweis: „Wartezeit umgehen? Nutze das Browser-Add-on.“. Keine globale Warteschlange und keine Wiederholung dauerhafter Zugangsdatenfehler. Ein echter Download aus einer angemeldeten Steam-Sitzung ist noch zu prüfen; kontrollierte Browser-Tests bestätigen diesen Produktionsfall nicht.

Ein Merge bestätigt kein Produktions-Deployment. Firefox-Testpakete benötigen für dauerhafte Installation eine Mozilla-Signatur; Safari benötigt einen eigenen Apple-Build. Die CS2-Aufnahme bleibt lokal im Companion.

## Neu in 0.44.0

- **Flüssige 3D-Figur:** TecMon auf dem Desktop wird jetzt live aus dem 3D-Modell (GLB) gezeichnet
  und dreht sich stufenlos statt in 5°-Schritten; Gesichter und Ausdrücke bleiben gleich.
  Unter **Figur & Start** wählst du die Darstellung: **3D-Modell · High process** (Standard)
  oder **Bilder · Low process** (die bisherigen Bilder, am sparsamsten).
- **Einstellungen bleiben gespeichert:** Umherfliegen, Animation, Im Vordergrund und die
  Darstellung gelten nach einem Neustart und nach Updates weiter (`desktop.json`).
- **Mit Windows starten:** schaltbar im Fenster, im Schnellmenü und unter „Figur“ im
  vollständigen Menü. Trägt nur den Companion in deinen Benutzer-Autostart ein.
- **Linksklick-Fenster kompakter:** statt fünf Reitern eine sortierte Liste zugeklappter
  Kategorien (Status & Videos, Figur & Start, CS2, Dota 2, Clips, TecMon, Spiel-Pakete).
  Immer nur eine ist offen, rechts im Kopf steht ein kurzer Stand wie „Verbunden“ oder „Puffer aus“.

## Neu in 0.43.1

- **Cobblestone auf dem Radar:** 19 Callouts, beide Bombenplätze und Spawns für die
  Radar-Tipps zum Halbzeitstart und die Auswertung deiner Todesorte. Die Positionen stammen
  aus den Ortsangaben der Karte selbst (CS2-Update vom 17.11.2026), nicht geschätzt.

## Neu in 0.43.0

Zum CS2-Update vom 17. November 2026 („The Cobbled Road to Singapore“):

- **Live-Anzeigen aus der offiziellen GSI**, je Phase und nie dauerhaft. Der Wert ändert sich
  in derselben schmalen Sprechblase, es kommt keine neue Blase dazu, und echte Tipps haben Vorrang:
  - *Kaufzeit:* Geld, Ausrüstungswert, Rüstung/Helm, Kit (CT) und Restzeit. Verschwindet, sobald
    die Runde läuft.
  - *Nach dem Plant:* Bomben-Timer, Defuse-Check mit oder ohne Kit und die neue
    Bomben-Vorschau `health_c4_preview` („Nach der Explosion hättest du hier noch 25 von 80 HP“).
  - *Nach einem eigenen Kill:* 5 Sekunden lang Kills, Kopfschüsse und Schaden der Runde.
  - *Magazin fast leer:* kurzer Hinweis mit Restmunition.
  - *Rundenende:* Bilanz mit Kills, Schaden, vollen Flashes, Sekunden im Feuer und in Smoke.
  Jede Anzeige lässt sich unter Rundentipps einzeln abschalten. Die Bomben-Anzeige ist
  **standardmäßig aus**; beim Einschalten weist TecMon darauf hin, dass FACEIT und viele
  Turniere Bomben-Timer verbieten.
- **Keine verspäteten Kauftipps mehr:** Ein Tipp aus der Kaufzeit, der erst nach Rundenstart bei
  der Figur ankäme, verfällt. Die Figur wartet höchstens 1,2 s statt 2,5 s, bis sie einen Tipp zeigt.
- **Bomben-Auswertung:** Stirbst du an der Explosion, kommt nach der Runde ein kurzer Tipp
  (als T Abstand halten, als CT rechtzeitig raus und die Waffe retten).
- CS2 schickt die GSI-Daten jetzt spätestens alle 2 Sekunden (`heartbeat` 2.0 statt 10.0).
- **Cobblestone (`de_cbble`):** Map-Tipps für T und CT, Routen-Vorschläge für die neuen
  Callouts, im Video-Branding heißt die Karte „COBBLESTONE“ statt „CBBLE“. Radarbild und
  Callout-Punkte folgen, sobald das Radarbild lokal exportiert ist.

## Neu in 0.42.2

- Alte Skins wie Howl, Dragon Lore oder Medusa zeigen wieder das alte Waffenmodell. Bisher
  bekam die Waffe nur die Mesh-Maske, nicht die Bodygroup, die CS2 dafür liest.
- Getauschte Handschuhe bei Agenten, deren Handschuhe der Companion schätzen muss: Er nimmt jetzt
  den Platz eines bekannten Agenten derselben Reihe (etwa SEAL/ST6), statt immer den letzten.

## Neu in 0.42.1

- Messertausch: Der Rewriter lässt CS2 das Modell aus Item-Definition und Unterklasse bestimmen. Das direkte Überschreiben von `m_hModel`, das beim Demo-Sprung einen CS2-Absturz auslösen konnte, entfällt.
- Getauschte Waffen tragen bei der Demo-Aufnahme das Namensschild „www.TecMon.Online“.
- Fehler der Windows-Prozessabfrage brechen mit einer eigenen Meldung ab, statt ein Aufnahmeende vorzutäuschen. Bei Aufnahmefehlern bleibt der ursprüngliche Fehler erhalten; `recording-diagnostics.txt` im lokalen Auftragsordner sichert ihn zusammen mit dem Plugin-Protokoll. Ein CS2-Fehlerbericht wird ohne unbestätigte Schuldzuweisung an HLAE oder das Plugin gemeldet.

## Was der Companion kann

### Highlight-Videos aus CS2-Demos

- **„In CS2 aufnehmen“ auf tecmon.online:** Du wählst im Demo-Manager Szenen und Spieler, der Companion erledigt den Rest: Demo per Sharecode über dein Steam laden (oder direkt aus dem Browser übernehmen), in CS2 aufnehmen, mit TecMon-Branding zu einer MP4 verarbeiten und an die Webseite zurückgeben. Fortschritt und Fehler siehst du auf der Webseite, die Figur sagt dir nebenbei, an welchem Schritt sie gerade ist.
- **Eigene TecMon-Engine:** Download und Aufnahme laufen komplett im Companion, ohne CS Demo Manager und ohne Datenbank.
- **Demos für die Webseite laden:** Öffnest du auf tecmon.online eine Demo aus deinem Match-Verlauf, lädt der Companion sie direkt bei Valve (`demo-fetch-v1`), statt dass sie über den TecMon-Server läuft. Er speichert dabei nichts; die Webseite entpackt und wertet selbst aus.
- **Kamera:** Egoansicht, feste Freikamera-Punkte, weiche Kamerafahrten über bis zu 8 Punkte, Verfolger-Kamera, Spieler-Intro von vorn und „Kamera im Spiel setzen“ (Punkte mit F8 direkt in CS2 merken).
- **Branding:** Animiertes TecMon-Intro in zwei Stilen (Neon-Raster oder Hologramm), Esport-Titelbild, Spielerwechsel im Teamvideo, animiertes HUD am Radar, Outro und weiche Übergänge.
- **Kill-Anzeige:** Neben dem TecMon-Logo erscheint bei jedem Kill „1K · KILL“ bis „ACE · ALL 5 ENEMIES“, mit Headshot-Hinweis.
- **Deathcam:** Oben steht „DEATHCAM: Name“, vorher kommt ein kurzes Intro von vorn auf den Spieler, der stirbt.
- **36 Filter:** je Szene ein Filter nur aufs Gameplay, auf Wunsch ein eigener für Intro, Spielerwechsel und Outro.
- **Skin-Tausch für Videos (Zusatz-Addon):** zeigt in einer Szene andere Waffenskins, Messer und Handschuhe. Der Companion schreibt dafür eine Kopie der Demo um; die Original-Demo und dein Live-Spiel bleiben unberührt. Getauschte Waffen tragen das Namensschild „www.TecMon.Online“. Messer und Handschuhe je Seite (T/CT), alte Skins mit altem Waffenmodell, Original-Sticker auf Wunsch, der Killfeed zeigt das getauschte Messer. Standardmäßig aus, Einschalten nur nach bestätigtem Hinweis.
- **Agenten-Tausch und Huhn-Modus:** je Spieler und Seite ein anderer Agent fürs ganze Video, mit passenden Handschuhen. Als Experiment wird der Spieler zum Huhn, mit wählbarer Größe, Rasse und Farbe. Beides schreibt der eigene TecMon-Demo-Rewriter in dieselbe Demo-Kopie.

Grenzen: höchstens 40 Szenen und 20 Minuten Spielzeit pro Auftrag. Steam und CS2 müssen installiert sein, und CS2 darf während der Aufnahme nicht schon laufen.

### Highlight-Video nach dem Match

Standardmäßig aus. Eingeschaltet fragt TecMon nach einem fertigen Premier-, Wettkampf- oder Wingman-Match, sobald du wieder im Hauptmenü bist: „Neues Highlight-Video erstellen?“. Die Frage ist ein eigenes kleines Fenster und nimmt CS2 keinen Fokus. Nach „Ja“ lädt der Companion die Demo deines letzten Matches, sobald du CS2 schließt, ohne Sharecode. Die TecMon-Seite wählt deine besten Szenen (höchstens 3 Minuten), nimmt sie mit deinem zuletzt benutzten Stil auf und lädt das Video hoch:

- angemeldet: öffentlich zu YouTube und zusätzlich in deinen gespeicherten Discord-Webhook,
- nicht angemeldet: nur in den Discord-Webhook (bis 10 MB).

Hochladen macht nur die Webseite mit den Einstellungen in deinem Browser. Der Companion bekommt keine YouTube- oder Discord-Zugangsdaten.

### Clip-Puffer für alle Spiele

Standardmäßig aus. Eingeschaltet nimmt TecMon den Bildschirm laufend auf und behält nur die letzten 10 bis 120 Sekunden. **Strg+Alt+T** speichert sie als Clip. Die Aufnahme nutzt wenn möglich die Grafikkarte (NVENC, AMF, Quick Sync). „Branding erstellen“ setzt Logo, Titel und Abspann; nur gebrandete Clips kann TecMon.online abholen und zu YouTube hochladen. Kein Hook, keine Injektion, kein Mitlesen der Tastatur.

### Spiele-Reiter: CS2

Diese Funktionen gehören zum Spiel-Paket CS2 (standardmäßig installiert, unter „Pakete“ entfernbar):

- **Rundentipps:** Hinweise in der Kaufzeit (Wirtschaft, Kauf-Check, Spray-Muster der gekauften Waffe, Map-Übersicht mit Callouts), nach deinem Tod, zur Halbzeit und am Matchende. Höchstens 3 Tipps pro Kaufzeit; sobald die Runde läuft und du lebst, ist TecMon still. Ausnahme sind die Live-Anzeigen (Bomben-Timer und -Vorschau nach dem Plant, Kill-Zähler, Magazin): stehende Werte ohne neue Tipps. Jede Tippart lässt sich einzeln abschalten.
- **Tipps aus „Meine Stats“:** Öffnest du auf der Webseite „Meine Stats“, schickt sie eine Zusammenfassung deiner eigenen Matches (pro Map, dazu Gewohnheiten wie Eröffnungsduelle, Trades, Kopftreffer, Granaten und deine 8 meistgenutzten Waffen). Daraus kommen persönliche Tipps. Die Daten bleiben lokal in `insights.json` und lassen sich löschen.
- **Fadenkreuz-Editor:** Vorschau, Vorlagen, CS2-Fadenkreuz-Code übernehmen, speichern als `tecmon_crosshair.cfg`.
- **Fadenkreuz-Overlay:** ab 0.49.0 unabhängig vom CS2-Paket unter Werkzeuge; siehe oben. In 0.48.x weiterhin CS2-gebunden. Standardmäßig aus, Einschalten nach bestätigtem Hinweis.
- **Fertige Configs:** 16 cfgs zum Speichern mit einem Klick, etwa Pro-Viewmodel, alle stumm per Taste, Springen aufs Mausrad oder Granaten-Training. Jede ist eine eigene Datei `tecmon_cfg_<name>.cfg`; deine Sensitivity und fremde cfgs bleiben unverändert.
- **Chat-Übersetzer (ab 0.46.0):** liest den CS2-Chat aus `console.log` (Startoption `-condebug`), übersetzt offline mit Bergamot, Antworten per Zwischenablage oder eigener cfg-Taste, optional als Overlay über dem Chat.
- **Quiz:** Callout-Quiz und Waffenpreis-Quiz.

Die Rundentipps nutzen nur Valves offizielle Game State Integration und nur deine eigenen Werte. Keine Gegnerdaten, keine Eingaben ans Spiel. Was CS2 per GSI über den eigenen Spieler und die Runde schickt (etwa Bomben-Timer und Bomben-Vorschau), darf TecMon nutzen. Bei FACEIT oder in Turnieren können eigene Regeln für Zusatzprogramme gelten, Bomben-Timer sind dort oft verboten. Darum ist die Bomben-Anzeige standardmäßig aus.

### Spiele-Reiter: Dota 2

Installierbares Paket mit Dota-2-Tipps über die offizielle Game State Integration: Last-Hit-Tempo, Gold für Buyback, beim Tod noch bereite Items, nicht ausgegebenes Gold und Match-Bilanz. Nur in Pausen, nach deinem Tod und am Matchende; nur eigene Werte, keine Karte, kein Roshan, keine Gegner. Dota 2 braucht dafür in Steam die Startoption `-gamestateintegration`. Valorant, Deadlock und Wardogs stehen als geplant in der Liste.

### Die TecMon-Figur

- **Desktopfigur:** TecMon schwebt als 3D-Figur über dem Desktop, mit Augen, die je Stimmung Farbe und Ausdruck wechseln. Standard ist das echte 3D-Modell, das sich flüssig dreht (High process); sparsamer sind die vorab gerenderten Bilder (Low process). Tipps erscheinen in einer goldenen Holo-Sprechblase, die CS2 nie den Fokus nimmt.
- **Rechtsklick: Schnellmenü** mit Kacheln (Einstellungen, Highlights, Clip speichern, Letzte Videos, Minispiele, TecMon.online), Schaltern für Highlight-Video nach dem Match, Rundentipps, Clip-Puffer und Figur sowie der Persönlichkeit. „Alle Optionen …“ öffnet das vollständige Menü.
- **Linksklick: Fenster mit zugeklappten Kategorien** Status & Videos, Figur & Start, CS2, Dota 2, Clips, TecMon und Spiel-Pakete; immer nur eine offen.
- **Figur & Start:** Darstellung (High/Low process), Umherfliegen, Animation, Im Vordergrund und „Mit Windows starten“. Alles bleibt über Neustarts gespeichert.
- **Persönlichkeit:** Super nett, Normal, Nerdy oder **HUAN-Modus (ab 18)** mit derbem Trashtalk über dein eigenes Spiel, nie über Personen. HUAN muss vor dem Einschalten bestätigt werden. Der Modus ändert nur den Ton der Tipps, nicht Inhalt oder Zeitpunkt.
- **Mit TecMon spielen:** Level, Laune, Energie und Freundschaft (lokal in `pet.json`), dazu Reaktionstest, Schere-Stein-Papier, Ziele treffen, Muster merken und Zahl raten.

### Automatische Updates

Der Companion sucht zwei Minuten nach dem Start und danach alle sechs Stunden nach einem neuen Release, prüft Manifest, Größe und SHA-256 und installiert es selbst. Nie während eines Downloads oder einer Aufnahme. Abschaltbar unter „Erweitert → Updates & Info“.

## So fängst du an

1. Setup von [tecmon.online/companion](https://tecmon.online/companion) installieren und den Companion starten. TecMon erscheint auf dem Desktop.
2. Auf tecmon.online den Companion einmal verbinden und die Seite im Companion freigeben.
3. Im Demo-Manager ein Match wählen, Szenen auswählen und „In CS2 aufnehmen“ klicken. Das fertige Video erscheint auf der Webseite und unter „Letzte Videos“.
4. Optional: im Fenster unter „Spiele“ Rundentipps, Highlight-Video nach dem Match oder Skin-Tausch einschalten, unter „Clips“ den Clip-Puffer.

Mehr Details zu Einrichtung, Aufnahme und Branding stehen in der [Anleitung](tools/cs2-companion/README.md). JSON-Import und manuelle Dateiauswahl gibt es weiter unter „Erweitert“.

## Sicherheit und Daten

- Keine YouTube-/Google-OAuth-Secrets, Refresh-Tokens, Website-Umgebungsdateien oder persönlichen Installationsdaten werden mitgeliefert. Der Companion braucht keinen Zugang zum TecMon-YouTube-Kanal.
- Zur Laufzeit erzeugt er lokale Zugangsdaten, etwa ein zufälliges Sitzungstoken für die lokale API. Diese Werte sind **keine öffentlichen Repository-Dateien**.
- Die API bindet an `127.0.0.1`. Die API prüft Host, Origin und Sitzungstoken. Webseiten müssen einmal im Companion freigegeben werden.
- Demos, Aufnahme und Kodierung laufen lokal. Eine Aufnahme startet nur nach ausdrücklicher Bestätigung. Rohclips ohne Branding gibt der Companion nicht heraus.
- Fremde Programme (CS2-Aufnahme-Plugin, boiler-writter, HLAE, FFmpeg, Video-Pakete) werden nur mit fester Prüfsumme genutzt. Bei Abweichung bricht der Companion ab. Das schützt vor beschädigten oder ausgetauschten Downloads, nicht vor jemandem, der den eigenen PC selbst verändert.
- Der Chat-Übersetzer liest nur `console.log` und übersetzt offline. Chattexte werden nicht gespeichert und nicht verschickt; geladen werden nur die Engine und die Modelle mit fester Prüfsumme.
- Rundentipps und Dota-2-Tipps lesen nur, was das Spiel selbst per Game State Integration schickt, und nur eigene Spielerdaten. Kein Speicherzugriff, keine Injektion, keine Eingaben an das Spiel.

Details, Grenzen und Hinweise für Reviewer: [SECURITY.md](SECURITY.md). Offener Code und bestandene Tests ersetzen kein unabhängiges Sicherheitsaudit.

## Windows herunterladen

Die einfachste Quelle ist [tecmon.online/companion](https://tecmon.online/companion): Die Seite verlinkt automatisch die neueste Version. Im [aktuellen GitHub-Release](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest) gibt es zwei getrennte EXE-Dateien:

- **TecMon-Companion-Setup-X.Y.Z.exe**: für neue Nutzer ohne vorhandene Installation. Enthält Companion und Node.js. Das Setup lädt HLAE und FFmpeg vom Originalanbieter mit SHA256-Prüfung nach; eine Datenbank oder ein Passwort braucht es nicht. Steam und CS2 müssen bereits installiert sein. Internetverbindung erforderlich.
- **TecMon-Companion-Update-X.Y.Z.exe**: für bestehende Installationen. Ersetzt nur Companion-Programmdateien und erhält Tools, Demos, Videos und Einstellungen. Meist brauchst du sie nicht, weil der Companion sich selbst aktualisiert.

Feste Links auf die jeweils neueste Version: [Setup](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest/download/TecMon-Companion-Setup.exe) und [Update](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest/download/TecMon-Companion-Update.exe). Prüfsummen und Update-Manifest beziehen sich auf die Dateien mit Versionsnummer.

Vor Installation oder Update den Companion schließen. Die Prüfsumme des Installers steht neben der EXE als `.sha256`; das Update hat ein eigenes JSON-Manifest und `SHA256SUMS.txt`. WebView2 Evergreen Runtime muss vorhanden sein; siehe [Build- und Laufzeitvoraussetzungen](BUILDING.md).

## Für Entwickler

### Aus Quellcode starten

Node.js ab Version 24; Steam und CS2 für echte Aufnahmen. Die Laufzeit hat keine npm-Abhängigkeiten. Die Entwicklungsabhängigkeiten werden nur für Build-Schritte gebraucht.

```sh
npm ci
npm test
npm start
```

Der Quellmodus startet die lokale Companion-Seite, richtet aber keine vollständige Toolchain ein. Native Dateiauswahl, Desktopfigur und verwaltete Installation brauchen den Windows-Build.

### Windows-Installer bauen

Siehe [BUILDING.md](BUILDING.md). Alle Launcher-, Installer- und Serverquellen sind enthalten. Drittanbieterpakete werden aus den dokumentierten Originalquellen geladen und gegen hinterlegte SHA256-Werte geprüft. Es liegen keine vorkonfigurierten Datenbanken oder fertigen Runtime-Binaries im Repository. Jeder Merge auf `main` mit neuer Version veröffentlicht automatisch ein Release.

### Browser-Bridge und Capabilities

Die Webseite prüft vor jeder Funktion, was der Companion unter `/bridge/state` meldet. Bestehende Capabilities werden nie geändert oder entfernt.

| Gemeldet | Capabilities |
| --- | --- |
| immer | `browser-demo-v1`, `xray-v1`, `insights-v1`, `insights-v2`, `demo-fetch-v1` |
| mit verwalteter Installation | `clips-v1`, `video-branding-v1`, `video-style-v1`, `video-filter-v1`, `video-filter-v2`, `kill-badge-v1`, `deathcam-label-v1`, `camera-points-v1`, `recorder-internal-v1` |
| zusätzlich mit eigener Engine | `camera-script-v1`, `camera-session-v1`, `camera-angle-v1`, `auto-highlights-v1`, `skin-swap-setup-v1` |
| zusätzlich mit mitgeliefertem Rewriter (`tecmon-demo-rewriter.exe`) | `agent-swap-v1`, `chicken-v1`, `chicken-breed-v1` |
| zusätzlich mit eingeschaltetem Skin-Tausch und mitgeliefertem Rewriter | `skin-swap-v1`, `skin-swap-v2`, `skin-side-v1`, `skin-legacy-v1`, `skin-stickers-v1` |

Stand 30.11.2026 · 0.61.0 / #153 gemergt: Capability-Tabelle unverändert.
Startfix, Effekt-Werkzeuge, größere Pinsel und passende 2D-/UV-Muster betreffen
nur die lokale Windows-Figur, ohne neue Website-Schnittstelle.

### Tests

`npm test` führt über 130 automatisierte Tests aus, darunter die Prüfung, dass Rundentipps und Dota-2-Tipps keine verbotenen GSI-Blöcke anfordern und die CFG-Sammlung nur erlaubte Befehle enthält. Bei jedem Release wird zusätzlich eine isolierte Windows-Neuinstallation getestet. Die Tests sind kein Nachweis, dass jede Demo mit jeder CS2-Version aufgenommen werden kann. Regeln für Beiträge stehen in [AGENTS.md](AGENTS.md).

## TecMon-Stil

Companion-Seite, Linksklick-Fenster, Schnellmenü und Sprechblase folgen denselben Designregeln wie tecmon.online. Sie gelten für jede neue oder überarbeitete Oberfläche:

- **Abgeschnittene Ecken statt Rundungen:** Karten, Knöpfe, Felder und Listenzeilen per `clip-path` mit `border-radius: 0`; die schräge Kante zeichnet ein Verlauf in Rahmenfarbe (`--cut`, `--edge`, `--fill` in `public/style.css`, Bereich `body.desktop-panel.holo`). Große Karten 16 px Schnitt, Zeilen 9 px, Knöpfe 7 px, Felder 6 px, Abzeichen 5 px.
- **Eckige Eingabefelder**, dunkle Fläche, dünner Rahmen; im Fokus wird die Kante Gold.
- **Farben:** Schwarz und Tiefviolett als Grund, Lila (`#a78bfa`) für Rahmen und Kanten, **Gold** (`#e8c573`) für Akzente mit Bedeutung. Große Karten tragen goldene Kanten an den zwei Hauptecken.
- **Aktive Wahl ist Gold:** gewählter Reiter als goldenes Parallelogramm, eingeschaltete Optionen und installierte Pakete mit goldener Kante. Nicht gewählte Optionen bleiben Lila oder neutral.
- **Hintergrund:** Sternenhimmel als allgemeiner Hintergrund (feine, versetzt funkelnde Sterne mit lila Glow), bei ausgeschalteter Animation stehend. Bestehende Fenster bekommen ihn bei der nächsten Überarbeitung.
- **Formen:** Statuspunkte als Raute, Reiter als Parallelogramm, keine Kreise und Pillen in neuen Bereichen.
- **Kategorien statt Reiter in kleinen Fenstern:** zugeklappte Abschnitte mit abgeschnittenen Ecken, Name in Gold und Versalien, kurzer Stand rechts, Raute als Pfeil (lila zu, gold offen); offene Kategorie mit goldener Kante, immer nur eine offen.
- **Bewegung:** Übergänge nur mit benannten Eigenschaften und den `--tm-dur-*`-Zeiten, nie `transition: all`. Drücken mit `scale(0.96)`, nie unter 0,95. Hover nur bei Maus (`@media (hover: hover) and (pointer: fine)`); breite Karten ändern nur die Farbe.
- **Bedienung:** Trefferflächen mindestens 40 px, Esc schließt Rückfragen, keine Windows-Standarddialoge während des Spiels, die Sprechblase nimmt CS2 nie den Fokus.
- **Marke:** vorhandenes TecMon-Logo und die TecMon-Figur, keine fremden Icons oder Marken-Overlays.

Die ausführliche Fassung mit Vorlagen steht auf der Webseite in `docs/tecmon-style.md` (Repo `tecmon`); die verbindliche Kurzfassung für dieses Repo steht in [AGENTS.md](AGENTS.md) unter „Oberfläche“. Neue Stilregeln werden an beiden Stellen eingetragen.

## Lizenzen und Herkunft

Der Companion-Quellcode steht unter der MIT-Lizenz. Beiträge, Fehlerberichte und Sicherheitsprüfungen sind willkommen. Dieses Repository enthält nur den Companion und seine Build-Werkzeuge, mit eigener Git-Historie; der private Website-Code wird nicht veröffentlicht. Das TecMon-Logo dient zur Kennzeichnung; die Lizenz gewährt keine Markenrechte.

Drittanbieter behalten ihre eigenen Lizenzen, einschließlich MIT, GPL und AGPL. Siehe [THIRD-PARTY-NOTICES.txt](tools/cs2-companion/windows/THIRD-PARTY-NOTICES.txt) und [dependency-manifest.json](tools/cs2-companion/windows/dependency-manifest.json). Wer Binärpakete weitergibt, muss deren Lizenz- und Quellcodepflichten erfüllen.

- Der Installer enthält Node.js mit seiner Lizenz; HLAE und FFmpeg lädt er bei Bedarf von den Originalanbietern.
- Das CS2-Aufnahme-Plugin stammt aus [CS Demo Manager von AkiVer](https://github.com/akiver/cs-demo-manager) (MIT). Der Companion lädt es bei der ersten Aufnahme vom festen Stand und prüft die Prüfsumme; der Ablauf der eigenen Engine folgt CS Demo Manager 3.20.1. Danke!
- boiler-writter (MIT) lädt der Companion beim ersten eigenen Download vom npm-Paket und prüft die feste Prüfsumme.
- Chat-Übersetzer: [bergamot-translator](https://github.com/browsermt/bergamot-translator) (MPL-2.0, unverändert) lädt der Companion beim ersten Einschalten vom npm-Paket mit fester Prüfsumme, die Übersetzungsmodelle der Bergamot-/Firefox-Translations-Projekte von `bergamot.s3.amazonaws.com` mit fester SHA-256. Die Modelllizenzen legt der Anbieter fest; vor einem öffentlichen Release nachprüfen.
- Skin-Tausch: Die Idee, Skins in einer Kopie der Demo zu tauschen, kommt aus dem Projekt CS2-nskinz von Lyan-edit. Der TecMon-Demo-Rewriter ist eine eigene Umsetzung ohne dessen Code und wird nicht nachgeladen.
- Radarbilder werden nicht mitgeliefert. Der Companion kopiert sie nur aus einem schon vorhandenen CS-Demo-Manager-Ordner (ältere Installation oder eigenes Programm) in seinen Datenordner; sonst zeigen die Tipps nur Text.
- Der eigene Demo-Rewriter für Agenten- und Skin-Tausch (`native/tecmon-demo-rewriter`, MIT) nutzt die Bibliothek [source2-demo von Artem Rupasov](https://github.com/Rupas1k/source2-demo) (MIT oder Apache-2.0). Danke!

## Versionsverlauf

Neueste Version zuerst.

### Neu in 0.44.0: Flüssige 3D-Figur, gespeicherte Einstellungen, Autostart

- Die Desktopfigur wird live aus dem 3D-Modell gezeichnet (eigener kleiner Software-Renderer
  in `TecMon.cs`, kein 3D-Framework, keine GPU-Treiber nötig). Das Modell entsteht aus
  `base.glb` mit `scripts/figure-3d/model.py`: Visier geglättet, auf etwa 28.000 Dreiecke
  vereinfacht, Texturen und LED-Gesichter in `windows/desktop-bot-model.zip` (Ressource `TecMonModel`).
  Neu gezeichnet wird nur, wenn sich Winkel oder Gesicht ändern; Schweben und Neigen laufen wie bisher.
- „Bilder · Low process“ nutzt die bisherigen 72 Drehbilder. Fehlt das Modell oder lädt es nicht,
  bleibt die Figur automatisch bei den Bildern.
- Figur-Einstellungen liegen in `desktop.json` (`GET /api/state` → `desktop`,
  `POST /api/desktop/settings`) und gelten nach Neustart und Update weiter.
- „Mit Windows starten“ setzt nur den Eintrag `TecMon Companion` unter
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`; Deinstallieren entfernt ihn.
- Linksklick-Fenster: Kategorien statt Reiter, Stand im Kopf, eine Kategorie offen.

### Neu in 0.43.0: CS2-Update mit Cobblestone und Live-Anzeigen

Siehe [Neu in 0.43.0](#neu-in-0430) oben.

### Neu in 0.42.2: Companion-Seite im TecMon-Stil

- Die lokale Seite unter `http://127.0.0.1:31977` sieht jetzt aus wie tecmon.online
  statt im türkisen Holo-Look: dunkler Sternenhimmel mit lila Glow, Karten und Knöpfe
  mit abgeschnittenen Ecken, lila Rahmen, Gold für die aktive Wahl und den Fokus,
  Reiter im erweiterten Modus als goldenes Parallelogramm. Funktionen bleiben gleich.
- Oben auf der Seite steht jetzt die neue 3D-Figur statt des alten Fliegers.
- Das Linksklick-Fenster der Figur bekommt denselben Sternenhimmel.
- Die Stilregeln stehen in `docs/tecmon-style.md` (Repo `tecmon`) und in der `AGENTS.md`.

### Neu in 0.42.0: Pro Looks und Intense Looks

Sechs Pro Looks und acht zusätzliche kräftige **Intense Looks** für Szenen und Branding (insgesamt 50 Filter). Die bisherigen Looks bleiben erhalten. Echte Filter-Testbilder, Originalvergleich und Auswahl je Szene auf der Webseite; die 14 neuen Kennungen nur mit `video-filter-v2`.

### Neu in 0.41.2: Kein CS2-Absturz mehr mit getauschten Skins

- Getauschte Waffen, Messer und Handschuhe bekamen eine Item-ID, die CS2 als
  „Faux-ID“ deutet und daraus eine unsinnige Waffe und Lackierung liest. Das konnte
  CS2 während der Aufnahme abstürzen lassen und die Handschuhe unsichtbar machen.
  Die IDs tragen jetzt eine eigene Markierung, die CS2 nicht so liest.

### Neu in 0.41.1: Killfeed zeigt das getauschte Messer

- Bei Messer-Kills eines Spielers mit getauschtem Messer zeigt der Killfeed jetzt das
  Symbol des neuen Messers, passend zur Seite (T oder CT). Andere Kills und Spieler ohne
  Messer-Wunsch bleiben unverändert.

### Neu in 0.41.0: Eigener Skin-Tausch

- Waffen-Skins, Messer und Handschuhe tauscht jetzt der eigene TecMon-Demo-Rewriter,
  der dem Companion schon beiliegt, zusammen mit Agenten und Hühnern in einem
  Durchgang. Es wird kein fremdes Programm mehr nachgeladen; das Einschalten braucht
  kein Internet.
- Messer und Handschuhe gelten je Seite. Auf der Seite ohne Wunsch bleiben die echten
  Handschuhe, auch nach dem Seitenwechsel. Ein eigenes Messer aus der Demo wird nur auf
  der gewählten Seite ersetzt.
- Alte Skins bekommen weiter das alte Waffenmodell, Sticker der getauschten Waffen
  verschwinden wie bisher (außer mit „Original-Sticker behalten“).

### Neu in 0.40.0: Ohne CS Demo Manager und ohne Datenbank

- Der CS-Demo-Manager-Rückfall ist entfernt. Download und Aufnahme laufen nur noch über die
  eigene TecMon-Engine, die sich in den letzten Versionen bewährt hat.
- Das Setup enthält weder CS Demo Manager noch PostgreSQL und fragt kein Passwort mehr ab.
  Es ist dadurch deutlich kleiner.
- Aufträge ohne Spieler-Slots (sehr alte Auswertungen) bekommen eine klare Meldung:
  Demo auf tecmon.online neu auswerten und erneut senden.
- Der Schalter „Eigene TecMon-Engine verwenden“, „CS Demo Manager öffnen“ und die
  Datenbank-Karte sind aus der Companion-Seite verschwunden.
- Radarbilder für die Rundentipps kopiert der Companion einmalig aus einer älteren
  Installation in seinen eigenen Ordner, damit sie erhalten bleiben.
- Bestehende Installationen behalten die alten Ordner `tools\csdm` und `tools\postgresql`
  sowie die alte Datenbank auf der Festplatte; der Companion startet sie nicht mehr. Wer Platz
  sparen will, kann sie nach dem Update löschen.

### Neu in 0.39.0: Handschuhe bei allen Agenten, Sticker auf Wunsch behalten

- Bei Agenten, deren Handschuh-Einstellung der Companion noch nicht kannte,
  wurde bei zweiteiligen Modellen (z. B. SAS, FBI, SEAL) die falsche Bodygroup
  geraten. Dann blieben die Standard-Handschuhe sichtbar statt der getauschten.
  Jetzt nimmt er wie bei allen bekannten Agenten die letzte Bodygroup.
- Neue Option je Spieler: „Original-Sticker behalten“ (`keepStickers`,
  Capability `skin-stickers-v1`). Ohne sie entfernt der Companion wie bisher
  die Sticker der echten Waffe.

### Neu in 0.38.0: Skins wie im Original, ohne fremde Sticker

- Viele ältere Skins (z. B. Dragon Lore, Howl, Gungnir) sind für das alte
  Waffenmodell gemacht. Die Webseite schickt dafür je Skin `legacy` mit
  (Capability `skin-legacy-v1`), und der Skin-Tausch stellt das passende Modell
  ein. Vorher lag die Textur auf dem neuen Modell und sah verzerrt aus.
- Hatte die echte Waffe Sticker, blieben sie nach dem Tausch drauf. Der eigene
  Rewriter entfernt jetzt die Sticker an allen Waffen mit getauschtem Skin
  (`clear_stickers`); andere Waffen bleiben unverändert.
- Prüfhilfe: `tecmon-demo-rewriter stickers <demo>` listet Waffen mit Stickern je Spieler.

### Neu in 0.37.0: Messer und Handschuhe je Seite

Im Skin-Tausch kann jeder Spieler jetzt als T und als CT ein anderes Messer und
andere Handschuhe bekommen, wie im echten Spiel. Die Webseite schickt dafür je
Eintrag `side` (`"t"` oder `"ct"`, Capability `skin-side-v1`); ohne Seite gilt
die Wahl wie bisher für beide Seiten.

### Neu in 0.36.2: Großer Stack für den Demo-Rewriter

Windows gibt einem Programm im Hauptthread nur 1 MB Stack. Bei großen Demos
endete der Agenten-Tausch deshalb mit „has overflowed its stack“. Der Rewriter
arbeitet jetzt in einem eigenen Thread mit 256 MB Stack.

### Neu in 0.36.1: Agenten-Tausch nach Skin-Tausch

- Scheitert der Agenten-Tausch auf der Skin-Kopie, versucht der Companion die
  umgekehrte Reihenfolge: erst Agenten in der unveränderten Demo (Handschuh-
  Bodygroups schon passend für die getauschten Handschuhe), dann die Skins.
- Das Protokoll zeigt jetzt die echte Fehlerzeile des Rewriters statt
  „keine Antwort“.

### Neu in 0.36.0: Hühner-Rassen und Zeus-Skins

- Huhn-Modus mit den Rassen aus CS2s Haustier-Update: Catalana (13 Farben),
  Polish (12), Silkie (9) und Küken (Capability `chicken-breed-v1`, je Szene
  `chickenLook` mit `breed` und `coat`). Die Farbe ist die Nummer der
  Materialgruppe des Modells; Farbnamen gibt es von Valve nicht. Modellpfade
  stehen nur im Rewriter. Hüte und Accessoires der Haustiere sind nicht dabei.
- Skin-Tausch kennt jetzt auch den Zeus x27.

### Neu in 0.35.0: Huhn-Modus (Experiment)

- Auf der Webseite lässt sich ein Spieler für das ganze Video in ein Huhn
  verwandeln, in Größe 0,5 bis 3 (Capability `chicken-v1`, je Szene
  `chicken`). Der eigene Demo-Rewriter setzt dafür das Huhn-Modell
  (`models/chicken/chicken.vmdl`) und die Größe in eine Kopie der Demo; die
  Original-Demo bleibt unverändert. Zusammen mit „Intro als eigene Szene davor“
  ergibt das ein Huhn-Intro.
- Experiment: Ob Animationen und Kamera mit dem Huhn sauber aussehen, ist noch
  nicht auf echten PCs geprüft.

### Neu in 0.34.0: Demos von Valve über den Companion laden

- Valve liefert Demos nur über http, eine https-Seite darf sie nicht direkt
  laden. Bisher reichte tecmon.online jede Demo über den eigenen Server durch.
  Ist der Companion verbunden, holt jetzt dieser PC die Demo bei Valve und gibt
  sie an den Browser weiter (Capability `demo-fetch-v1`,
  `GET /bridge/demo-fetch?url=`). Erlaubt sind nur Links auf Valves
  Replay-Server, höchstens zwei Downloads gleichzeitig; gespeichert wird nichts.

### Neu in 0.33.2: Linksklick-Fenster mit abgeschnittenen Ecken

- Enthält die Änderung aus 0.32.8 (siehe unten), die noch nicht veröffentlicht
  war: Das Linksklick-Fenster der Figur hat jetzt den TecMon-Stil mit
  abgeschnittenen Ecken.

### Neu in 0.33.1: Update mit Demo-Rewriter repariert

- Die Update-Datei für 0.33.0 brach mit „Unzulässiger Update-Pfad.“ ab, weil
  sie `tecmon-demo-rewriter.exe` nicht einspielen durfte. Die Datei ist jetzt
  erlaubt.
- Die Update-Datei prüft jetzt alle Pfade, bevor sie etwas schreibt; ein
  abgelehnter Eintrag hinterlässt kein halbes Update mehr.

### Neu in 0.33.0: Agenten-Tausch und reparierte Handschuhe

- Neuer eigener TecMon-Demo-Rewriter (`tecmon-demo-rewriter.exe`, Quellcode in
  `native/tecmon-demo-rewriter`). Er liegt dem Companion bei, nichts wird
  nachgeladen.
- Auf der Webseite lässt sich je Spieler ein Agent für T und CT wählen
  (Capability `agent-swap-v1`). Aufgenommen wird aus einer Kopie der Demo, die
  danach gelöscht wird.
- Handschuhe aus dem Skin-Tausch änderten bei manchen Agenten Kopf oder
  Variante, weil feste Bodygroups gesetzt wurden. Der Rewriter stellt die
  Bodygroups jetzt so ein, wie CS2 sie für das jeweilige Modell selbst setzt.
  Die Werte lernt er aus der Original-Demo und merkt sie sich in
  `agent-looks.json`; für noch unbekannte Agenten schätzt er und sagt das im
  Protokoll.

### Neu in 0.32.8: Linksklick-Fenster mit abgeschnittenen Ecken

- Das Fenster, das ein Linksklick auf die Figur oder das Tray-Symbol öffnet,
  hat jetzt denselben TecMon-Stil wie der Setup-Assistent auf tecmon.online:
  Karten, Knöpfe, Reiter, Felder und Listen mit abgeschnittenen Ecken, lila
  Kanten und goldenen Akzenten. Der aktive Reiter ist ein goldenes
  Parallelogramm, die Knöpfe × und − oben im Fenster haben ebenfalls
  abgeschnittene Ecken. Funktionen ändern sich nicht.

### Neu in 0.32.7: Echte cs2.exe wird geprüft

- Der Companion startet und benutzt nur noch eine echte `cs2.exe` von Valve.
  Geprüft wird beim Start, bei der Einrichtung und direkt vor jedem Start von
  CS2 für eine Aufnahme: Verknüpfungen (Symlinks, Junctions) werden bis zur
  echten Datei aufgelöst, Hardlinks abgelehnt, die Datei muss im CS2-Ordner
  einer Steam-Bibliothek neben `appmanifest_730.acf` liegen und eine gültige
  digitale Signatur von Valve tragen. Eine umbenannte andere exe wird so nicht
  mehr gestartet.
- Eine feste Prüfsumme gibt es bewusst nicht, weil sich die `cs2.exe` mit
  jedem CS2-Update ändert. Wird eine Datei abgelehnt, steht der Grund im
  Companion-Fenster bei „CS2“.

### Neu in 0.32.6: Spiele-Reiter aufgeräumt

- Im Companion-Fenster (Linksklick auf die Figur) zeigt der Reiter „Spiele“
  jetzt je Spiel einen aufklappbaren Punkt. Unter „CS2“ liegen sortiert:
  Highlights nach dem Match, Skin-Tausch für Videos, Rundentipps, Fadenkreuz &
  Overlay, Configs und Quiz. Darunter folgt „Dota 2“. Was auf- oder zugeklappt
  ist, merkt sich das Fenster.
- In den Configs sind die Gruppen (Pro, Komfort & Binds, Sound, HUD & Radar,
  Training) Dropdowns mit Anzeige, wie viele davon aktiv sind; die Einträge
  sind alphabetisch sortiert.

### Neu in 0.32.6: Skin-Tausch-Auftrag je Seite

- Messer und Handschuhe gehen jetzt je Seite an den Demo-Rewriter (T: 59/5028, CT: 42/5029).
  Vorher wurden Messer mit „ANY“ übergangen.
- Ein eigenes Messer aus der Demo wird nicht mehr als Quelle mitgeschickt. Der Rewriter lehnte
  das ab und der ganze Skin-Tausch (auch Waffen wie die Scout) schlug fehl; er ersetzt ohnehin
  jedes Messer des Spielers.

### Neu in 0.32.5: Messer-Tausch korrigiert

- Hat der Spieler in der Demo schon ein besonderes Messer und bekommt dasselbe
  Messer mit neuer Lackierung, wird es jetzt auch wirklich getauscht.

### Neu in 0.32.4: Augenbrauen und Augenfarben

- Die Augen der Figur haben Brauen, eine feine Kontur, einen hellen Kern und
  zwei Glanzpunkte.
- Jeder Ausdruck hat seine Farbe: fertig golden, böse rot, traurig blau, beim
  Arbeiten cyan, verliebt pink, schwindelig grün, verwirrt orange, müde lila.

### Neu in 0.32.3: Animierte Augen

- Während ein Video entsteht, dreht sich neben den Augen ein Lade-Ring, die Punkte
  laufen mit und der Blick wandert leicht (4 Einzelbilder, wie ein GIF).
- Im Leerlauf schaut die Figur ab und zu ruhig nach links und rechts.

### Neu in 0.32.2: Neue Augen für die Figur

- Die Figur hat ruhige, leuchtende Roboter-Augen statt der bisherigen
  Holo-Gesichter: abgerundete Visier-Augen mit leicht gesenktem Lid, kleiner Mund.
  Beim Video-Erstellen schaut sie konzentriert mit Lade-Ring, fertig mit Sternenaugen.

### Neu in 0.32.1: Figur sagt, was sie gerade am Video macht

- Während ein Video entsteht, zeigt die Figur eine Sprechblase mit dem aktuellen
  Schritt, etwa „Aktuell arbeite ich am Video-Branding, das dauert kurz …“
  (Download, Vorbereitung, Aufnahme, Branding, fertig). Die Blase bleibt stehen,
  bis der nächste Schritt kommt; ein Klick blendet sie aus. Sie nimmt CS2 nie
  den Fokus.

### Neu in 0.32.0: Messer und Handschuhe im Skin-Tausch (Versuch)

- Mit eingeschaltetem Skin-Tausch meldet der Companion `skin-swap-v2`: Auf
  tecmon.online lassen sich je Szene auch ein Messer (Modell und Skin) und
  Handschuhe wählen. Der Rewriter ersetzt dafür die Standard-Messer und
  -Handschuhe beider Seiten in der Demo-Kopie; ein eigenes Messer aus der Demo
  wird mit ersetzt. Für Messer liest er die Modelle aus der installierten CS2
  (`game/csgo`). Versuchsfunktion: bitte im fertigen Video prüfen.
- Agenten-Skins kann der Rewriter nicht tauschen.

### Neu in 0.31.1: Skin-Tausch von der Webseite einschalten

- Der Skin-Tausch lässt sich jetzt auch direkt auf tecmon.online im Demo-Manager
  einschalten (Capability `skin-swap-setup-v1`, `GET/POST /bridge/skins`). Den
  Hinweis bestätigst du dort genauso wie auf der Companion-Seite.

### Neu in 0.31.0: Skin-Tausch für Videos (Zusatz-Addon)

- **Skin-Tausch** (Companion-Seite → Spiele → „Skin-Tausch für Videos“): zeigt in
  einer Video-Szene einen anderen Waffenskin. Auf tecmon.online trägst du im
  Demo-Manager je Szene Waffe, Skin-ID, Abnutzung und Muster ein. Vor der Aufnahme
  schreibt der Companion eine Kopie der Demo um und nimmt daraus auf; die
  Original-Demo bleibt unverändert, nichts läuft im Spiel oder im Live-Match.
- Standardmäßig aus, Einschalten nach bestätigtem Hinweis. Getauschte Waffen tragen
  das Namensschild „www.TecMon.Online“, damit niemand den Skin für echten Besitz hält.
- Den Tausch machte bis 0.40 ein externer Demo-Rewriter, den der Companion beim
  Einschalten geprüft nachlud. Seit 0.41.0 macht ihn der eigene TecMon-Demo-Rewriter.

### Neu in 0.30.0: CFG-Sammlung und Fadenkreuz-Overlay

- **CFG-Sammlung** (Companion-Seite → Spiele → „Fertige CS2-Configs“): fertige
  cfgs zum Speichern mit einem Klick, z. B. Pro-Viewmodel, NiKos Einstellungen,
  alle stumm per Taste, Gegner stumm per Taste, Chat ausblenden, Springen aufs
  Mausrad, Messer in der linken Hand, ohne Musik, Netzwerk-Anzeige, Radar und
  Granaten-Training für den eigenen Server. Tasten für Binds wählst du aus einer
  Liste. Jede cfg ist eine eigene Datei `tecmon_cfg_<name>.cfg`; in CS2 lädst du
  sie einmal mit `exec tecmon_cfg_<name>`. Deine Sensitivity bleibt unverändert.
- **Fadenkreuz-Overlay** (Karte „Dein CS2-Fadenkreuz“): zeigt dein Fadenkreuz als
  eigenes, durchklickbares TecMon-Fenster in der Bildschirmmitte. Standardmäßig aus;
  vor dem Einschalten bestätigst du einen Hinweis (eigenes Risiko, keine Haftung für
  Sperren). Es erscheint nur, wenn CS2 im Vollbild-Fenstermodus vorn liegt, und
  greift nicht in CS2 ein.

### Neu in 0.29.0: Deathcam mit Namen

- **Deathcam-Schriftzug:** Bei einer Deathcam-Aufnahme steht oben mittig
  „DEATHCAM: Name“ des Spielers, der stirbt. Die Webseite schickt vorher immer
  ein kurzes Intro von vorn auf den Sterbenden, danach folgt die Sicht des
  Killers. Der Name kommt nur als gesperrte Textdatei ins Video
  (Capability `deathcam-label-v1`).

### Neu in 0.28.0: Neues Schnellmenü und Fenster mit Reitern

- **Rechtsklick auf die Figur** öffnet ein eigenes TecMon-Schnellmenü statt
  verschachtelter Windows-Menüs: Kacheln für Einstellungen, Highlights, Clip
  speichern, Letzte Videos, Minispiele und TecMon.online, Schalter für
  Highlight-Video nach dem Match, Rundentipps, Clip-Puffer und Figur, dazu die
  Persönlichkeit. Alles Weitere unter „Alle Optionen …“. Esc schließt.
- **Linksklick-Fenster** mit Reitern (Start, Spiele, Clips, TecMon, Pakete)
  statt einer langen Liste. Sprünge aus dem Menü öffnen den passenden Reiter.

#### Mehr Persönlichkeit

- Neue Sprüche je Modus, eigene Sprüche zu Waffen in den Spray-Tipps und zu
  Quiz und Preisfrage (direkt unter dem Ergebnis). Gleiche Sprüche kommen nicht
  direkt hintereinander.
- **HUAN-Modus ab 18:** derber Trashtalk über dein eigenes Spiel, ohne
  Beleidigungen von Menschen. Vor dem Einschalten fragt TecMon einmal nach.
- Ab und zu ein Spruch, wenn du gerade nicht spielst. Läuft CS2 oder Dota 2 im
  Vordergrund oder eine Aufnahme, bleibt TecMon still.
- Neue Spray-Hinweise für P90, SSG 08 und Negev, Kartentipps für Anubis und
  Vertigo.
- Im Menü „Alle Optionen …“ bleiben Untermenüs bei Schaltern offen, „Companion
  beenden“ ist rot markiert.

#### Update-Knopf mit Rückmeldung

- Nach „Ja“ beim Update zeigt die Figur „Update wird geladen …“ und danach das
  Ergebnis oder den Fehler, statt still zu bleiben.
- Jeder Update-Schritt und jeder Fehler steht im Protokoll
  (`%LOCALAPPDATA%\TecMon\Logs\companion.log`). Die Statusabfrage der Datenbank
  hat ein Zeitlimit, damit das Update nicht hängen bleibt.
- Update und Beenden funktionieren auch, wenn PostgreSQL oder CS Demo Manager
  vom PC entfernt wurden. Die eigene TecMon-Engine braucht beides nicht.

### Neu in 0.27.0: Frage schon im Hauptmenü, Menü mit Buttons

- **Highlight-Frage direkt nach dem Match:** Ist „Nach dem Match Highlight-Video
  anbieten“ an, fragt TecMon jetzt schon, sobald du nach einem fertigen Match
  wieder im CS2-Hauptmenü bist. Die Frage ist ein eigenes TecMon-Fenster unten
  rechts mit „Ja, Video erstellen“ und „Nein“ und nimmt CS2 keinen Fokus. Nach
  „Ja“ lädt der Companion die Demo, sobald du CS2 schließt.
- **Prüfanzeige:** Die Companion-Seite zeigt unter „Nach dem Match“, wann zuletzt
  Daten von CS2 kamen und welches Match erkannt wurde. Kommt nichts an, CS2 nach
  dem Einschalten einmal neu starten.
- **Figurmenü und Companion-Seite im TecMon-Stil:** Menüeinträge sehen aus wie
  Buttons und geben beim Klick sichtbar nach, Hover nur mit Maus, Esc schließt
  Rückfragen.

### Neu in 0.26.1: Kein „401 Nicht autorisiert“ nach Updates

- Startet der lokale Dienst neu, etwa nach einem automatischen Update, holt sich
  die Figur den neuen Sitzungsschlüssel selbst und wiederholt die Aktion. Die
  Companion-Seite im Fenster lädt sich dabei einmal neu.

### Neu in 0.26.0: Highlight-Video nach dem Match

- **Noch nicht ausgewertete Matches** (Capability `recent-matches-v1`, seit 0.48.0):
  letzte eigene Matches über Steam für „Meine Stats“ auf tecmon.online; beim Schließen
  von CS2 fragt TecMon „Stats hochladen?“ (abschaltbar).
- **Automatisches Highlight-Video** (Capability `auto-highlights-v1`, standardmäßig
  aus): Rechtsklick auf die Figur → Games → CS2 → „Nach dem Match Highlight-Video
  anbieten“ oder auf der Companion-Seite einschalten. Nach einem fertig gespielten
  Premier-, Wettkampf- oder Wingman-Match prüft der Companion, sobald eine Minute
  lang keine Spieldaten mehr kommen, ob `cs2.exe` noch läuft (danach jede Minute).
  Ist CS2 zu, fragt die Figur: „Neues Highlight-Video erstellen?“
- Bei „Ja“ holt der Companion die Demo deines letzten Matches über dein Steam,
  **ohne Sharecode**, und öffnet die TecMon-Seite. Sie wählt deine besten Szenen,
  startet die Aufnahme mit deinem zuletzt benutzten Stil und lädt das fertige Video
  zu YouTube hoch und postet es in Discord, wenn beides im Browser eingerichtet ist.
- Genutzt werden nur Map, Modus, Matchphase und die eigene SteamID aus der
  offiziellen CS2-Schnittstelle. Die Funktion legt dieselbe GSI-Datei an wie die
  Rundentipps und entfernt sie beim Ausschalten wieder, wenn die Tipps aus sind.

### Neu in 0.25.0: Animiertes Overlay, Filter und bessere Bildqualität

- **Animiertes Gameplay-Overlay (HUD v2):** Der Rahmen oben liegt eng an den
  Spielerbildern und umfasst jetzt auch die Waffenzeile. Kräftigere Farben und
  dickere Linien mit Leuchten; die Farben wechseln langsam zwischen Cyan und Lila,
  sonst bewegt sich nichts. Kommt aus dem Video-Paket `TecMon-Motion-v4.json`
  (feste Prüfsummen); ohne Paket bleibt das bisherige Overlay.
- **Kill-Anzeige im Video** (Capability `kill-badge-v1`): links neben dem TecMon-Logo
  erscheint bei jedem Kill des Szenen-Spielers ein Tab in derselben Form wie das Logo:
  „1K · KILL“, „2K · DOUBLE KILL“ bis „ACE · ALL 5 ENEMIES“ (englisch), mit „HEADSHOT“. Die Webseite schickt nur Ticks und Zahlen, die Wörter stehen fest im Companion.
- **36 voreingestellte Filter** (Capability `video-filter-v1`): je Szene ein
  Filter nur auf das Gameplay, das Overlay bleibt unverändert. Optional ein eigener
  Filter für Intro, Titelbild, Spielerwechsel und Outro. Die Webseite schickt nur
  die Kennung, die Filterketten stehen fest im Companion.
- **Bessere Bildqualität:** Aufnahme mit CRF 16, Zwischenschritte mit CRF 16
  (`fast`), Endmontage mit CRF 17 (`medium`). Alle Videos tragen ihren Farbraum
  (BT.601-Matrix), damit YouTube die Farben nicht blasser umrechnet.

### Neu in 0.24.0: Esport-Titelbild und Esport-Spielerwechsel

- **Animiertes Esport-Titelbild:** Nach dem TecMon-Intro schlagen Seitenpaneele
  und ein goldenes Banner ein, das Logo fällt oben hinein. In der Mitte des
  Banners stehen Titel bzw. Spielername, darüber die Map, darunter die Spieler.
  Dahinter läuft das Sternennetz der Webseite. Danach wischt das Bild als
  schräger Streifen nach links weg, dunkellila und goldene Streifen folgen und
  geben das Gameplay frei (3,8 s, darunter steht das erste Bild der ersten Szene).
- **Neuer Spielerwechsel ohne Figur:** Drei schräge Paneele (Gold, Dunkellila, Navy)
  wischen über das Bild, in der Mitte erscheint der nächste Spieler, dann wischen
  sie wieder heraus (2,8 s). Gilt für beide Video-Stile. Beide Clips sind
  programmiert, vor Greenscreen gerendert und werden ohne grüne Ränder freigestellt.
- **Neues Video-Paket `TecMon-Motion-v2.json`** mit neuen festen Prüfsummen; das
  alte v1-Paket wird aus dem Branding-Ordner gelöscht.

### Neu in 0.23.0: Animiertes Intro, Spielerwechsel und Outro

- **Neues TecMon-Intro im Highlight-Video:** TecMon schwebt ins neblige
  Neon-Raster, scannt mit lila Strahl, das goldene Logo baut sich auf und er
  zwinkert (6,5 s). Danach die Titelkarte mit Spielern und Map (2,5 s, ab 0.24.0 Esport-Titelbild).
- **Zwei Video-Stile zur Auswahl:** „Neon-Raster“ (A) und „Hologramm“ (B, TecMon
  fliegt durch einen Lichttunnel und projiziert das Logo als Hologramm). Die
  Webseite wählt per `branding.style` (`"a"`/`"b"`) im Auftrag, sobald der
  Companion `video-style-v1` meldet; ohne Angabe gilt A.
- **Neuer Spielerwechsel im Teamvideo:** vor Greenscreen erzeugt und über das
  Gameplay gelegt. A: Lichtspur mit Partikeln, B: TecMon fliegt auf die Kamera
  zu. Darin erscheint der Name des nächsten Spielers.
- **Animiertes Outro:** TecMon winkt und fliegt davon, das Logo bleibt stehen,
  darunter Website und Kanal, dann Abblende.
- **Weiche Übergänge statt harter Schnitte:** Intro, Titelkarte, Szenen,
  Spielerwechsel und Outro werden ineinander überblendet (0,3–0,5 s, Bild und
  Ton). Dafür wird das fertige Video einmal neu kodiert. Ohne Video-Paket bleibt
  die bisherige Montage.
- **Geprüft wie das übrige Branding:** Alle Videos kommen als eigenes Paket
  `TecMon-Motion-v1.json` (rund 11,5 MB, heute v3) von einer festen Release-Adresse und haben
  feste SHA256-Prüfsummen. Weicht etwas ab, bricht der Auftrag ab. Ist das Paket
  offline nicht erreichbar, nutzt der Companion das bisherige statische Intro.

### Neu in 0.22.1: Neue Augen für TecMon

- **Neue Gesichter statt LED-Punkten:** Kräftig leuchtende lila Augen und
  Münder für alle 20 Ausdrücke, etwa Herzaugen, Spiralaugen, Sonnenbrille,
  Tränen und rosa Wangen. Dazu kommen Zeichen neben dem Kopf: Zz beim
  Schlafen, Ausrufezeichen beim Staunen, ein Fragezeichen bei Verwirrung,
  Herzen und Funkeln.

### Neu in 0.22.0: Dota-2-Paket

- **Dota 2 ist jetzt ein installierbares Paket** unter „Games“. Es bringt
  Dota-2-Tipps über die offizielle Game State Integration von Valve und gehört
  zur neuen Dota-2-Replay-Seite auf TecMon (Stats und jeder Item-Kauf mit Zeit).
- **Nur eigene Werte:** Die cfg fordert nur `provider`, `map`, `player`, `hero`
  und `items` an. Keine Gebäude, keine Minimap, kein Roshan, keine Kuriere, keine
  Draft- oder Gegnerdaten. Nachrichten mit Daten beider Teams (Zuschauer, Replay)
  werden verworfen.
- **Nur in Pausen:** vor dem Horn, in Spielpausen, nach deinem Tod und am
  Matchende. Solange du lebst und das Spiel läuft, ist TecMon still. Höchstens
  drei Tipps je Pause. Inhalte: Last-Hit-Tempo, Gold für Buyback ab Minute 25,
  beim Tod noch bereite aktive Items, nicht ausgegebenes Gold, Match-Bilanz.
  Jede Tippart lässt sich einzeln abschalten.
- **Standardmäßig aus**, mit eigenem Token. Die cfg landet in
  `dota 2 beta\game\dota\cfg\gamestate_integration` und wird beim Ausschalten
  oder Entfernen des Pakets gelöscht. Dota 2 braucht dafür in Steam die
  Startoption `-gamestateintegration`.

### Neu in 0.21.0: Clip-Puffer für alle Spiele

- **Die letzten Sekunden als Clip:** Im Fenster unter „Clips“ oder per
  Rechtsklick „Clips → Clip-Puffer eingeschaltet“ nimmt TecMon den Bildschirm
  laufend auf und behält nur die letzten 10 bis 120 Sekunden.
  **Strg+Alt+C** speichert sie als Clip. Das funktioniert in jedem Spiel.
- **Kein Eingriff ins Spiel:** FFmpeg liest nur das Windows-Bild (Desktop
  Duplication, wie OBS). Kein Hook, keine Injektion, kein Mitlesen der
  Tastatur: Strg+Alt+C ist eine einzelne registrierte Taste. Die Rückmeldung
  kommt als Windows-Hinweis und nimmt dem Spiel nicht den Fokus.
- **Standardmäßig aus:** Der Zwischenspeicher wird beim Ausschalten, beim
  Beenden und beim nächsten Start gelöscht. Gespeicherte Clips liegen im
  Datenordner unter `Clips`.
- **Grafikkarte zuerst:** Die Aufnahme versucht NVENC, AMF und Quick Sync und
  nimmt erst danach den Prozessor (x264).
- **Ton optional:** Für Spielton braucht Windows ein Aufnahmegerät wie
  „Stereomix“. Ohne Gerät sind Clips stumm.
- **TecMon-Branding:** „Branding erstellen“ setzt ein kleines Logo an den
  rechten Rand, zeigt Titel und Spiel in den ersten drei Sekunden und hängt
  den Abspann an. Wie beim Highlight-Branding nur mit geprüften Assets.
- **Hochladen auf der Webseite:** Fertige Clips mit Branding holt TecMon.online
  über die Browser-Verbindung (Capability `clips-v1`) und lädt sie zu YouTube
  hoch. Rohclips ohne Branding gibt der Companion nicht heraus.

### Neu in 0.20.0: Spiel-Pakete

- **Du entscheidest, welche Spiele TecMon nutzt:** Unter „Games“ steht jedes
  Spiel als Paket mit „Installieren“ oder „Entfernen“. CS2 ist installiert,
  Valorant, Dota 2 und Wardogs sind als geplant gelistet.
- **Entfernen löscht die Daten des Pakets:** Beim Entfernen von CS2 werden die
  Rundentipps ausgeschaltet und `gamestate_integration_tecmon.cfg`,
  `tecmon_crosshair.cfg`, `crosshair.json` und die übertragenen
  Webseiten-Daten (`insights.json`) gelöscht. Danach legt TecMon für CS2 keine
  Dateien mehr an, und Rundentipps, Fadenkreuz und CS2-Quiz verschwinden aus
  Menüs und Fenster. Wieder installieren geht jederzeit.
- **Aufnahme bleibt:** Die Highlight-Aufnahme für die Webseite gehört zum
  Companion und ist vom Paket nicht betroffen.
- **Rechtsklick:** „Games“ zeigt CS2 oder „CS2 installieren“, die geplanten
  Spiele und „Spiel-Pakete verwalten“.
- **Deadlock** steht als geplantes Paket in der Liste. Deadlock hat keine
  offizielle Schnittstelle für Live-Daten, deshalb gibt es im Companion noch
  keine Rundentipps. Die Replay-Auswertung (Scoreboard, Item-Käufe mit Minute,
  Todeskarte, Laufwege, Stats je Held und Item) läuft schon jetzt auf der
  Webseite im Browser; die Karte im Fenster weist darauf hin.

### Neu in 0.19.1: Spiele mit TecMon und Games-Menü

- **Spiele mit TecMon:** Das Menü heißt jetzt so. Vier neue Spiele kommen
  dazu: Ziele treffen (10 Ziele auf Zeit), Muster merken und Zahl raten.
  Bestwerte werden gemerkt.
- **Games → CS2:** Neues Rechtsklick-Menü für die CS2-Integrationen:
  Highlights aufnehmen, Rundentipps, Fadenkreuz einstellen, Callout-Quiz,
  das neue Waffenpreis-Quiz, letzte Videos und den Videos-Ordner. Alles, was zu
  CS2 gehört, steht nur noch dort. Weitere Spiele sind geplant. Im
  Linksklick-Fenster stehen diese Karten gesammelt unter „Games · CS2“.

### Neu in 0.19.0: Persönlichkeit, TecMon-Werte, Interaktionen und Spiele

- **Vier Persönlichkeiten:** Super nett, Normal, Nerdy und HUAN-Modus
  (frech und gemein). Umschaltbar im Rechtsklick-Menü unter „Persönlichkeit“
  und in der Karte „Dein TecMon“. Der Modus färbt auch die CS2-Rundentipps:
  Inhalt und Zeitpunkte bleiben gleich, nur der Ton ändert sich. Der
  HUAN-Modus stichelt nur über das eigene Spiel, nie über Personen.
- **TecMon-Werte:** Level und Erfahrung, Laune, Energie und Freundschaft.
  Energie und Laune sinken langsam mit der Zeit; Schlafen lädt Energie auf.
  Gespeichert lokal in `pet.json`.
- **Mit TecMon spielen:** Anstupsen, Witz, Kompliment, Trick (er dreht sich
  einmal im Kreis), Schlafen schicken und Aufwecken. Er antwortet in der
  Sprechblase mit passendem LED-Gesicht.
- **Spiele:** Reaktionstest, Schere-Stein-Papier und ein Callout-Quiz zu den
  CS2-Karten. Gewinnen gibt Erfahrung und gute Laune; Bestwerte werden gemerkt.
- **Menüs:** Rechtsklick hat die neuen Untermenüs „TecMon“, „Spiele“ und
  „Persönlichkeit“. Ein Spiel oder „Werte anzeigen“ öffnet das
  Linksklick-Fenster direkt an der richtigen Stelle.

### Neu in 0.18.3: Fadenkreuz-Editor, Linksklick-Fenster wie die Sprechblase, Figur bei Aufnahme sichtbar

- **Drehung ohne Schleier:** Die Überblendung zwischen zwei Blickwinkeln ist
  entfernt, weil sie einen Schleier nachzog. TecMon dreht sich jetzt schneller
  und springt sauber zwischen den 72 Blickwinkeln.
- **Fadenkreuz-Editor:** Neue Karte „Fadenkreuz“ mit Vorschau, Vorlagen,
  Länge, Abstand, Dicke, Umriss, Farbe, Punkt und T-Form. Ein vorhandener
  CS2-Fadenkreuz-Code (CSGO-…) lässt sich übernehmen. „In CS2 speichern“
  schreibt `tecmon_crosshair.cfg` in den CS2-cfg-Ordner; in CS2 einmal
  `exec tecmon_crosshair` in die Konsole tippen. Es ändert nur das CS2-eigene
  Fadenkreuz, es gibt kein Overlay über dem Spiel.
- **Linksklick-Fenster:** Gleiche Form wie die Rundentipp-Sprechblase
  (abgeschrägte Ecken, goldener Rahmen) mit dem umlaufenden lila Lichtstreifen.
  Es gleitet beim Öffnen kurz aus der Figur heraus, die Spitze zeigt immer
  auf TecMon, und wer das Fenster am Kopf verschiebt, nimmt die Figur mit.
- **Bei Aufnahme sichtbar:** Während einer Aufnahme oder eines Downloads bleibt TecMon auf dem Desktop
  sichtbar und schwebt mit dem „Arbeitet“-Gesicht. Hinter CS2 tritt er nur,
  solange das CS2-Fenster vorn liegt. Er läuft dabei mit etwa 20 Bildern pro
  Sekunde und fliegt nicht umher, damit die Aufnahme genug Rechenzeit hat.

### Neu in 0.18.2: Hellere Figur, 20 LED-Gesichter, flüssigere Drehung, Menü im TecMon-Stil

- **Heller:** Die 3D-Figur ist mit Umgebungslicht neu gerendert, auf einer
  mittleren Helligkeit: Gold und Metall sind gut erkennbar, ohne zu überstrahlen.
- **20 LED-Gesichter:** Hohe, runde LED-Augen, Blinzeln, Freude, Sprechen,
  dazu Zwinkern, Staunen, Herzaugen, Sternaugen, Lachen, Kuss, Zunge, Sonnenbrille,
  verwirrt, traurig, wütend, schwindelig und Schlafen. Beide Augen sitzen jetzt
  exakt auf gleicher Höhe (das Gesicht lag im Modell leicht schräg). Das alte,
  ins Modell eingeformte Lächeln und ein Leuchtpunkt am Kinn sind entfernt.
- **Ausdrücke im Alltag:** Ab und zu ein Zwinkern oder Herzaugen, wenn TecMon
  nichts zu tun hat; nach drei Minuten ohne Aktivität schläft er ein. Vor einem
  Tipp staunt er kurz, nach einem Tipp zum eigenen Tod schaut er mitfühlend,
  nach Lob mit Sternaugen.
- **Flüssigere Drehung:** Doppelt so viele Blickwinkel (alle 5°) und weiches
  Überblenden dazwischen. Die Einzelbilder werden beim Start einmal
  ausgeschnitten und das Fensterbild wiederverwendet; das spart Rechenzeit.
- **Menü:** Das Rechtsklick-Menü der Figur (und das Tray-Menü) hat den Look der
  Rundentipp-Sprechblase: dunkle Fläche, goldener Rahmen, lila Auswahl.
- **Linksklick-Fenster aufgeräumt:** Gleicher Stil wie Sprechblase und Menü.
  Kompakter Kopf, kürzere Karten; „Companion beenden“ und Hinweise stehen im
  Rechtsklick-Menü bzw. unter „Erweitert“.

### Neu in 0.18.1: Aufnahme nach dem CS2-Update repariert

Seit dem CS2-Update vom 11.11.2026 stürzte CS2 bei jeder Aufnahme etwa 14
Sekunden nach dem Start ab. Der Absturzbericht zeigt die Ursache im
CS2-Aufnahme-Plugin (Build vom 3.11.). Der Companion nutzt jetzt den
offiziellen Upstream-Build `3ba51c9d`, der nach dem Update neu gebaut wurde,
wieder mit fester SHA-256-Prüfsumme. Stürzt CS2 während einer Aufnahme ab,
nennt das Aufnahme-Protokoll das jetzt direkt mit dem Namen des
Absturzberichts statt nur „keine Rohaufnahme“.

### Neu in 0.18.0: 3D-TecMon mit LED-Gesicht

- **Neue 3D-Figur:** Der TecMon auf dem Desktop ist jetzt das 3D-Modell. Es
  wurde vorab in 36 Drehwinkeln gerendert, die Figur dreht sich darum rundum
  ohne 3D-Grafik im Companion. Fehlt das Bild, erscheint die bisherige Figur.
- **LED-Gesicht:** Das gemalte Gesicht ist durch eine LED-Punktmatrix ersetzt
  (normal, blinzeln, lächeln, sprechen, Aufnahme).
- **Flüssiger:** etwa 60 Bilder pro Sekunde, Bewegung nach Zeit statt pro
  Takt, weiches Schweben, Wiegen und gedämpftes Drehen.
- **In der Runde:** Läuft die Runde und du lebst (Rundentipps an), dreht sich
  die Figur zum Spiel und kehrt dir den Rücken zu. Kommt ein Tipp, dreht sie
  sich zu dir um, die Sprechblase erscheint und der LED-Mund spricht.
- **Freigestellte Sprechblase:** Die Sprechblase ist jetzt ein Fenster mit
  echter Transparenz je Pixel. Der dunkle Rand um Rahmen und Spitze ist weg,
  der lila Schein läuft weich aus. Sie nimmt CS2 weiterhin nie den Fokus.

### Neu in 0.17.3: Update aus dem Companion heraus funktioniert

Beim Update über den Knopf oder automatisch schloss sich der Companion, ohne
zu aktualisieren, und musste von Hand neu gestartet werden. Ursache: Der
Updater wurde als Kindprozess des lokalen Dienstes gestartet, und Windows
beendete ihn zusammen mit dem Dienst, auf dessen Ende er gerade wartete. Der
Updater läuft jetzt losgelöst, ersetzt die Programmdateien und startet den
Companion danach wieder.

Wichtig: Der Fehler steckt in den installierten Versionen bis 0.17.2. Auf
0.17.3 darum einmal mit der Update-EXE von der Release-Seite aktualisieren
(Doppelklick). Ab 0.17.3 klappen Updates aus dem Companion heraus.

### Neu in 0.17.2: Fehlerbehebung Video-Übernahme

Mit der eigenen TecMon-Engine kam die fertige MP4 nicht auf die Webseite
(„The "path" argument must be of type string“). Das Video wurde aufgenommen,
aber die Webseite konnte es nicht abholen. Jetzt klappt die Übernahme mit
beiden Engines. Bereits aufgenommene Videos liegen weiter im Datenordner unter
`Jobs` und erscheinen im Companion unter den letzten Videos.

### Neu in 0.17.1: Automatische Updates

- Der Companion sucht zwei Minuten nach dem Start und danach alle sechs Stunden nach einem neuen stabilen Release. Ein gefundenes Update wird mit denselben Prüfungen wie beim Klick (Manifest, Größe, SHA-256) selbst installiert, danach startet der Companion neu.
- Nie während eines Downloads, einer Aufnahme oder „Kamera im Spiel setzen“; dann beim nächsten Durchgang.
- Abschaltbar unter „Erweitert → Updates & Info“ (gespeichert in `updates.json`). Ausgeschaltet bleibt es beim Hinweis mit Klick.
- Von 0.17.0 auf 0.17.1 muss das Update noch einmal per Klick installiert werden, ab dann geht es automatisch.

### Neu in 0.17.0: Eigene TecMon-Engine (Vorschau)

- **Download ohne CS Demo Manager:** Sharecodes löst der Companion jetzt selbst über dein angemeldetes Steam auf (boiler-writter, MIT, beim ersten Download vom npm-Paket geladen und gegen die feste SHA-512-Prüfsumme geprüft). Die Demo kommt direkt von Valve und wird lokal entpackt.
- **Aufnahme ohne CS Demo Manager und ohne Datenbank:** Der Companion schreibt den Aufnahmeplan für das offizielle CS2-Plugin selbst, hängt das SHA-256-geprüfte Plugin nur für die Aufnahme ein, startet CS2 über HLAE und führt die Szenen mit FFmpeg zusammen. PostgreSQL startet dafür nicht.
- Die Befehlsfolge entspricht CS Demo Manager 3.20.1 (MIT). Spieler-Slots, Tickrate und Kamerapunkte kommen aus dem Auftrag der Webseite; dafür muss die Webseite den Slot mitschicken.
- **Rückfall:** Aufträge ohne Spieler-Slots (ältere Webseite) laufen automatisch weiter über CS Demo Manager. Schlägt der eigene Download fehl, übernimmt CS Demo Manager. Unter „Erweitert → Setup“ lässt sich die eigene Engine ganz abschalten.
- Läuft CS2 schon, bricht die Aufnahme ab, statt das Spiel zu beenden. Nach der Aufnahme wird nur die eigene Zeile aus `gameinfo.gi` entfernt, nicht eine alte Sicherung zurückgespielt.
- CS Demo Manager und PostgreSQL bleiben in diesem Release installiert. Sie werden erst entfernt, wenn die eigene Engine auf echten PCs geprüft ist.
- **Kamerafahrten und Verfolger-Kamera:** Ein TecMon-Skript für HLAE (`mirv_script_load`, ab HLAE 2.190) setzt die Kamera in jedem Bild. Eine Szene kann weich über bis zu 8 Punkte fahren oder dem Spieler mit Abstand, Höhe und optionalem Kreisen folgen. Der Plan im Skript besteht nur aus geprüften Zahlen des Auftrags. Über CS Demo Manager wird daraus ein fester Punkt bzw. die Egoansicht.
- **Spieler-Intro von vorn:** Die Verfolger-Kamera kann mit einem Startwinkel beginnen, etwa 180° für eine Kamera vor dem Gesicht des Spielers. Die Webseite nutzt das für ein kurzes Intro je Spieler (Capability `camera-angle-v1`). Das Modell und die Skins kommen in CS2 aus der Demo und lassen sich dort nicht tauschen.
- **Kamera im Spiel setzen:** Die Webseite kann CS2 mit der Demo am gewählten Zeitpunkt öffnen lassen. Mit der HLAE-Freikamera fliegen (WASD, R/F hoch/runter, Pfeiltasten schauen) und mit F8 Punkte merken. Nach dem Schließen von CS2 gehen die Punkte an die Webseite. Läuft mit eigenem CS2-Konfigurationsordner, deine Tastenbelegung bleibt unverändert; eine vorhandene `console.log` wird nur gelesen.
- Schon geladene Valve-Demos desselben Matches nutzt der Companion wieder, statt sie erneut zu laden.

### Neu in 0.16.1: Sprechblase im TecMon-Gold-Stil

- Die Sprechblase hat jetzt einen goldenen Rahmen mit abgeschrägten Ecken und einer Spitze zur Figur, eine dunkle Fläche, oben „TecMon“ in Gold mit Schließen-Kreuz und darunter die Tipp-Art mit farbigem Punkt.
- Ein lila Lichtstreifen läuft etwa alle drei Sekunden einmal um den Rahmen, solange die Sprechblase sichtbar ist. Außen liegt ein leichter lila Schein.
- Gestapelte Tipps derselben Runde stehen darunter, kleiner und mit eigener Überschrift.

### Neu in 0.16.0: Tipps aus deinen Demo-Stats und große Sprechblase

- **Mehr aus deinen Matches:** Ist der Companion verbunden, schickt „Meine Stats“ auf der Webseite jetzt zusätzlich deine eigenen Werte pro Map als Summen mit (Capability `insights-v2`): Eröffnungsduelle, getradete Tode, K/D je Seite, Zeit ohne Mitspieler in der Nähe, Bombe verloren und Solo-Plants, Schüsse aus der Bewegung, Kopftreffer, Granaten pro Runde, ungenutzte Granaten beim Tod, Team-, Gegner- und Selbst-Flashes, Flash-Assists, Teamschaden, Schaden pro Runde, Clutches, Runden mit 3+ Kills, Kills nach gewonnenen oder verlorenen Runden sowie Trefferquote und Headshots deiner 8 meistgenutzten Waffen. Daten anderer Spieler gehen nicht mit. Alles bleibt lokal in `insights.json`.
- **Über 20 neue Tipps:** Zu Beginn jeder Seite passt der erste Tipp zur Hälfte, die gerade beginnt (zum Beispiel „Als T liegt deine K/D bei 0,57, als CT bei 1,14 …“, „Mit der Bombe bist du in 8 von 20 Runden gestorben, ohne zu planten …“ oder als CT „Mit der M4A1-S triffst du 30 %, mit der M4A4 nur 18 %. Kauf dir lieber die M4A1-S.“). Danach kommen Gewohnheiten wie verlorene Eröffnungsduelle, wenig getradete Tode, Laufschüsse, niedrige Kopftrefferquote, AWP-Treffer, ungenutzte Granaten, Team- und Selbst-Flashes, Teamschaden und Tilt nach verlorenen Runden. Stärken werden gelobt: Clutches, Entry, Flash-Assists, hoher Schaden, Multi-Kills, Headshot-Quote einer Waffe. Etwa jede vierte Runde kann in der Kaufzeit eine weitere Erinnerung dazukommen. Jeder Tipp kommt höchstens einmal pro Match und erst bei genug Daten (zum Beispiel mindestens 10 Eröffnungsduelle oder 300 Schüsse). Hat eine Map zu wenige Matches, zählen alle Maps zusammen.
- **Spray-Tipp mit deiner Trefferquote:** Beim Waffenkauf steht unter dem Spray-Muster jetzt auch, wie oft du mit dieser Waffe triffst und wie viele deiner Kills damit Headshots sind.
- **Große Sprechblase:** Tipps derselben Runde sammeln sich in einer breiteren Sprechblase (bis zu 4, der neueste oben, ältere etwas gedimmt) statt sich gegenseitig zu ersetzen. Abschaltbar unter „Mehrere Tipps zusammen in einer großen Sprechblase“.
- Abschaltbar wie bisher über „Tipps aus deinen TecMon-Matches“. Ältere Webseiten schicken weiter `insights-v1`, das funktioniert unverändert.

### Neu in 0.15.0: Rundentipps mit Bildern

- **Spray-Muster beim Waffenkauf:** Kaufst du ein Gewehr oder eine SMG, zeigt die Sprechblase das Einschlagmuster der Waffe (Schuss 1, 10, 20, 30 markiert) und beschreibt, in welche Richtung du die Maus ziehen musst. Die Muster stammen aus dem Recoil Lab der Webseite (`spray-patterns.mjs`).
- **Map-Übersicht zu Beginn jeder Halbzeit:** Für Mirage, Dust II, Inferno und Ancient gibt es eine Radarkarte mit Bombenplätzen, Spawns und den bekanntesten Callouts. Die für deine Seite wichtigsten Spots sind gold markiert. Das Radarbild liest der Companion lokal aus der mitinstallierten CS-Demo-Manager-Version. Ohne dieses Bild erscheint nur der Text.
- **Neue Tipps:** früher Tod in den ersten 20 Sekunden, Lob für Runden mit 3 oder mehr Kills, genauere Spray-Beschreibungen.
- **Ruhig, sobald die Runde läuft:** Alle Hinweise kommen jetzt in der Kaufzeit, höchstens drei pro Kaufzeit. Der Kauf-Check erscheint 5 Sekunden vor Ende der Kaufzeit (dafür fordert die cfg zusätzlich `phase_countdowns` an; ausgewertet wird nur der Kaufzeit-Countdown, nie der Bomben-Countdown). Beginnt die Runde, werden offene Tipps verworfen und die Sprechblase blendet sich aus, solange du lebst.
- **Optionen:** Im Companion unter „Rundentipps → Optionen“ und per Rechtsklick auf die Figur („CS2-Rundentipps“) lässt sich jede Funktion einzeln abschalten: Wirtschaft, Kauf-Check, Map-Übersicht, Spray-Muster, Deine Matches, Team & Spielstand, Nach dem Tod, Gewohnheiten, Motivation, Zusammenfassung.
- **Deine Matches von der Webseite:** Öffnest du auf der Webseite „Meine Stats“, während der Companion verbunden ist, schickt die Seite eine kleine Zusammenfassung deiner analysierten Matches an den Companion (pro Map: Matches, Siege, Runden je Seite, Todespositionen). Gespeichert wird sie nur lokal in `insights.json`. Der Companion sagt dir dann zum Beispiel: „In deinen letzten 7 Matches auf Dust II bist du als T 9× bei Long A gestorben. Probier mal eine andere Route, zum Beispiel Short.“ und markiert die Stelle auf der Karte. Löschen geht im Companion mit „Webseiten-Daten löschen“.
- **Team & Spielstand:** Hinweise bei Siegesserien beider Teams (mit verbleibenden Timeouts) und bei wiederholten Rundenenden, zum Beispiel mehrfach durch Zeitablauf als T verloren.

### Neu in 0.14.0: CS2-Rundentipps

Der Companion kann während deiner eigenen CS2-Matches Tipps geben. Er nutzt dafür die offizielle [Game State Integration](https://developer.valvesoftware.com/wiki/Counter-Strike:_Global_Offensive_Game_State_Integration) von Valve: CS2 schickt die Daten selbst an `127.0.0.1:31977/gsi`. Es gibt keinen Speicherzugriff, keine Injektion und keine Eingaben an das Spiel. Die Funktion ist standardmäßig aus und wird im Companion oder per Rechtsklick auf die Figur („CS2-Rundentipps“) eingeschaltet. Dabei legt der Companion `gamestate_integration_tecmon.cfg` im CS2-Ordner `game\csgo\cfg` an, mit einem eigenen zufälligen Token. Beim Ausschalten wird die Datei wieder entfernt. Läuft CS2 gerade, muss das Spiel einmal neu gestartet werden.

Angefordert werden nur die eigenen Spielerdaten (Geld, HP, Rüstung, Waffen, Match-Stats, Map, Runde). Daten über Gegner, Bombenzähler oder Zuschauerblöcke werden nicht angefordert. Während einer Demo-Aufnahme werden die Daten ignoriert. Tipps erscheinen in einer kleinen Sprechblase neben der Figur, die CS2 nie den Fokus nimmt: in der Kaufzeit (Wirtschaft, Pistolenrunde, letzte Runde der Halbzeit, Verlängerung, Matchball, Spray-Hinweis zur gekauften Waffe, Map-Tipps), kurz nach der Kaufzeit als Kauf-Check (Helm, Rüstung, Defuse-Kit, Geld übrig), nach dem eigenen Tod (ungeworfene Granaten, Peek mit wenig HP, AWP ohne Kill) sowie zur Halbzeit und am Matchende mit Zusammenfassung. Über das Match werden außerdem Gewohnheiten erkannt: frühes Nachladen, häufiges Geblendetwerden, Feuerschaden und Runden ohne Kill in Folge.

Sichtbar über dem Spiel ist die Sprechblase nur im Anzeigemodus „Vollbild im Fenster“. Bei FACEIT oder in Turnieren können eigene Regeln für Zusatzprogramme gelten.

### Neu in 0.11.0

Eigenes Cyberpunk-Video-Design: transparente Neon-Konturen am unveränderten CS2-Radar, eine dauerhaft sichtbare schräge Spieleranzeige, Logo und Randakzente in Cyan, Violett und TecMon-Gold. Bei einem Wechsel der Steam-ID fährt ein 1,1 Sekunden langer animierter Stinger mit dem nächsten Spielernamen über das Bild. Mehrere Szenen desselben Spielers bleiben direkt verbunden; keine Szene wird gekürzt. Die neue Grafik wird als festes Branding-v3-Paket geladen, SHA256-geprüft und während des Renderns gesperrt. Die Quellen der eigenen Vektorgrafiken liegen unter tools/cs2-companion/branding/source.

### Neu in 0.10.0

Vollständiger Windows-Installer und getrenntes Programm-Update im Release. Der FFmpeg-Download verwendet einen festen Upstream-Release mit SHA256 anstelle des täglich ersetzten latest-Links. GitHub prüft eine komplette isolierte Neuinstallation vor dem Upload.

### Neu in 0.9.0

Vollständige Browser-Aufnahme mit Sharecode oder direkt übergebener Originaldemo: keine manuelle Pfad-/JSON-Übergabe nötig. Validierte, besitzergebundene Loopback-Übertragung in begrenzten Stücken. Download/Übertragung, Aufnahme, Branding und fertige MP4 werden auf der Webseite gesteuert. Details in der Anleitung.

### Neu in 0.8.1

Native Holo-Sprechblase statt Windows-Rahmen: Spitze zur Figur, eigener ziehbarer Kopfbereich mit Einklappen-/Schließen-Buttons, Cyan-Scanlinien und passende Scrollbar sowie Eingaben.

### Neu in 0.8.0

Native transparente Windows-Desktopfigur mit dem TecMon-Webseiten-Bot: schweben, ziehen und per Klick ein Verbindungs-/Einstellungsfenster ein- oder ausklappen. Infobereich-Menü für Bewegung, Animation, Vordergrund und Beenden. Während lokaler Aufträge wird die Figur ausgeblendet. Das Fenster verwendet die vorhandene lokale Oberfläche in WebView2; Aufnahme und Dateien bleiben lokal. Details und Voraussetzungen stehen in der Anleitung.

### Neu in 0.7.0

Kompakte Standardansicht für die Browser-Steuerung. „Erweitert“ zeigt das bisherige vollständige lokale Studio. Download, Aufnahme und MP4-Übernahme können nach einmaliger Verbindung auf TecMon bedient werden; der Companion bleibt im Hintergrund geöffnet.

### Neu in 0.6.1

Originales TecMon-Logo, natives Startfenster mit animiertem Ladebalken, PostgreSQL erst bei Nutzung und verbesserte Update-Übergabe mit Wiederverbindung. Siehe die Anleitung für Details.

### Neu in 0.6: Video-Branding

Intro, Spielernamen und Wasserzeichen werden lokal mit FFmpeg ergänzt; Freitext und optionales Outro kommen aus dem Website-Auftrag. Das separat geladene Branding-Paket wird gegen feste SHA256-Werte geprüft. Der native Helfer prüft und sperrt die Eingabedateien während des Renderns gegen Schreiben und Ersetzen. Details, Grenzen und Schriftlizenzen stehen in der [Companion-Anleitung](tools/cs2-companion/README.md). Der öffentliche Build enthält zusätzlich einen Windows-Test der tatsächlichen Dateisperren.

### Neu in 0.5

Sharecode-Feld im Website-Auftrag, direkte Verbindung zwischen TecMon und dem lokalen Companion, Download oder Download + CS2-Aufnahme von der Webseite, Rückgabe der MP4 und offizieller Plugin-Fix für neuere CS2-Versionen. [Verbindungsablauf und genaue Grenzen](tools/cs2-companion/README.md).

### Neu in 0.4

Sharecodes oder Match-Dateien lokal herunterladen; mehrere Spielerperspektiven in einem gemeinsamen Highlight-Auftrag; TecMon-Icon in EXE/Installer/Oberfläche; sicherer Umgang mit einer zurückgebliebenen privaten Datenbank beim Update. Die neue Team-Auswahl erfordert den entsprechenden Website-Stand. Siehe Anleitung unter tools/cs2-companion/README.md.

Für bestehende Installationen gibt es im Release eine kleine Update-EXE. Sie aktualisiert nur Companion-Dateien; Datenbank und große Tools bleiben erhalten. Ab 0.4 ist die Updateprüfung direkt im Companion verfügbar.

## Demo-Downloads auf der Webseite

Website-PR [#131](https://github.com/KOALAaufPILLEN/tecmon/pull/131) macht direkte Valve-Links im Match-Verlauf und Einrichtungsassistenten sichtbar und kopierbar. Ein leerer Download-Tab gilt nicht als Nachweis, dass Valve keinen Link liefert. Demo-Bytes werden weiterhin nicht über TecMon/Vercel geleitet.

Eine zusätzliche Browser-Erweiterung für lokale Downloads ohne Companion wird im Website-Repository entwickelt (`tools/demo-browser-extension/`), mit Browser-Bildern, Paketen und Anleitung auf `/companion#browser-erweiterung`. Sie ist eine eigenständige Website-Änderung und hier nicht als bereits veröffentlichte Companion-Funktion ausgewiesen. Chromium- und Firefox-Testpakete sind getrennt; Firefox benötigt für dauerhafte Installation noch die Mozilla-Signatur, Safari einen Apple-Build. Aufnahmen in echter CS2-Grafik bleiben Aufgabe des Companion.

Steam-Fehler bei der serverseitigen Ermittlung eines neuen Valve-Links betreffen den eingerichteten Bot-Account, nicht zwangsläufig ein lokal laufendes CS2. Normale Sharecode-Abfragen brauchen weiterhin diesen Bot. Der direkte Steam-Verlauf in Add-on 0.2.0 bietet eine Alternative mit den auf Steam sichtbaren Demo-Links; dabei wird die im Browser angemeldete Steam-Sitzung verwendet, nicht der Nutzer als serverseitiger Bot angemeldet. Ein fehlender oder abgelaufener Valve-Link wird dadurch nicht wiederhergestellt.
