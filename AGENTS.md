# Regeln für den TecMon Companion

## Wurfkarte im CS2-Training (25.12.2026)

- „Lineups üben“ öffnet zuerst die sieben lokalen Kartenkacheln. Danach Ziel oder Abwurf über Radar oder Ortsliste auswählen. Die kleinen Radar-WebPs aus dem Website-Projekt liegen unter `public/lineup-maps`. Menü und Radar funktionieren ohne Fotoabruf. Bei „Map wechseln“ die Entwürfe der anderen Karten erhalten.
- Im Bereich „Lineups üben“ Karte, Abwurf und Ziel zusammen anbieten. Das reine Ansehen ändert die aktive Übung nicht. Übernahme nur für einen Wurf oder die ausgewählte Reihenfolge von bis zu zehn Würfen derselben Karte. Ungeeignete Positionen sind nur zur Ansicht verfügbar.
- Für Singapur 2026 liegen die 4.188 eigens erstellten WebPs getrennt auf `assets/lineups-singapore-2026-v1`. Keine Bilderpakete, Demos oder Rohdaten in Website, Installer oder Hauptzweig kopieren. Die Vorschau lädt ausschließlich die ausgewählte Ansicht anhand der festgelegten Revision und prüft Größe, Typ und SHA-256. Radar und Wurfdaten mit der Website synchron halten.
- Bewegungsbefehle der Demo relativ zum Loslassen anzeigen. Die Tasten entsprechen der Standardbelegung. Luftphase und Sprungbefehl unterscheiden, fehlende Eingaben nie erfinden. Keine Tasten am PC mitlesen oder simulieren.

## Vollständige Modell-/Augenauswahl (Nutzerwunsch 15.12.2026, ab 0.75.1)

- „Designs“ zeigt alle Basismodelle einschließlich früherer Revisionen als Kacheln. Original-UV-Skins bleiben über
  einen eigenen Zugang erreichbar; alle Augen/Münder ebenso. Modellwechsel schließt das Studio mit der bestehenden
  Prüfung ungespeicherter Entwürfe und öffnet es nach dem geprüften Wechsel neu.
- Original-TecMon-Augen als enthaltene Kachel an erster Stelle der Augen-Galerie anbieten. Auf dem Originalmodell
  nur eigene Gesichtsebenen entfernen, damit die ursprünglichen Animationen erhalten bleiben; Hülle nicht zurücksetzen.
- Modellwahl bietet „Passende Augen mitladen“ an (abwählbar), auch in der Companion-Seite. Paket vor dem Wechsel
  prüfen; Fehler lässt aktives Modell/Profil bestehen. Vorhandene eigene Gesichtsebenen im Zielprofil nie überschreiben.
  Zugehörige Paket-ID steht im Modellkatalog (`facePack`); keine Quellpakete oder früheren Bytes umschreiben.

## Kleine LED-Gesichter und Original-TecMon (Nutzerentscheid 15.12.2026)

- Das bestehende Original-TecMon behält sein aktuell aktives Originalgesicht. Nicht durch eine neue Classic-
  Interpretation ersetzen; Originalmodell aus der neuen Serie ausschließen, gespeicherte Profile nicht umstellen.
- 23 zusätzliche Modelle erhalten kleinere, mit dem eingebauten image_gen erzeugte LED-Augen, dezente Brauen
  wo passend, kleine Ruhe-/Sprechmünder und selektive Fangzähne. Exakte Prompts/Quellen in
  `scripts/figure-3d/led-eyes-v2/`; keine Quelle löschen. Frühere ausgearbeitete und einfache LED-Entwürfe mit
  `parked: true` nur aus der normalen Galerie ausblenden; veröffentlichte Bytes/IDs erhalten.
- Pixel-Lock: exakt 48×32 RGBA, Alpha nur 0/255, nearest-neighbour; je Auge einschließlich Braue höchstens
  9×9, Mund höchstens 8×6. Augenhöhe/-abstand und Mundhöhe pro Modell in specs.json festlegen. Dieselben
  Lippen-/Fangpixel in Ruhe/Sprechen; keine unabhängig generierten Zahnformen zwischen Zuständen.
- Nativ auf jedem zugeordneten Modell vorn, bei 35°, mit Sprechen/Blinzeln/Blick und hinten prüfen. Tigeraugen
  nach innen, Wolfaugen nach außen versetzen, Knochenkronen-Mund höher setzen, damit Mesh-Zähne nicht die
  Mimik verdecken. Geometrie unverändert. `LedEyeSelfTest` prüft alle 23 plus Galerie/Undo/Save/Export.

## Neue Basen und Gesichtspakete (Nutzerwunsch 14.12.2026, ab 0.75.0)

- Neue Laufzeitmodelle isolieren sichtbares Visierglas in einem eigenen Atlasstreifen (`--isolate-visor`).
  Nur UVs und doppelte Naht-Vertices ändern, niemals Positionen/Normalen/Dreiecksrichtung. Alte Pakete/IDs bleiben
  bytegleich, neue Revisionen mit `supersedes` anhängen; alte Bemalungen nicht automatisch auf neue UVs migrieren.
  Frühere Revisionen weiterhin unter „bisherige Version“ anbieten. Masken nativ vorn/hinten samt Augen, Sprechen,
  Blinzeln, Bildprojektion und Studio prüfen. Dunkel getöntes Glas braucht ggf. `--visor-blue-ratio 0`;
  nur nach Sichtprüfung nutzen. Kein kostenpflichtiger Meshy-Auftrag für gelieferte Modelle.
- `face-…-v1` ergänzt die zehn alten Augenpakete, ersetzt deren Bytes nicht. Neues Format `tecmon-face-layers`
  mit abgeflachtem `pixels` und streng geprüften `faceLayers` (eyes/mouth/talk), höchstens 40 KB.
  Auswahl übernimmt alle Ebenen in den Entwurf; Hülle, Materialien und Basismodell bleiben erhalten.
  `FacePackSelfTest` prüft die tatsächlichen zehn Dateien und den nativen Galeriepfad.
- Ober-/Unterkiefer genau einmal als Bildquelle verwenden; Mundzustände nur durch Verschieben/Verdecken derselben
  Pixel bauen. Classic, Cyber, weicher Tiger, Amethyst und Orbit ohne Zähne; Orbit ohne goldene Augenringe.
  Quellen, Prompts und Einzel-PNGs im lokalen Lieferordner erhalten, Paket-/Kiefer-Hashes in
  `scripts/figure-3d/face-packs-v1/provenance.json`. Nur 48×32-Pixel-Details versprechen.

## Rewind, Deathcam und Shorts (24.12.2026)

- Für YouTube bestimmte feste Videotexte sind unabhängig von der Menüsprache englisch. Gemeinsame Formulierungen und Zeitangaben in `public/rewind/video-text.js` pflegen. Spielernamen und selbst gewählte Titel bleiben in der Originalsprache.
- Spielerwechsel dem Rewind-Intro anpassen, mit Filmstreifen, Gold und Violett. Nur Bilder der eigenen Aufnahme verwenden.
- Unter der Spielerkarte die URL gold umranden und zugeordnete Badges darunter anzeigen. Profil-Badges nur über bekannte Kennungen aus dem Auftrag zeichnen. Keine Webabfragen aus dem Renderer.
- Badges im Video animiert nur über `paintBadges()` in `public/rewind/badges.js` (Nutzerwunsch 26.12.2026): Zeitpunkte allein aus Szenenzeit, `kills` und `badgeAt` (`badgeTimes()`). Ein Badge erscheint erst im Moment, in dem es verdient wurde (`badge-times-v1`, Nutzerwunsch 27.12.2026), vorher weder Platzhalter noch leere Leiste; ohne Zeitpunkt steht es von Anfang an da, Serien-Badges (Triple/Quad/Ace) weiter erst beim passenden Kill. `badgeAt` nur als geprüfte Paare aus bekannter Kennung und Tick innerhalb der Szene (`badgeMarks()`). `reduced` zeigt Badges ohne Bewegung. Kein GIF und keine Bilddateien, nur Canvas auf der durchsichtigen Overlay-Ebene.
- „TecMon Admin“ nie in der Badge-Reihe (`rowBadges()`), sondern als eigenes Goldschild, das unter der Badge-Reihe an der Unterkante der Karte hängt (`paintAdminTab(…, down)`, im Short am rechten Ende derselben Zeile in der Kopfzeile; Nutzerwunsch 26.12.2026). Die Kill-Anzeige (HEADSHOT bis ACE) bleibt im Querformat oben über dem Namensschild. Der goldene Seitenstreifen rechts läuft bündig bis zur Unterkante der Karte.
- Oben rechts steht nur unser Logo (Nutzerwünsche 02.01.2027, „entferne bitte oben rechts das copyright vom video behalte aber unser logo“ und
  „nimm das ganze weg bis auf unser logo … also hashtag cs2 usw“, ersetzen „mit tags + copyright“ vom 31.12.2026): keine Hashtags, keine
  Copyright-Zeile, keine Karte und keine Webadresse daneben, in keinem Bildformat und auch nicht im FFmpeg-Ersatzweg. Nicht wieder einbauen.
  Unten links und rechts bleibt alles, wie es ist; der Short behält seine Kopfzeile ohne weitere Schrift.
- Ein Overlay für beide Bildformate. Die feste Grafik `www.TecMon.Online` unter HIGHLIGHTS, unter der Spielerkarte bzw. im Short unter dem Schriftzug und im Outro erhalten. Keine Auswahl „Kompakt“.
- Rewind verwendet nur die gesperrten Quellen des aktuellen Auftrags. Keine Demo, Standbilder oder Eingabespuren in Git oder Release. Geprüfte Module und Grafiken unter `public/rewind`, Three.js 0.185.1 mit MIT-Lizenz. Nach Änderungen `node scripts/rewind-manifest.mjs` ausführen. Renderprofil und Loopback-Zugriff nur für die lokale Ebene, keine Benutzerprofile oder externen Inhalte.
- Kameras über die Nummer der Szene auswählen. Vor der Montage die Bilddauer mit den Demo-Ticks vergleichen. Bei Deathcams keine überlappende Blende und keinen zusätzlichen Spielerwechsel einfügen. Namen nur als Text auf der lokalen Zeichenfläche oder aus gesperrten Textdateien verwenden.

- Festes Short-Design (Nutzerwünsche 30.12.2026, „das bild format besser ausnutzen … mehr views einblenden“ und „oben meine ansicht
  abspielt und dann unten die des gegners“): oben läuft die eigene Sicht, unten gleichzeitig und durchgehend die des Gegners, nie getauscht. Zonen nur in `public/rewind/short-layout.js` (`shortZones()`), gemeinsam für Browser-Ebene, FFmpeg
  und Tests. Von oben: Kopfzeile (`SHORT_HEADER`, flach halten), eigene Sicht, Gegner-Sicht bis zum unteren Rand. Keine leere Fläche lassen.
  Anordnung (Nutzerwunsch 30.12.2026, „es geht nicht um das intro sondern um die anordnung im video“, Vorbild: CS2-Shorts mit zwei
  Sichten, nur die Aufteilung): beide Sichten gleich groß und über die ganze Breite, unten immer nur ein Gegner, nie zwei halbe Bilder
  nebeneinander. Das Kill-Wort erscheint kurz unter dem Radar in der eigenen Sicht, nur „DEATHCAM“ bleibt stehen. Keine weitere Schrift.
  Tasten im Short (Nutzerwünsche 30.12.2026, „mach sie durchsichtig ohne background“ und „in der mitte … über beide so das es mittig bleibt“):
  dieselbe Anordnung wie im Querformat (Tasten, Maus, runder Mausweg nebeneinander), nur Umrisse, gedrückt goldgefüllt, waagrecht und senkrecht
  mittig über der Grenze beider Sichten. Nie wieder eine Fläche oder ein Band dahinter, nicht an den Rand schieben, nicht untereinander umbauen.
  Plätze nur in `SHORT_KEYS`. Schild, Leben und Munition von CS2 rücken dafür direkt über die Tasten (`hud`), das Schild „ENEMY“ darunter.
  Punktestand und Lebensanzeige von CS2 bleiben immer ganz sichtbar; ohne Tasten zeigt die eigene Sicht die volle Höhe der Aufnahme. Sie
  steht immer oben. Das Radar steht oben links darin, sonst fiele es im Hochformat weg. Die Nahaufnahme vom Fadenkreuz füllt den unteren
  Platz nur, wenn es keine Gegner-Sicht gibt. Ein Video hat durchgehend dieselbe Aufteilung. In die unteren `SHORT_SAFE_BOTTOM` Pixel gehört nur Bild, nie Text, Tasten oder ein
  Fadenkreuz (dort liegen Titel und Knöpfe von YouTube).
- Alle Ansichten eines Shorts liegen auf einem Bild (`shortViews()`), damit Schnitt und Zeitlupe gemeinsam laufen; Effekte wirken je
  Ansicht erst in `composeShort()`, nie auf Radar, Kopfzeile oder Tasten. Im FFmpeg-Ersatzweg liegen Kopfzeile und Tasten schon im Bild,
  dort nur Schnitt und Tempo ohne Bildeffekte. Tests in `test/shorts.test.mjs` nicht lockern.
- `shorts-v1`: Auftrag `short: true` ergibt 1080 × 1920 (feste Zonen, siehe oben),
  höchstens `SHORT_MAX_SECONDS` (180). In beiden Formaten immer Wasserzeichen, Intro und Outro rendern,
  auch bei alten Aufträgen mit deaktivierten Schaltern. 170 Sekunden für Spielszenen und eigene Kamera-Intros.
  Überlange Shorts ablehnen, weder Gameplay noch Titel abschneiden. Hochkant-Animation und Overlay in
  `public/rewind`, FFmpeg-Ersatz in `input-overlay.mjs` und `video-branding.mjs`.
- `input-overlay-v1`: Eingaben kommen nur als Zahlen von der Webseite (`cleanInputs()`); sie stammen aus der Demo.
  Nur auf Wunsch in Querformat und Shorts anzeigen, auch mit FFmpeg. Nie Tastatur oder Maus am PC mitlesen. `KEYS` (Bitliste) muss zu `INPUT_KEYS` in
  `lib/demoReplay/inputTrack.ts` der Webseite passen, nur anhängen. Beschriftungen nur aus festen Wörtern, Namen nur
  der Zeichenfläche oder gesperrten Textdateien. Mausweg als Schätzung aus der Blickrichtung beschriften, nie als gemessene Maus.
- Das Panel geht als geprüfte PNG-Folge oder als APNG aus `renderInputPanel()` an den Sperr-Helfer. Kein stdin-Rohvideo.
  Ohne `keys` nur die Blickrichtung zeigen. Während der Deathcam die Eingabespur ausblenden.

## Videostil (`video-edit.mjs`, Nutzerwunsch 27.12.2026, ab 0.79.0)

- Musik nur aus dem eigenen Katalog, siehe „Musik in Videos“.
- `video-edit-v1`: `branding.edit` nur als `{ style, slow }` aus `EDIT_STYLES`/`SLOW_LEVELS` (nur anhängen). Kills nie
  wegschneiden; nur „Hart“, „Schnell“ und „Stakkato“ (`tight`) kürzen Vor- und Nachlauf (`HEAD`/`TAIL`), nie bei Deathcams oder eigenem Kamera-Intro. Ohne Stil
  bleibt der Schnitt gleich. Scheitert der Stil, entsteht das Video im normalen Schnitt.
- `video-edit-v2` (Nutzerwunsch 29.12.2026, „ein wenig mehr Auswahl“): Stile ab `quick`. Nur feste Filter und Zahlen in `EDIT_STYLES`, `LOOKS`
  und `GRADES`; Pixelwerte mit der Bildhöhe rechnen. Stile ab `tempo` machen etwas anderes statt nur anderer Farben (Nutzerwunsch
  29.12.2026): eigener Schnitt (`run`, `trick`) oder zweites Bild (`inset`). Vorgespult wird nie durch einen Kill. „Tempo“ (Nutzerwunsch: „nur wenn ein
  Kill kommt kurz normal“) läuft durchgehend schnell und bleibt mit der Zeitlupe kombinierbar. Nach dem Release von v2 brauchen weitere Stile wieder eine neue Capability und Vorschauen für die
  Webseite (`scripts/preview-video-edit.mjs`, Bild und kurzer Clip, nur aus der bereinigten Szene des Betreibers ohne HUD, Namen, Chat, Killfeed und Ton).
- Beispielvideos für YouTube nur mit `scripts/youtube-previews.mjs` (Nutzerwunsch 31.12.2026): quer und als Short, nur bereinigte Szenen und eigene
  Musik, Zeiten und Kennungen auf der Webseite immer gemeinsam ersetzen. Hochladen macht der Betreiber. Details in [Videostil](docs/video-edit.md).
- `video-edit-v3` (Nutzerwunsch 31.12.2026, „mehrere effekte … unseren eigenen effekt modus kreieren“): `style: "mix"` mit `fx` nur aus
  `EDIT_FX`, Reihenfolge und Gruppen (`one`: eine Farbe, ein Moment, ein Zusatzbild) löst `cleanFx()` auf. Neue Bausteine nur anhängen,
  mit neuer Capability und Vorschau (`fx-<id>`); sie bestehen aus denselben Werten wie die Stile und halten dieselben Grenzen ein. Namen
  eigener Modi bleiben auf der Webseite. Den Test über alle Paare nicht lockern.
- `video-edit-v5` schützt in beiden Formaten alle bekannten Schüsse, auch Fehlschüsse. Rund um jeden Kill (200 ms davor bis
  220 ms danach, `KILL_FREE`) und jeden anderen Schuss (60 bis 120 ms, `FIRE_FREE`) bleibt das Spielbild frei von Effekten. Filmlook, Kamerafahrt und die Zeitlupe nach dem Kill laufen weiter (Nutzer 01.01.2027, „warum
  sind es jetzt im thema so wenig effekte“), sonst reißt jedes Thema beim Schießen ab. Überlappende Fenster zusammenhalten. Das Musiktempo darf die geschützten
  Vorwärtsabschnitte nicht verändern. Bei neuen Effekten mit `scripts/check-fire-frames.mjs` die neutralen Bilder vergleichen.
- `video-edit-v4` (Nutzerwunsch 01.01.2027, „die Effekte einzeln sollten deutlich mehr sein“): 58 weitere Bausteine und die Gruppen Stimmung und
  Übergang (je höchstens einer), Filmlooks nur in `video-tones.mjs`, Ebenen nur in `video-layers.mjs`, ohne Bilddateien. Übergänge decken nie einen Kill ab. Effekte mit eigenem Ton machen
  keinen Kill leiser. Neue Bausteine immer mit dem ganzen Bestand vergleichen und zu Ähnliches ersetzen. Jeder muss im Querformat und im Short
  ansehbar geprüft sein.
- `video-edit-v6` (Nutzerwunsch 01.01.2027, „keine wetter effekte oder staubpartikel die nur auf das bild gepackt werden oder künstlich eine kugel“,
  „musikkalisches Fragmovie … mit krassen sfx sachen“): acht Soundeffekte (`video-sounds.mjs`), sechs Bildeffekte im Takt und der Look `vivid`. Töne nur in FFmpeg
  berechnet, nie Tondateien oder fremde Aufnahmen. Anläufe enden vor dem Schuss, Wucht beginnt danach, der Kill wird nie leiser und nichts
  übersteuert. Wetter, Staub und Partikel (`embers` bis `frost`) bleiben nur für alte Aufträge lesbar, nicht wieder anbieten und nichts Neues dieser Art.
- `video-edit-v7` (Nutzerwunsch 02.01.2027, „wir hatte früher noch andere schau das diese wieder reinkommen“): elf frühere Effekte ab `worlds`, neu gerechnet in
  `video-layers.mjs`. Ersetzt für sie das frühere „raus“. Wetter, Teilchen und gemalte Kugel bleiben draußen, solange der Nutzer das nicht selbst aufhebt.
- `video-edit-v8` (Nutzerwunsch 02.01.2027, „nicht jeder kill dann gleich“): `sequences[].fx` sind eigene Effekte einer Szene, nur bekannte Kennungen
  (`cleanSceneFx()`), nur bei `mix`. Vorrang in `sceneEdit()`: eigene, dann `turns`, dann Grundmischung. Schnitt immer über `jobEdit(job)`, nie
  `job.branding.edit` direkt. Die Kill-Art erkennt allein die Webseite, hier keine zweite Erkennung bauen.
- `video-edit-v9` (Nutzerwünsche 02.01.2027, „jede szene selber einstellen“, „das jede map sein eigenes thema bekommt“): `sequences[].edit` (`{ slow, fx }`,
  `cleanSceneEdit()`) ersetzt in dieser Szene alles, was fürs ganze Video gilt, auch die Zeitlupe. Die Stufe der Zeitlupe immer aus `sceneEdit()` lesen, nie
  aus `job.branding.edit`. Fallen Versuche auf einen einfacheren Schnitt zurück, gilt das für alle Szenen (`withoutSlow()`).
- Kein Licht, das quer über dem Bild liegt (Nutzer 01.01.2027, „die blauen effekte überlagern alles“, „farbstrahlen entfernst“): keine Lichtstreifen, Laser oder
  Scheinwerferkegel in Farbe. Lichter bleiben in jedem Filmlook fast neutral, geprüft auch auf einer hellen Karte. Kräftige Farbe gehört in die Schatten.
- Effekte zur Musik (Nutzerwunsch 01.01.2027, „ein Thema was passend zur Musik geht“): `drop`, `beatcut`, `onbeat` und `club` lesen den Takt aus
  `part.rhythm` (`rhythms()`), nie eigene Zeiten. Ohne Musik gilt `QUIET_BEAT`. Rund um einen Schuss springt nichts.
- Qualität der Themen (Nutzer 01.01.2027, „die 30 themen sind alle schrecklich“): ein Filmlook für das ganze Video, ein Übergang und eine starke
  Idee, die den Kill erzählt, dazu viele passende Effekte in Bild, Tempo und Ton (Nutzer 01.01.2027, „ich will mehr effekte im thema haben“). Kein
  Thema, das nur Farbe oder einen Rahmen dazulegt. Vor neuen Themen den Skill `video-effekte` lesen und
  Bildbögen an echten Kills ansehen.
- Fertige Designs (Nutzerwunsch 31.12.2026, „10-15 forgefertigte designs“) und Themen sind Mischungen dieser Bausteine; ihre Liste steht nur auf
  der Webseite (`EDIT_DESIGNS`), hier keine zweite anlegen. Frühere Kinoeffekte nur als umgebaute Bausteine nach `docs/video-edit.md`, nichts Gemaltes zurückholen.
- Angaben aus der Demo (`demo-moments-v1`, `demo-moments.mjs`, Nutzerwunsch 01.01.2027, „schau bitte was du aus der demo rauslesen kannst“):
  `sequences[].moments` nur als geprüfte Zahlen (`cleanMoments()`): allein gegen wie viele, eigene Lebenspunkte, Art, Entfernung und Drehung je Kill,
  Ort des Gegners im Bild. Die Effekte richten sich danach, zeigen aber nie eine Zahl; fehlt etwas, laufen sie wie bisher. Bits in `KILL_KINDS`
  nur anhängen, gleich mit `lib/demoMoments.ts` der Webseite.
- Das TecMon-Overlay (Spielerkarte, `www.TecMon.Online`, Logo) läuft dabei als eigene Videospur mit und wird zuletzt
  unverändert über Zoom, Farben und Kinobalken gelegt. Effekte nie auf das Overlay anwenden (Test in `video-edit.test.mjs`).
- Zeitlupe (Nutzerwunsch 29.12.2026, „nur am Ende der Szene … oder wenn mehrere Kills nacheinander kommen, nicht nach jedem Kill“):
  `few` nur am Ende eines Spielzugs, `some` (Vorwahl) dazu bei schnellen Kill-Serien, jeder Kill nur bei `all`. Gerechnet je
  Spieler und Runde über Szenen hinweg (`highlights()`), nie je Szene und nie nach Kopfschuss. Liegen Kills höchstens
  `PAIR` auseinander, läuft eine Zeitlupe über beide (höchstens drei), zwischen zwei Zeitlupen einer Szene geht es kurz schneller weiter
  (Nutzerwunsch 29.12.2026). Tests nicht lockern.
- Gegner-Sicht (`enemy-view.mjs`, `enemy-view-v1`, Nutzerwunsch 30.12.2026, „die gegner view kurz zeigen … gerade beim double kill“):
  `sequences[].enemies` nur für Getötete dieser Szene (`cleanEnemies()`, höchstens `MAX_ENEMIES` je Szene und `MAX_ENEMY_TAKES` je
  Auftrag), nie bei Deathcams. Im Querformat ist sie kurz zu sehen, im Short läuft sie
  ab Szenenbeginn mit (`enemyTurns()`): immer ein Gegner in voller Breite, der nächste übernimmt vor seinem Tod, bei schnellen Kills nach der halben Pause. Jede Sicht ist eine eigene Aufnahme ohne Ton hinter den normalen Szenen mit vollem Vorlauf (`SETTLE`).
  Sie darf nie ein Video verhindern: fehlt sie oder scheitert ihr Filter, entsteht es ohne sie. Immer unter dem TecMon-Overlay, kurz,
  beim Wechsel zur Außenkamera rutscht sie hinaus (höchstens etwa 0,2 s), und sie macht das Video nicht länger. Test `test/enemy-view.test.mjs` nicht lockern.
- Kamerafahrten (`cinema-shots.mjs`, `cinema-shot-v1`, Nutzerwunsch 31.12.2026, „mehr mit der camera arbeiten“): `sequences[].cinema`
  nur als `{ shot, keys }` mit einer Art aus `CINEMA_SHOTS` und reinen Zahlen (`cleanCinema()`), höchstens `MAX_CINEMA` je Auftrag, nie bei
  Deathcams oder neben eigenen Kameraschnitten. Den Weg berechnet und prüft die Webseite. Jede Fahrt ist eine eigene Aufnahme mit
  hoher Bildrate; zu hören ist nur die normale Szene, die Tonspur der Fahrt dient allein dem Abgleich. Sie darf nie ein Video verhindern und nie einen
  Kill kosten: Fehlt sie, bleibt die normale Szene. Das TecMon-Overlay liegt unverändert darüber. Neue Arten nur mit neuer Capability;
  die sieben ab `bullet` gehören zu `cinema-shot-v2` (Nutzerwunsch 31.12.2026, „pack welche dazu die fehlen“).
  Heldenbild (`hero`, `hero-frame.mjs`): stehende Kamera, zwei Aufnahmen derselben Ticks, die zweite mit `r_drawcsplayers 0` und ohne X-Ray.
  Im Short nur mit `cinema-hero-short-v1` ein stehendes Heldenbild nach der Salve zulassen. Das obere Spielfenster proportional
  füllen, untere Ansicht und TecMon-Overlay erhalten. Bei einem Konflikt mit Schüssen oder dem Drei-Minuten-Limit die Zusatzaufnahme auslassen.
  Aus dem Unterschied entsteht der Umriss, nie mit einem KI-Modell oder geraten. `r_drawcsplayers` steht nur in Aufträgen mit Heldenbild und
  jede andere Aufnahme setzt ihn wieder auf 1. Lässt sich der Spieler nicht sauber trennen, bleibt das ruhige Porträt. Höchstens `MAX_HERO`
  je Auftrag. Gemalt wird nur auf dem angehaltenen Bild lange nach dem Schuss. Test `test/hero-frame.test.mjs` nicht lockern.
  CS2 verliert am Anfang und manchmal am Ende jeder Aufnahme Bilder, jedes Mal anders: Vor- und Nachlauf (`LEAD`, `EDGE`) nicht kürzen und
  die Lage nur über `cinemaWindow()` mit dem Tonabgleich (`soundShift()`) bestimmen, nie mit einem festen Versatz, sonst steht das Bild
  oder der Schuss liegt neben dem Ton. Die Umrisse der Spieler durch Wände (X-Ray) folgen dort derselben Wahl wie in den normalen Szenen
  (Nutzer 31.12.2026). Aus sind sie nur im Heldenbild und im Gegenschuss, wo der Gegner groß vorn steht und ganz rot würde. Test `test/cinema-shots.test.mjs` nicht lockern.
- Auf dem Schuss liegt nichts (Nutzerwunsch 31.12.2026, „die ziehen es etwas ins lächerliche“): kein Blitz, kein Wackeln, kein
  Farbversatz, keine gemalten Kugeln, Funken oder Druckwellen, auch nicht in neuen Kinoeffekten. Mündungsfeuer und Treffer kommen allein
  aus CS2. Nach dem Schuss ist nur eine weiche Kamerafahrt erlaubt, helle Akzente nur am Szenenschnitt. Test in `video-edit.test.mjs`.
- Höchstens drei Blitze je Sekunde (`FLASH_GAP`, Schutz bei Lichtempfindlichkeit), nicht lockern.
- Vorbild für den Stil ist expose.gg: nur die Schnittidee, nie Grafiken, Namen oder Texte von dort. Nachtkarten, andere
  Himmel und farbiger Rauch brauchen einen eigenen Nutzerentscheid. Details in [Videostil](docs/video-edit.md).

- `turns` in `branding.edit` (Teil von `video-edit-v6`, Nutzerwunsch 02.01.2027, „themen die bestimmte effekte durch gehen“): höchstens `MAX_TURNS` (6) Sätze, jeder
  über `cleanFx()` geprüft, nur bei `mix`. Je Szene gilt `sceneEdit()`: der nächste Satz vor der Grundlage, eine Wahl je Gruppe. Alles, was je Szene
  rechnet, nimmt `sceneEdit()`, nie `edit.fx` direkt.

## Musik in Videos (`video-music.mjs`, Nutzerentscheid 31.12.2026, ab 0.86.0)

- `video-music-v1`: 22 eigene Instrumentals, die der Nutzer mit ChatGPT hat erstellen lassen (ersetzt „keine Musik“ vom 27.12.2026 nur
  für diese Titel). Weiter nicht einbauen: freie oder fremde Songs, berechnete Stücke, eigene Dateien der Nutzer, Streamingdienste.
  Musik-Kits aus CS2 bleiben stumm (`MUTE_MUSIC`). Ohne Vorwahl: Ohne Auswahl bleibt es beim Spielton.
- `video-music-v2` (Nutzerwunsch 02.01.2027, „themes verbinden“): `sequences[].track` wechselt den Titel je Abschnitt, nur neben `branding.music`. Abschnitte nur über
  `songSpans()`; Takt, Drop und Blende rechnen je Abschnitt. Mit einem Titel muss die Mischung Zeichen für Zeichen gleich bleiben. Fehlt ein Titel, läuft der Hauptsong.
- Aus dem Auftrag nur `branding.music` als `{ track, level }` mit Kennungen aus `MUSIC_TRACKS`/`MUSIC_LEVELS`, nie Adressen, Dateien oder
  Tempo. Kennungen und Tempo gleich mit `lib/videoMusic.ts` der Webseite, nur anhängen; neue Titel brauchen eine neue Capability.
- Die Titel liegen unter `assets/video-music-v1/` und kommen erst bei Auswahl von einem festen Commit, mit fester Größe und SHA-256.
  Nie in Installer oder Update packen. Neue Bytes = neuer Dateiname. Der Asset-Commit muss erreichbar bleiben, solche PRs nie per Squash mergen.
- Musik setzt erst nach dem Intro ein, nie vorher (Nutzerwunsch 31.12.2026, „nur nach den Intro anfangen“), und ist mit dem Ende der letzten
  Szene ausgeblendet (Nutzer 31.12.2026, „warum ist die Musik auch im Outro“). In Intro und Outro läuft nur deren eigener Ton.
- Die Musik läuft immer im Originaltempo. Das Spiel passt sich an: kleine Tempounterschiede zwischen den Kills, nie ein weggeschnittener
  Kill. Overlay, Intro und Outro folgen derselben Zeitachse. Kills müssen hörbar bleiben, die Mischung darf nie übersteuern.
- Kills auf der Musik (Sync-Anleitung des Nutzers, 31.12.2026): Der zweite Drop (`hits[0]`) fällt auf den ersten Kill, weitere Kills am liebsten
  auf die elf gemessenen Akzente je Titel, sonst auf einen Schlag. Nur Schüsse, die treffen, sind Ziele. Maßgeblich ist der hörbare Schuss aus
  der Tonspur (`shot-onset.mjs`), nicht der Kill-Tick, und nie ein pauschaler Versatz. Bild und Knall nicht voneinander trennen. Akzente
  nur aus einer Messung am Titel ändern, nie nach Gefühl.
- Musik darf nie ein Video verhindern: Fehlt der Titel oder scheitert die Mischung, entsteht das Video ohne sie, mit Grund im Protokoll.
- Nie versprechen, dass YouTube keinen Anspruch meldet. Die Webseite nennt den Titel mit KI-Hinweis. Test `test/video-music.test.mjs`
  nicht lockern, Details in [Musik](docs/video-music.md).

## Intro und Outro zur Auswahl (`title-looks.mjs`, Nutzerwunsch 29.12.2026, ab 0.81.0)

- `title-looks-v1`: `branding.titles` nur als `{ intro, outro }` aus `TITLE_LOOKS` (`rewind`, `scope`, `holo`, `flash`), getrennt wählbar,
  ohne Angabe `rewind`. Wählbar ist nur der Look; Intro, Outro und Wasserzeichen lassen sich nie abschalten, auch nicht über eine
  neue Kennung. Kennungen nur anhängen, neue Looks brauchen eine neue Capability und Vorschauen auf der Webseite.
- `title-looks-v2` (Nutzerwunsch 01.01.2027): `map` „Holo-Karte“ mit `branding.map` aus der Demo, geprüft in `cleanTitleMap()` (`title-map.mjs`): Boden,
  Weg des Spielers und gezeigte Kills nur als Zahlen, nie Namen, Text oder Kartenbilder aus dem Spiel. Ohne brauchbare Karte erscheint „Rewind“,
  nie ein Fehler. Die Zahlen im Outro zählen nur Kills, die im Video zu sehen waren.
- `title-looks-v3` (Nutzerwunsch 02.01.2027, „ein Team Intro … automatisch wenns Furia ist das Furia logo“): `team` nur als Intro, mit `branding.team`
  (`cleanTeam()`: Name, Gegner und Logo nur als Kennung aus `title-teams.mjs`). Logos unter `public/rewind/teams` und die Liste nur über
  `scripts/build-team-logos.mjs`, nie von Hand und nie aus dem Netz. Das Team erkennt allein die Webseite aus der Demo. Ohne Team „Rewind“.
- Jeder Look zeigt Bilder der eigenen Aufnahme, TecMon-Logo und `www.TecMon.Online`, in Quer- und Hochformat, höchstens
  `TITLE_SECONDS` lang und mit höchstens drei Blitzen je Sekunde. Neue Looks sollen etwas anderes machen, nicht nur anders färben.
- Töne nur Effekte aus `scripts/build-title-sounds.mjs`, nie Musik oder fremde Aufnahmen. Nach Änderungen unter `public/rewind`
  `node scripts/rewind-manifest.mjs`. Details in [Intro und Outro](docs/title-looks.md), Test `test/title-looks.test.mjs`.

## Anzahl der Szenen (`scene-limit.mjs`, Nutzerfrage 01.01.2027 „warum so wenig szenen ?“, ab 0.91.0)

- `scenes-500-v1` (ab 0.94.0, Nutzerwunsch 02.01.2027 „ohne längen begrenzung“): höchstens `SCENE_LIMIT` (500) Szenen je Auftrag, eigene Intros zählen
  mit, keine Grenze für die Länge des Videos. Nur eine einzelne Szene bleibt bei höchstens 20 Minuten. Keine neue Gesamtgrenze einbauen; Wartezeiten und
  Puffer müssen mit der Länge wachsen (`recordMinutes()`). `scenes-100-v1` wird für ältere Webseiten weiter gemeldet. Die Zahl
  steht nur in `scene-limit.mjs` und gleich in `lib/demoReplay/sceneLimit.ts` der Webseite. Eine andere Zahl braucht eine neue Capability,
  sonst bietet die Webseite älteren Companions zu viel an.
- Über `SOFT_SCENES` (40) Szenen werden die Teile hart aneinandergehängt statt weich überblendet, weil eine Blende alle Teile zugleich in einem
  FFmpeg-Lauf braucht. Der Sperr-Helfer (`RenderLocked()`) muss alle Dateien eines vollen Auftrags annehmen (`test/scene-limit.test.mjs`).

## Ein Video aus mehreren Demos (`multi-demo.mjs`, Nutzerwunsch 01.01.2027 „aus 10 demos die besten kills von mir“, ab 0.92.0)

- `multi-demo-v1`: `demos` mit 2 bis `MAX_DEMOS` (10) Einträgen aus Karte und optionalem Share-Code, je Szene `demo` als Nummer. Jede Demo braucht
  mindestens eine Szene. Das Szenen-Limit gilt für das ganze Video, nicht je Demo. Ohne `demos` bleibt alles wie bisher.
- Jede Demo wird wie ein gewöhnlicher Auftrag aufgenommen (`demoJob()`), geschnitten wird einmal über alle. Karte einer Szene nur über
  `sceneMap()`, nie `job.map`. CS2 startet je Demo neu; CS2 dabei nie beenden und `SETTLE` nicht kürzen.
- Scheitert eine Demo, entsteht das Video aus den übrigen, mit Grund in `skipped` (nur über `cleanReason()`). Nach `GIVE_UP` (2) Fehlern
  hintereinander startet CS2 nicht noch einmal. Test `test/multi-demo.test.mjs` nicht lockern.

## Tempo beim Schneiden (`parallel.mjs`, Nutzerwunsch 29.12.2026, ab 0.80.3)

- Szenen, Titel und Spielerwechsel entstehen gleichzeitig, höchstens `workSlots()` (1 bis 6 nach Threads und Arbeitsspeicher),
  nur über `inParallel()`: Ergebnisse in fester Reihenfolge, ein Fehler erst, wenn nichts mehr läuft. Nichts in fester
  Reihenfolge erwarten, was in `renderRewind()` je Teil passiert.
- Das Spielbild wird nur einmal komprimiert: Aufnahme, Filter, Effekte und Overlay in einem FFmpeg-Lauf je Teil (`cutPart()`),
  danach hängt `finish()` die Teile ohne neues Komprimieren aneinander. Ton bis dahin unkomprimiert, je Teil genau so lang wie sein
  Bild. Alle Teile brauchen dieselben Encoder-Werte; keinen zweiten Durchlauf über das ganze Video einbauen.
- Scheitert ein Teil im Edit-Stil, entstehen alle Teile gemeinsam im nächsten einfacheren Schnitt, nie gemischt.
- Vor dem eigentlichen Schnitt feine Zeitbasis (`settb=1/15360`), sonst springt die Zeitlupe um ein Bild. Änderungen an diesem Weg
  Bild für Bild gegen den vorigen Stand vergleichen (Bildzahl, SSIM je Bild, Tonlänge und Versatz).
- Den Vorlauf vor einer Szene (`SETTLE`) nicht fürs Tempo kürzen. Zeiten nur aus Messungen auf dem PC nennen.

## CS2 beim Aufnehmen verstecken (`hidden-capture.mjs`, Nutzerentscheid 02.01.2027 „Ja, als Schalter einbauen“, ab 0.93.0)

- Schalter in „Dein Aufnahme-Setup“ (`hidden-capture.json`, Standard aus, `POST /api/capture/hidden`). CS2 läuft normal, nur sein Fenster liegt
  rechts neben allen Bildschirmen und der Vordergrund geht an das zuletzt benutzte Programm zurück. Nie minimieren (gemessen fast dreimal so
  lang) und nie ausblenden.
- Der Helfer bewegt nur das Fenster: kein Speicherzugriff, kein Hook, keine Eingaben, CS2 nie beenden. Nur für Demo-Aufnahmen, nie für
  „Kamera im Spiel setzen“ oder ein Match. Fehlerfenster von CS2 (`#32770`) bleiben sichtbar.
- Er ist eine Zugabe: Startet er nicht, läuft die Aufnahme sichtbar und das steht im Protokoll. Ausschalten während der Aufnahme holt das Fenster
  zurück. Immer dazusagen: kurzes Aufblitzen beim Start möglich, CS2 selbst ist solange belegt.
- CS2 öffnet das Fenster mit `-x`/`-y` gleich neben den Bildschirmen (Ort nur als Zahl vom Helfer, `hiddenArgs()`): Beim Laden reagiert es
  sekundenlang nicht und ließe sich so lange nicht verschieben (gemessen 7 s sichtbar).
- Das CS2 einer eigenen Aufnahme ist kein Match (`ownCs2` in `server.mjs`): danach weder fragen noch den Browser öffnen.
- Änderungen am Helfer in CS2 nachmessen: `scripts/check-background-capture.mjs --modes=normal,schalter` (Zeit am Bildschirm, Bilder, Ton).

## Fortschritt von Videoaufträgen (`job-progress.mjs`, Nutzermeldung 26.12.2026, ab 0.76.3)

- `/bridge/job` gibt mit `job-progress-v1` nur `progress` aus `jobProgress()` heraus: Schritt, feste Texte aus `DETAILS`,
  Zähler, Sekunden, bei Fehler `failedIn` und `reason` über `cleanReason()` (eine Zeile, keine Pfade). Nie Protokollzeilen,
  Spielernamen oder Pfade direkt weitergeben. Neue Fortschrittszeilen in `renderBranding`/`recordInternal` brauchen einen
  Eintrag in `DETAILS`, sonst bleibt der vorige Text stehen. Neue Aufträge mit `trackPhase()` anlegen und Fehler als
  `job.reason` merken. Kein Abbrechen über die Bridge ohne eigenen Nutzerentscheid (CS2 nie beenden).
- Video nach dem Upload löschen (Nutzerwunsch 26.12.2026, `job-delete-v1`, `POST /bridge/job/delete`): nur ein Auftrag
  dieser Verbindung (`owner`) mit Status `done`, nur auf Anfrage der Webseite nach bestätigtem Upload und abgewähltem
  „Auf dem PC behalten“. `removeJob()` (`scene-cleanup.mjs`) löscht nur den Ordner direkt unter dem Jobs-Ordner aus der
  Auftrags-ID, keine Verknüpfungen, nie während Aufnahme oder Clip-Branding. Nie automatisch, nie ältere Aufträge.
- „CS2 ist noch offen“ (`cs2-running-v1`, `GET /bridge/cs2`, 26.12.2026): antwortet der Webseite nur `running` true/false
  aus der Prozessliste, `null` bei fehlgeschlagener Prüfung (nie als „geschlossen“ ausgeben). Kein Zugriff auf den
  Spielprozess, CS2 nie beenden; die eigene Prüfung direkt vor der Aufnahme bleibt.

## Freie Sprechblase, Overlay-Feld und Auswertungsanzeige (Nutzerwunsch 04.12.2026, ab 0.66.0)

- Die TecMon-Sprechblase darf nie auf oder hinter der Figur liegen: `BubbleSpot()` wertet die Figur (`anchor`) als
  Hindernis, `Relayout()` hebt die Blase ohne Aktivierung, wenn sie Figur oder Menü überdeckt. Die Haupt-Blase meidet
  Menüs (`MenuObstacles`). `DesktopMotionSelfTest` prüft alle vier Bildschirmecken.
- Ziehen löst die Blase (`bubbleAnchor: "free"`, `bubblePos`), einfacher Klick blendet aus. Kopie auf dem CS2-Monitor
  ist nicht ziehbar. Spitze nur, wenn die Blase neben der Figur steht. Positionen nur als ganze Zahlen in `desktop.json`.
- Overlay-Feld (`InfoOverlay`, `infoPanel` standardmäßig aus, `infoPanelLines` 2–8, `infoPanelPos`): eigenes Fenster,
  nie aktiviert, kein Spielzugriff; zeigt nur Texte, die die Figur ohnehin zeigt, plus `statsActivity`/`work`.
  Bei GSI-quiet und im Malstudio ausblenden; neue Inhalte nicht an diesen Bedingungen vorbei einspeisen.
  Nie über den Arbeitsbereich hinaus: erst bis 50 % verkleinern, dann älteste Zeilen weglassen und „+N weitere“ zeigen.
- Formen nur anhängen (`BUBBLE_STYLES` in `desktop-settings.mjs` = `TipBubble.Styles`); Deckkraft `bubbleOpacity` 40–100.
  Farben einer Blase nur aus den gewählten Farben, keine festen Gold-/Cyan-Werte in Text und Trennlinien;
  Statuspunkte als Raute. Web-Vorschau (`data-shape`) und nativer Renderer zeigen dieselbe Form.
  `AppearanceSelfTest` rendert jede Form, prüft Unterscheidbarkeit, Deckkraft und das Overlay-Feld.
- Stats-Auswertung bleibt im Browser (Nutzerentscheid 04.12.2026: Website-Code und Login nicht in den Companion).
  Der Companion zeigt `stats-progress-v1` nativ an. `autoOpen` (`stats-backlog.json`, Standard an) öffnet nach dem
  Schließen von CS2 die feste Seite `…/games/cs2/replay?companion-stats=1` direkt, sobald die Liste da ist; aus = Frage.

## Bewegtes Fadenkreuz (Nutzerentscheid 06.12.2026, ab 0.69.0)

- Für Spiele ohne eigenes Fadenkreuz (zuerst Bodycam, Kernel-Anti-Cheat) darf das Fadenkreuz-Overlay als Experiment
  eine Waffenbewegung nachahmen. Einzige Ausnahme von „Overlay statisch“ und „keine Tastaturabfrage“: nur solange das
  Experiment und das Overlay an sind und die gewählte App (`app`, Präfix des Prozessnamens) vorn liegt, liest die Figur
  relative Mausbewegung über Raw Input (`RIDEV_INPUTSINK`, kein Hook) und per `GetAsyncKeyState` ausschließlich
  `MotionKeys` (W, A, S, D, Umschalt, Strg, C, linke/rechte Maustaste). Keine weiteren Tasten, kein Text, nichts
  speichern, protokollieren oder senden. Kein Spielzugriff, keine Eingaben ans Spiel, keine Bild- oder Spieldaten.
- Standardmäßig aus, eigener Hinweis `MOTION_NOTICE`/`MOTION_NOTICE_VERSION` (inhaltliche Änderung = Version erhöhen).
  UI nennt es „Experiment“ und „Schätzung“, nie gemessen. Werte nur als begrenzte Ganzzahlen (`MOTION_RANGES`).
  Der Server gibt der Figur `overlay.motion` nur bei Overlay an, Experiment an und bestätigt.
- Spraymuster (Nutzerentscheid 07.12.2026, „Fadenkreuz-Recoil zum Üben“, auch in CS2): `pattern` = `auto` (Standard,
  aktive eigene Waffe aus CS2-GSI über `scope-gsi.mjs` `gun`, nur Name nach Token- und SteamID-Prüfung), `""` (allgemeine
  Schätzung) oder eine Waffe aus `SPRAY_PATTERNS`. Gehaltene linke Maustaste fährt die Einschlagpunkte mit `SPRAY_RPM`
  ab; der Dienst gibt der Figur nur `overlay.motion.spray` aus der festen Tabelle (`sprayFor()`), nie Daten aus dem
  Auftrag. Schüsse, Munition oder Nachladen nicht aus GSI ableiten (zu langsam); keine Eingaben ans Spiel, keine
  Kompensation. Hinweis nennt FACEIT/Turnier-Risiko; inhaltliche Änderung = `MOTION_NOTICE_VERSION` erhöhen.
  `pattern: auto` hält die eigene GSI-Datei (`gsiWanted()`), solange Overlay und Experiment an und bestätigt sind;
  während Aufnahmen keine GSI-Waffe verwenden. `cl_crosshair_recoil` ohne bewusste Wahl im Editor halb gesetzt zeigen.
  Waffenwahl seit 08.12.2026 in der eigenen CS2-Option „Recoil nachzeichnen“ (`#cs2-recoil`, Kacheln mit gezeichnetem
  Muster, `drawRecoil()`), nur mit CS2-Paket; gespeichert bleibt `pattern` über `/api/crosshair/motion`.
- CS2-genau (Nutzerwunsch 09.12.2026, `exact`): nur Rückstoß ohne geschätzte Lauf-/Mausbewegung. Einschlag = Muster in
  Grad (18,5 Einheiten/Grad wie `lib/cs2RecoilSim.ts`) × (1 − 0,45 Kamera-Nachführung), Pixel über fov 90 (tan 0,75
  vertikal) und echte Bildschirmhöhe; Zielpunkt (`AimMark`) aus Raw-Input-Zählschritten × 0,022 × Sensitivity.
  Sensitivity (`sens` × 100) und DPI trägt der Nutzer ein. Nutzerentscheid 09.12.2026: „Sensitivity aus CS2 lesen“
  (`POST /api/crosshair/cs2-sens`, `cs2Sensitivity()` in `crosshair.mjs`, nur mit CS2-Paket) liest ausschließlich den Wert
  `sensitivity` aus der jüngsten `cs2_user_convars*.vcfg` unter `userdata\<id>\730\local\cfg` (höchstens 1 MB), nur
  lesend, einmal still beim ersten Öffnen der Karte und per Knopf, nur in den Entwurf (gespeichert mit dem nächsten
  Speichern der Bewegung). Steam-Ordner aus `HKCU\Software\Valve\Steam` `SteamPath` (`steamClientDir()`, nur lokale Laufwerkspfade, nie Netzfreigaben), Standardpfad als Rückfall. Weitere CS2-Werte nur mit eigenem Nutzerentscheid.
  DPI nur für den angezeigten Mausweg in cm. Alles als Schätzung beschriften.
- Verbesserung „Recoil nachzeichnen“ (Nutzerwunsch 13.12.2026, PC-Messung: ohne „CS2-genau“ 72 px daneben):
  Nutzerentscheid 13.12.2026: zusätzlich `m_yaw` und `m_pitch` aus derselben Datei (`mouseFromConvars()`,
  `cs2MouseConvars()`), gespeichert als Grad × 100000 (`yaw`/`pitch`, 100–10000, Standard 2200), Vorzeichen ignoriert;
  der Zielpunkt rechnet waagrecht mit `yaw`, senkrecht mit `pitch`. Der Knopf „Einschalten“ der Karte speichert mit
  `readCs2: true`: App cs2, „CS2-genau“, Waffe und die gelesenen Werte (nie Overlay stillschweigend mit einschalten).
  Feuerstöße setzen im Muster fort (`resumeShot()`), nach so vielen Schüssen wie Musterpunkte gilt das Magazin als leer
  (`empty`): keine weiteren Schüsse, Punkt geht zur Mitte, bis die Taste losgelassen wird. CS2-genau erholt sich mit fester
  Rate (`EXACT_RECOVER` 8), nicht mit dem Regler. Zeigt Windows einen Mauszeiger (`GetCursorInfo`, CURSOR_SHOWING, kein
  Spielzugriff; Kaufmenü/Scoreboard), zählt Linksklick nicht als Schuss. „Automatisch“: der Dienst gibt der Figur alle
  Muster der festen Tabelle (`motion.sprays`), die Figur fragt nur den Waffennamen alle 200 ms über `POST /api/crosshair/gun`
  (nur bei Experiment an und App vorn, Name nur `weapon_…`). `MOTION_NOTICE_VERSION` dafür 4.
- **„Recoil nachzeichnen“ entfernt (Nutzerwunsch 14.12.2026, „wir nehmen das recoil nachzeichnen raus“, nach PC-Test in
  CS2):** `RECOIL_PAUSED` in `crosshair-motion.mjs` ist true. Der Dienst gibt der Figur keine Spraymuster, kein `exact`,
  keine Waffe (`/api/crosshair/gun` leer), liest keine CS2-Mauswerte (`readCs2`, `/api/crosshair/cs2-sens`) und gibt bei
  App `cs2…` gar keine Bewegung (`cs2MotionApp()`), die Figur liest dort keine Eingaben. Karte `#cs2-recoil` steht `hidden`
  ohne `cs2-only` und in keinem Menü, alte Links `#cs2-recoil` führen zum Fadenkreuz-Overlay. Gespeicherte Werte und Code
  bleiben; wieder an nur mit neuem Nutzerentscheid. Für CS2 bleibt dessen eigene Einstellung `cl_crosshair_recoil`.
  Die Regeln zu Spraymuster und CS2-genau oben gelten nur, falls es wieder eingeschaltet wird.
- Prozessnamen für Vordergrundprüfungen der Figur nur über `ProcName.Of()` (Zwischenspeicher je Prozess-ID, höchstens 1 s):
  `Process.GetProcessById().ProcessName` kostete auf dem Nutzer-PC 9 ms und lief je Mausmeldung (97 % eines Kerns, Fadenkreuz
  hing bis 0,8 s). Vordergrundfenster und Prozess-ID weiter jedes Mal frisch lesen. `MotionTick()` holt nach einem Hänger die
  Zeit in Teilschritten bis `MotionCatchUp` (1 s) nach; Mausweg vor dem ersten Schuss zählt nicht.
- `public/crosshair-motion.js` und `CrosshairMotion` in `TecMon.cs` rechnen gleich (Standards, Formeln, Grenzen);
  Änderungen in beiden Dateien und in `test/crosshair-motion.test.mjs`. Neue Eingaben nur mit eigenem Nutzerentscheid.

## Fertige UV-Atlanten als Skins (Nutzerentscheid 04.12.2026, ab 0.68.0)

- Vom Nutzer gelieferte fertige 1024²-UV-Atlanten dürfen ohne Bemal-Bogen als Skin-Pakete aufgenommen werden
  (`"source": "atlas"` in `skin-pack-catalog.json`). Bytes unverändert übernehmen und per Größe/SHA-256 binden;
  Herkunft in `prompts.json` (`deliveredAs`, Hash des ungepolsterten Rohatlas). Vorher prüfen: Atlas liegt auf den
  UV-Inseln, Visier und Lichter weichen nicht stärker von der Modelltextur ab als bei bestehenden Paketen.
- Gelieferte Kennungen und Namen mit fremden Marken-, Skin- oder Werknamen (etwa CS2-Skins wie Asiimov, Dragon Lore,
  Fade, Hyper Beast) vor der Veröffentlichung neutral umbenennen; danach sind IDs fest. Bestehende Katalogeinträge
  dürfen durch eine Lieferung nie verändert werden. Galerie-Vorschauen trotzdem nur aus der Windows-CI.

## Getrennte Gesichtsebenen und lokale PNGs (Nutzerwunsch 13.12.2026, ab 0.74.0)

- Malstudio → Gesicht entwerfen: Augen, Ruhemund und optionaler Sprechmund separat malen/laden/leeren.
  PNG nur im nativen Prozess dekodieren, Signatur/Abmessungen vorab prüfen (32 MB, 4096²), keine Pfade im Profil.
  Transparenz und gemeinsame 3:2-Gesichtsfläche erhalten; alternativ zugeschnittenes Motiv proportional einpassen.
- Optionales additives `faceLayers` mit `eyes`, `mouth`, optional `talk`: je genau 48×32 RGBA Base64.
  Der Dienst prüft alle Ebenen streng; `face` ist die passende abgeflachte Ruheansicht für ältere Clients.
  Alpha-Komposition in JS und C# identisch (Mund über Augen, gerundetes Straight Alpha). Neue Ebenen erst beim
  Bearbeiten erzeugen; alte Gesichter/Pakete bytegleich erhalten. Legacy-Aufteilung bei Zeile 21, nur als Startpunkt.
- Bei Ebenen-Gesichtern nutzt nur `talkA` den Sprechmund; `talkB` die Ruheansicht. Ohne Sprechmund Ruhemund behalten.
  Andere Ausdrücke behalten das eigene Ruhegesicht; Blinzeln staucht nur Augen, nie den Mund. Alte einteilige
  Designs behalten ihre bisherige Ausdruckslogik. Keine automatische Mikrofonabfrage oder Audio-Lippensynchronisation.
- Alle Ebenen gehören zu Entwurf/Undo/Redo/Design-Export und dem ausgewählten Basismodell. Vorlage aus der
  Augen-Galerie ersetzt wie bisher das vollständige Gesicht; PNG-Import ersetzt nur die gewählte Ebene.
  Native `FaceLayerSelfTest` prüft PNG/History/Import/Export sowie Ruhe/Sprechen/Blinzeln/Rückseite aller Basismodelle.

## Augen-Downloads und Darstellung (Nutzerwunsch, ab 0.65.0)

- Augen-Pakete verwenden feste IDs/URLs, SHA-256 und begrenzte Dateigrößen. Neue Varianten mit neuer ID anhängen.
  Auswahl kopiert Pixel ins bestehende editierbare Gesicht, ohne Hülle/Effekte zu ändern. Erst Speichern übernimmt.
  Entfernen eines Downloads erhält gewählte/selbst bearbeitete Augen. Native `EyeUiSelfTest` prüft den ganzen Ablauf.
- Darstellungswerte liegen in `desktop-settings.mjs`: Figur 50–200 %, Blase/Chat 75–175 %, jeweils unabhängig.
  Gleichzeitiges Speichern serialisieren. High-/Low-Figur und Spiegelblase berücksichtigen Werte und Monitorgrenzen.
  `AppearanceSelfTest.cs` prüft native Größen, Formen/Farben und Augen-Galerie; in Windows-CI mit ausführen.
- Quellen für Augen aus `--figure-eye-preview` exportieren, mit `build_eye_packs.py --work` katalogisieren.
  Veröffentlichte Paketbytes nicht ersetzen. Portable und Installer müssen neue Module und Vorschauen enthalten.

- Bei Abschluss eines Augen-Downloads nach Tabwechsel die aktive Galerie (Skins oder Augen) neu laden.
  Augen-Downloads verwenden wie Skin-Downloads die längere native Wartezeit. Herkunftsdaten beim Baking
  atomar vor den Katalogen veröffentlichen und nach ID aktualisieren; Wiederholung nach Teilfehler muss möglich sein.

## Texturübertragung und LED-Zähne (Nutzerwunsch 01.12.2026, ab 0.65.0)

- Skin-Baking nutzt pro Texel die stärkste sichtbare orthogonale Ansicht statt Farben verschiedener Ansichten zu mitteln.
  Tiefenprüfung und Übereinstimmung des sichtbaren Modellteils verhindern Übertragung von Ohren auf Gehäuseflächen.
  Fehlstellen nur aus demselben Teil auffüllen. `test_paint_sheet.py` prüft Motive ohne Mischfarben, Verdeckung,
  Teilgrenzen, geschützte Lichter und Ohr-UVs im Gesichtsrechteck.
- Das Gesichtsrechteck enthält auch fremde Ohr-UVs. `FaceGeometry()` beschränkt `LearnVisor()` und die LED-Ausdehnung
  auf die wirkliche vordere Gesichtsfläche; dieselbe Ortsregel in `fit_designs.rasterize()` erhalten.
  `FaceIsolationSelfTest` prüft die Rückansicht pixelgleich mit/ohne LED-Zähne sowie bei Blinzeln und Seitenblick.
- Kaiju erhält bearbeitbare LED-Zähne als Augen-Vorlage „Kaiju“. Normales Blinzeln schließt die ganze LED-Mimik;
  eigene Gesichter nicht beim Laden ersetzen. Bemalte Kieferzähne nur auf tatsächlichen vorderen Kieferteilen übertragen;
  verrutschte Visier-Innenflächen dürfen keine schwarzen Löcher hinter dem Ohr ergeben (`mouth_mask`).
- Veröffentlichte Paket-IDs/Hashes bleiben unverändert. Kaiju/Knochenkrone haben neue Bake-Revisionen `kaiju-v3`/
  `skull-v3`; neue Motive `koi-v2`/`aurora-v2`/`candy-v2`/`reef-v2`. IDs nur angehängt, insgesamt 32 Pakete. Alter Kaiju als Archiv erhalten;
  genau ein Paket deklariert `legacy: Kaiju`, dieses speist den alten Laufzeit-Slot. Benutzerentwürfe nicht migrieren.
- Originale und Layout des Modells bleiben erhalten. Neue PNGs mit `archive_skin_sources.py` verlustfrei archivieren;
  identische Quellen verschiedener Bake-Revisionen teilen dieselben Archivteile. `build_skin_packs.py` prüft/verwendet
  bereits veröffentlichte Bytes wieder. Galeriezahl dynamisch; native UI-Prüfung bei jedem vollständigen Katalog.
- Das Modellpaket ändert sich durch den erneuerten Kaiju-Slot: Metadaten aktualisieren; bestehende Installationen
  laden das Modell einmal neu. Version, Paket- und Vorschau-Hashes sowie tatsächliche Sichtprüfung zusammen aktualisieren.

## Skin-Farben wie auf dem Desktop (Nutzerwunsch 01.12.2026, ab 0.64.0)

- Studio und Desktop zeigen einen Skin in denselben Farben. 2D-Seitenansichten und UV-Abwicklung laufen durch dieselbe
  Farbkette wie das 3D-Bild (`Grade()`: Helligkeit, ACES-Tonemapping, Sättigung, Kontrast; Leuchten mit `EmissiveI` und
  Leuchtstärke), nur mit gleichmäßigem Frontlicht `FlatLight` statt Schatten. Gestaltung je Fläche nur über
  `StyleSurface()` (gemeinsam für 3D und 2D); Pinselfarbe in 2D linear mischen wie `PaintBlend()`.
- `Linear` wird per Feld-Initialisierer vor `Sky`/`Ground`/`Lights` gefüllt. Statische Felder, die `Lin()` nutzen, nie
  vor die Tabelle stellen (früher waren alle drei Lichter 0, die Figur nur von 0,18 Umgebungslicht beleuchtet, Skins
  dunkel und grau). `LightsReady` prüft das im Selbsttest. Die Lichter beleuchten nur die Grundfarbe; Glanz kommt
  weiter allein aus der Umgebungsspiegelung, Punktlicht-Spiegelungen gaben rosa Flecken auf dem Gold.
- Das Modell hat winzige UV-Inseln (≤ 16 Ecken) am Texturrand, die auf großen Flächen liegen; eine holte Lampenfarbe als
  pinken Punkt rechts unten ins Visier. `MendSlivers()` gibt ihnen beim Laden die UV der darunterliegenden großen
  Insel. Ändert sich das Modell, Selbsttest (`MendedSlivers`) und die Frontansicht des Visiers erneut prüfen.
- Galerie-Vorschauen nur aus Windows-Renderbildern: Mono/Linux rendert nicht pixelgleich. Die CI (`Render skin gallery
  natively`) erzeugt sie bei jedem Lauf als Artefakt `skin-gallery-renders`; daraus `finalize_skin_packs.py --work`.

## Bereiche und Effekte im Malstudio (Nutzerwunsch 04.12.2026, ab 0.67.0)

- „Bereich wählen“ ist eine Mehrfachauswahl (`picked`, `TogglePart()`; leer = „Alles“). Eine Gruppe ersetzt ihre
  Flächen, eine Fläche löst ihre Gruppe auf. Pinsel, „Pinselfarbe drauf“, Oberfläche, Muster und Effekte gelten für alle
  gewählten Bereiche; gemalt wird je gewählter Kennung, gespeichert bleibt eine einzelne Teil-ID je Texel (`pp`).
  Kein neues Dateifeld für die Auswahl; sie ist nur Studio-Zustand.
- Kein separater Schritt „Teil einfärben“: Effekte (`PartEffects`) setzen Farbe, Material, Leuchten und Muster der
  gewählten Bereiche mit einem Klick, als ein Schritt für Rückgängig. Leere Farbe = Pinselfarbe; „Nur Farbton“ behält
  das Material. Effekte nur aus vorhandenen Materialien/Mustern bauen; neue Effekte unten anhängen.
- Effekte, Oberfläche und Muster stehen in aufklappbaren Menüs (`Fold()`, Tag `menu-details`), standardmäßig zu.
  Der native Selbsttest prüft Menü zu/auf, Mehrfachauswahl, Effekt nur auf gewählten Flächen, Rückgängig und Füllen.

## Materialien und Modell-Nachladen im Malstudio (Nutzerwunsch 01.12.2026, ab 0.64.0)

- Materialien (`Finishes`, `FinishHints` in `TecMon.cs`, `FINISHES` in `figure-paint.mjs`) nur anhängen, nie umnummerieren:
  0–7 wie bisher, 8 Holo, 9 Neon, 10 Gold, 11 Satin, 12 Lack, 13 Perlmutt, seit 0.67 14 Chamäleon, 15 Glitzer, 16 Glut,
  17 Frost, 18 Samt, 19 Eloxiert (Zufall nur über `Hash()`/`Noise()` aus u/v, kein Zustand). Glanzwerte in `FinishBase()`/`FinishRough`,
  Farbwirkung ab 8 in `Special()`; Teil-Oberflächen und Modell-Material nutzen denselben Weg. Beim Modell-Material
  bleiben Visier (Teil 8) und Gesicht (0) unverändert. Reine Darstellung, keine Bilder oder Assets nachladen.
- Auswahl als Kacheln mit gezeichneter Vorschaukugel (`MaterialSwatch()`, `MaterialTile()`), gleiches Bauteil für Modell und
  Teile, Gold = gewählt, Erklärung als Tooltip und Text. Kein Ausklappmenü für Materialien mehr (das alte `ContextMenuStrip`
  ist entfernt; die Regel, Menüs nicht im `Closed`-Handler zu entsorgen, gilt weiter für andere Menüs).
- Der native Selbsttest rendert jedes Material, verlangt einen sichtbaren Unterschied zum Original und prüft Kacheln mit
  Undo/Redo/Speichern. Ändert sich der Renderer, aber nachweislich kein Galeriebild (alte und neue `--figure-pack-preview`-
  Renderbilder pixelgleich), darf `rendererSha256` in `previews.json` mit diesem Nachweis im PR nachgezogen werden;
  sonst Galerie wie unten beschrieben neu erzeugen.
- Modell-Nachladen: `POST /api/figure-model/install` braucht eine eigene, längere Wartezeit als der Standard (8 s), weil der
  Dienst bis zu 180 s lädt. Figur und Studio teilen einen Ladevorgang (`modelFetch`); das Studio wartet darauf statt still
  abzubrechen. Jede neue Modellversion lädt bei bestehenden Installationen einmal nach; das in Release-Hinweisen nennen.

## Skin-Vorschauen und erneuerte Klassiker (Nutzerwunsch 30.11.2026, ab 0.63.0)

- Die 15 alten Laufzeit-Slots verwenden nun die bereits geprüften Sechs-Seiten-Atlanten der entsprechenden
  v2-Pakete. Explizit vom Nutzer gewünschte Überarbeitung alter schwacher Skins einschließlich Kaiju;
  Originale unter `designs/`, das historische Baking und v2-Quellen unverändert erhalten.
  `refresh_legacy_designs.py` ersetzt nur die vorhandenen `design-*.jpg` im Modell, prüft Paket-Hashes,
  erhält alle übrigen ZIP-Einträge bytegenau und aktualisiert `figure-model.json`. Herkunft in `legacy-refresh.json`.
  `pack_designs.py` erhält diesen Stand bei erneutem Packen. Keine neuen IDs oder zusätzlichen Texturen im Update.
- `FigureDesigns.SkinSurface()` hält Materialien/Effekte der alten und nachladbaren Varianten gleich.
  Kaiju bleibt matt mit Metallohren und organischen Zähnen; seine Helligkeit/Sättigung gelten für beide Wege.
  Bereits gespeicherte eigene Teilmaterialien/Effekte nicht automatisch überschreiben; neue Vorgaben erst bei Auswahl.
- Nach Auswahl zuerst beleuchtete 3D-Vorschau bei 35°/0° zeigen. 2D-Malansichten zeigen seit 0.64 dieselben
  Farben mit gleichmäßigem Licht und nennen den Unterschied (Schatten, Glanz) im Hilfetext. Auswahl bleibt Entwurf bis Speichern.
- Ansichten seit Nutzerwunsch 30.11.: 3D-Modell → 2D-Seitenansichten → UV-Abwicklung → 3D-Striche.
  Studio startet direkt in 3D. Modusnummern sind nur lokaler UI-Zustand, kein gespeichertes Dateifeld.
- Asynchroner Desktopstart: Beim abschließenden Anwenden auch `FigureSkinPackages.Apply()` aufrufen;
  das Modell kann vor dem Paketcache fertig werden. Nativer Test simuliert ausdrücklich diese Reihenfolge.
- `--figure-pack-preview` prüft alle 26 gespeicherten Profile pixelgenau bei Desktop-Auflösung sowie die
  15 Klassiker gegen ihre Paketvarianten. Tiger-Schnurrhaare unabhängig von vorhandenen Strichen abtasten
  und schon vor der Vorschau auf dieselben drei Nachkommastellen wie beim Speichern runden.
- Galerie nach Renderer-/Profil-/Modelländerungen nativ neu erzeugen und tatsächlich visuell prüfen.
  `finalize_skin_packs.py --work <Ordner>` erwartet darunter `renders/`; `previews.json` bindet Bilder an
  Renderer/Profil-Code, Modell und Paket-Hashes. Node-Test verhindert erneut veraltete Vorschaubilder.

## Nachladbares 3D-Modell und schlanke Update-EXE (Nutzerwunsch 30.11.2026, ab 0.62.0)

- Release-Builds betten das 3D-Modell nicht mehr ein (die Update-EXE lag mit 20,71 MB nur noch 260 KB unter der
  20-MB-Grenze älterer Companions). Es liegt als `figure-model/desktop-bot-model.zip` im Programmordner, Größe und SHA-256
  in `figure-model.json` (Test prüft, dass beides zu `windows/desktop-bot-model.zip` passt; nach `model.py` neu eintragen).
- Wege, in dieser Reihenfolge: Setup legt die Datei bei; das Update übernimmt sie aus der bisherigen EXE
  (`FigureModelSource.Migrate()`, nur aus Bytes gelesen, gleicher Hash); sonst lädt der Dienst sie nur auf Anfrage der Figur
  (`POST /api/figure-model/install`, wenn „High process“ gewählt ist, eine Bemalung aktiv ist oder das Malstudio öffnet)
  vom festen Release-Asset `TecMon-Figure-Model.zip` dieser Version. Keine freien URLs/Pfade, keine Archivextraktion,
  atomar schreiben, höchstens ein Download gleichzeitig, Fehlversuche frühestens nach einer Minute erneut.
- Ohne gültiges Modell bleibt das Sprite-Sheet; „Low process“ lädt nie etwas nach. Eingebettete Ressource `TecMonModel`
  bleibt als erster Weg erhalten (Selbsttests, CI). Nur `FigureModelSource` liest das Modell.
- Bilder, die nur als EXE-Ressource gebraucht werden (`desktop-bot.png`, `desktop-bot-3d.png`, `splash-logo.png`), nicht
  zusätzlich als Dateien in Update oder Setup packen. Große neue Inhalte für optionale Funktionen nach demselben Muster
  (fester Katalog/Hash, Laden erst bei Auswahl) statt in die Update-EXE; die 20-MB-Prüfung bleibt verbindlich.

## 2D-Malansichten und Studio-Lebensdauer (29.11.2026, ab 0.60.0)

- Seit 0.61.0: Desktopfigur niemals mit `ShowDialog()` starten. `Hide()` beendet dessen
  modale Schleife und führte beim Öffnen des Studios zur Entsorgung der Figur samt Tray und Studio.
  `SplashWindow.ShowUntilClosed()` zeigt sie nichtmodal und wartet ausschließlich auf `FormClosed`.
  Der native Studiotest muss den tatsächlichen Starthelfer und `OpenPaintStudio()` zusammen prüfen:
  öffnen, erneut öffnen, schließen, erneut öffnen und normales Verbergen lassen den Companion leben;
  erst Schließen der Desktopfigur beendet seine Lebensdauer. Keine lokalen Nutzerdaten im Test verwenden.

- Effekt-Werkzeuge seit 0.61.0 (30.11.2026): Modell-Vorlagen/Zufall verändern ausschließlich vorhandene
  `FigureEffects`, keine Bemalung oder Teilstile. Undo/Redo speichert das Ergebnis, würfelt nicht erneut.
  Strich-Vorlagen dürfen auf letzten/alle Striche angewendet werden; Punkte/Geometrie dabei unverändert.
  Vorschau-Pause ist lokaler Studiozustand, kein gespeichertes Modellfeld. Hüllen-/Augenpinsel 1–48,
  3D-Strichbreite weiterhin 1–12. Keine neuen Effekt-, Material-IDs oder Bridge-Capabilities dafür.
- `SurfaceColor()` ist der gemeinsame Farbpfad für Atlas, Tint und Muster in 3D/2D/UV. UV-/Seitenansichten
  halten Dreieck und baryzentrische Gewichte im Cache, damit triplanare Muster exakt am Modell haften.
  Keine Musterberechnung beim Pinselzug; Cache nach Stilen/Atlanten invalidieren. Lokale Materialien
  bestimmen auch die Rauheit der Vertex-Beleuchtung; Stilwechsel invalidieren deshalb den 3D-Cache.
  Globale Material-/Rauheitsregler behalten Vorrang. Materialglanz und Schatten weiterhin nur in 3D.

- Im vorhandenen Malstudio sechs exakt orthogonale Malansichten (vorn, links, hinten, rechts, oben, unten)
  zusätzlich zur UV-Abwicklung und zur frei drehbaren 3D-Vorschau. Achsen wie `paint_sheet.py`.
  Screen→UV-Zuordnung einmal je Ansicht mit Tiefenpuffer berechnen; nur die sichtbare Fläche bemalen.
  Pinsel verändert den bestehenden 256²-RGBA-Entwurf samt Teilmaske, kein neues Speicherformat.
  Teilfilter, geschütztes Visier, Deckkraft, Radierer, Undo/Redo und Speichern bleiben dieselben Wege.
- Seit 0.63 startet das Studio auf Nutzerwunsch in 3D (vorher 2D). Geometrie und Grundfarben der 2D-Ansichten zwischenspeichern, Grundfarben nach
  Stil-/Atlas-/Texturwechsel erneuern; beim Pinselzug keine Geometrie oder Beleuchtung berechnen.
  2D-Vorlagen zeigen die Oberflächenfarben mit Helligkeit/Kontrast/Sättigung/Leuchten; Glanz und Rauheit in 3D prüfen.
- Solange das Studio offen ist, Desktopfigur samt Bewegung, Rendering und eigenen Sprechblasen pausieren.
  Auch Tray-/Hotkey-Show darf die Figur nicht vorzeitig zurückholen. Beim Schließen vorherigen sichtbaren
  Zustand wiederherstellen. Lokaler Dienst, Aufträge und Spiel-Overlays laufen weiter; Entwurf erst bei Speichern.
- `ContextMenuStrip` des Materialwählers gehört dem Studio und wird erst mit diesem entsorgt.
  Niemals im `Closed`-Handler entsorgen: WinForms greift beim anschließenden Reparenting noch darauf zu
  (`ObjectDisposedException`, Nutzerbild vom 29.11.). Originales TecMon-Logo und App-Icon im Studiokopf verwenden.
- `PaintStudioSelfTest.cs` prüft nativ alle sechs Ansichten, UV-Übertragung, Teile, Undo/Redo, Speichern,
  Materialkacheln (seit 0.64 statt Menü) und bestehende Designs/Effekte. Nur eigene Offscreen-
  Fenster aufnehmen. `DesktopInteractionSelfTest.cs` prüft Pause, Show-Sperre und Wiederherstellung der Figur.

## Lokale Bildprojektion statt UV-Bedienung (Nutzerentscheid 12.12.2026, ab 0.72.0)

- „Bilder auftragen“ ersetzt den sichtbaren UV-Modus, intern `Mode.Flat` und UV-Zuordnung für Altformate/Tests erhalten.
  Ein lokales PNG/JPEG pro Seite, vier Hauptseiten und optional oben/unten. Bilder bleiben im nativen Prozess;
  keine Server-Uploadroute, keine freien URLs, keine KI-Anfrage. Maximal 32 MB und 4096², danach auf maximal 2048²
  begrenzt. Pfade/Quelldateien nie in Entwürfe schreiben. Der Nutzer erstellt seine Texturen selbst in Meshy.
- `FigureImageProjection` projiziert pro Zieltexel über die aktuelle Modellgeometrie und prüft den Tiefenpuffer;
  stärkste normale Ausrichtung entscheidet Seiten-Überlappungen. Ergänzungen kleiner UV-Inseln nur aus tatsächlich
  sichtbaren Oberflächen. Transparenz und LED-Schutz erhalten. Basismodell/UV-Version niemals pauschal austauschen.
- Vorschau 2D/3D muss Malpixel/Teilmaske vollständig zurücksetzen; projizierte Daten nach Eingabeänderungen neu
  berechnen, sonst wiederverwenden. Übernehmen aller Ansichten = ein Undo-Schritt; Speichern und Export übernehmen
  offene Ansichten. Speicherung im bestehenden 256²-RGBA-Format; keine höhere Ausgabeschärfe versprechen.
- `ImageProjectionSelfTest.cs` prüft Sichtbarkeit/Rückseite, Alpha, Ausrichtung, vier Seiten, LED-Schutz, Dateigrenzen,
  Vorschau ohne Entwurfsänderung und Undo/Redo/Speichern. Keine echten Nutzerbilder oder Bildschirmfotos in Tests.

## Katalogisierte Meshy-Basismodelle (ab 0.73.0)

- `figure-model-catalog.json` bindet neue Modell-IDs an feste Commit-URLs, Bytes, Größe und SHA-256.
  Repository-Quellen als begrenzte `.part`-Dateien, jeder Teil plus Gesamt-ZIP gehasht; vor Installer/CI mit
  `scripts/assemble-base-models.mjs` zu vollständigen ZIPs zusammensetzen. Ein Zeitlimit pro gesamtem Modell.
  Veröffentlichte IDs/Pakete niemals ersetzen; neue UV-/Geometrieversion = neue ID. Große Quell-GLBs unverändert lassen.
- Installer/Portable enthalten alle Laufzeitmodelle, der kleine Updater nur den Katalog und Code. Nur
  `FigureModelSource` liest die Dateien nativ. Eingebettetes Original niemals für eine gewählte neue Basis verwenden.
- Bemalungen je Basismodell getrennt speichern, Originaldatei `figure-paint.json` beibehalten. Design-Dateien
  binden neue Bemalungen an `baseModel`; Dateien ohne Kennung gehören zum Original. Falsche Basis/alte UV-Skins ablehnen.
- Modellwechsel erst nach geprüftem Download; offene Studios schützen und veraltete Speicheraufträge ablehnen.
  Sparmodus lädt nie automatisch, zeigt bei installierter neuer Basis deren eigene zwischengespeicherte Ansichten.
- Neue Basis hat eigene Visier-/Teilmaske und LED-Projektion. UV-Splitter konservativ samt Filterrand ausschließen;
  Front/Rückseite mit Blinzeln, eigenen Augen und Seitenblick pixelgenau prüfen (`BaseModelSelfTest`).
- Laufzeitmodelle lokal mit `import_base_model.py` reduzieren, nativ prüfen; keine neuen bezahlten Meshy-Aufträge
  für vom Nutzer bereits selbst texturierte Modelle starten. Aktuell 256²-Bemalung und grobe Hüllen-/Rückseiten-/Lichtgruppen.

## Basismodelle und bisherige Skins (Nutzerentscheid 12.12.2026)

- Alle bisherigen Skins erhalten und im Malstudio unter „TecMon Original · bisheriges Basismodell“ zeigen.
  Der Paketdienst kennzeichnet diese Atlanten mit `baseModel: "tecmon-original"`; IDs, Hashes und gespeicherte
  Benutzerentwürfe bleiben erhalten. Neue Meshy-Basismodelle bekommen jeweils eigene Textur-Skins;
  alte UV-Atlanten nicht pauschal auf neue Geometrie übertragen. Nur tatsächlich katalogisierte, nativ geprüfte Modelle anbieten. Untexturierte/ungeprüfte Exporte nicht als verfügbar darstellen.

## Nachladbare Companion-Skins (Nutzerwunsch 29.11.2026, ab 0.59.0)

- 15 bisherige Themen neu auf dem sechsseitigen Bemal-Bogen plus zehn neue Themen. Quellen unverändert unter
  `scripts/figure-3d/skin-packs-v2/sources/`, Referenz und vollständige Prompts/Hashes daneben erhalten.
  Die alten 0.58.1-Quellen und das bestehende Baking nicht überschreiben. Neue Paket-IDs nur anhängen.
- Weiterer Nutzerwunsch: „Knochenkrone“ als zusätzlicher 26. Skin, silberne Schädelmaske mit Graffiti-Sprühfarbe.
  Das ist Oberflächenkunst auf dem vorhandenen Modell, keine Änderung der Geometrie.
- Große PNG-Originale liegen verlustfrei in `skin-packs-v2/source-archive/` als 256-KiB-Teile.
  `restore_skin_sources.py` stellt `sources/*.png` und `reference.png` bytegenau wieder her und prüft SHA-256/Größe.
  Bestehende abweichende Originale niemals überschreiben. Der Paketbau führt die Wiederherstellung automatisch aus.
  Keine Bildkonvertierung bei diesem Schritt; Prompts, Original-Hashes und native Sichtprüfungen bleiben maßgeblich.
- `build_skin_packs.py` nutzt `paint_sheet.to_atlas()` mit Tiefenpuffer und einer zusätzlichen Hintergrundmaske
  ausschließlich am Silhouettenrand. Hintergrund darf nicht auf Ohrspitzen/-ansatz gelangen. Fehlende Texel
  nur aus demselben tatsächlichen Teil auffüllen; dunkle Gestaltung im Inneren nicht als Hintergrund entfernen.
  Visier und echte Lichter bleiben geschützt. Kaiju behält organische Zähne am Maul, Körper matt, Ohren Metall.
- Galerie-Vorschauen aus echten nativen Renderbildern erzeugen. Ohren von vorn, seitlich und hinten prüfen,
  zusätzlich die flache Abwicklung und PNG-Transparenz; jede Sichtprüfung mit Paket-Hash in `review.json` festhalten.
- Download/Entfernen gehört in die bestehende Design-Galerie. Download verändert die aktive Figur nicht;
  Auswahl ist ein Entwurf bis Speichern. Entfernen deinstalliert die Paketdatei und entfernt nur deren Atlas-Verweise.
  Eigene Bemalung/Augen/Striche, globale Effekte und andere Materialien erhalten; Speichern und Entfernen serialisieren.
- Nur feste Kennungen, feste Downloadquelle, kataloggebundene Größe/SHA-256, atomare Dateiablage. Keine freien URLs,
  Pfade, Manifestdateien aus dem Netz oder Archivextraktion. Keine neue Bridge-Capability. Neue Texturen nicht ins
  Modellpaket einbetten; 20-MB-Updateprüfung bleibt verbindlich. Pro Frame keine Downloads oder Bild-Decodierung.
- `--figure-pack-preview <Ordner> <Paketordner>` prüft native Render-/Design-Rundwege sowie bei vollständigem Katalog
  die echten Galerieknöpfe für Download, Auswahl, Undo/Redo, Speichern und Entfernen. Testfenster außerhalb des
  Desktops und ohne Taskleisten-Eintrag; nur eigene `DrawToBitmap`-Aufnahmen speichern.
- Paketaufbau bei fehlenden Bildquellen abbrechen und den bestehenden Katalog erhalten; fertigen Katalog atomar
  ersetzen. Finalisierung nur mit vollständigem nativem Ergebnis inklusive Galerieknöpfen und passenden Paket-Hashes.
- Render-Caches bei vollständigem Bemalungsersatz und Pakettexturwechsel invalidieren. Gecachte Pinsel-/Reset-Bilder
  im nativen Selbsttest mit vollständigen Neuberechnungen vergleichen. Isolierte UI-Tests verwerfen ihren eigenen
  Entwurf vor dem Schließen, damit keine unsichtbare Rückfrage den Test endlos blockiert.

## UV-Designs und Teilgruppen (Nutzerwunsch 28.11.2026, ab 0.58.0)

- Fertige Designs verwenden vollständige UV-Atlanten aus `scripts/figure-3d/designs/`, erzeugt mit dem internen
  Imagegen anhand der Originaltextur. Keine wiederholbaren Muster als Ersatz für diese Vorlagen. Jeder Atlas muss
  im echten Renderer vorn, seitlich und hinten sowie flach geprüft werden. Herkunft, Eingabereferenz und Prompts
  stehen in `designs/prompts.json`; `pack_designs.py` prüft Bilder und Hashes, das Modellgitter bleibt unverändert.
- Seit 0.58.1: Bildgenerator-Atlanten nie 1:1 ins Modellpaket. `fit_designs.py` backt sie auf die echte
  UV-Abwicklung (Teil, 3D-Position und Normale je Texel wie `Classify()`; Farben je Teil aus dem KI-Bild, Muster
  triplanar in 3D, Kanten aus der Originaltextur, Ränder aufgefüllt). `pack_designs.py` packt nur `designs-fit/`
  (nicht versioniert, reproduzierbar). Ändert sich `Classify()`, Teilnummern oder das Modell, neu backen und prüfen.
  Kaiju-Zähne entstehen dort in 3D um die Maulöffnung.
  `uv_template.py` erzeugt die beschriftete 2D-Vorlage aus denselben Teilregeln; ändern sich Teile oder Namen,
  Vorlage neu erzeugen. Nummern auf der Vorlage sind immer die Teil-IDs aus `PartNames`.
- Teileinteilung seit 0.58.1 (`Parts()` und `fit_designs.rasterize()` gleich halten): Im Gesichtsfeld ist nur der
  Visier-Umriss aus `LearnVisor()` Teil 0, nie das ganze Rechteck. Leuchtbild mit Rot und Grün je über 25 über Blau
  ist eingebackener Glanz, keine LED; Lichtteile am Rand solcher Stellen gehen an die Mehrheit der Nachbarn.
  Gestaltete oder bemalte Nicht-Lichtteile verlieren ihr Leuchtbild, ungestaltete behalten es.
  Lageregeln (Nutzerkorrektur 29.11.2026): Ring hinten um das Gehäuselicht ganz Teil 19 (auch dunkles Gold),
  Kamm vorn bis zur Unterkante Teil 4, Ohransatz und dunkle Ohr-Innenfläche (Radius > 0,655, nicht Seitenring)
  Teil 11/12, die goldene Längsleiste oben daneben nicht. Visierglas nur unterhalb der Stirnlampe. Vor
  Regeländerungen den beschrifteten Bemal-Bogen ansehen; ein Teil darf nicht mitten in einem Bauteil wechseln.
- Bemal-Bogen (`paint_sheet.py`): sechs Ansichten ohne Licht als bevorzugte Vorlage für eigene Designs und
  Bildgeneratoren; Import nur über den Tiefenpuffer-Abgleich, Visier und Lichter bleiben original. Rundweg-Prüfung
  (`paint_sheet.py check`) nach Modell- oder Teiländerungen laufen lassen.
- **Kaiju:** Der Nutzer hat ausdrücklich die erste UV-Variante mit seitlichen Zähnen gewählt. Diese Monster-
  Gestaltung erhalten, nicht automatisch durch eine zahnlose oder symmetrisch „korrigierte“ Variante ersetzen.
- IDs 0–8 bleiben kompatibel. Neu: 9 Stirnrahmen, 10 Kinnschutz, 11/12 Ohr links/rechts, 13 Rückenschale,
  14 Gruppe Gesicht, 15 Gruppe Gehäuse, 16 Gesichtslicht, 17/18 Ohrlicht links/rechts, 19 hintere Zierleisten,
  20 Gehäuselicht. `PART_COUNT=21`; nur anhängen. Alte Sammelstile werden beim Laden auf einzelne Flächen
  verteilt. Rücksetzen einer Fläche darf keinen alten Gruppenstil erneut sichtbar machen.
- Gesicht, Ohren und Gehäuse werden als auswählbare, separat aufklappbare Gruppen angeboten. Der gleiche
  Filter gilt für 3D-Pinsel, flachen Pinsel, Füllen und Materialänderungen. Augen bleiben im eigenen Editor.
- Optionales Teilfeld `uv` enthält nur eine Kennung aus `ATLAS_IDS`/`AtlasIds`, keine Pfade, URLs oder freien
  Bilder. Alle Atlanten lokal im Modellpaket, 1024² RGB. Decodieren nach Bedarf; keine Bilder pro Frame laden.
  PNG-Quellen erhalten; Laufzeitkopien als JPEG Qualität 90, 4:4:4. Gesamtes Update muss weiterhin unter dem
  20-MB-Limit älterer Clients bleiben (`test-companion-update.ps1`); Limit niemals nur für neue Bilder aufheben.
  Ein manuell gewähltes Muster ersetzt den Design-Atlas nur für die gewählten Flächen. Bestehende Pinselstriche
  bleiben darüber. Neue Teil-IDs benötigen Companion 0.58; alte Bemalungen müssen weiterhin laden.
- Reiter „Modell-Effekte“ wirkt auf das ganze Modell. Optionales Root-Feld `model`: Helligkeit 0–250,
  Kontrast/Sättigung 0–200, Leuchtstärke 0–300 (je Standard 100), Material 0–7 (Standard 0),
  Rauheit/Metallanteil −1–100 (−1 = Original), violettes Kantenlicht 0–100 (Standard 0).
  Nur ganze Zahlen; unbekannte Felder ablehnen. Standardwerte nicht speichern. Effekte allein aktivieren die
  Gestaltung und müssen Neustart, Undo/Redo und Design-Export überstehen. Material 0 erhält die lokalen
  Oberflächen; 6 Kunststoff und 7 Keramik sind angehängt, niemals alte Finish-IDs umnummerieren.

## Malstudio, eigene Augen und 3D-Striche (Nutzerwunsch 28.11.2026, ab 0.56.0)

- Ein Studio (`FigurePaintStudio` in `TecMon.cs`) mit den Reitern „Hülle bemalen“ und „Augen entwerfen“.
  Die Hülle hat drei Malwege: auf dem Modell, flach (`FigureModel.Flat()`/`PaintFlat()`, gleiche Maske wie
  `Paintable()`) und 3D-Striche. Neue Werkzeuge kommen in diese Reiter, kein zweites Studio.
- `figure-paint.json` bleibt abwärtskompatibel: `pixels` 256×256 Pflicht, optional `face` (genau 48×32 RGBA,
  leere Augen werden nicht gespeichert) und `strokes` (`cleanStrokes()`: höchstens 64 Striche, 2–256 Punkte,
  4.096 Punkte gesamt, Koordinaten endlich und |v| ≤ 3, Farbe 3×0–255, Breite 1–12, optional `fx` 0–10 aus
  `StrokeEffects`). Effekte sind reine Darstellung: nur mit Animation und voller Darstellung, nie im Sparmodus
  oder während Spielsitzungen; neue Effekte brauchen einen Eintrag in `StrokeEffects` und `STROKE_EFFECTS`. Nur Zahlen, keine Pfade
  oder Modelle. Formatänderungen nur additiv; ältere Figuren müssen die Bemalung weiter lesen können.
- Eigene Augen ersetzen nur `CustomNames` (idle, lookL, lookR, focus, blink). Gefühle behalten ihr LED-Gesicht.
  Der Visier-Rahmen bleibt unverändert (`LearnVisor()`); das Visier liegt in der Textur um 90° gedreht.
- Augen zur Maus verschieben nur den Visier-Inhalt um höchstens `GazeRangeX/Y` und gehorchen denselben
  Bedingungen wie der Mausblick. `followMouse` ist seit 0.56 standardmäßig an (`LOOK_DEFAULTS` einmalig);
  ändert sich der Standard wieder, die Version erhöhen.
- Interaktion „feed“ (Energie-Snack) lädt nur Energie und Werte in `pet.json`; Sprüche für alle Modi pflegen.
- Prüfen mit `--figure-paint-selftest <Ordner>` (Bemalung, flach, Grundfarbe, Blick, eigene Augen,
  3D-Striche gedreht, Blinzeln). Unter Linux mit Mono und `xvfb-run` möglich; echtes Windows bleibt offen,
  bis es dort geprüft ist.

## Teile, Muster und Design-Dateien (Nutzerwunsch 28.11.2026, ab 0.57.0)

- Teile der Figur (`PartNames`/`Classify()` in `TecMon.cs`, `PART_COUNT` in `figure-paint.mjs`): 0 = ganze Figur bzw.
  Visier-Gesicht (nie bemalbar), 1 Gold, 2 Platten, 3 Ohren, 4 Kamm, 5 Seitenringe, 6 Leuchten, 7 Fugen, 8 Visierglas.
  Nummern stehen in gespeicherten Dateien: nur anhängen, nie umnummerieren. Anzeigenamen dürfen sich ändern.
- `figure-paint.json` additiv: `pp` (genau 256×256 Byte, Werte < `PART_COUNT`), `parts` (je Teil höchstens ein Eintrag:
  `c` RGB, `f` 0–7 (6/7 seit 0.58), `pt` nur aus `PATTERN_IDS`, `ps` 1–8, `gl` 0–10), Strichfelder `fx` 0–10, `fs`/`sp` 1–10, `tp` 0–2, `c2` RGB.
- Muster nur als feste Kennung; die Bilder liegen ausschließlich im Modellpaket (`pattern-<id>.jpg` in
  `desktop-bot-model.zip`, Quelle `scripts/figure-3d/patterns/`). `PatternIds` in `TecMon.cs` und `PATTERN_IDS` gleich halten,
  nur anhängen. Nie Bilder, Pfade oder URLs aus Dateien oder vom Netz laden.
- Design-Dateien `.tecmon-design`: `{format:"tecmon-figure-design", version:1, name, …}` mit denselben Feldern, höchstens
  2 MB, Name höchstens 40 Zeichen ohne Steuerzeichen. Vor dem Anwenden vollständig prüfen; Laden ist nur ein Entwurf,
  übernommen wird erst mit „Speichern“ über `/api/figure-paint`.
- Fertige Designs (`FigureDesigns.All`) ohne fremde Marken, Figuren- oder Werknamen (also „Kaiju“, „Schattenjäger“,
  nicht die Vorbilder). Neue Muster nur eigene, generierte oder selbst erstellte Texturen ohne Fremdlogos.
- Effekte bleiben reine Darstellung (gleiche Regeln wie oben). Selbsttest erzeugt alle Designs, Augenvorlagen und
  Studio-Ansichten; neue Designs dort mit Bildern prüfen.

## Figuren-Bemalung und Arbeitsstatus (28.11.2026)

- Bemalung ausschließlich lokal in `figure-paint.json`: feste 256×256 RGBA-Daten,
  kanonisches Base64 und festes Größenlimit. Erst Speichern übernimmt den Entwurf;
  atomar schreiben, parallele Speicherungen serialisieren. UV-Treffer nur auf
  sichtbarer Metallhülle, Visier/Gesicht schützen. Sparmodus nutzt begrenzte Caches;
  keine eigenen Endlos-Render-Schleifen. Modell und bestehende Gesichtsausdrücke erhalten.
- Mausblick über die vorhandene Cursorposition, ohne Hook oder Eingaben. Separat
  abschaltbar; „animate“, Schlaf, Spiel, Aufnahme, Flug und Sprechen respektieren.
- Fester Menü-Footer außerhalb der umsortierten/eingeklappten Karten. Stats und
  Videos dürfen gleichzeitig sichtbar sein. Echte Prozent nur vom messbaren Prozess,
  sonst unbestimmter Balken. Offene Matches nicht als aktive Analyse darstellen;
  vorgemerkter Upload ist keine Serverbestätigung. `stats-progress-v1` nur über die
  autorisierte Bridge, feste Phasen/Zähler ohne freie Protokolltexte oder Dateien;
  Heartbeat-Ausfall als pausiert zeigen. Verbindungsfehler dürfen die Analyse nicht stoppen.

Gilt für alle Änderungen in diesem Repository. Oberflächentexte werden auf Deutsch geschrieben (Quellsprache) und über die Sprachauswahl übersetzt (siehe „Sprachauswahl der Oberfläche“); das gilt seit 0.85.0 auch für Tipps, Sprüche und Sprechblasen (siehe „TecMon spricht die gewählte Sprache“).
Geschwindigkeiten im README (Nutzerwunsch 13.12.2026, Tabellen „How fast is it, and what does it cost?“: Zeit, CPU je Kern, Speicher, Grafikspeicher) nur aus echten
Messungen auf dem Referenz-PC des Nutzers, mit Hardware und Monat, als Richtwert ohne Versprechen; Ungemessenes so nennen.
Sparmodus der Figur (`gameEconomy`) gilt auch für selbst markierte Spiele aus Chat aller Spiele und Scoreboard (`MarkedGame()`).
Ebenso für Unreal-Spiele mit Prozessnamen auf `-Win64-Shipping`/`-WinGDK-Shipping` (`UnrealGame()`, Nutzer-PC 13.12.2026).
Unreal-Spiele ohne dieses Suffix (SWZeroCompany.exe) erkennt `UnrealPath()` am Exe-Pfad `\Binaries\Win64\`/`\WinGDK\`, nie unter
`\Engine\Binaries\`; Pfad nur per `QueryFullProcessImageName` (begrenzte Leserechte), einmal je Prozess-ID, kein Spielzugriff.
Die beiden READMEs sind auf Nutzerwunsch vom 06.12.2026 auf Englisch; Stand und nächste Schritte der UI-Übersetzung
stehen in `docs/localization.md`. Noch deutsche Teile (Malstudio, Deinstallations- und Update-Dateifenster) nicht als übersetzt beschreiben.

## Sprachauswahl der Oberfläche (Nutzerwunsch 13.12.2026, ab 0.71.8)

- Sprachen nur aus `UI_LANGUAGES` (`desktop-settings.mjs`, Feld `language` in `desktop.json`, Standard `de`); dieselbe Liste
  in `LANGUAGES` (`public/i18n.js`) und `UiText.Languages` (`TecMon.cs`), nur anhängen. Unbekannte Werte verwirft `cleanDesktopSettings()`.
- Deutsch bleibt Quellsprache und Schlüssel: Kataloge `public/i18n/<lang>.json` = deutscher Text → Übersetzung, Zahlen als
  `{0}`, kurze Absätze mit `b`/`kbd`/`code` … als Ganzes. Gleiche Platzhalter und Auszeichnungen, kein aktives HTML.
  Fehlende Einträge bleiben deutsch. Jeder neue feste Text in `index.html` und jeder Name/Hinweis in `menu.js` braucht
  einen Eintrag in allen Katalogen (`test/i18n.test.mjs`); Laufzeitmeldungen möglichst auch.
- Der Server schreibt `<html lang>` und lädt den Katalog als `/i18n/<lang>.js` (CSP bleibt `script-src 'self'`, kein
  Inline-Skript). Die Figur lädt `/i18n/<lang>.json` und übersetzt `QuickMenu` über `UiText.T()`.
- Code, der Zustände aus der Seite zurückliest, nimmt `TecMonI18n.text(el)` (deutsche Quelle), nie den angezeigten Text.
  Inhalte von Spielern oder aus der Texterkennung (Chatzeilen, Namen) mit `translate="no"` markieren, wenn sie roh stehen.
- Gespeicherte Werte, IDs, Capabilities und Dateiformate ändern sich durch die Sprache nie; nur die Anzeige.
- Setup (Nutzerwunsch 13.12.2026): erste Seite = Sprachwahl aus `UI_LANGUAGES` mit Namen in der eigenen Sprache; danach jeder
  Setup-Text über `T()`/`F()` aus den Katalogen im Installer-Paket (`TecMonPayload`, sonst `public/i18n` neben der EXE, sonst
  Deutsch). Die Wahl geht als `language` an `install-backend.mjs`, `applySetupChoices()` speichert sie nur, wenn sie in
  `UI_LANGUAGES` steht. Neue Setup-Texte brauchen Einträge in allen Katalogen (`test/i18n.test.mjs`).

## TecMon spricht die gewählte Sprache (Nutzerwunsch 30.12.2026, „braucht auch in den anderen sprachen texte genauso wie der companion“, ab 0.85.0)

- Alles, was der Dienst TecMon sagen lässt (Rundentipps, Live-Anzeigen, Dota-Tipps, Sprüche aller Modi, Videostatus), läuft über
  `t("Deutscher Text {name}", { name })` aus `speech.mjs`. Der deutsche Text ist der Schlüssel, Kataloge liegen in
  `public/i18n/speech/<lang>.json`. Nie Sätze aus Teilen zusammenkleben: ganzer Satz mit Platzhaltern, Mehrzahl als `{n:Kill|Kills}`
  (pl/ru drei Formen), Kommazahlen über `decimal()`, Aufzählungen über `joinList()`.
- Sprache nur über `createSpeech({ language, load }).run()` um die Stelle, die den Text erzeugt; keine Sprache in Modulvariablen
  merken. Ein Wechsel gilt sofort. Fehlt Datei oder Eintrag, spricht TecMon Deutsch, nie leer. Kategorien, Zeitpunkte, `BRIEFING_LIMIT`
  und gespeicherte Werte hängen nie an der Sprache.
- Neue Tipps und Sprüche brauchen sofort einen Eintrag in allen sieben Katalogen, sinngemäß statt Wort für Wort; HUAN bleibt derb, mit
  denselben Grenzen wie im Deutschen. Waffen-, Karten- und Ortsnamen wie im Spiel. Keine erfundenen Zusätze.
- Texte, die `TecMon.cs` selbst zeigt (Menü, Hinweise, Fragen, Chatbereich-Wähler), nur über `UiText.T/F/Lines`, `Balloon()` bzw.
  `TrayText()` mit Einträgen in `public/i18n/<lang>.json`. „AN“/„AUS“ im Schnellmenü haben wenig Platz: höchstens etwa sieben Zeichen.
- `test/speech.test.mjs` verlangt lückenlose Kataloge, gleiche Platzhalter und keine deutschen Reste; nicht lockern.

## README und Übersetzungslizenzen (Nutzerentscheid 06.12.2026)

- README und Einrichtungsanleitung erklären aktuelle Funktionen auf Englisch aus TecMons Ich-Perspektive.
  Die unveränderte Nutzerfigur unter `docs/readme/` und die selbst gezeichneten SVG-Thementrenner verwenden;
  Trenner mit `node scripts/build-readme-art.mjs` regenerieren. Echte Überschriften und Bild-Alternativtexte
  erhalten; deutsche UI-Bezeichnungen in der Anleitung zuordnen. Keine erfundenen Screenshots oder UI-Übersetzungen.
- Bergamot 0.4.9 und Firefox-Translations-Modelle sind MPL-2.0; keinen pauschalen ungeklärten Lizenzvorbehalt
  ins README schreiben. Konkrete Quellen/Pflichten in `docs/licenses/translation.md` und den ausgelieferten
  Drittanbieterhinweisen erhalten. Der Windows-Wrapper-Patch ist eine Änderung: nicht „unverändert“ nennen.
  Geänderte MPL-Datei samt vollständiger Lizenz und Herkunft unter `third_party/bergamot/` veröffentlichen;
  bei Engine-/Patch-Änderungen den Quellstand nachziehen und `node scripts/verify-bergamot-source.mjs` prüfen.

## Standardwerte in CS2 (Nutzerentscheid 23.11.2026)

- In CS2 ist alles standardmäßig an: Rundentipps samt aller `FEATURES` (auch `bombLive`), Highlight-Video
  nach dem Match, Chat-Übersetzer mit Sprechblase und die Frage „Stats hochladen?“. **Einzige Ausnahme ist
  das Fadenkreuz-Overlay**, das aus bleibt, bis man es mit Hinweis einschaltet. Was einen bestätigten Hinweis
  braucht (Chat-Overlay/Chat-Fenster, Skin-Tausch, HUAN-Modus), bleibt bis zur Bestätigung aus; Funktionen
  außerhalb des CS2-Pakets (Clip-Puffer, Dota 2, Autostart) behalten ihre eigenen Standards.
- Die Standards gelten nur mit installiertem CS2-Paket (`defaultEnabled` aus `games.has("cs2")`). Ältere
  Einstellungsdateien ohne Feld `defaults` (aus der Zeit, als „aus“ der Standard war) bekommen die neuen
  Standards einmal (`DEFAULTS_VERSION`, `AUTO_DEFAULTS`, `CHAT_DEFAULTS` = 2); danach gilt nur, was man selbst
  schaltet. Selbst abgeschaltete Einzelfunktionen bleiben aus. Ändern sich die Standards erneut, die Version
  erhöhen. Neue CS2-Funktionen sind standardmäßig an, außer der Nutzer entscheidet anders.
- Die GSI-Datei legt der Companion beim Start an, sobald Rundentipps oder Auto-Highlights an sind und CS2
  gefunden wurde. Neu installiertes CS2-Paket stellt die Standards wieder her (`resetDefaults()`).

## Einsteiger: Setup-Fragen, Ansicht „Einfach“/„Erweitert“ und Rundgang (Nutzerwunsch 25.11.2026)

- Der Installer (`SetupWindow` in `TecMon.cs`) fragt in einfachen Schritten statt einer Seite voller Pfade: Sprache (seit 0.71.8,
  Vorauswahl Windows-Anzeigesprache, sonst Englisch) → Spiele →
  mit CS2 „Videos und Stats (mit Demo-Manager)“ oder „Nur Stats und Tipps“, ohne CS2 „Clips aufnehmen (FFmpeg)“ oder
  „Ohne Clip-Puffer“ → Ansicht → Chat-Übersetzer (schnell, zusätzlich Hy-MT3 oder Gemma) → Zusammenfassung und
  Lizenzen. Jedes optionale Paket (Spiel-Pakete, Videowerkzeuge, Zusatzübersetzer) muss im Setup abwählbar angeboten
  werden (Prüfung 15.12.2026); neue Pakete dort einhängen. Speicherorte erst nach „Speicherorte ändern …“. Eine Frage je Seite, Auswahlkarten (`ChoiceCard`) im
  TecMon-Stil. Neue Setup-Fragen nur mit einfacher Sprache und sinnvoller Vorauswahl.
- Antworten gehen als `games`, `videoTools`, `ui`, `language` an `install-backend.mjs`. Fehlende Felder = altes Verhalten
  (`setupToolNames()`: alles laden). `videoTools: false` lädt weder HLAE noch FFmpeg, ohne `cs2` in `games` lädt `videoTools: true` nur FFmpeg. Mit Feld `videoTools` schaltet das Setup einen in `clips.json` eingeschalteten Clip-Puffer aus (`pauseClipBuffer()`, ab 0.72.2): FFmpeg laden ist keine Freigabe zum Aufnehmen. Spiel-Pakete setzt
  `applySetupChoices()` nur, wenn `games.json` noch fehlt; das Entfernen mit Aufräumen bleibt im Companion.
- Video-Aufnahme lässt sich nachinstallieren (`POST /api/video-tools/install`, `videoTools` in `/api/state`), nur über
  `ensureVideoTools()` aus dem Manifest mit SHA256. Fehlende Tools nie stillschweigend: `internalProblem()` verweist
  auf die Einstellungen. Bestehende Capabilities bleiben unverändert.
- Ansicht `ui` (`"simple"`/`"advanced"`) und Rundgang `tutorial` liegen in `desktop.json` (`desktop-settings.mjs`).
  Ältere Dateien ohne Feld: „Erweitert“ und kein Rundgang. Neue Karten für Fortgeschrittene in `EXPERT_ONLY`
  (`public/app.js`) eintragen, Einsteiger-Erklärungen in `SIMPLE_HINTS`; Fehlermeldungen in „Einfach“ nie ausblenden.
  Im Schnellmenü (`BuildQuick()`) zeigt „Einfach“ weniger Kacheln und Schalter, „Alle Optionen …“ bleibt immer.
- Rundgang (`TOUR` in `public/app.js`): startet nach dem Setup (`tutorial` < `TUTORIAL_VERSION`; die Figur öffnet dafür
  das Fenster), sonst über „Rundgang starten“ oder `Jump("tutorial")`. Er zeigt nur und schaltet nichts. Schritte nur auf
  Karten, die es gibt; `tourVisible()` prüft nur, ob die Karte selbst verfügbar ist, nie versteckte Vorfahren (andere
  Bereiche, nicht gewähltes Spiel): `show()` deckt sie per `scrollIntoView` auf (menu.js `reveal()`). Dunkles,
  durchsichtiges Overlay, goldener Rahmen um die Karte, Sprechblase mit der vorhandenen TecMon-Figur; Esc beendet.
  Ändern sich die Schritte inhaltlich, `TUTORIAL_VERSION` und `TOUR_VERSION` gemeinsam erhöhen.
- Vorschau der Setup-Seiten ohne Installation: `"TecMon Companion.exe" --setup-preview <Ordner>` (unter Linux mit
  Mono und `xvfb-run` möglich).

## CS2-Rundentipps (Game State Integration)

Die Rundentipps müssen VAC-sicher und für normale Matchmaking-Spiele
unbedenklich bleiben. Diese Grenzen sind verbindlich:

- **Nur lesen, nur offizielle GSI.** CS2 schickt die Daten selbst an
  `127.0.0.1:31977/gsi`. Kein Speicherzugriff, keine Injektion, kein Hook,
  keine Overlays im Spielprozess.
- **Keine Eingaben an das Spiel.** Der Companion sendet nie Maus- oder
  Tastatureingaben, auch keine Recoil-Hilfe oder Makros. Spray-Muster werden
  nur gezeigt.
- **Nur eigene Spielerdaten.** In `gsiConfigText()` (`gsi-config.mjs`) sind
  erlaubt: `provider`, `map`, `round`, `player_id`, `player_state`,
  `player_weapons`, `player_match_stats`, `phase_countdowns`. Verboten sind
  `allplayers_*`, `bomb`, `grenades`, `player_position` und alles, was
  Gegnerinformationen liefert. Der Test in `test/game-tips.test.mjs` prüft das
  und darf nicht gelockert werden.
- **Bomben-Timer nur aus offizieller GSI** (Nutzerentscheid vom 18.11.2026, ersetzt das
  frühere Verbot): `phase_countdowns` liefert Kaufzeit, Bombe (`bomb`) und Entschärfen
  (`defuse`); die Live-Anzeige `bombLive` zeigt daraus Restzeit und einen Defuse-Check des
  eigenen Kits. Keine zusätzlichen GSI-Blöcke, keine Gegnerdaten. `bombLive` ist seit
  23.11.2026 standardmäßig an (vorher `defaultOff`); `BOMB_NOTICE` (FACEIT/Turniere verbieten
  Bomben-Timer) steht weiter bei der Funktion und erscheint beim erneuten Einschalten.
- **Offizielle GSI-Werte des eigenen Spielers nutzen** (Nutzerentscheid vom 18.11.2026):
  Was CS2 in den erlaubten Blöcken über den eigenen Spieler schickt, darf eingebaut
  werden, auch wenn es die Bombe betrifft, etwa `player_state.health_c4_preview`
  (HP nach der Explosion an der eigenen Stelle, seit CS2-Update 17.11.2026). Die Liste
  der erlaubten Blöcke und das Verbot von Gegnerdaten bleiben unverändert.
- **Standardmäßig an** (seit 23.11.2026, vorher aus). Die cfg-Datei `gamestate_integration_tecmon.cfg`
  wird beim Start angelegt, solange Rundentipps oder Auto-Highlights an sind, mit eigenem zufälligem
  Token, und beim Ausschalten beider wieder entfernt. Während einer Demo-Aufnahme werden GSI-Daten
  ignoriert.

### Wann der Companion spricht

- Tipps kommen in der Kaufzeit (`freezetime`), höchstens `BRIEFING_LIMIT` (3)
  pro Kaufzeit. Der Kauf-Check kommt vor Ende der Kaufzeit.
- Sobald die Runde `live` ist, wird die Warteschlange geleert (nur
  Zusammenfassung und Tod-Tipps bleiben) und die Sprechblase blendet sich aus,
  solange der Spieler lebt (`quiet`). Neue Tipps dürfen das nicht unterlaufen. Einzige Ausnahme (Nutzerentscheid
  30.12.2026): ein in der Kaufzeit gezeigtes Smoke-Bild bleibt die eingestellte Zeit stehen, siehe „Granaten-Pakete“.
- Erlaubte Zeitpunkte sonst: nach dem eigenen Tod, zur Halbzeit, am
  Matchende.
- **Live-Anzeigen** (`state().live` aus `liveView()`): stehende Werte in derselben
  Sprechblase, die sich mit den GSI-Daten ändern (CS2 schickt sie spätestens alle 2 Sekunden,
  `heartbeat` 2.0). Nie dauerhaft, immer an eine Phase gebunden:
  `buyLive` nur in der Kaufzeit (Geld, Ausrüstung, Rüstung/Kit, Restzeit), `bombLive` nur
  nach dem Plant (Timer, Defuse-Check, `health_c4_preview`), `roundLive` 5 s nach einem
  eigenen Kill und am Rundenende (Bilanz mit Flashes, Feuer, Smoke), `ammoLive` nur bei fast
  leerem Magazin. Live-Anzeigen lösen nie einen neuen Tipp aus, gehen nicht in die
  Warteschlange und zählen nicht zum `BRIEFING_LIMIT`. Neue Live-Werte brauchen eine eigene
  Funktion in `FEATURES` und eine feste Phase.
- In `TecMon.cs` (`ShowTip`, `ShowRealTip`, `liveKey`, `liveShowing`) haben echte Tipps
  Vorrang; eine Live-Anzeige wartet, bis der Tipp 8 s stand, und wird nur neu gezeichnet,
  wenn sich ihr Text ändert (schmale Blase, `Compact`). Kommt ein Tipp erst an, wenn die
  Runde schon läuft (`quiet`), verfällt er; beim Rundenstart markiert der Server einen
  offenen Kaufzeit-Tipp als `expired`. So erscheinen keine Kauftipps verspätet.

### Funktionen und Optionen

- Jede Tipp-Kategorie gehört zu genau einer Funktion in `FEATURES`
  (`game-tips.mjs`). Eine neue Kategorie braucht einen Eintrag dort, sonst lässt
  sie sich nicht abschalten. Reine Anzeige-Optionen ohne Kategorie (etwa
  `stack`, große Sprechblase) stehen ebenfalls dort; `TecMon.cs` liest sie aus
  `gsi.features`.
- Funktionen sind einzeln abschaltbar, auf der Companion-Seite
  (`/api/gsi/features`) und im Figurmenü „Games → CS2 → Rundentipps“ (`TecMon.cs`).
  Gespeichert in `gsi.json`; nicht gespeicherte Funktionen gelten als an, außer sie tragen
  `defaultOff` in `FEATURES` (in CS2 derzeit keine). Ein `notice` in `FEATURES` wird beim Einschalten gezeigt.
- In `TecMon.cs` setzt `TipAnchor()` Tipps und Live-Anzeigen neben die Figur, aber immer auf den Bildschirm,
  auf dem CS2 vorn liegt; steht die Figur woanders, erscheint die Blase unten rechts auf dem CS2-Bildschirm.

### Daten von der Webseite (`insights-v1`)

- Die Webseite schickt aus „Meine Stats“ eine Zusammenfassung an
  `POST /bridge/insights`. Aufbau: `version: 1`, 17-stellige `steamId`,
  `maps` (max. 20) mit `matches`, `won`, `tRounds`, `tWon`, `ctRounds`, `ctWon`
  und `deaths` als `[x, y, Seite]` (0 = T, 1 = CT, -1 = unbekannt, max. 400).
  `cleanInsights()` prüft und kürzt alles.
- Die Daten bleiben lokal in `insights.json` (Modus 600, max. 4 Konten) und
  verlassen den PC nie. Sie lassen sich in der Oberfläche löschen.
- `insights-v2` (`version: 2`) ergänzt je Map optional `habits`: nur Summen des
  eigenen Spielers (`HABIT_KEYS` in `insights.mjs` und `game-tips.mjs`), etwa
  Eröffnungsduelle, getradete Tode, K/D und Allein-Zeit je Seite, Bombe,
  Laufschüsse, Kopftreffer, Granaten, Flashes, Teamschaden, Clutches, Kills nach
  Sieg/Niederlage, dazu `weapons` (max. 8, `[Kills, Headshots, Schüsse,
  Treffer]`). `habits.matches` zählt nur
  Matches mit vollständigen Zählern. Daten anderer Spieler kommen nie hinein.
  `insights-v1` bleibt angeboten; v1-Übertragungen haben keine `habits`.
- Tipps daraus (`habitAdvice()`) kommen zum Seitenstart und in Runden mit
  `round % 4 === 2` (dann mit niedriger Priorität), jeder Tipp nur einmal pro
  Match, und brauchen Mindestmengen an Daten. Das `BRIEFING_LIMIT` gilt weiter.
- Änderungen am Aufbau nur abwärtskompatibel oder mit neuer Capability
  (`insights-v3`) und gleichzeitiger Anpassung der Webseite
  (`lib/demoReplay/companionInsights.ts` im Repo `tecmon`).

### Karten und Bilder

- PR #156 korrigiert ab 0.64.1: Entity-Ursprung ist kein Mittelpunkt eines Ortsbereichs.
  `extract-map-callouts.py` liest die PHYS-Kollisionshüllen der referenzierten Bereichsmodelle;
  lokale Schwerpunkte mit Scale und Source-Pitch/Yaw/Roll in Weltkoordinaten transformieren.
  `build-map-callouts.py` wählt einen tatsächlichen Hüllenschwerpunkt nahe dem volumengewichteten
  Zentrum auf der vorgesehenen Etage; nicht zwischen getrennte Bereiche mitteln.
  Gleicher Entity-Ursprung kann verschiedene Bereiche bedeuten (Cache: Cubby/A Stairs, CT Lane/Connector).
  Herkunft je Anker und Modell-/Entity-Hashes in `docs/map-callouts-review.json`.
  Originale Radarbilder bleiben nur lokal; keine Spielarchive/Bilddateien committen.
  `test-map-callouts.py` prüft Transformation/mehrere Hüllen/Ankerwahl ohne Spielinstallation.
  Sechs neue Kartensätze nach Änderungen auf lokalen Radarbildern tatsächlich visuell prüfen.
  Vertigo-T-Spawn liegt unten; auf dem Hauptradar nicht einblenden. Valve-Ortsnamen sind
  keine Garantie für identische Community-Synonyme (Anubis „Water“ bezeichnet das Wasser hinter CT).


- Radarbilder werden nie mitgeliefert. `copyRadars()`
  (`radars.mjs`) kopiert sie beim Start aus einem schon vorhandenen
  CS-Demo-Manager-Ordner (alte verwaltete Installation oder eigenes Programm,
  `resources/static/images/maps/cs2/radars/<map>.png`) in `<profil>/radars`;
  das Programm wird nie gestartet. Seit Nutzerentscheid 20.12.2026 („Lineups üben“, ersetzt „nie heruntergeladen“)
  lädt `lineup-practice.mjs` ein fehlendes Bild einmal von der festen Adresse `RADAR_BASE` der Webseite, nur Karten aus
  `WEB_RADARS` mit fester Größe und SHA-256 (PNG-Signatur geprüft, atomar, Fehlversuch frühestens nach einer Stunde
  erneut). Neue Bilder nur mit neuem Dateinamen auf der Webseite (`-v2`) und neuem Hash hier. Fehlt das Bild, kommt nur Text.
- Callouts und Radar-Metadaten stehen in `map-spots.mjs` als Anteile des
  1024er-Radars. Spray-Muster in `spray-patterns.mjs` stammen aus
  `lib/recoilProfiles.ts` der Webseite.

## Granaten-Pakete (`grenade-packs.mjs`, Nutzerwunsch 29.12.2026, ab 0.80.0)

- Bild nach Rundenstart (Nutzerwunsch 30.12.2026, „auch nach rundenstart noch etwas angezeigt … bzw man das einstellen kann“, ab
  0.83.0): ein schon gezeigtes Smoke-Bild bleibt `grenadeHold` Sekunden stehen (nur Werte aus `GRENADE_HOLDS`, Standard 15, 0 = sofort
  weg, in `gsi.json`). Der Dienst nennt nur Kennung und Restzeit (`state().photo`), der Tipp selbst verfällt wie alle anderen. Tod,
  gelegte Bombe, Rundenende und Klick beenden es; weggeklickt oder verspätet kommt es nie zurück. Andere Tipps verschwinden trotzdem beim
  Rundenstart, Live-Anzeigen warten solange. Test in `test/grenade-packs.test.mjs` und `AppearanceSelfTest.cs` nicht lockern.
- „Wenn man Dust 2 als T anfängt, sollen bestimmte Smokes automatisch angezeigt werden, mit Bild“: je Kaufzeit höchstens eine
  Standard-Smoke der eigenen Seite (`grenadeTip()`, Funktion `grenades`, zählt zum `BRIEFING_LIMIT`), in der ersten Kaufzeit einer
  Seite vor allen anderen Tipps; die Map-Übersicht rückt dann eine Kaufzeit weiter. Neue Smokes nur in der Kaufzeit, nie im
  laufenden Match, keine Zielhilfe, kein `player_position`. Ohne Paket ein Hinweis je Karte und Sitzung, mehr nicht.
- Auswahl nur in `grenade-pack-data.mjs`: Nummern aus dem Wurf-Atlas (nur Smokes der passenden Seite, nie gesperrte
  Standpunkte), Name, Standort und Zielpunkt kurz in eigenen Worten nach Ansicht beider Bilder. Neue Karten brauchen eigene Aufnahmen
  aus dem Übungsserver; bis dahin stehen sie in `GRENADE_PACKS_MISSING`. Nichts von Guide-Seiten übernehmen, nichts erfinden.
- Bilder nur per Knopf „Paket laden“ von der festen Atlas-Revision (`atlasPhoto()`), jedes Bild mit fester Größe und SHA-256, beim
  Lesen erneut geprüft, atomar geschrieben, abbrechbar, immer nur ein Paket gleichzeitig. Nie in Installer, Update oder Repo packen.
  `/grenade-packs/<name>.webp` liefert ohne Token nur geprüfte Dateien der festen Liste.
- WebP wandelt der Dienst selbst in PNG um (`webp-decoder.mjs`, unveränderter Decoder aus `@jsquash/webp`, erzeugt mit
  `scripts/build-webp-decoder.mjs`, Lizenzen in `third_party/jsquash-webp`), weil GDI+ WebP nicht auf jedem PC liest. Die PNGs sind
  Zwischenstände (`anzeige/`) und entstehen bei jedem Start neu.
- Die Bild-Sprechblase (`TipBubble.PreparePhoto()`) lädt und skaliert Bilder einmal, nie je Bild der Anzeige; fehlt eine Datei, bleibt
  der Text. Gehört zum CS2-Paket: Entfernen löscht alle Pakete (`removeAll()`). Tests `test/grenade-packs.test.mjs` nicht lockern.

## Lineups üben (`lineup-practice.mjs`, Nutzerentscheid 20.12.2026, ab 0.75.6)

- Nutzerentscheid „Lineups üben und Kaufzeit-Tipps“, alles wie im Entwurf empfohlen. Karte Spiele › CS2 › Lineups üben
  (`#cs2-lineups`, gehört zum CS2-Paket): Karte und Seite wählen, die häufigsten Pro-Lineups übernehmen, CS2 über den
  Steam-Link starten. Die Webseite schickt Lineups mit `lineup-practice-v1` (`POST /bridge/lineup`, höchstens
  `MAX_LINEUPS`) nur als Zahlen und feste Wörter (`cleanLineupJob()`); ohne CS2-Ordner Antwort 409 mit Fehlertext, die
  Liste bleibt gemerkt.
- Nur eigene Dateien aus `LINEUP_FILES` im CS2-cfg-Ordner: `setpos`/`setang`, `give`, `bind`, `echo`, Übungsserver-
  Einstellungen mit `sv_cheats 1`. Kein `say` (die Binds bleiben nach dem Üben belegt), kein freier Text in Befehlen,
  Konsolentext nur aus festen Wörtern und einfachen Zeichen. Wirkt nur auf einem eigenen Server; offizielle Server lehnen
  die Befehle ab. Keine Eingaben an das Spiel, kein Zugriff auf den Prozess; der Spieler drückt die Tasten selbst.
- Tasten aus `PRACTICE_KEYS` in fester Reihenfolge, belegte Tasten des Chat-Übersetzers überspringen (`practiceKeys()`);
  ändert sich die Chat-Taste, Dateien neu schreiben (`rewrite()`). Steam-Link nur über `practiceLaunchUrl()` mit den
  geprüften Startoptionen des Chat-Übersetzers (`cleanLaunchOptions()`), Steam-Startoptionen nie selbst ändern.
- Pro-Lineups nur von `PRO_LINEUPS_URL` (ohne Weiterleitung, höchstens `PRO_LINEUPS_MAX_BYTES`, höchstens einmal am
  Tag, nach Fehlern frühestens nach einer Stunde), streng geprüft (`cleanProLineups()`, ohne Ortsnamen), im Profil
  zwischengespeichert. Wartung (503) sichtbar melden, nie Lineups erfinden.
- Kaufzeit: `lineupTip()` (`game-tips.mjs`, Funktion `lineups`) zeigt jede dritte Kaufzeit zwei Pro-Lineups der eigenen
  Seite mit Strich auf dem Radar; zählt zum `BRIEFING_LIMIT`, nur in der Kaufzeit, nie als Zielhilfe im laufenden Match.
  Kein `player_position` und keine weiteren GSI-Blöcke dafür.
- Bilder zu den Lineups (Aufnahmen im Übungsserver): `lineup-shots.mjs` ist eine Kopie von
  `lib/callouts/lineup-shots.json` der Webseite (nur gemeinsam ändern). Laden nur, solange die Karte offen ist
  (`/api/lineups` fragt nur dann ab), nur Dateien dieser Liste von `SHOT_BASE`, exakte Größe, SHA-256 und WebP-Kopf,
  höchstens `SHOT_MAX_BYTES`, Fehlversuch frühestens nach `SHOT_RETRY_MS`. Die tokenfreie Route `/lineup-shots/…` gibt nur
  schon geprüfte Dateien aus (Bild-Tags senden kein Token); eine veränderte Datei wird gelöscht. Zuordnung über die Haltung
  (`shotFor()`, gleiche Toleranzen wie die Webseite), nicht über Kennungen.
- Entfernen des CS2-Pakets löscht Liste, Pro-Zwischenspeicher, Lineup-Bilder und die eigenen cfgs; Radarbilder bleiben
  (Rundentipps). Abrufe von tecmon.online in Tests nur über die Option `webFetch` von `createCompanion()` ersetzen, nie
  echte Netzabrufe in Tests. `test/lineup-practice.test.mjs` prüft das und darf nicht gelockert werden.

## Dota-2-Tipps (`dota-gsi.mjs`, `dota-tips.mjs`)

Gleiche Grenzen wie bei CS2, verbindlich:

- **Nur offizielle GSI, nur lesen, keine Eingaben.** Dota 2 schickt an
  `127.0.0.1:31977/gsi/dota2`, eigenes Token in `dota2/gsi.json`. Erlaubt sind
  nur `DOTA_GSI_BLOCKS` (`provider`, `map`, `player`, `hero`, `items`).
  Verboten: `buildings`, `minimap`, `roshan`, `couriers`, `draft`,
  `neutralitems`, `events`, `league`, `wearables`, `abilities` und alles mit
  Gegner- oder Teamdaten. `test/dota-tips.test.mjs` prüft das und darf nicht
  gelockert werden.
- `cleanDotaPayload()` verwirft Nachrichten mit `team2`/`team3` (Zuschauer,
  Replay) und behält nur die eigenen Werte. Keine Timer für Roshan oder
  gegnerische Buybacks.
- **Nur in Pausen:** Strategiephase/Pre-Game, Spielpause, nach dem eigenen Tod,
  Matchende. Lebend im laufenden Spiel `quiet` und Warteschlange leeren.
  `BRIEFING_LIMIT` (3) je Pause. Jede Kategorie gehört zu `DOTA_FEATURES`.
- Standardmäßig aus; cfg nur nach Einschalten, beim Ausschalten und beim
  Entfernen des Pakets löschen. Während einer Demo-Aufnahme nichts annehmen.

## PowerShell-Aufrufe (Fix 0.48.2)

- PowerShell nie mit einer `.ps1`-Datei (`-File`) starten: Eine gesperrte Execution Policy (auch per
  Gruppenrichtlinie, auch für Administratoren) bricht sonst Einrichtung oder Funktion ab. Skripte nur über
  `powershellArgs()` (`powershell.mjs`, `-EncodedCommand`) oder `-Command`; Werte nie in den Skripttext,
  sondern über Umgebungsvariablen oder das Arbeitsverzeichnis. `test/powershell.test.mjs` prüft das.

## Browser-Bridge

- Fix-Regel 19.11.2026: Injizierten HTTP-Zugriff `fetchDemo` in `createCompanion()` nicht durch lokale Funktionsdeklarationen überschreiben. Der interne Sharecode-Auftrag heißt `fetchJobDemo`. Den autorisierten `/bridge/demo-fetch`-Erfolgsfall auf Server-Ebene prüfen, einschließlich unveränderter Bytes und ohne Start eines Sharecode-Auftrags; reine Tests von `createDemoFetch()` reichen dafür nicht.
- Website-Regel 19.11.2026: YouTube benötigt keinen Discord-Webhook und kein verbundenes Discord-Konto. Discord ist eine optionale Aktion nach erfolgreichem Upload; bei Fehlern den Videolink erhalten und keinen zweiten Upload erzwingen. Im Demo-Assistenten lokale Dateiauswahl ohne Add-on/Companion erreichbar halten.

- `/bridge/*` nur mit geprüftem Origin und Bridge-Token. Neue Funktionen
  bekommen eine eigene Capability in `/bridge/state`; bestehende Capabilities
  nicht ändern oder entfernen, weil ältere Webseiten-Versionen darauf prüfen.
- Größenlimits für Eingaben (`readInput(req, limit)`) immer setzen.
- Demo-Download für die Webseite (`demo-fetch-v1`, `demo-fetch.mjs`): nur Links, die
  `REPLAY_URL` erfüllen, ohne Weiterleitungen, höchstens `MAX_PARALLEL` gleichzeitig und
  `MAX_FETCH_BYTES` groß. Nichts speichern; die Webseite entpackt selbst.
- Schon geladene Demos wiederverwenden (`demo-reuse-v1`, Nutzerwunsch 29.12.2026: „nur kurz überprüft … nicht nochmal
  runtergeladen“): `GET /bridge/demo/known?code=` antwortet nur `known` true/false, nie Pfade oder Dateinamen. Zugeordnet wird
  allein über die Match-ID aus dem Sharecode, nie über Datum oder Namen. `usableDemo()` prüft Größe und Dateianfang; was
  nicht passt, gilt als nicht vorhanden. Eine Browser-Demo mit Sharecode zieht nach `Downloads/<Auftrag>/match730_<Match-ID>.dem`
  um (`fetchJobDemo()`), es bleibt immer nur eine Kopie. Test `test/demo-reuse.test.mjs` nicht lockern.

## Windows-Figur (`windows/TecMon.cs`)

- Wird mit dem .NET-Framework-4-`csc` gebaut: nur C# 5. Kein `$"…"`, kein
  `?.`, keine Ausdruckskörper.
- Lokale Prüfung: `mcs -langversion:5 -target:winexe -r:System.Windows.Forms.dll
  -r:System.Drawing.dll -r:System.Web.Extensions.dll -r:Microsoft.CSharp.dll
  -r:System.Core.dll -r:System.IO.Compression.dll
  -r:System.IO.Compression.FileSystem.dll -out:/tmp/t.exe TecMon.cs`
- Die Sprechblase nimmt CS2 nie den Fokus.
- Die 3D-Figur hat zwei Darstellungen (Einstellung `quality` in `desktop.json`):
  „High process“ (`high`, Standard) zeichnet das Modell live mit dem eigenen
  Software-Renderer `FigureModel` in `TecMon.cs` (seit 0.62.0 Datei `figure-model/desktop-bot-model.zip` über `FigureModelSource`, siehe „Nachladbares 3D-Modell“; Quelle =
  `windows/desktop-bot-model.zip`, erzeugt mit `scripts/figure-3d/model.py` aus `base.glb`).
  „Low process“ (`low`) nutzt das vorab gerenderte Sprite-Sheet
  (`public/desktop-bot-3d.png`, Ressource `TecMonBot3D`). Kein 3D-Framework, kein
  WPF/DirectX/WebView für die Figur; fehlt das Modell oder lädt es nicht, bleibt das Sprite-Sheet.
  Neu zeichnen nur bei geändertem Winkel oder Gesicht. Licht, Kamera und Ausschnitt
  folgen `scripts/figure-3d/index.html` und `sheet.py`; ändern sie sich, beides anpassen.
  Figur und Sprechblase zeichnen per Pixel-Alpha (`Layered.Push`), nicht über `Region`.
- Figur-Einstellungen (Darstellung, Umherfliegen, Animation, Vordergrund, Autostart)
  liegen in `desktop.json` (`desktop-settings.mjs`, `POST /api/desktop/settings`) und
  bleiben über Neustarts und Updates erhalten. Neue Figur-Schalter dort ergänzen, nicht
  nur im Speicher der Figur halten. Die Figur liest die Datei beim Start direkt.
- „Mit Windows starten“: nur der eigene Wert `TecMon Companion` unter
  `HKCU\…\CurrentVersion\Run` (`TecMon.SetAutostart()`), standardmäßig aus, beim
  Deinstallieren entfernen. Keine Aufgabenplanung, keine Adminrechte.

### Bewegungsmodi, Sparmodus und Menü (Nutzerentscheid 26.11.2026)

- `desktop.motion` = `still` / `chill` / `hyper` ersetzt den Flugschalter. Alte
  `wander`-Werte migrieren; den abgeleiteten Kompatibilitätswert erhalten. Modus,
  Animation und Persönlichkeit sind unterschiedliche Einstellungen.
- Automatischer Flug bleibt am Monitorrand, nicht durch die Spielmitte. Explizit
  verschobene Figur darf zum nächsten Rand andocken. Stillstand bleibt am Platz.
  Tricks/Verwandlung respektieren Animation aus, Schlaf, Aufnahme und aktive Runde.
- Blickrichtung/Neigung nie aus gerundeten Pixel-Deltas bestimmen; langsamer Flug
  muss stabil bleiben. Mausfang bei Capture-Verlust oder losgelassener Taste lösen;
  nach manuellem Verschieben darf Hover das Andocken nicht sofort blockieren.
- 3D und sparsame Ansichten behalten denselben metallischen Charakter. Sparmodus
  während erkannter Spielsitzungen überschreibt niemals die gespeicherte Qualität.
  Spielprozess nur über Namen/PID/Lebensdauer erkennen, kein Speicherzugriff/Hook.
  Ohne verlässliche Spielphase keine Verwandlungssprüche im Vordergrundspiel.
- Sprechblasen müssen Menü/Fenster bei der Platzwahl berücksichtigen und dürfen
  den Fokus nicht nehmen. Bei zu wenig Platz Überschneidung minimieren.
  Kategorien/Unterkarten standardmäßig geschlossen, gezielte Sprünge öffnen sie.
  Bestehende Funktionen müssen über vollständiges Menü/Fenster erreichbar bleiben.
- Der große Menüaufbau ist ab 0.52.0 in `public/menu.js` implementiert. Funktionsinventar
  und Beschreibung unter [Figur und Menü](docs/companion-motion-and-menu.md) pflegen;
  Entwurf, veröffentlichte Version und installierte Version klar unterscheiden.
- Das Cockpit verschiebt vorhandene Karten statt sie zu kopieren; IDs, Werte,
  Bestätigungen und Listener erhalten. Direkte Hash-/Figurmenüsprünge müssen die
  Zielseite und das passende Spiel öffnen. Neue Karten einem der sechs Bereiche
  zuordnen, Spiel-Pakete bei der Spielauswahl halten. Das Fenster öffnet immer groß (siehe „Favoriten“).

### Ein Menü überall (Nutzerentscheid 27.11.2026, ab 0.53.0)

- **Hover-Untermenü und „Anpassen“ (Nutzerwunsch 08.12.2026, Korrektur am selben Tag):** Aussehen und Aufbau des Menüs
  bleiben wie bisher (Seite mit Klappkarten, Spielauswahl unter Spiele; Bereichsleiste seit 13.12.2026 als Symbolleiste links, siehe „Symbolleiste links und Suche“). Dazu kommt nur ein
  Untermenü je Bereich wie die Spieleauswahl der Webseite: Hovern mit Maus öffnet es (280 ms Schließverzögerung wie
  `NavDropdown`), sonst Pfeil nach unten; Esc schließt nur das Untermenü. Einträge stehen in Gruppen (`sets` in `menu.js`,
  Spiele je Spiel) mit Name, kurzem Hinweis (`hints`) und Zustand; ein Klick öffnet genau diese Klappkarte im Bereich und
  wählt bei Spiele das Spiel. Kein neues Seitenlayout, keine Website-Rahmen: Untermenü mit Companion-Kanten
  (`--cut`/`--edge`) im Lila-Ton. „Anpassen“ (Schlüssel `customize`, ersetzt „Overlays“; `legacy` leitet alte Sprünge um)
  bündelt alles, was das Aussehen bestimmt: TecMon gestalten, Sprechblase & Größe, Fadenkreuz-Overlay, CS2-Fadenkreuz
  (zweiter Zugang), Skins & Agenten für Videos (zweiter Zugang), ohne
  Spielauswahl. Funktionen (an/aus, Tipps, Aufnahme) bleiben bei ihrem Bereich. Neue Gestaltungsoptionen dort einer Gruppe zuordnen.
- **Spielspezifisches nur beim Spiel (Nutzerwunsch 08.12.2026):** Funktionen, die nur für ein Spiel gelten, stehen als
  eigene Option in dessen Gruppe unter Spiele und hängen am Spiel-Paket (`cs2-only` usw.), nicht in allgemeinen Karten.
  So steht „Recoil nachzeichnen“ (`#cs2-recoil`, Waffenwahl des Spraymusters) unter Spiele › CS2; das allgemeine
  Experiment „Bewegtes Fadenkreuz“ verweist nur darauf.
- **Zuordnung und Breite (Nutzerwunsch 04.12.2026, ab 0.66.1):** Einstellungen stehen bei dem Bereich, nach dem sie
  heißen: seit 13.12.2026 alles zum Chat-Übersetzen (beide Übersetzer, Overlay, Chat-Fenster) im Bereich Übersetzer.
  Gemeinsame Regler (Chat-Gestaltung) nicht doppeln, sondern in die geöffnete Karte verschieben.
- **Zweiter Zugang (Nutzerwunsch 05.12.2026, ab 0.68.2):** Eine Karte darf über das Flag `also` (`menu.js`)
  zusätzlich in einem zweiten Bereich stehen: sie wandert beim Öffnen dorthin und beim Öffnen ihres Zuhauses oder bei
  einem Sprung (`reveal()`) zurück, nie kopiert. So steht das CS2-Fadenkreuz unter Spiele → CS2 und unter Anpassen.
  Die Sprechblasen-Gestaltung (`appearanceBlock`, Größen, Vorlagen, Overlay-Feld) steht in `#tecmon-sprechblase`
  (Anpassen › TecMon), nicht in den Einstellungen. Das Menü passt in die
  Breite des Linksklick-Fensters: kein Seitwärtsscrollen, kein `white-space: nowrap` für lange Texte, Felder mit
  `min-width: 0`; reicht der Platz nicht, Beschriftungen kürzen. Nach Menüänderungen bei schmaler Breite (≤ 470 px, Browser und kleine Bildschirme) messen.

- **Favoriten statt schmaler Ansicht (Nutzerwunsch 13.12.2026):** Das Linksklick-Fenster öffnet immer groß und passt sich
  dem Bildschirm an (Nutzerwunsch 13.12.2026, `DynamicSize()`: 62 % × 86 % des Arbeitsbereichs, mindestens 980×760,
  höchstens 1600×1300, nie größer als der Arbeitsbereich); an allen Rändern lässt es sich ziehen (`WM_NCHITTEST`), eine
  selbst gezogene Größe gilt bis zum Beenden und wird beim Öffnen nur auf den Bildschirm begrenzt; ↔ und die schmale Ansicht sind entfallen. ★ im Fensterkopf (`ToggleFavorites()`, im Browser
  „★ Favoriten“ unten in der Leiste links) wechselt zwischen ganzem Menü und der Seite `favorites` in `menu.js`. Markiert wird je
  Karte (nicht je Zugang) mit dem Stern ☆/★ in der Kopfzeile der Karte direkt links neben „an“/„aus“ (Nutzerwunsch
  13.12.2026, kein Textknopf, klappt nicht auf oder zu; Karten ohne feste Kennung bekommen keinen Stern) oder im Untermenü; Sterne nur als Symbol ohne Knopfrahmen. Die Favoritenseite gruppiert
  nach Bereich (Reihenfolge der Leiste, Kopf wie im Untermenü) und zeigt den Hinweis aus `hints` unter dem Namen; Karten wandern wie bei `also` hinein und
  zurück, nie kopiert. Liste nur als Karten-Kennungen in `desktop.json` (`favorites`, höchstens `MAX_FAVORITES`), damit
  Fenster und Browser gleich sind; kein siebter Bereich in der Leiste und im Schnellmenü.
- **Info-Knopf i (Nutzerwunsch 13.12.2026, „damit der Companion nicht so überladen ist“):** Karten mit langer Erklärung zeigen sie nicht mehr als Dauertext, sondern über ein **i** links neben dem Stern (`infoIntro`/`infoButton()` in `menu.js`, Feld `#cockpit-info-pop`): Hover mit Maus, Tippen oder Tab-Fokus öffnet, Esc/Wegzeigen schließt, beim Scrollen wandert es mit. Die Erklärung bleibt das Element der Karte (nur `cockpit-intro-info` blendet es aus, solange der Text der ursprüngliche ist); schreibt `app.js` eine Fehlermeldung hinein, ist sie wieder sichtbar. Ein i nur für erklärende Absätze ab etwa zwei Sätzen, nie für Statuszeilen (`aria-live`), kurze Texte oder Bedienhinweise direkt an Feldern. Neue Karten mit langer Erklärung in `infoIntro` eintragen.
- **Bereich „Übersetzer“ und Zwischenüberschriften (Nutzerentscheid 13.12.2026, neu sortiert ab 0.71.3):** Der
  Universal-Übersetzer hat den eigenen Bereich `translator` direkt nach Spiele mit drei Kategorien: „Direkt im Spiel
  übersetzen“ (Chat aller Spiele `#screen-chat`, dazu der CS2-Chat `#chat` als zweiter Zugang), „Lokale Übersetzer“
  (`#local-translators`: Bergamot „Schnell“ und Gemma „Genau“, ersetzt den Aufklapper `#screen-chat-quality-box`) und
  „Anzeige“ (Chat-Overlay, Chat-Fenster & Sprechblase). Der CS2-Chat-Übersetzer (console.log, weniger invasiv als OCR)
  bleibt erhalten und gehört zu Spiele › CS2. Zwischenüberschriften nur über `heads` in `menu.js`: Spiele zeigt „Für alle
  Spiele“ (Clip-Puffer, Spiel-Pakete genau einmal; Scoreboard vorerst ausgeklammert), dann die Spielauswahl (CS2, Dota 2, Deadlock; kein „Weitere Spiele“;
  Nutzerwunsch 13.12.2026: je Spiel nur eine Kachel mit Icon und Name, `.cockpit-game-tile`, Icons in `public/game-icons/`
  = dieselben Dateien wie `public/marketing/game-icons/` der Webseite; zu Beginn ist kein Spiel gewählt, erst der Klick
  zeigt dessen Optionen, ein zweiter Klick klappt sie wieder zu; Sprünge auf eine Option wählen ihr Spiel weiter selbst),
  „Im Spiel“, „Nach dem Spiel“, „Extras“; leere Überschriften blendet `syncDividers()` aus. Alles, was nur zu CS2 gehört, ist unter Spiele › CS2 zu
  Hause (Nutzerwunsch 13.12.2026, ab 0.71.4: dort kommen später weitere Spiele dazu), auch Highlight-Video nach dem Match,
  Skins & Agenten für Videos und CS2-Quiz; das Quiz bleibt unter TecMon als zweiter Zugang (`also`), ebenso
  CS2-Fadenkreuz (Anpassen) und CS2-Chat (Übersetzer). Neue CS2-Karten in `gameCards` als `cs2` eintragen. Updates & Werkzeuge unter Einstellungen, die
  Video-Werkzeuge (HLAE/FFmpeg) in der Karte Clip-Puffer (nicht CS2-gebunden, der Clip-Puffer braucht FFmpeg auch ohne CS2).
  Ein Spiel-Reiter ohne installiertes Paket zeigt `.cockpit-game-empty` mit Weg zu den Spiel-Paketen; Esc und Schließen
  verwerfen ein verzögertes Öffnen (`pendingOpen`); bis 680 px Breite stehen Untermenü-Gruppen in einer Spalte. Beim Umbau nie eine Funktion entfernen: Bedienelemente und Karten-IDs
  vorher/nachher vergleichen. Wechsel zwischen offenen Untermenüs per Hover erst nach 220 ms, das erste öffnet sofort;
  Untermenü-Gruppen stehen in Spalten (`column-width`), ohne leere Lücken. Die Karte
  „Chat-Übersetzer für alle Spiele“ zeigt Einrichten, Spieleliste und „Gerade erkannt“ offen; Aussehen und Chatregeln
  stehen in eigenen Aufklappern (`#screen-chat-look-box`, `#screen-chat-rules`).
- **Anzeige-Regeln (Menüprüfung 13.12.2026, ab 0.71.2):** Überschriften richten sich nach der Klappzeile und ihrer
  Karte (`foldCards`/`foldShown()`), nie danach, wo die Karte gerade liegt. Untermenüs passen sich beim Öffnen an
  (`fitFlyout()`: nach oben schieben, sonst innen scrollen, nie hinter `#work-footer`). Kartentitel ohne Zustand zeigen
  ihren Zustand über `.overlay-status` (`cardState()`). Hover öffnet Untermenüs nur breiter als 680 px; schmal und per
  Touch öffnet der zweite Tipp auf den gewählten Bereich. Texte im Untermenü umbrechen statt abschneiden.
- **Videos je Spiel und Leiste oben (Nutzerwunsch 13.12.2026, ab 0.71.4):** Kein eigener Bereich „Videos“ mehr. Videos
  stehen unter Spiele beim jeweiligen Spiel (Überschrift „Videos“): CS2 mit Highlight-Video, Letzte Videos und den
  Aufnahme-Karten (Aufnahme-Setup, Aufträge, Demos; auch ohne CS2-Paket erreichbar, weil ohne `cs2-only`), Dota 2 und
  Deadlock mit `#dota-videos`/`#deadlock-videos` (Clip-Puffer und Replays auf tecmon.online). Der Clip-Puffer gilt für
  alle Spiele und steht unter „Für alle Spiele“. Dota 2 und Deadlock tragen „ALPHA“ (`alphaGames` in `menu.js`, `stage`
  in `games.mjs`), bis sie mehr Companion-Funktionen haben; Deadlock hat noch kein Paket (`noPackage`). Alte Sprünge auf
  `videos` führen über `legacy` zu Spiele.
- **Symbolleiste links und Suche (Nutzerentscheid 13.12.2026, Karte „A + Suche“, ersetzt die Leiste oben):** Die Bereiche
  stehen in einer gemeinsamen Leiste am linken Rand (`.cockpit-rail`, `--rail-w`).
  Über „Suchen“ steht das Originalemblem, bei mehr als 914 px zusätzlich der goldene Schriftzug. Das Emblem
  wechselt ohne Neuladen zu Start. Darunter folgen die sechs Bereiche als eigenes Linien-Symbol (`ICONS` in `menu.js`, keine fremden
  Icons oder Bilddateien) mit vollem Namen, unten Favoriten (nur im Browser, im Fenster ★ im Kopf) und Erweitert. Das Logo
  hat eine schwarze Kontur ohne versetzten Schatten. Das kleine o bleibt hinter dem violetten Fadenkreuz transparent.
  Der Schnellzugriff öffnet die vorhandenen Karten, ohne Formulare zu kopieren. Untermenüs öffnen rechts daneben auf
  Höhe ihres Bereichs (`fitFlyout()`: nach oben schieben, wenn es unten nicht passt, nie hinter `#work-footer`, sonst innen
  scrollen). Pfeil hoch/runter wechselt den Bereich, Pfeil rechts öffnet das Untermenü, Pfeil links schließt es.
  Suche (`openSearch()`, Strg+K oder Lupe): dunkles, durchsichtiges Overlay, sucht in Name, Hinweis, Gruppe und Bereich der
  Untermenü-Einträge, danach im Kartentext; jede Karte nur einmal (Zuhause vor zweitem Zugang); Enter öffnet die Karte wie
  ein Klick im Untermenü, Esc schließt nur die Suche. Sie schaltet nichts. Neue Karten mit Eintrag in `sets` sind
  automatisch auffindbar. Untermenü-Gruppen stehen in einem Gitter und scrollen nur nach unten, nie seitwärts. Nach
  Änderungen bei 980 px und ≤ 470 px Breite prüfen.
- **Abfragen nur sichtbar (Optimierung 15.12.2026):** Regelmäßige Abfragen in `public/app.js` nur über `poll(fn, ms)`, nie
  mit eigenem `setInterval`: versteckt (Fenster zu, `tecmonPanelVisible(false)` aus `DesktopPanel.TellPage()`, oder
  `document.hidden`) läuft nichts, beim Zeigen jede Abfrage einmal. Ausgeklammerte Karten fragen nicht ab.
- **Ein Menübaum:** Rechtsklick, Tray, Linksklick-Fenster und Companion-Seite im Browser nutzen
  dieselben sechs Bereiche in fester Reihenfolge: Start, Spiele, Übersetzer, Anpassen, TecMon, Einstellungen
  (`areas` in `public/menu.js`, `BuildQuick()` in `TecMon.cs`). Neue Funktionen kommen in genau einen Bereich.
  Alte Bereichsnamen und Sprünge bildet `legacy` in `menu.js` ab.
- **Schnellmenü:** Rechtsklick auf Figur oder Tray-Symbol zeigt dasselbe `QuickMenu`: je Bereich eine Zeile
  (Klick öffnet den Bereich im Fenster), darunter höchstens eine Direktaktion. In „Einfach“ und „Erweitert“
  gleich. Das alte Listenmenü (`ContextMenuStrip`) wird nicht mehr gezeigt, seine Einträge halten nur Zustände.
- **Einfach/Erweitert sortiert nie um:** Einträge nur für „Erweitert“ (Flag `expert`) stehen
  unter „Für Fortgeschrittene“ am Ende ihrer Gruppe. Fehlermeldungen bleiben in beiden Ansichten sichtbar.
- **Namen statt Zustände:** Ein Eintrag trägt einen festen Namen, der Zustand steht rechts
  (`fold-state`/`cockpit-entry-state`, „an“/„aus“ oder kurz wie „Level 4“). Die Kartenüberschrift aus `app.js` ist nur Statuszeile.
- **Ein Bauteil je Aufgabe:** Zeile, eckiger Schalter (Raute als Knopf, Gold = an, Wort daneben), Auswahl mit
  Goldkante, Knopf (Hauptknopf gold, Gefahr rot) und aufklappbare Unterkarte. Keine Pillen-Schalter.
  Gefährliches (Paket entfernen, Beenden) steht am Ende.
- **Wörter:** „Spiele“ nur für unterstützte Spiele, TecMons Spiele heißen „Minispiele“; „Videos“ umfasst
  Highlights und Clips; „Einstellungen“ ist der ganze Bereich.
- **Sprechblase vor Menüs:** Findet `BubbleSpot()` keinen freien Platz neben Menü/Fenster, hebt
  `TipBubble.Raise()` die Blase ohne Aktivierung über das Menü, damit Witze und Tipps lesbar bleiben.
  Ein Klick blendet sie aus. Kein Fokuswechsel.
- Spieleinstellungen nach Spiel bündeln (CS2, Dota 2, Deadlock), einschließlich
  der jeweiligen Paketverwaltung. Gemeinsame Funktionen zentral erreichbar halten.

## Figur sparsam zeichnen (Nutzermeldung 17.12.2026, ab 0.75.4)

- Die Figur zeichnet und schickt (`Layered.Push`) nur, wenn sich das Bild ändert: `Draw3D(g, force)` vergleicht einen
  Zustandsschlüssel (Bild, Schweben, Neigung, Ring, Größe) mit `drawnKey`; jede Stelle, die `frameKey` leert, leert auch
  `drawnKey`. Keine unbedingten Pushes je Timer-Tick.
- Mausblick in „High process“ nur auf ganze Grad gerundet, Posen über `paintFrames` zwischenspeichern, neue Pose höchstens
  alle `PoseInterval` (66 ms). Gemessen: 18 ms CPU je Pose; ohne diese Grenzen 34–194 % eines Kerns bei Mausbewegung.
- Sprechblasen-Timer laufen nur, solange `Glows()` gilt. Prozessnamen nur über `ProcName.Of()`; ob ein Spiel noch läuft,
  nur über `StillRunning()` (OpenProcess 0x1000 + Exit-Code), nie `Process.HasExited` (wirft bei Admin-Spielen).
- Ziel nach Änderungen an Figur oder Blase: ruhend unter 2 %, Mausbewegung unter 15 % eines Kerns, im Spiel unter 3 %.
- Spielerkennung (Nutzer-PC 17.12.2026, Dawn of War 4 nicht erkannt) nur über `GameReason()`: eigene Regel `gameRules`
  (`desktop.json`, Prozessname → `game`/`exclude`, höchstens 64) vor fester Liste, markierten Spielen, Spieleordnern der
  Stores (`StoreGamePath()`, ohne Launcher/Absturzmelder/Installer/Werkzeuge) und exklusivem Vollbild (`FullscreenGameApp()`,
  ohne Browser/Videoplayer). Nur Prozessname und Exe-Pfad lesen, kein Spielzugriff. Bekannte Werkzeuge nur anhängen und testen.

## Leistungs-Presets, Leistungstest und Stream-sicher (Nutzerwunsch 17.12.2026, ab 0.75.5)

- Presets nur in `performance.mjs` (`PRESETS` = eco, balanced, gaming, highend; nur anhängen): `presetPlan()` setzt ausschließlich
  Figur (`quality`, `motion`, `animate`, `followMouse`, `gameEconomy`), Übersetzerstufe samt `economyFast` und die Lese-Pause des
  Chats aller Spiele. Nie Clip-Puffer, Aufnahmen, Overlays, Hinweise/Zustimmungen, Spiel-Pakete oder Downloads anfassen. Fehlt ein
  Übersetzermodell, die nächstbeste geladene Stufe nehmen und das als `missing` zeigen, nie still herunterladen. Sparsam und Gaming
  folgen nie der Maus. Weicht ein Wert ab, zeigt `matchPreset()` „Eigene Einstellung“.
- Leistungstest (`POST /api/performance/run`): nur Hardware aus der Registrierung/WMI, Posen der Figur (`/api/performance/figure`),
  ein OCR-Foto eines festen Bereichs und Beispielsätze mit den geladenen Übersetzern; nichts speichern außer dem Ergebnis in
  `performance.json`. Nicht während Spiel, Aufnahme oder Download (`busy()`). Nutzerentscheid offen (Karte): Test schlägt nur vor,
  übernommen wird erst per Klick; „Rückgängig“ stellt die vorigen Werte her. Empfehlung nur aus gemessenen Werten und festen
  Schwellen in `recommendPreset()`; Hinweis bei ≤ 8 Threads für grafisch aufwendige Spiele.
- Setup fragt „Wie viel Leistung darf TecMon nutzen?“ (automatisch/Sparsam/Highend) und „Ich streame“. Die Wahl wird nur
  vorgemerkt (`requestSetupPreset()`, `pending`), der Dienst wendet sie beim ersten Start an (`applyPending()`).
- Stream-sicher (`streamSafe` in `desktop.json`, Standard aus): `CaptureGuard` in `TecMon.cs` setzt `SetWindowDisplayAffinity(…, 0x11)`
  auf alle eigenen Fenster (nicht Setup/Splash), beim Ausschalten zurück auf 0, außer das Chat-Overlay braucht den Ausschluss selbst
  (`ChatOverlay.Excluded`). Schlägt es fehl, meldet die Figur `captureFailed`. Das blendet TecMon auch aus eigenen Clips aus; so beschreiben.

## Dienststart im Starter (Nutzermeldung 05.12.2026, ab 0.68.1)

- `TecMon.Launch()` wartet auf den gestarteten Dienst, solange dessen Prozess lebt, bis `StartWaitSeconds` (300 s), und
  zeigt ab 15 s die vergangene Zeit. Nach Updates und Windows-Start lädt Node die Module wegen des Virenscans teils über
  zwei Minuten; eine kurze feste Frist meldete dort fälschlich „Start dauert zu lange“. Frist nicht wieder verkürzen.
  Beendeter Prozess = sofort Fehler mit Protokollpfad. Neue Startarbeit in `createCompanion()` nicht vor `listen()` legen,
  wenn sie warten kann; „Bereit nach N s“ im Protokoll erhalten.
- Seit 0.68.3 (Nutzermeldung 05.12.2026, „Companion konnte nicht starten“ nach Update): Starter laufen über den Mutex
  `Local\TecMonLaunch-<installationId>` nacheinander (Updater-Neustart, Autostart, Doppelklick). Endet der gestartete
  Prozess, noch bis 10 s prüfen, ob der richtige Dienst inzwischen antwortet (zweiter Prozess endet mit EADDRINUSE),
  und erst dann melden. Die Fehlermeldung nennt Exit-Code und die letzten Protokollzeilen (`LogTail()`).

## Update-EXE

- Der äußere Updater enthält keine Figur-Grafiken (Größengrenze 20 MB älterer Companions, Build-Prüfung in
  `build-companion-update.ps1`). Nach dem Update startet er deshalb die installierte `TecMon Companion.exe`
  als eigenen Prozess, nie die App im Updater-Prozess (sonst fehlt die Figur, 0.46.2).

## Persönlichkeit und TecMon-Werte (`personality.mjs`)

- Minispiele (`public/app.js`, Nutzermeldung 14.12.2026): Treffer und Reaktion beim Drücken zählen (`pointerdown`), nie
  erst beim Loslassen; bewegliche Spielelemente nicht über `transform` positionieren, weil das allgemeine Nachgeben
  (`button:active{transform:scale(.96)}`) es sonst überschreibt. Jedes Spiel meldet seine Timer über `gameRun()` an, damit
  ein Spielwechsel sie beendet. Laufzeittexte in Stücken bauen, die die Kataloge übersetzen können.

- Modi `nett`, `normal`, `nerdy`, `huan` ändern nur den Ton
  (`flavorTip()` setzt einen Satzanfang vor den Tipp). Inhalt, Kategorien,
  Zeitpunkte und `BRIEFING_LIMIT` der Rundentipps bleiben unverändert.
- Der HUAN-Modus stichelt nur über das eigene Spiel, keine Beleidigungen von
  Personen oder Gruppen. Derbe Sprache über Aim, Waffenwahl, Quiz-Wissen und
  Spielweise ist erlaubt, weil HUAN als „ab 18“ markiert ist und vor dem
  Einschalten bestätigt werden muss (Figurmenü, Schnellmenü und Seite). Keine
  Witze über Krankheiten, Behinderungen, Herkunft, Geschlecht oder soziale Lage.
- Waffen-Sprüche (`WEAPON_OPENERS`) erkennen die Waffe nur am Anfang des
  Spray-Tipps; `pick()` vermeidet direkte Wiederholungen.
- Leerlauf-Sprüche (`idle`) kommen nur ohne Aufnahme, wach, bei geschlossenem
  Menü und ohne CS2 oder Dota 2 im Vordergrund, höchstens alle 4–7 Minuten.
- Werte und Zähler bleiben lokal in `pet.json`; Spiele laufen nur in der
  Companion-Oberfläche, nie im Spiel.

## Spiel-Pakete (`games.mjs`)

- Jedes Spiel ist ein Paket in `GAME_CATALOG`. Ohne gespeicherte Auswahl ist
  CS2 installiert; die Auswahl liegt in `games.json`.
- Ist ein Paket entfernt, legt der Companion für dieses Spiel keine Dateien an
  und nimmt keine Daten an (`/gsi`, `/bridge/insights`, `/api/gsi/*`,
  `/api/crosshair/*` antworten mit Fehler). Entfernen löscht nur eigene
  Dateien des Pakets. Neue spielbezogene Funktionen gehören zu einem Paket und
  müssen beim Entfernen mit aufgeräumt werden.
- Dota 2 ist seit 0.22.0 verfügbar (`/gsi/dota2`, `/api/dota2/*`).
- Wardogs war von 0.45.0 bis 0.71.3 ein Paket (Scoreboard-Foto); seit 0.71.4 entfernt, siehe „Scoreboard-Bausteine“.
- Fortnite-Paket (Nutzerwunsch 15.12.2026, „Fortnite wie CS2 ausbauen“, ab 0.72.0, ALPHA, Gruppe „Epic Games“): Fortnite hat
  keine GSI und Easy Anti-Cheat, deshalb nie das laufende Spiel lesen, keine Eingaben, kein Bildschirmlesen, keine Live-Tipps.
  `fortnite-replays.mjs` liest nur `%LOCALAPPDATA%\FortniteGame\Saved\Demos`, nur `*.replay` direkt darin (keine
  Verknüpfungen/Hardlinks, `MAX_REPLAYS`, `MAX_REPLAY_BYTES`), gibt nur Kennung, Zeit und Größe heraus, nie Pfade oder Namen.
  Bridge `fortnite-replays-v1` nur mit installiertem Paket; Bytes unverändert, ausgewertet wird im Browser, nie hochladen.
  Das Paket legt keine Dateien an; Entfernen löscht deshalb nichts. Karte, Landeplan und Stats gehören auf die Webseite.
- Geplante Spiele (`status: "planned"`) lassen sich nicht installieren, bis es
  echte Funktionen dafür gibt.
- Paket „Highlights & Clips“ (Nutzerentscheid 13.12.2026, ersetzt „Die Highlight-Aufnahme gehört zum Companion, nicht zu
  einem Paket“): eigener Eintrag `highlights` mit `kind: "tools"` in `GAME_CATALOG`, Gruppe „Valve“ (`group`) wie CS2,
  Dota 2 und Deadlock. Es enthält die Video-Werkzeuge: FFmpeg (Clip-Puffer, Clip-Branding, alle Spiele) und HLAE nur mit
  CS2-Paket (Demo-Aufnahme). Installiert = FFmpeg liegt im Programmordner (`gamesState()`), nie in `games.json`; bestehende
  Installationen mit Tools sind deshalb sofort „installiert“. `partial` = CS2 da, HLAE fehlt („HLAE ergänzen“); neu
  installiertes CS2 lädt HLAE nach, wenn FFmpeg schon da ist. Installieren nur über `ensureVideoTools()` (Manifest, SHA256).
  Entfernen nur mit Bestätigung, nicht während Aufnahme, Download, Tool-Update oder Clip-Branding; schaltet den Clip-Puffer
  aus und löscht ausschließlich `tools/ffmpeg` und `tools/hlae` im eigenen Programmordner (Pfade aus der Installationsdatei nur,
  wenn sie genau dorthin zeigen), nie Videos, Clips oder Pfade außerhalb. Das Setup
  behandelt das Paket weiter über die Frage `videoTools`, nicht über `games`. Automatische Highlight-Videos gibt es bisher
  nur für CS2; für Dota 2 und Deadlock bringt das Paket Clip-Puffer und Branding.

## Clip-Puffer (`clips.mjs`, `clip-branding.mjs`)

- Gehört zu keinem Spiel, braucht aber das Paket „Highlights & Clips“ (FFmpeg). Standardmäßig aus
  (`clips.json`). Nur Bildschirmaufnahme per FFmpeg `ddagrab`; kein Hook, keine
  Injektion, kein Overlay im Spiel, kein Mitlesen der Tastatur. Die Figur
  registriert nur Strg+Alt+T (`RegisterHotKey`) und zeigt Rückmeldungen als
  Windows-Hinweis, ohne den Fokus zu nehmen.
- Der Ringpuffer (`Clips/puffer`) enthält Bildschirminhalt: beim Ausschalten,
  Beenden und Start löschen. Argumente für FFmpeg nur als Liste, nie über eine
  Shell; der Ton-Gerätename wird bereinigt.
- Die Bridge gibt nur Clips mit TecMon-Branding heraus (`GET /bridge/clip`),
  nie Rohclips. Capability `clips-v1`: `GET /bridge/clips`,
  `GET /bridge/clip?id=`, `POST /bridge/clips/brand` (`id`, `game` aus
  `CLIP_GAMES`, `title` max. 80 Zeichen).
- Keine Live-Auswertung des Bildschirms im Spiel (einzige Daueraufnahme: der markierte Chatbereich, siehe
  „Chat-Übersetzer für alle Spiele“). Eine spätere KI-Analyse nur
  für fertige Clips, nur mit dem eigenen API-Schlüssel des Nutzers und nur
  nach ausdrücklichem Einschalten.

## Scoreboard-Bausteine (`scoreboard.mjs`) und Ende des Wardogs-Pakets (Nutzerentscheid 13.12.2026, ab 0.71.4)

- Das Wardogs-Paket (Scoreboard-Foto auf Strg+Alt+S, `/api/wardogs/*`, Bridge `scoreboard-v1`, Setup-Karte) ist entfernt:
  ohne offizielle Schnittstelle bringt eine eigene Wardogs-Statistik auf Dauer nichts. „Scoreboard für alle Spiele“ ist seit
  13.12.2026 ebenfalls ausgeklammert (siehe dort). Kein Wardogs-Paket und keine Wardogs-Statistik ohne neuen Nutzerentscheid wieder einbauen.
- Alte `games.json` mit `wardogs` laden still (nur Katalog-Einträge zählen); alte Dateien im Ordner `wardogs/` nicht
  automatisch löschen. Wardogs bleibt als Spiel im Clip-Puffer (`CLIP_GAMES`), bei den Fadenkreuz-Vorlagen und in der
  Sparmodus-Erkennung, weil das keine Statistik ist. Das Setup bietet statt Wardogs „Andere Spiele“ ohne Paket an.
- `scoreboard.mjs` enthält nur noch die gemeinsamen Bausteine (`OCR_SCRIPT`, `parseScoreboard()`, `pickBest()`,
  `cleanName()`, `nameKey()`, `run()`, `writeAtomic()`, `summary()`): nur Texterkennung von Windows, nichts nachladen.
  Nicht lesbare Werte fehlen im Ergebnis, nie als 0. Neue Spaltennamen in `COLUMNS` nur mit Tests aus echten Screenshots.

## Filter und HUD v2 (`video-filters.mjs`, `cyber-hud.mjs`)

- Filter kommen nur als Kennung aus `VIDEO_FILTERS`; `filterId()` verwirft alles
  andere. Keine Filterketten oder Ausdrücke aus dem Auftrag übernehmen. Die Liste
  muss zu `lib/videoFilters.ts` der Webseite passen (Capability `video-filter-v1`).
- `video-filter-v2`: zusätzliche IDs aus `FILTER_V2_IDS` (14 Pro/Intense Looks). Die Webseite darf sie nur mit dieser Capability senden; v1 und alle bisherigen IDs bleiben erhalten. Öffentliche Vorschauen stammen seit dem Nutzerwunsch vom 29.12.2026 aus einer eigenen echten CS2-Szene des Betreibers, vorher zugeschnitten: kein HUD, keine Namen, kein Chat, kein Killfeed, kein Ton. Nie Aufnahmen anderer Nutzer. Erzeugen nur mit `scripts/generate-filter-preview-videos.mjs`; neuer Ausschnitt = neuer Ordner. Weitere Spiele bekommen später eigene echte Bilder.
- In Filtern nie `pl=1` bei `colorbalance` (30.12.2026): das malt graue Flecken in helle, kräftig gefärbte Stellen (Test).
- Szenenfilter wirken nur auf das Gameplay vor dem HUD; `branding.filter` nur auf
  Intro, Titelbild, Spielerwechsel und Outro.
- HUD v2 nur, wenn das geprüfte Video-Paket `hud-v2.png` enthält.
- Kill-Anzeige (`kill-badge-v1`): je Szene `kills` als `[Tick, Kill-Nummer in der Runde,
  Kopfschuss 0/1]`, höchstens 10, aufsteigend, innerhalb der Szene (`killMarks()` in
  `job.mjs`). Die Wörter kommen nur aus `killWords()`, nie aus dem Auftrag.
- Deathcam-Schriftzug (`deathcam-label-v1`): je Szene optional `deathcam` mit dem Namen des
  Sterbenden (höchstens 32 Zeichen, bereinigt in `validateJob()`). `deathcamBar()` in
  `cyber-hud.mjs` zeichnet das feste Wort „DEATHCAM:“; der Name kommt nur aus einer gesperrten
  Textdatei, nie als Filterausdruck.

## Skin-Tausch für Videos (`skin-swap.mjs`)

- Freiwilliges Addon, standardmäßig aus (`skin-swap.json`), Einschalten nur nach
  bestätigtem Hinweis (`SKIN_NOTICE`, Version `SKIN_NOTICE_VERSION`). Capability
  `skin-swap-v1` nur, wenn es an ist, die eigene Engine läuft und der mitgelieferte
  `tecmon-demo-rewriter.exe` da ist.
- Seit 0.41 tauscht nur der eigene Rewriter (`native/tecmon-demo-rewriter/src/skins.rs`, MIT),
  im selben Durchgang wie Agenten (`agentRequest(..., { skins: true })`, `skinPlan()`). Nichts
  nachladen, keine DLL in CS2. Keinen Code aus anderen Skin-Tauschern (etwa CS2-nskinz,
  AGPL-3.0) übernehmen; die Idee darf genannt werden, Links dorthin nicht.
- Aus dem Auftrag nur `sequences[].skins` mit Zahlen (`cleanSkins()`: Waffe aus
  `SKIN_WEAPONS`, Paintkit, Abnutzung, Muster, höchstens `MAX_SKINS`). SteamID64
  bleibt Text. Aufgenommen wird aus einer Kopie `*.tecmon-swap.dem`, die danach
  gelöscht wird; die Original-Demo bleibt unverändert.
- Getauschte Waffen, Messer und Handschuhe tragen das Namensschild „www.TecMon.Online“ und eine
  markierte Item-ID (oberstes Byte `0x7E`, nie die Faux-Markierung `0xF…`).
- Die Webseite darf den Schalter über `GET/POST /bridge/skins` bedienen (Capability
  `skin-swap-setup-v1`, nur mit installiertem Companion und eigener Engine). Einschalten
  nur mit `accept` gleich `SKIN_NOTICE_VERSION`; die Webseite zeigt dafür `SKIN_NOTICE`.
- `skin-swap-v2` (nur zusammen mit `skin-swap-v1`): je Szene höchstens ein Messer aus
  `SKIN_KNIVES` (Skin-ID 0 = ohne Lackierung, `from` wird angenommen, aber nicht gebraucht) und
  ein Handschuh aus `SKIN_GLOVES`. Seit 0.76.0 gilt für die lokale Demo-Kopie
  der geprüfte Szenenbereich aus `agentRequest`. Aktive Waffen samt Seriennummer im
  Lerndurchgang zuordnen, erster aufgenommener Träger mit Wunsch gewinnt. Nie beim
  Aufheben mitten in der Animation das Modell wechseln.
- Für Messer nur bei neutraler `CKnife` und in der Demo registriertem Skelett das
  Modell wechseln. Definition, Subclass und Modell gemeinsam setzen. Fehlt das Skelett,
  nur dieselbe Lackierung aus `knife-finishes.json` verwenden (Doppler-Phase erhalten)
  oder beim Original bleiben. Ersatz in `knifeFallbacks` und im Protokoll ausweisen.
  Keine Animationen oder Stringtabellen überschreiben. Vor Veröffentlichung bei
  Änderungen an diesem Pfad echte Demo-Sprünge, Hände und Waffenwechsel prüfen.
- `skin-side-v1` (nur zusammen mit `skin-swap-v2`): Messer und Handschuhe optional mit `side`
  (`"t"`/`"ct"`, `SKIN_SIDES`); ohne `side` beide Seiten. Seite eines Messers: Träger, sonst Team
  des Besitzers. Auf der Seite ohne Handschuh-Wunsch stellt der Rewriter die echten Handschuhe
  nach einem Seitenwechsel wieder her. Pro Spieler und Seite eins.
- Killfeed: Bei Messer-Kills eines Spielers mit getauschtem Messer schreibt der Rewriter im Ereignis
  `player_death` nur `weapon` (Name aus `KILLFEED` in `skins.rs`), `weapon_itemid` und
  `weapon_fauxitemid` um; Angreifer und Seite kommen aus Pawn bzw. Controller. Andere Ereignisse
  und Felder bleiben unverändert.
- `skin-legacy-v1`: Waffen-Skins optional mit `legacy` (0/1, nicht bei Messer/Handschuh). Dann geht
  `m_MeshGroupMask` auf 2 (altes) bzw. 1 (neues Waffenmodell) und `m_nBodyGroupChoices.0000` auf 1
  bzw. 0 (wie in echten Demos; ohne die Bodygroup zeigt CS2 das neue Modell); ohne Angabe nichts.
- `skin-others-v1` (Nutzerwunsch 26.12.2026, „auch die Gegner auswählen … es sollte aber natürlich in den Szenen vorkommen“):
  je Szene optional `others` mit höchstens `MAX_OTHERS` (9) weiteren Spielern (`cleanOthers()`): SteamID als Text, nie
  der aufgenommene Spieler, keine Dubletten, nur Name, Agenten-Nummern (`cleanAgents()`) und Skin-Zahlen (`cleanSkins()`),
  leere Einträge fallen weg. `sceneWishes()` behandelt sie in `skinPlan()`/`agentRequest()` wie den aufgenommenen Spieler,
  mit demselben Szenenbereich; Regeln „ein Skin je Spieler und Waffe“, „ein Agent je Seite“ gelten über alle Szenen.
  Kein Huhn-Modus für weitere Spieler. Angeboten, sobald der Agenten-Tausch läuft; Skins nur mit eingeschaltetem Addon.
- Sticker der echten Waffe entfernt der eigene Rewriter (`clear_stickers` je Spieler: Item-Definitionen
  der Waffen mit getauschtem Skin). Er setzt nur die Sticker-ID-Attribute (113, 117, …) auf 0, sonst nichts;
  `compare` ignoriert diese Werte und die Skin-Felder (`is_skin_field()`). Mit `keepStickers: true` je Szene (`skin-stickers-v1`) bleiben sie.
- `skin-sticker-pick-v1` (Nutzerwunsch 31.12.2026, „es gibt ja 5 Plätze für Sticker wir lassen mal die custom Platzierung weg“):
  Waffen-Skins optional mit `stickers`, genau `STICKER_SLOTS` (5) ganze Zahlen von 0 (leer) bis `MAX_STICKER_ID`, nie bei Messern oder
  Handschuhen. Sie ersetzen alle echten Sticker dieser Waffe, auch mit `keepStickers`. Der Rewriter schreibt je Platz ID, Abnutzung 0,
  Größe 1, Drehung 0 und die Stelle im Waffenmodell; keine Positionen aus dem Auftrag ohne neuen Nutzerentscheid. Je Spieler und Waffe
  eine Auswahl im Video. Prüfen mit `tecmon-demo-rewriter attributes` und `compare` an einer echten Demo.
  Die Plätze 1 bis 4 sind die Stellen des Modells mit Versatz 0. Platz 5 kommt je Waffe aus `sticker_spots.rs`, weil CS2 eine fehlende
  fünfte Stelle auf die erste zeichnet. Die Tabelle nie von Hand ändern, nur mit `scripts/build-sticker-spots.py` erzeugen; nach
  CS2-Updates mit geänderten Waffenmodellen und für neue Waffen neu erzeugen. Keine Spieldateien ins Repo.
  Feldpfade im Rewriter nur mit `same_field()` vergleichen: Ein doppelt geschriebenes Feld lässt Skins oder Sticker verschwinden, und
  `compare` bemerkt das nicht. Änderungen an Skins oder Stickern darum zusätzlich in einer echten CS2-Aufnahme ansehen.
- `skin-vanilla-v1` (Nutzerwunsch 26.12.2026, „No-money-Skin“): Waffen-Skins dürfen Paintkit 0 tragen, dann zeigt die
  Waffe die Standardlackierung (weiter mit Namensschild und markierter Item-ID). Nie bei Handschuhen, nie zusammen mit
  `legacy`. Ohne Eintrag bleibt wie bisher der Skin aus der Demo.

## Agenten-Tausch (`agent-swap.mjs`, `native/tecmon-demo-rewriter`)

- Eigener Rewriter in Rust (MIT) auf Basis von source2-demo (MIT/Apache-2.0,
  Kopie in `native/tecmon-demo-rewriter/vendor`, Änderungen mit „TecMon:“
  markiert). Kein Code aus anderen Skin-Tauschern übernehmen. Die Release-Pipeline baut ihn
  mit `cargo build --locked`; er liegt als `tecmon-demo-rewriter.exe` neben den
  `.mjs`-Dateien. Capability `agent-swap-v1` nur, wenn die Datei da ist und die
  eigene Engine läuft.
- Aus dem Auftrag nur `sequences[].agents` als `{ t?, ct? }` mit Nummern aus
  `AGENTS` der passenden Seite (`cleanAgents()`); Modellpfade stehen nur im
  Companion. Pro Spieler und Seite ein Agent je Video. SteamID64 bleibt Text.
- Aufgenommen wird aus `*.tecmon-swap.dem`, danach gelöscht. Bei getauschten Handschuhen
  wählt der Rewriter je Seite die Bodygroups „mit Handschuhen“ passend zum Agenten.
- Huhn-Modus (`chicken-v1`, Experiment): je Szene `chicken` als Zahl von `CHICKEN_MIN` bis
  `CHICKEN_MAX` (`cleanChicken()`), pro Spieler eine Größe je Video. Der Rewriter setzt nur das feste
  Modell `models/chicken/chicken.vmdl`, Mesh-Maske, Bodygroups wie die Hühner der Karte und
  `m_flScale`; kein Modellpfad aus dem Auftrag.
- Huhn-Rassen (`chicken-breed-v1`, nur zusammen mit `chicken`): je Szene `chickenLook`
  als `{ breed, coat }`, `breed` aus `CHICKEN_BREEDS` (`cleanChickenLook()`), `coat` = Nummer der
  Materialgruppe (0 = Standard, kleiner als die Farbzahl der Rasse). Der Rewriter kennt die
  festen Modelle in `CHICKEN_BREEDS` (main.rs) und setzt `m_materialGroup` als String-Token der
  Nummer; nie Pfade oder Gruppennamen aus dem Auftrag. Pro Spieler ein Huhn je Video.
- Bodygroups und Mesh-Maske nie fest setzen: aus der Original-Demo lernen
  (`learn`), lokal in `agent-looks.json` merken, nur für unbekannte Modelle
  schätzen und das melden (`guessed`). Die Gruppe für das Entschärfungskit separat übernehmen.
  Bei bekannten Varianten den Modellaufbau prüfen (FBI B hinten, F/G/H vorn).
  Beim Schätzen gilt die Handschuh-Bodygroup eines bekannten
  Modells aus demselben Ordner mit gleich vielen Bodygroups (`family_glove_slot()`, Pfade aus
  `known_models` im Auftrag), sonst die letzte.
- Vor Änderungen am Rewriter mit einer echten Demo prüfen:
  `tecmon-demo-rewriter compare original.dem umgeschrieben.dem` muss ohne
  Abweichung außerhalb der Modellfelder enden.

## Einzelszenen nach dem Highlight (`scene-cleanup.mjs`, Nutzerwunsch 13.12.2026, ab 0.71.7)

- Nach einem fertigen Highlight mit Branding (`tecmon-highlight.mp4` > 0 Byte) und vorhandenen Einzelszenen fragt TecMon:
  einzelne behalten (Rest löschen), nur temporär (`TEMP_HOURS` = 24 h) oder alle behalten; gemerkte Wahl `remember`
  (nur `temp`/`all`) in `scene-cleanup.json` im Profil. Zustand je Auftrag in `tecmon-scenes.json` im Auftragsordner.
  Frage als fester Text in der Sprechblase (`workState()`, `scenes: "ask"`), Auswahl in der Karte Letzte Videos; kein
  Fenster, das den Fokus nimmt.
- Nie das fertige Highlight löschen, nie während Aufnahme oder Clip-Branding (`busy`, später erneut).
  Gelöscht werden nur Dateien nach `SCENE_FILE` direkt im eigenen Auftragsordner (Auftrags-ID nach `JOB_DIR`, realpath
  direkt unter dem Jobs-Ordner, keine Verknüpfungen); die Anfrage liefert nur Auftrags-ID und Szenennamen, nie Pfade.
  „Ältere Einzelszenen prüfen“ (`review()`) holt ältere Aufträge ohne Zustand in die Liste und löscht selbst nichts.
  Löschen per Auswahl braucht einen zweiten Klick, der nur für genau die Haken beim ersten Klick gilt (jede Änderung setzt
  zurück); ohne Haken heißt der Knopf „Alle Szenen löschen“. Jede Szene hat „Ansehen“ (`/api/videos/open`, kein neuer Weg).
- Selbst aufräumen (Nutzerentscheid 26.12.2026, „dann auch die abgebrochenen clips usw“ und „Auch alte Demos“, ab 0.78.4,
  ersetzt „nie ohne Antwort“): Schalter `auto` in `scene-cleanup.json`, Standard an. Reste abgebrochener Aufnahmen
  (`RAW_DIR`, `branding-work`, Einzelszenen ohne fertiges Highlight) nach `ABORTED_HOURS` (24 h), Einzelszenen ohne Antwort
  oder ohne Rohordner und Highlight nach `UNANSWERED_DAYS` (7), geladene Demos `DEMO_DAYS` (14) nach der letzten Nutzung (Dateizeit, beim Wiederverwenden
  erneuert). Fristen zählen frühestens ab `since` (erster Start damit, neu beim Wiedereinschalten), damit nach einem
  Update nie sofort etwas verschwindet. Längere Fristen sind erlaubt, kürzere nur mit neuem Nutzerentscheid.
- Bleiben immer: fertige Highlights, „alle behalten“ (auch gemerkt), „Behalten“, Clips aus dem Clip-Puffer, Auftrags- und
  Diagnosetexte, Demos außerhalb von `DEMO_DIRS` und jede Datei, die nicht zu `DEMO_FILE` passt. Neue Arbeitsdateien neben
  einer Demo dort eintragen. Jede Löschfrist steht sichtbar in der Karte Letzte Videos; Protokoll nur mit Größe, ohne Pfade.

## Highlight-Video nach dem Match (`auto-highlights.mjs`)

- Standardmäßig an (seit 23.11.2026, `auto-highlights.json`). Eingeschaltet braucht es die
  GSI-Datei; sie bleibt, solange Rundentipps oder Auto-Highlights an sind.
  Gelesen werden nur `map.name`, `map.mode`, `map.phase` und
  `provider.steamid`; während einer Aufnahme nichts annehmen.
- Gefragt wird nur nach einem fertigen Match (`gameover`) in `DEMO_MODES`:
  sobald GSI seit `MENU_MS` ohne Map kommt (Hauptmenü) oder `QUIET_MS` lang
  gar nichts mehr kommt. Die Frage (`AutoPrompt` in `TecMon.cs`) ist ein
  eigenes TecMon-Fenster, das nie aktiviert wird und CS2 keinen Fokus nimmt;
  kein `MessageBox`.
- Nach „Ja“ wartet der Lauf (`waiting`), bis die Spiel-Exe aus `GAME_EXES`
  nicht mehr läuft (`tasklist`, höchstens alle `RECHECK_MS`), weil Steam die
  Match-Infos nur ohne CS2 liefert. Kein Zugriff auf den Spielprozess. Ein
  neues Spiel braucht einen Eintrag in `GAME_EXES`.
- `state()` zeigt zur Fehlersuche nur `gsiAgo`, zuletzt gesehene Map/Modus/Phase
  und das erkannte Match, keine weiteren Spieldaten.
- Dann: `downloadLatestDemo()` (boiler-writter ohne Match-Angaben =
  letzte Matches des angemeldeten Kontos), dann die zuletzt verbundene
  TecMon-Seite öffnen. Bridge: `GET /bridge/auto?id=` (Status, Map, eigene
  SteamID, keine Pfade), `GET /bridge/auto/demo?id=`, `POST /bridge/capture`
  mit `autoId` statt `demoId`; die Demo gilt danach als verbraucht.
- Hochladen zu YouTube/Discord macht nur die Webseite mit den Einstellungen im
  Browser. Der Companion bekommt dafür keine Zugangsdaten.

## Noch nicht ausgewertete Matches (`stats-backlog.mjs`, seit 0.48.0)

- Nutzerwunsch vom 22.11.2026: Der Companion kennt die letzten eigenen Matches und fragt beim
  Schließen von CS2 „Stats hochladen?“. Liste nur über boiler-writter ohne Match-Angaben
  (`listRecentMatches()`), nur ohne laufendes CS2, höchstens alle `REFRESH_MIN_MS` (Knopf der
  Webseite: höchstens alle 30 s). Keine Demo laden; das macht die Webseite selbst.
- CS2-Ende nur über `tasklist` erkennen (`POLL_MS`, `CLOSE_DELAY_MS`), keine GSI nötig, kein
  Zugriff auf den Spielprozess. Nicht fragen während Aufnahme/Download oder solange eine
  Auto-Highlights-Frage oder deren Download läuft (`blocked`). Frage im eigenen `AutoPrompt`-Fenster,
  nie Fokus nehmen. `ask` standardmäßig an, abschaltbar, gespeichert in `stats-backlog.json` (Modus 600).
- Bridge `recent-matches-v1`: `GET /bridge/matches` gibt nur Match-ID, Zeit (ms), Sharecode, Valve-Link,
  Map und `done` heraus, keine Pfade. `POST /bridge/matches/done` nimmt höchstens 50 Match-IDs (Ziffern).
  Match-IDs bleiben Text. Der Sharecode entsteht nur aus Match-ID, Reservierungs-ID und TV-Port der
  Match-Infos (`encodeShareCode()`), sonst bleibt er leer. Hochladen macht nur die Webseite.
- Seit 0.66.0 öffnet `autoOpen` die Seite ohne Frage, wenn die Liste frisch bereit ist (abschaltbar; aus = Frage wie bisher).
  Nach der Steam-Abfrage und nach der letzten Prozessprüfung erneut `ask` prüfen; letzte Prüfung über `confirmStopped`
  (`processQuery`, Abfragefehler = läuft). Bei Steam-Fehler nur fragen, nie automatisch öffnen. `reset()` erhöht die
  Generation: laufende Abfragen/Ticks übernehmen danach nichts. `save()` serialisieren (Stand erst beim Schreiben bilden).
  Automatisches Öffnen über `openUrlChecked()`: startet kein Startweg, nicht als geöffnet melden, sondern fragen.
  Offene Matches erst nach der letzten Prozessprüfung zählen; der Explorer-Rückfall prüft vorher, ob der Auftrag noch gilt.
- „Jetzt auswerten“ (seit 0.50.1, `openNow()`, `POST /api/backlog/open`, Knopf auf der Companion-Seite und im
  Figurmenü) öffnet nur dieselbe Seite wie „Ja“; der Companion lädt und wertet selbst keine Demos aus. Offene Matches
  nie anzeigen, ohne einen Weg zum Auswerten anzubieten.
- Gehört zum CS2-Paket: ohne Paket keine Capability, beim Entfernen `statsBacklog.reset()`.

## Fadenkreuz, Overlay und CFG-Sammlung (`crosshair.mjs`, `cfg-library.mjs`)

- Fadenkreuz-Editor und CFG-Sammlung schreiben nur eigene cfg-Dateien
  (`tecmon_crosshair.cfg`, `tecmon_cfg_<id>.cfg`) mit CS2-eigenen Befehlen in den
  CS2-cfg-Ordner. Der Spieler lädt sie selbst per `exec`. Fremde cfgs (autoexec usw.)
  nie ändern oder löschen.
- Die Sammlung ist eine feste Liste in `CFG_CATALOG`. Kein freier Text aus der
  Oberfläche in Befehlen; Bind-Tasten nur aus `BIND_KEYS`. Keine Sensitivity, keine
  Aliase/Skripte, keine Binds mit mehreren Bewegungs- oder Schussbefehlen. Pro-Werte
  mit Quelle und Stand angeben; Profis ändern sie, also nicht als „aktuell garantiert“
  darstellen. `test/cfg-library.test.mjs` prüft die erlaubten Befehle.
- Fadenkreuz-Overlay (`CrosshairOverlay` in `TecMon.cs`): eigenes, durchklickbares
  Fenster (`WS_EX_TRANSPARENT`, nie aktiviert) außerhalb der Spielprozesse. Kein Hook,
  keine Injektion, kein Speicherzugriff, keine Eingaben. Standardmäßig aus;
  einschalten nur nach bestätigtem Hinweis (`OVERLAY_NOTICE`, Version
  `OVERLAY_NOTICE_VERSION`: eigenes Risiko, keine Haftung, andere Anti-Cheats können
  Overlays verbieten). Ändert sich der Hinweis inhaltlich, Version erhöhen, dann muss
  neu bestätigt werden.
- Nutzerentscheid 23.11.2026: Fadenkreuz-Overlay ist ein allgemeines Companion-Werkzeug,
  unabhängig von CS2, GSI und installierten Spiel-Paketen. Beim Entfernen des CS2-Pakets
  nur eigene CS2-cfgs entfernen, `crosshair.json` und `crosshair-overlay.json` erhalten.
- Globale Einstellungen nur über `/api/crosshair/profile` speichern (keine Spiel-Dateien).
  `/api/crosshair/save` bleibt der ausdrücklich gewählte CS2-cfg-Export und braucht das Paket.
  API-Sitzungstoken, Host-/Origin-Prüfungen und Eingabegrenzen gelten unverändert.
- Ziel ist das aktive Client-Fenster, der Hauptbildschirm oder ein gewählter Monitor (1–8 in
  `Screen.AllScreens`-Reihenfolge). Ein fehlender Monitor oder nicht passender Exe-Name blendet
  aus. Keine Pfade/Befehle im App-Filter. Exklusives Vollbild und Anti-Cheat-Freigaben nie garantieren.
- Form, Farbe, Länge, Dicke, Abstand, Punkt/T-Form, Umriss, Deckkraft und globale Geometrie
  sind statisch; keine dynamische Reaktion auf Schüsse, Bewegung oder fremde Spieldaten. Ausnahme nur das
  Experiment „Bewegtes Fadenkreuz“ (siehe dort), das aus eigenen Eingaben schätzt, nie aus Spieldaten.
  Hotkey nur per `RegisterHotKey` (seit 0.58 erlaubte `MENU_KEYS`, optional Strg/Alt/Umschalt/Windows
  oder Strg+Alt; alte F9/F10/F11-Profile behalten Strg+Alt), kein Tastatur-Hook;
  Registrierungskonflikt und Pause sichtbar melden. Polling darf eine Hotkey-Pause nicht zurücksetzen.
- Nutzerwunsch 29.11.2026: optionale `autoSniper`-Automatik bleibt aus, bis bewusst gewählt.
  `scope-gsi.mjs` erhält ausschließlich authentifizierte GSI nach Tokenprüfung. Eigene SteamID mit Provider
  abgleichen, AppID 730, lebend/playing/T oder CT und genau eine aktive Waffe aus AWP/SSG08/G3SG1/SCAR20.
  Keine ADS-/Zoom-Erkennung erfinden. Bei Waffenwechsel, Tod, Menü, Zuschauer und nach sechs Sekunden ohne
  Daten ausblenden, ebenso bei Aufnahmen. Native Anzeige erzwingt CS2 im Vordergrund und verfällt nach sechs
  Sekunden ohne Serverzustand. `wanted` bleibt an, damit GSI-Wechsel keine Hotkey-Pause zurücksetzen.
  GSI-Konfiguration erhalten, solange eingeschaltete Automatik sie braucht, auch ohne Tipps/Auto-Highlights.
  Globale Gestaltung weiterhin unabhängig von CS2. Kein exklusives Vollbild über Hooks/Injektion erzwingen.
- Reiterwechsel im Fadenkreuz-Studio (Spiele / Selbst anpassen / Eigenes Design) ändert den Entwurf nie
  (Nutzermeldung 14.12.2026): erst eine Änderung im Reiter übernimmt dessen Form (`leaveImage()`). Vorschau, Testfläche
  des bewegten Fadenkreuzes und nativer Renderer zeichnen mit denselben Maßen (`paintCrosshair()` = `CrosshairOverlay.Draw`).
  Kartenaufbau: Overlay an/aus, Vorschau und Gestaltung, Bildschirm/Taste, Experiment am Ende; lange Erklärung hinter dem i.
- Fadenkreuz-Formauswahl und T-Häkchen synchron halten: T aktiviert das Kreuz auch
  nach einer Kreis-/Punktvorlage. Regler ohne Wirkung für die gewählte Form/Punkt/
  Umriss deaktivieren; Vorschau und nativer Renderer müssen dieselbe Wahl darstellen.
  - Eigene Designs (28.11.2026): PNG nur im Browser dekodieren, vorab Größe (2 MB) und
    IHDR (max. 512 je Seite) prüfen. In `overlay.artwork` ausschließlich kanonisches Base64
    mit RGBA, 1–64 Pixel je Seite und exakt passender Bytezahl speichern. `shape: image`
    braucht sichtbare Pixel. Native Anzeige nur aus diesen Pixeldaten, nie Pfade/URLs/SVG.
    Transparenz, Seitenverhältnis und Nearest-Neighbor erhalten; Drehung/hohe DPI dürfen
    das 512px-Fenster nicht abschneiden. PNG-/Pixel-Designs nicht als CS2-cfg ausgeben.
    HTTP-Profilprüfung vor jeder Schreiboperation; Paketentfernung erhält das globale Design.
- Speichern des Fadenkreuz-Overlays (Nutzermeldung 13.12.2026): genau ein Knopf `#crosshair-save` in der klebenden
  Leiste `.crosshair-savebar` am Ende der Karte, mit Hinweis `#crosshair-dirty` bei ungespeicherten Änderungen. Status und
  Hilfetexte nennen die echte Tastenkombination (`overlayShortcut()`), nie nur die Taste.

- Mitte des Overlays (Nutzermeldung 31.12.2026, ab 0.85.2): Die Bildmitte ist die Kante zwischen zwei Pixeln. Ungerade Striche liegen auf
  dem Pixel links oberhalb davon, wie das eigene Fadenkreuz von CS2, und die Arme rücken mit; der Punkt hat dieselbe Parität wie der
  Strich. `CrosshairOverlay.Draw` und `paintCrosshair()` immer gemeinsam ändern; die Symmetrie-Tests in `CrosshairSelfTest.cs` und
  `test/crosshair-editor.test.mjs` nicht lockern.

- Hinweisversion bei dieser Ausweitung von 1 auf 2: vorhandene Einstellungen erhalten,
  aber erst nach erneuter Bestätigung wieder einschalten. `CrosshairSelfTest.cs` prüft das
  echte Windows-Fenster getrennt vom normalen Launcher; keine Spiel-Eingaben im Test.

## Popup, Menütaste und TecMon-Sprechblase (Nutzerentscheid 28.11.2026)

- Menü ist ein eigenes verschiebbares Popup, keine Sprechblase und nicht an die Figur
  gekoppelt. Maus/Tray/alle vorhandenen Bereiche erhalten. Escape auch im WebView über
  feste `menu-close`-Nachricht; native Seite prüft localhost:31977 als Quelle.
- `desktop.menuKey` und `menuModifier`: keine Taste oder eine erlaubte Taste, optional
  eine Zusatztaste (Strg/Alt/Umschalt/Windows). Ausschließlich `RegisterHotKey`, kein Hook,
  keine Tastaturabfrage und keine Spieleingaben. Bei Wechsel/Dispose abmelden; Registrierung
  oder Konflikt über authentifiziertes `/api/desktop/runtime` melden, nie still ignorieren.
- `desktop.bubblePlacement`: `pet`, `game`, `both` (Standard). Gemeint ist ausdrücklich
  TecMons eigene Sprechblase, nicht der übersetzte Spielerchat. Bei `pet`/`both` an der
  Figur bleiben, nur bei `both` eine zusätzliche Kopie auf einem anderen CS2-Monitor;
  gleicher Bildschirm ohne Dublette. Bei Fokus-/Monitorwechsel bestehende Meldung wieder
  synchronisieren, beim Ausblenden und Dispose beide schließen. GSI-quiet und bestehende
  Anzeigedauer erhalten; übersetzten Spielerchat und dessen Optionen nicht verändern.
  Fenster-/Prozessabfrage für die Kopie höchstens alle 250 ms, kein Polling pro Frame.

## Chat-Übersetzer für alle Spiele (`screen-chat.mjs`, Nutzerentscheid 12.12.2026, ab 0.71.0)

- Ausnahme von „keine Live-Auswertung des Bildschirms“: Nur das vom Nutzer markierte Chat-Rechteck eines Spiels darf
  laufend gelesen werden, nur solange der Übersetzer an und bestätigt ist (`SCREEN_CHAT_NOTICE_VERSION`, inhaltliche
  Änderung = Version erhöhen) und genau dieses Programm vorn liegt. Pause 0,5–3 s (`INTERVAL_RANGE`), während Aufnahmen
  läuft der Helfer gar nicht (Prüfung alle 0,5 s). Doppelte Zeilen: ähnlich nur gegen das letzte Foto, ältere nur bei gleichem Text, je Spiel
  getrennt. Zeilen, die einer frischen eigenen Übersetzung gleichen oder ein Stück davon sind, verwirft `isEcho()` (Overlay im Bereich, Nutzer-PC 13.12.2026); zusätzlich schwärzt der Helfer vorher die Flächen der eigenen Fenster mit genau dem Titel „TecMon Chat“ (`OwnOverlays()`, Titel nicht ändern); solange der Wähler „TecMon Chatbereich“ sichtbar ist, liest der Helfer gar nicht (`PickerOpen()`, sonst wären seine Knöpfe Chat). Die klare Mitte des Wählers ist durchklickbar; greifen nur über Innenrand und Verschiebe-Leiste. Der Wähler holt sich beim Öffnen den Vordergrund (`TakeFocus()`: `AttachThreadInput` zum Vordergrund-Thread nur, wenn er auf WM_NULL binnen 100 ms antwortet, `ClipCursor(null)`, eine Sekunde nachfassen), sonst behält ein laufendes Spiel Maus und Tastatur (Nutzer-PC 13.12.2026). Exklusives Vollbild (`SHQueryUserNotificationState` = 3) und belegtes Strg+Alt+C sichtbar melden, nie still nichts tun. Windows-Oberflächen (`ShellHosts`: Suche, Startmenü) und unsichtbare (cloaked) Fenster nie als Spiel eintragen (`NotAGame()`). Overlays zeichnen bei 0×0-Bildschirm (schließendes Fenster) nichts; Fehler im Overlay-Takt nur ausblenden, nie als unbehandelte Ausnahme. Spielmeldungen sind kein Chat (Nutzer-PC 13.12.2026), nur im Profil mit Programm „cs2“ (`{ cs2 }`; in anderen Spielen ist „$50“ ein Preis): `parseScreenLine()` gibt `notice` für Beträge mit Vorzeichen (`GAME_NOTICE`), feste Meldungen nur in Zeilen ohne „Name:“ (`GAME_PHRASES`) und Granaten-/Bombenrufe (`RADIO_CALLS`) nur als ganzer Text mit „!“ (auch als „I“ verlesen) oder aus `BANGLESS`; mit „@Ort“ auch abgeschnittene Anfänge ab 4 Zeichen. Keine Alltagssätze („cover me“) als Ruf. `screenMessages()` verwirft sie vor der Übersetzung und hängt danach nichts an; Betragszeilen ohne Meldungswort und Zeilen ohne Namen prüft es samt ihren Umbruchzeilen als Ganzes, bevor sie an eine Nachricht gehängt werden. OCR-tolerant (`fuzzy()`, `nearCall()`); neue Meldungen nur anhängen, mit echten OCR-Zeilen und Gegenbeispielen im Test.
- Chat-Finder (Nutzerwunsch 18.12.2026, „erkennt, was ein Chat ist, und überdeckt ihn“, ab 0.78.1): Einzige Ausnahme vom
  Lesen nur des markierten Rechtecks: auf ausdrücklichen Wunsch (Knopf „Chat automatisch finden“ oder Strg+Alt+C in einem Spiel
  ohne Bereich) genau ein Foto des Bildschirms, auf dem das Spiel vorn liegt (`FIND_WORKER`, eigener Helfer ohne Schleife, endet
  danach; nur wenn genau dieses Programm vorn liegt, eigene Fenster geschwärzt, Bild nur im Arbeitsspeicher, nie während Aufnahmen,
  nur bei eingeschaltetem und bestätigtem Übersetzer). `findChatRegion()` wählt den Block nur aus Zeilenlage und
  `parseScreenLine()`; die Antwort an die Figur enthält nur Bereich und Zählwerte, nie Chattext. Der Vorschlag ist nur ein Rahmen
  im `ChatRegionPicker`; erst „Speichern“ übernimmt. Während der Suche ist kein Wähler offen („Chat suchen“ schließt ihn und
  öffnet ihn neu, nie `Hide()` im Dialog). `cover: true` beim Speichern schaltet „Originalchat verdecken“ nur ein, wenn das Häkchen
  gesetzt war. Keine Dauer- oder Hintergrundsuche ohne neuen Nutzerentscheid; neue Erkennungsregeln mit Tests aus echten OCR-Zeilen.
- Spieleliste als Menü (Nutzerwunsch 17.12.2026, „wird sonst zu lang, wenn man 40 Spiele durch hat“, ab 0.75.3): Ab zwei
  markierten Spielen zeigt die Karte eine Auswahl `#screen-chat-game` (nach Namen sortiert, mit an/aus) und darunter nur die
  Zeile des gewählten Spiels; ab `GAME_SEARCH_FROM` (8) Spielen ein Suchfeld. Vorauswahl: gerade erkanntes Spiel, sonst das
  erste. Wahl und Suche nur im Browser-Speicher, nichts gespeichert. Neue Einstellungen je Spiel in diese Zeile bauen.
  Höchstens `MAX_PROFILES` (64, vorher 16) Spiele; nur erhöhen, nie senken (ältere Versionen laden nur die ersten 16).
- Lesen nur im PowerShell-Helfer `OCR_WORKER` (ohne Skriptdatei, Werte nur über `TECMON_SCREEN_CHAT`): GDI-Kopie des
  Rechtecks und Windows.Media.Ocr, Bilder nur im Arbeitsspeicher, nie auf die Platte, nie verschicken. Kein Hook, kein
  Speicherzugriff, keine Eingaben; Test in `test/screen-chat.test.mjs` nicht lockern. Helfer beendet sich ohne Companion.
- Bereich nur als Anteile (Zehntausendstel, `cleanRegion()`) und Prozessname (`cleanApp()`), gewählt im nativen
  `ChatRegionPicker` (Strg+Alt+C per `RegisterHotKey`, nur angemeldet, solange an). Kein Bild im Wähler; er zeigt den
  alten Bereich, erlaubt Verschieben/Ziehen und speichert erst bei Bestätigung. Profile: Name, `on`, `ocrLang`; nur
  eingeschaltete gehen an den Helfer. „Gerade erkannt“ (`seen`) nur im Arbeitsspeicher und nur zur Anzeige.
- Nur Name und Text gehen an den vorhandenen Bergamot-Übersetzer (`addChat()`), Chattexte nur im Arbeitsspeicher.
  Antworten nur übersetzen und in die Zwischenablage legen. Neue Erkennungswege (anderes OCR, Sprachchat) nur mit
  eigenem Nutzerentscheid und festen Hashes wie bei `CHAT_MODELS`; Gemma siehe „Genauer Übersetzer“.
- Gehört zu keinem Spiel-Paket. Das Chat-Overlay zeigt die Zeilen nur über den Programmen mit Bereich (`apps`).
  Eigenes Chat-Fenster (Nutzerwunsch 13.12.2026, `window` in `screen-chat.json`, Standard aus): dasselbe frei ziehbare
  `ChatOverlay.Free` wie bei CS2 (Position `chatWindowPos`, auch anderer Bildschirm), sichtbar nur, solange eines der
  markierten Programme läuft (`TargetRunning()`, nur Prozessnamen höchstens alle 2 s, kein Zugriff auf das Spiel).
  „Originalchat verdecken“ (Nutzerwunsch 13.12.2026, `cover` in `screen-chat.json`, Standard aus, Vorbild GCT): `covers()`
  gibt nur Programm und Bereich (Zehntausendstel) der eingeschalteten Spiele; die Figur legt `ChatOverlay` deckend genau
  darüber (`PaintCover()`, neueste Zeilen unten), aber nur, wenn `SetWindowDisplayAffinity(…, 0x11)` gelingt, sonst
  normales Overlay. Der Lese-Helfer schwärzt solche Fenster nicht (sie fehlen im Foto). Nur Darstellung, kein Spielzugriff.
  Verdecken hat Vorrang vor dem Chat-Fenster, solange ein markiertes Spiel vorn liegt und frische Zeilen da sind; ohne frische
  Zeilen steht das Chat-Fenster (falls an) wieder an seiner Stelle (Nutzermeldung 17.12.2026: Übersetzung verschwand nach der
  Anzeigedauer ganz). Die Abdeckung bleibt dabei nie größer als die frischen Zeilen. Das Chat-Fenster (`Free`) ist immer
  aus Fotos ausgenommen, damit es auf dem markierten Bereich keine Zeilen schwärzt (PC-Test 13.12.2026).
  Farben aus dem Spiel (Nutzerwunsch 13.12.2026, `gameColors`, Standard an): der Lese-Helfer bestimmt je OCR-Zeile nur die
  Schriftfarbe von Name (bis zum Doppelpunkt) und Text aus demselben Foto im Arbeitsspeicher (`TecMonInk`), gibt nur `#rrggbb`
  weiter (`gameInks()`), grau/weiß = keine Farbe. Name = letztes Wort vor „@Ort“ bzw. Doppelpunkt (Uhrzeiten wie 12:04 zählen nicht);
  `gameInks()` nimmt nur die Zeile mit dem Namen als ganzem Wort plus Textanfang, sonst keine Farbe. Seit 0.71.12 (Nutzer-PC 14.12.2026, 37 von 40 CS2-Zeilen ohne Namensfarbe): Bricht der Chat nach „Name@Ort:“ bzw. einem Ein-Wort-Namen um, verbindet `screenMessages()` die Zeile mit der nächsten zu einer Nachricht (nie bei mehrwortigem Text wie „look at this:“, ein Ein-Wort-Name nur ohne fortsetzbare Nachricht davor, ein zweiter Kopf ist nie Text, Kopf ohne Text verwerfen, Spielmeldungen als ganzer Block prüfen, Ausdrücke `hide`/`mask` auch auf den Namen anwenden; Funkrufe bleiben Meldung), Textfarbe dann aus der Folgezeile; Nachrichten ohne Namen bekommen nur die Textfarbe der Zeile, die mit ihrem Textanfang beginnt. Farben je Nachricht über die Fotos merken (`rememberInks()`, nur Arbeitsspeicher, `INK_MS`), weil eine Nachricht erst im zweiten Foto gemeldet wird. Die Spielfarben hängen nie am Übersetzer (Bergamot, Hy-MT3, Gemma gleich). Bei „Originalchat
  verdecken“ kein „Overlay verschieben“ (liegt fest auf dem Bereich); ohne markierten Bereich lehnt der Dienst Verschieben ab.
  `OCR_WORKER` geht über `compactScript()` als -EncodedCommand; Befehlszeile < 28.000 Zeichen halten (Windows-Grenze 32.767, Test). Vorrang: eigene Zeile/Erwähnung > Regelfarbe > Spielfarbe > Gestaltung.
  Ohne Chat-Fenster lässt sich das Overlay auch hier über „Overlay verschieben“ ziehen (`/api/chat/overlay-move`, Position `chatPos`,
  Nutzermeldung 13.12.2026); „Nach unten mittig“ setzt es zurück.
  Abdeckung nie größer als nötig (Nutzermeldung 13.12.2026, „versteckt zu viel“): nur so hoch wie die frischen Zeilen
  (`CoverHeight()`, Anzeigedauer/Zeilen aus `look`), unten am Bereich; ohne Zeilen ausblenden. Deckkraft `coverOpacity`
  nur 40–100 (`cleanCoverOpacity()`), Kopfzeile nur bei Warnung. Der Lesebereich bleibt der ganze markierte Bereich.
- Overlays (Chat, Fadenkreuz, Zielpunkt) nie mit `Form.TopMost=true` anlegen: das aktiviert beim Erzeugen des Handles
  (PC-Test 13.12.2026). Oben halten sie `WS_EX_TOPMOST` in CreateParams und `OverlayZ.Raise()`; zeigen nur über
  `OverlayZ.ShowQuiet()`, das den Vordergrund vor `f.Handle` liest.
- Chatregeln (Nutzerwunsch 13.12.2026): Kanäle nur über `rules` (global in `screen-chat.json`, je Spiel `profile.rules`,
  `null` = global). Regel = Name (`RULE_LABEL_MAX`), Kennwörter als fester Text (`MAX_RULE_WORDS`, kein Regex/Muster vom
  Nutzer), Farbe nur `#rrggbb`, Modus aus `RULE_MODES` (`show`/`raw` = nicht übersetzen/`hide`), höchstens `MAX_RULES`.
  Standardliste `DEFAULT_RULES` nur anhängen, ältere Dateien ohne `rules` bekommen sie. `parseScreenLine()` erkennt
  Kennwörter in Klammern oder mit Doppelpunkt am Anfang (auch nach Uhrzeit/Kanalnummer), in Klammern hinter dem Namen und
  Flüstern; neue Formate nur mit Testfällen in `test/screen-chat.test.mjs`. Eigene Namen (`names`, je Spiel zusätzlich,
  `MAX_NAMES`): `nameMark()` = eigene Zeile oder Erwähnung als ganzes Wort, unter 4 Zeichen nur exakt. Farben
  Erwähnung > eigene Zeile > Regel > Standard. Ton bei Erwähnung (`mentionSound`) standardmäßig aus, nur Windows-Systemton
  je Nachricht. Testfeld (`/api/screen-chat/test`) speichert nichts. Scoreboard-Namen nur als Vorschlag, nie still übernehmen.
- Moderation (Nutzerwunsch 13.12.2026): ausgeblendete Spieler (`blocked`, global und je Spiel, höchstens `MAX_BLOCKED`,
  `isBlockedName()`: ohne Groß/klein, ab 6 Zeichen ein verlesenes Zeichen) und Ausdrücke (`words`, `cleanWords()`, fester Text,
  Modus aus `WORD_MODES`: `keep` nicht übersetzen, `mask` ***, `hide` ganze Nachricht weg; nur ganze Wörter, CJK/Thai als
  Teiltreffer). Vor der Übersetzung anwenden (`moderate()`), auch für den CS2-Chat (`moderateCs2()`, Spiel „cs2“). `keep` in
  gemischten Sätzen nur über Platzhalter (`holdWords()`); fehlt ein Platzhalter in der Ausgabe, das Original zeigen.
  Sternchen (`mask` und selbst getippte) gehen nie ans Modell, nur als Platzhalter (Gemma riet sonst Schimpfwörter);
  `mask` danach auch auf die Übersetzung anwenden (`maskWords()`). Eigene
  Namen nie ausblendbar; schon gezeigte Zeilen beim Ausblenden entfernen (`forget()`). Keine fertige Schimpfwortliste ohne
  eigenen Nutzerentscheid. Gilt nur in TecMon, der Spielchat bleibt unverändert; so auch beschreiben.

## Genauer Übersetzer mit Gemma (`chat-gemma.mjs`, Nutzerentscheid 12.12.2026, ab 0.71.0)

- Mittlere Stufe „Ausgewogen“ (Nutzerentscheid 13.12.2026 nach PC-Vergleich, Nutzermeldung 14.12.2026 „es fehlt die
  Auswahl auf das mittlere Modell“, ab 0.71.9): `mode: "balanced"` nutzt Hy-MT3 1.8B (`GEMMA_PACKAGES.balanced`, feste
  Revision, exakte Größe, SHA-256, Apache-2.0) über dieselbe `llama-server`-Laufzeit, Grafikkarten-Wahl, Sparmodus und
  Bergamot-Rückfall wie Gemma. Eigener Download/Entfernen-Knopf (`model: "balanced"` bei `/api/gemma/install|remove`),
  Modelle unabhängig voneinander; ist keins mehr da (auch kein angefangener Download), wird der Ordner gelöscht. Prompt nach Modellkarte ohne
  System-Nachricht und ohne Quellsprache (`buildBalancedRequest()`), Automatik ab `MIN_VRAM_BALANCED_MIB`.
  In der Auswahl steht Ausgewogen zwischen Schnell und Genau. `GEMMA_MODES` nur anhängen.

- Bergamot bleibt die schnelle Standard-Stufe („Schnell“) und der Rückfall. „Genau“ (`mode: "exact"` in
  `engine/gemma/gemma.json`) fragt zuerst Gemma 4 E4B über `llama-server.exe` (llama.cpp, Vulkan); jeder Fehler, jede
  Zeitüberschreitung (`TRANSLATE_TIMEOUT_MS`) und fehlende Grafikkarte = Bergamot übersetzt. Gilt für CS2-Chat,
  Chat aller Spiele und eigene Antworten. Zeilen mit unklarer Sprache gehen ab drei Wörtern nur an Gemma.
- Downloads nie in EXE, Update oder Installer packen: nur auf Wunsch (Knopf oder Installer-Frage, die nur
  `pending` vormerkt; der Companion lädt danach im Hintergrund, Fehler stören die Installation nicht). Nur die festen
  Einträge in `GEMMA_PACKAGES` (feste Revision/Release, SHA-256; Modell mit exakter Größe, Laufzeit mit Obergrenze),
  freien Platz prüfen, Modell per Range fortsetzen, abbrechbar, löschbar. Neue Versionen nur mit auf echtem Windows
  geprüfter Prüfsumme; Quellen und Lizenzen in `docs/licenses/translation.md` und den Drittanbieterhinweisen.
- `llama-server` nur auf 127.0.0.1, freier Port, `--offline`, ohne Web-Oberfläche, nur solange gebraucht (`IDLE_MS`).
  „Automatisch“ (Standard, `device: ""`) nimmt nur die größte eigene Grafikkarte mit mindestens `MIN_VRAM_MIB` aus
  `--list-devices` (`pickDevice()`), nie eingebaute Intel-/AMD-Grafik (dort 13 s je Zeile gemessen). Nutzerwunsch
  12.12.2026: Die Karte ist wählbar (`setDevice()`, `POST /api/gemma/device`), damit eine zweite Karte frei bleibt,
  während das Spiel auf der anderen läuft; erlaubt sind nur Kennungen aus der aktuellen Liste, auch eingebaute Grafik,
  dann mit sichtbarem Hinweis „sehr langsam“ und `SLOW_TIMEOUT_MS` statt `TRANSLATE_TIMEOUT_MS`. Fehlt die gewählte Karte, übersetzt Bergamot.
  Intel gilt als eingebaut außer Arc A/B (`isIntegrated()`; eingebaute Grafik meldet geteilten Arbeitsspeicher und darf
  nie über den Speicher gewinnen, echte Liste mit RaptorLake im Test). Gewählte Karten speichern Kennung und Namen
  (`deviceName`), der Name gilt vor der Nummer. Zusätzlich „Prozessor“ (`device: "cpu"`, `--device none -ngl 0 -t 4`,
  `CPU_THREADS`), gemessen 1,3–1,5 s je Zeile ohne Grafikspeicher. Chattext nur als JSON-String-Daten mit fester Anweisung, Antwort
  auf eine Zeile gekürzt (`cleanAnswer()`). Chattexte nie speichern oder protokollieren.
- Sparmodus (Nutzerentscheid 13.12.2026, ab 0.71.4): Schalter `economyFast` in `gemma.json` (Standard aus,
  `POST /api/gemma/economy`). Die Figur meldet über `/api/desktop/runtime` `economy` (= beim Spielen sparsam); solange
  die Meldung frisch ist (`ECONOMY_MS`) und der Schalter an ist, übersetzt Bergamot und `llama-server` wird beendet.
  Ohne Schalter nie still auf Bergamot wechseln. Im Sparmodus beendet die Figur das versteckte Menüfenster nach
  `PanelReleaseSeconds` ganz (`ReleaseHiddenPanel()`); außerhalb des Sparmodus bleibt es nur versteckt (Entwürfe bleiben).
  Sichtbar machen (Nutzerwunsch 17.12.2026, „ausgrauen, Tooltip, Option zum Entfernen“, ab 0.75.3): Ist `economyFast` an,
  ein Zusatzmodell geladen und `desktop.gameEconomy` an (`gemmaEcoLocked()` in `public/app.js`), sind Ausgewogen/Genau in
  der Stufenwahl ausgegraut und gesperrt (Tooltip, Zusatz „beim Spielen Schnell“), darunter steht der Grund mit dem fest
  sichtbaren Knopf „Übersetzer vom Sparmodus ausnehmen“ (`POST /api/gemma/economy {on:false}`). Die gespeicherte Stufe
  bleibt; der Knopf nimmt nur den Übersetzer aus, die Figur bleibt beim Spielen sparsam. Ohne `gameEconomy` nicht ausgrauen.
- Seit 0.71.1 (Nutzerentscheid 13.12.2026): Zeilen, die länger als `STALE_MS` in der Schlange warten, übersetzt Bergamot
  statt Gemma, aber nur mit geladenen oder im Cache liegenden Bergamot-Modellen (`modelCached()`, kein Download mitten
  in der Schlange; ohne erkannte Sprache bleiben sie im Original). Gemma bekommt je Zeile nur die Restfrist bis `STALE_MS`;
  läuft sie darüber, übersetzt Bergamot, und bis die Gemma-Zeile fertig ist (`preciseBusy`) gehen alle Zeilen an Bergamot; dieser Rückfall lädt nie herunter (`translate(…, offline)`), scheitert er oder liefert nichts Brauchbares, gilt die Gemma-Antwort, und die schnellere brauchbare Antwort gewinnt (Zeilen ohne erkannte Sprache:
  gleiche Frist, danach Original); vollständig gelesene Bildschirmzeilen ersetzen ihren abgeschnittenen Anfang (kurze Anfänge nur an einer Wortgrenze ab zwei Wörtern, ab drei Wörtern oder `CUT_LONG` Zeichen auch mitten im Wort mit bis zu zwei verlesenen Endzeichen; gleicher Name und gleiches Programm `app`, nie solange die alte Zeile im aktuellen Foto (`visible`, nur zum Vergleich, nicht gespeichert) noch für sich steht,
  `CUT_LINE_MS`); der Bergamot-Worker endet nach `ENGINE_IDLE_MS` ohne
  Übersetzung, nie während einer laufenden, auch nach Download-Fehlern. Eingebaute Grafik beim Auswählen deutlich als zu langsam für Live-Chat warnen; maßgeblich ist die
  tatsächlich benutzte Karte nach Namensabgleich (`integrated` in `state()`), nicht die gespeicherte Nummer.

## Scoreboard für alle Spiele (`game-scoreboard.mjs`, Nutzerentscheid 12.12.2026, ab 0.71.0)

- **Vorerst ausgeklammert (Nutzerentscheid 13.12.2026, ab 0.71.4):** `GAME_SCOREBOARD_PAUSED` ist true; der Dienst
  meldet die Funktion als aus und lehnt Einschalten, Spiel-Eintragen und Lesen ab, die Figur bekommt keine Spiele und fragt
  keine Taste ab. Karte `#game-scoreboard` steht `hidden` in `index.html` und in keinem Menübereich. Code, Tests und
  gespeicherte Daten (`scoreboard/`) bleiben; wieder einschalten nur mit neuem Nutzerentscheid (Konstante, Menüeintrag,
  `hidden` entfernen). Die folgenden Regeln gelten dann weiter.

- Zweite Ausnahme von „keine Tastaturabfrage“ (neben dem bewegten Fadenkreuz): Nur solange eingeschaltet und bestätigt
  (`GAME_SCOREBOARD_NOTICE_VERSION`, inhaltliche Änderung = Version erhöhen) und ein selbst eingetragenes, eingeschaltetes
  Spiel vorn liegt, prüft die Figur per `GetAsyncKeyState` genau eine Taste dieses Spiels. Taste nur aus `SCORE_KEYS`
  (Standard Tab, nie Esc/Enter/Alt/Windows; nur anhängen), Modus `hold` oder `toggle`. Kein Hook, keine Eingaben ans Spiel,
  nichts über Tasten speichern oder senden. Halten-Schwelle und Pause nur als begrenzte Ganzzahlen.
- Fotos nur per GDI von der Figur, höchstens `SHOTS`, nur solange die Taste gehalten bzw. nach dem Umschalten, nur bei
  gleichem Vordergrundfenster; Ordner nur `scoreboard/foto-<uuid>` aus `prepare()`. Der Dienst liest sie mit `OCR_SCRIPT`
  und löscht den Ordner immer, auch beim Start (die Figur räumt bei Abbruch selbst auf). Gespeichert nur die eigene Zeile
  über den Namen (`nameKey()` wie die Zeilensuche; genau passender Name schlägt ähnliche Zeilen), ohne RELAY-Abgleich und HUD-Geld, nie Werte
  anderer Spieler; als „per Texterkennung gelesen“ kennzeichnen. Fehlversuche still, nur Erfolg als Windows-Hinweis.
- Gehört zu keinem Spiel-Paket. Spiele nur über `cleanApp()`, höchstens `MAX_GAMES`.

## Chat-Übersetzer für CS2 (`chat-translate.mjs`, `chat-models.mjs`)

- Sprachabdeckung: alle stabilen Firefox-Release-Sprachen anbieten, experimentelle einseitige
  Nightly-Modelle nicht als regulär unterstützt ausgeben. Chinesisch behält `zh` für vereinfacht;
  traditionell verwendet `zh-Hant`, Modellschlüssel `zh-Hant_en`/`en_zh-Hant` (Windows-tauglich).
  Vollständige Sprachkennung an die Engine weitergeben; Cache-Schlüssel nicht nach zwei Zeichen
  zerlegen, wenn `_` die Richtung trennt. Kana haben Vorrang, gemeinsame Han-Zeichen bleiben
  mehrdeutig. Neue Modelle in beiden Richtungen mit echter Engine prüfen; Auswahl und Grenzen
  in `docs/chat-languages.md` pflegen. Nicht jede Option als neu oder vollständig qualitätsgeprüft bezeichnen.

- Kurze rumänische Chat-Grüße (Nutzermeldung 05.12.2026) als vollständige Wendung
  erkennen, nicht über einzelne mehrdeutige Wörter wie „te“ oder „pup“. „salutare“
  allein gilt im Chat als Gruß; italienische Sätze mit diesem Wort behalten die
  normale Erkennung. Satzzeichen/Smileys erlauben, keine Links/Handles übernehmen.
  Fehlendes „ă“ nur in „va pup“ ergänzen, nicht das Zukunfts-„va“ in „va fi“ ändern;
  Zitate, Verneinung und Originaltext erhalten. Echte ro→en→de-Engine und Gegenbeispiele prüfen.

- Nutzerwunsch 27.11.2026: ganze Chatnachrichten im Satzkontext übersetzen, auch mit gedehnten Vokalen.
  `normalizeChatText()` nur für Erkennung/Modelleingabe nutzen; Original und Absender erhalten.
  Bekannte Schreibweisen bevorzugen, echte Doppelbuchstaben und mehrdeutige Kandidaten erhalten;
  unbekannte Konsonantenfolgen nicht pauschal kürzen. Links und Handles nicht normalisieren.
  Satzvorbereitung nur mit engen, geprüften Wendungen derselben Quellsprache; keine Wort-für-Wort-
  Übersetzung, kein Verlust von Verneinungen, keine erfundenen Spielinformationen. Ganze Nachricht in
  einem Modellaufruf lassen, auch bei mehreren Sätzen. Gibt das Modell nur die vorbereitete Eingabe
  zurück, ist das weiter `unknown`. Bei Erweiterungen echte Engine mit vollständigen Beispielsätzen
  und Gegenbeispielen prüfen; Grenzen dokumentieren, nicht universelle Qualität versprechen.

- Nutzerwunsch vom 22.11.2026: CS2-Chat in die eigene Sprache übersetzen, Antworten in TecMon
  schreiben und in die Sprache der anderen übersetzen, Übersetzungen als Overlay über den CS2-Chat legen.
- **Nur `console.log` lesen.** CS2 schreibt sie mit der Startoption `-condebug`
  (`game/csgo/console.log`). Der Companion liest ab dem Einschalten nur neue Zeilen (`createTail()`),
  nie den Spielprozess. Kein Hook, kein Speicherzugriff, keine Eingaben, keine simulierten Tasten.
  CS2 kennt `-condebug`/`-con_logfile` nur als Startoption, nicht als Konsolenbefehl oder cfg-Wert
  (im Spiel geprüft 22.11.2026). Steam-Startoptionen nie selbst ändern (`localconfig.vdf` bleibt
  unberührt); nur erklären oder CS2 über den festen Link `CHAT_LAUNCH_URL` (`steam://run/730//+cl_input_enable_raw_keyboard true -condebug/` (URL-kodiert, Standard `CHAT_LAUNCH_OPTIONS`; eigene Startoptionen nur durch `cleanLaunchOptions()`: `-name`, `+name`, einfache Werte, `-condebug` immer dabei))
  einmalig starten, Steam fragt dabei selbst nach.
- Standardmäßig an (seit 23.11.2026), Teil des CS2-Pakets, beim Entfernen des Pakets Einstellungen und die eigenen
  cfgs (`CHAT_FILES`) löschen. Während einer Demo-Aufnahme nichts annehmen (`busy`).
- **Übersetzung nur lokal:** Bergamot (MPL-2.0, WebAssembly im Node-Worker). Engine nur aus dem
  npm-Paket mit fester Integrität (`ENGINE`; danach nur die eine Windows-Pfad-Zeile aus `ENGINE_PATCH`, bei Abweichung abbrechen, Marker `tecmon-patch-N` erhöhen, wenn sich der Patch ändert), Modelle nur aus `CHAT_MODELS` mit fester SHA-256 und
  Größe; die Modellliste aus dem Netz nie benutzen. Quellen nur `bergamot.s3.amazonaws.com/models/` und für Sprachen,
  die es dort nicht gibt (seit 0.46.4 Türkisch, Polnisch, seit 0.47.0 alle übrigen Richtungen des Firefox-Kanals Release,
  je Richtung die höchste Version, Chinesisch = zh-Hans unter `zh`), die Firefox-Release-Modelle unter
  `firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-models/`; Modelle nur bei Bedarf laden und im Cache
  behalten, höchstens `MODEL_MAX_BYTES` je Datei; neue Modelle vorher mit der
  Engine testen (Übersetzung eines Beispielsatzes) und Hash/Größe fest eintragen. Chattexte verlassen den PC nie, werden nicht auf
  die Platte geschrieben und nur im Arbeitsspeicher gehalten (`MAX_MESSAGES`). Kein Cloud-Dienst
  ohne eigenen Nutzerentscheid; wenn, dann nur mit eigenem Schlüssel des Nutzers und abschaltbar.
- Sprache wird geraten (`detectLanguage()`), kurze Rufe wie „gg“ bleiben unübersetzt. Reine Großbuchstaben-Rufe
  werden vor dem Übersetzen klein geschrieben (`sourceText()`); dort auch Satzanfänge groß (klein beginnende Fragen ergeben sonst doppelte Ausgaben), Abkürzungen nur aus der festen Liste `SLANG` ausschreiben und bei Nicht-Türkisch „ı“ als „i“ lesen (türkische Tastatur). Englische Wörter mit „ı“ („aımbot“) zählen in `detectLanguage()` für Englisch, nicht für Türkisch. Neue Vorbereitungen mit der echten Engine auf dem PC prüfen. Smileys am Anfang/Ende hängt `keepEmotes()` wieder an; gibt das Modell den Text unverändert zurück (`sameText()`, etwa Dialekt), gilt die Zeile als „unknown“ und nicht als übersetzt. Neue Modelle nie in den laufenden Worker nachladen (`models.clear()` hielt alte Instanzen fest, „Failed to allocate memory“): `translate()` beendet dann den Worker (`resetEngine()`) und startet ihn neu, höchstens `MAX_LOADED_MODELS` Modelle bleiben geladen (zuletzt benutzte zuerst), jede Übersetzung hat `TRANSLATE_TIMEOUT_MS`, nach Fehler oder Zeitüberschreitung Worker neu starten. Einen alten Worker erst beenden, wenn er fertig geladen ist (`retire()`, höchstens `RETIRE_WAIT_STEPS` × 100 ms), und Fehler dabei nie weiterreichen: `delete()` während des Ladens beendete auf dem Nutzer-PC (13.12.2026) den ganzen Dienst. Den Ort im Team-Chat trennt CS2 mit „﹫“ (U+FE6B) ab, nicht mit „@“; `parseChatLine()` akzeptiert beides und „＠“. Neue Zeilenformate nur mit echten console.log-Zeilen im Test belegen. console.log immer mit einem `StringDecoder` lesen (mehrbytige Zeichen an Lesegrenzen); Kyrillisch gewinnt auch gegen eine angehängte lateinische Umschrift. Andere Schriften erkennt `detectLanguage()` über `SCRIPTS`/`scriptLanguage()`, lateinische Sprachen über `WORDS` und `LETTERS`; neue Sprachen brauchen einen Eintrag in `LANGUAGES`, ein Modell in `CHAT_MODELS` und einen Erkennungstest. Typische CS2-Rufe („gg“, „ez“, „nt“) dürfen keiner Sprache zugeordnet werden. Nach einem Neustart holt der Companion nur Chatzeilen
  der letzten `BACKLOG_MS` aus den letzten `BACKLOG_BYTES` der console.log nach (Zeitstempel `lineTime()`), nichts Älteres. Fehlende
  Sprachen als „noch nicht übersetzbar“ zeigen, nie eine erfundene Übersetzung.
- **Antworten:** nur über eigene cfgs (`tecmon_chat_all.cfg`/`tecmon_chat_team.cfg` mit genau einer
  Zeile `say`/`say_team`, `tecmon_chat_keys.cfg` mit den Binds aus `CHAT_HOTKEYS`) plus Zwischenablage
  in der Oberfläche. Das ist die einzige Stelle, an der freier Text in eine cfg kommt: immer durch
  `cleanSay()` (keine Anführungszeichen, `;`, `\`, `//`, Steuerzeichen, höchstens `SAY_MAX` Zeichen).
  Der Test in `test/chat-translate.test.mjs` prüft das und darf nicht gelockert werden.
- **Chat in der Sprechblase** (Nutzerwunsch 22.11.2026, `bubble` in `chat-translate.json`, seit 23.11.2026 standardmäßig an, bei Altdateien nur, wenn Overlay und Fenster aus sind): `bubbleLines()`
  gibt nur fertig übersetzte, frische Zeilen; `/api/state` liefert sie als `chatBubble`. `ShowChatBubble()` in `TecMon.cs` nutzt eine
  eigene `TipBubble` (`chatTip`), zeigt jede Zeile einmal und nimmt nie den Fokus. Sie hängt nicht am `quiet` der Rundentipps und
  zählt nicht zum `BRIEFING_LIMIT`; Tipp-Logik nicht über diese Blase umgehen.
- **Chat-Fenster** (Nutzerwunsch 22.11.2026, `window` in `chat-translate.json`, nur mit bestätigtem Overlay-Hinweis; seit
  17.12.2026 nicht mehr an den Overlay-Schalter gebunden, `cs2ChatShown()`, Nutzermeldung: Fenster blieb bei Overlay aus leer): `ChatOverlay.Free` fängt in seiner Fläche die Maus, lässt sich jederzeit ziehen, wird nie aktiviert und steht nur,
  solange ein Prozess `cs2` läuft (Prozessliste höchstens alle 2 s, kein Zugriff auf den Prozess). Position wie beim Overlay in `chatPos`.
  Chatzeilen wie im CS2-Chat (Nutzerwunsch 09.12.2026): Kennung vorn (`ChatTag()`: „[ALLE]“, „[TEAM]“, „[ZUSCHAUER]“),
  dann der Name; Overlay und Fenster zeichnen alle Nachrichten in einem Block direkt untereinander ohne Leerraum und den
  Namen in der Teamfarbe (`TeamInk()`, CT blau, T gelb), die Sprechblase schreibt „(CT)“/„(T)“ hinter den Namen.
  console.log nennt bei „[ALL]“ kein Team: nur die eigene Seite (`observeSide()`, offizielle GSI des eigenen Spielers,
  sonst Kennung des letzten Team-Chats) und Namen aus dem Team-Chat (Mitspieler, neue Map = vergessen) bekommen ein
  Team. Andere Namen bleiben ohne Team, nie raten und keine Gegnerdaten aus GSI.
- **Aussehen** (Nutzerwunsch 22.11.2026, `look` in `chat-translate.json`, `cleanLook()`): Breite, Zeilen, Schriftgröße,
  Hintergrund und Anzeigedauer nur als begrenzte Ganzzahlen (`LOOK_RANGES`); nie Ausdrücke oder Pfade aus der Oberfläche.
  Nutzerwunsch 13.12.2026: Schriftart `face` nur als schlichter Name (`FONT_FACE`, höchstens 48 Zeichen, keine Pfade oder
  Anführungszeichen); die Liste meldet die Figur aus `InstalledFontCollection` über `/api/desktop/runtime`, die Figur nutzt
  die Schrift nur, wenn sie installiert ist. Zeilen mit Zeichen ab U+0370 (Griechisch, Kyrillisch, Arabisch, CJK usw.,
  `NeedsDefaultFont()`) zeichnet sie immer in der Standardschrift. Hintergrund-Muster `texture` nur aus `CHAT_TEXTURES`
  (= `ChatOverlay.Textures`, nur anhängen), per Code gezeichnet aus Füllung/Akzent, keine Bilddateien; Web-Vorschau
  (`data-texture`) zeigt dasselbe Muster. Die Gestaltung steht auch in der Karte „Chat-Übersetzer für alle Spiele“
  (`POST /api/screen-chat/settings` mit `look`, ohne CS2-Paket) und ist dort immer sichtbar. Kopfzeile des Overlays
  „TecMon - Spielname - Sprache“ (CS2: „Counter-Strike 2“), Hinweise ersetzen nur den letzten Teil. Zeilen und Anzeigedauer der aktiven Gestaltung begrenzen `overlayLines()`.
  Seit Nutzerwunsch 04.12.2026 sind Overlay (`look`, `chatPos`) und Chat-Fenster (`windowLook`, `chatWindowPos`) getrennt:
  eigene Gestaltung und Position, alte Dateien übernehmen einmal `look`. Farben frei, aber nur als sechsstellige Hexwerte
  (`text`, `name`, `accent`, `fill`; leeres `text` = Schnellfarbe aus `CHAT_COLORS`), Form nur aus `CHAT_SHAPES`
  (= `ChatOverlay.Shapes`, nur anhängen), `frame`/`shadow` nur boolesch. Die Figur bekommt nur `nativeLook()`.
  Warnungen der Kopfzeile bleiben gold. Web-Vorschau (`data-shape`) und nativer Renderer zeigen dieselbe Form;
  `AppearanceSelfTest` rendert jede Form und prüft Farben und Rahmen.
- **Chat-Overlay** (`ChatOverlay` in `TecMon.cs`): gleiche Regeln wie das Fadenkreuz-Overlay
  (durchklickbar, nie aktiviert, nur im Vollbild-Fenstermodus mit CS2 vorn), eigener Hinweis
  `CHAT_OVERLAY_NOTICE` mit Version `CHAT_OVERLAY_NOTICE_VERSION`. Zeilen kommen aus `/api/state`
  (`chat.lines`, nur frische Zeilen). Gameplay und HUD außer dem Chat nicht verdecken.
  Nutzerwunsch 22.11.2026: durchsichtig (nur ein Hauch Hintergrund, Schrift mit Schatten), Standard ganz unten
  mittig am CS2-Bildschirm. Verschieben nur auf ausdrücklichen Wunsch (Figurmenü oder `POST /api/chat/overlay-move`):
  dann fängt das Fenster kurz die Maus, nie den Fokus, Rechtsklick/Doppelklick beendet. Die Position (`chatPos`,
  auch zweiter Bildschirm) liegt in `desktop.json`; liegt sie auf keinem angeschlossenen Bildschirm, gilt der Standard. Ragt sie nur über einen Rand (bis `EdgeSlack`
  = 200 px), schiebt `Snap()` sie hinein, beim Laden, Ziehen und Loslassen (Nutzer-PC 13.12.2026: sprang sonst in die Mitte).

## Oberfläche (Figurmenü, Fenster, Companion-Seite)

- TecMon-Stil (wie `docs/tecmon-style.md` der Webseite und `docs/companion-style.md` hier):
  abgeschnittene Ecken statt Rundungen (`clip-path`, `border-radius: 0`, `--cut`/`--edge`/`--fill`),
  eckige Eingabefelder, Lila für Rahmen und Kanten, Gold für die aktive Wahl, Fokus und die
  zwei Hauptecken großer Karten; schlichter dunkler Hintergrund ohne Sternenhimmel (Nutzerwunsch 14.12.2026); Statuspunkte als Raute, Reiter als Parallelogramm.
  Neue Stilregeln dort und in `docs/companion-style.md` eintragen; das README verlinkt diese Kurzfassung.
- Gleiche UI-Regeln wie auf tecmon.online: TecMon-Farben (Schwarz, Lila, Gold),
  Buttons mit Hover nur bei Maus und sichtbarem Nachgeben beim Drücken
  (`scale(0.96)`, nie unter 0.95), breite Karten ändern nur die Farbe.
  Übergänge nur mit benannten Eigenschaften und den `--tm-dur-*`-Zeiten, nie
  `transition: all`. Esc schließt Rückfragen; Trefferflächen mindestens 40 px.
- TecMon-Stil (verbindlich, Details in `docs/tecmon-style.md` im Repo `tecmon`): Die
  Companion-Seite im Browser (`http://127.0.0.1:31977`) und das Linksklick-Fenster teilen
  dasselbe Aussehen über `body.holo` in `public/style.css`: abgeschnittene Ecken
  (`--cut`/`--edge`/`--fill`, kein `border-radius`), lila Rahmen, Gold für aktive Wahl,
  Fokus und die zwei Hauptecken großer Karten, aktive Reiter als goldenes Parallelogramm,
  Statuspunkte als Raute, dunkler Hintergrund ohne Sternenhimmel (seit 14.12.2026, Nutzerwunsch: „so wenig, dann
  brauchen wir ihn auch nicht“; nicht wieder einbauen). Kein Cyan-Holo-Look mehr; neue Elemente in diese
  Regeln einhängen statt eigene Farben festzulegen.
- Rechtsklick auf Figur und Tray-Symbol öffnet `QuickMenu` (`OpenQuick()`/`BuildQuick()` in
  `TecMon.cs`) mit den sechs Bereichen (siehe „Ein Menü überall“); „Alles öffnen“ öffnet das Fenster.
  Keine Windows-Standarddialoge für Fragen während des Spiels.
- Fortschritt beim Video: `/api/state` liefert `work` aus `workState()` (`work-status.mjs`),
  nur Status, Schritt und feste Texte, keine Pfade oder Protokollzeilen. `ShowWork()` in
  `TecMon.cs` zeigt ihn als stehende Sprechblase (`Present(..., sticky)`), „Fertig“ nur für
  einen selbst gesehenen Auftrag.
- Das Linksklick-Fenster (`?desktop=1`) und die Companion-Seite im Browser zeigen sechs Bereiche im Cockpit
  (`public/menu.js`, `desktopSections()` in `public/app.js`), immer nur eine Seite
  und deren bewusst geöffnete Unterkarten. Neue Karten dort einem Bereich zuordnen.

## Nach Spiel-Updates (CS2, Dota 2, Deadlock)

Nach jedem Update eines unterstützten Spiels die Checkliste in
`docs/game-updates.md` im Repo `tecmon` abarbeiten. Für den Companion heißt das
vor allem: neue GSI-Felder (GameTracking-Repos von SteamTracking, Patchnotes) prüfen,
neue Karten in `MAP_TIPS`, `ALTERNATIVES`, `map-spots.mjs` und `MAP_LABELS`
(`video-branding.mjs`) ergänzen, neue Waffen in `SKIN_WEAPONS`/Spray-Mustern und neue
Agenten in `AGENTS` (`agent-swap.mjs`) nachziehen. Was geprüft und bewusst nicht
eingebaut wurde, steht im Update-Protokoll dort.

## Claude-Agenten und Skills (Nutzerentscheid 18.12.2026)

- `.claude/agents/` und `.claude/skills/` enthalten für den Companion umgeschriebene Rollen aus Claude-Code-Game-Studios
  (MIT, Lizenz unter `.claude/licenses/`): Leistung, QA, Sprachen, Sicherheit sowie `perf-profile`, `playtest-report`,
  `localize`, `security-audit`, `soak-test`. Aus ECC (MIT, Nutzerwunsch 26.12.2026) dazu `code-reviewer`,
  `silent-failure-hunter` und `e2e-test`, ohne ECC-Hooks, -Regeln oder -Installer. Seit 01.01.2027 dazu `video-effekte` für alle Arbeiten an Effekten,
  Themen, Intro und Outro der CS2-Videos. Diese Regeln gehen vor. Keine Hooks, `settings.json` oder Studio-Abläufe
  ohne eigenen Nutzerentscheid. Neue Agenten/Skills nur auf Deutsch mit echten Pfaden, Fremdquellen samt Lizenz nennen,
  Übersicht in [Claude-Agenten](docs/claude-agenten.md) pflegen. Nicht in Installer oder Update packen.

## Prüfen und veröffentlichen

- Nutzerentscheid 06.12.2026: höchstens drei veröffentlichte Releases auf GitHub behalten, Entwürfe/Tags/Git-Historie
  nicht automatisch löschen. Bereinigung nur über `scripts/prune-releases.mjs`: nach vollständig veröffentlichtem
  umgestellten Release, vollständiger Paginierung und erfolgreicher Prüfung aller Repository-Ersatzdateien.
  Modell/Branding/Animationen nie an löschbare Release-Assets binden: feste Repository-Commits plus Größe/Hash.
  Neue Bytes brauchen neue Quellrevision; vorhandene Quellen für ältere Clients im Git-Verlauf erhalten.
- Veröffentlichung/Bereinigung teilen `companion-release-mutation` auf Job-Ebene; keine gleiche äußere Sperre für
  aufrufenden und wiederverwendbaren Workflow (würde den Aufruf blockieren). Latest samt Pflichtdateien vor jeder
  Löschung frisch prüfen. Die neuen Offline-Installer-Prüfungen erst für 0.69.1+, historische Neu-Builds weiter möglich.
- Jeder Installer enthält Modell, Branding-v3 und Motion-v4 vollständig; der kleine Updater enthält diese Pakete
  nicht und erhält vorhandene Dateien. Vor Netzwerkabrufen lokale Installer-Pakete prüfen. Die bestehende
  Setup-Frage bietet Videowerkzeuge jetzt herunterladen oder nur Stats/Tipps; HLAE/FFmpeg bleiben zustimmungsabhängig.
  Isolierten Installer mit gesperrtem Netzwerk für diese drei TecMon-Pakete prüfen; keine echten Installationen verändern.

- **Changelog nur in `CHANGELOG.md`, README bleibt sauber (Nutzerentscheid 04.12.2026, ersetzt die README-Regeln vom
  18.11. und 30.11.2026):** Alle Änderungen eines Arbeitstags, Versionsabschnitte, „Neu in X.Y.Z“, Stand-Zeilen
  (gemergt/offener PR/lokal, Commit, CI) und Capability-Historie stehen ausschließlich in `CHANGELOG.md`, neueste zuerst,
  bei gemeinsamen Änderungen in den CHANGELOGs beider Repositories. Datum und relevante Grenzen nennen; gemergten Stand,
  offene PRs und lokale Arbeit unterscheiden. Ein Merge ist kein Nachweis des Produktions-Deployments.
  `README.md` und die Anleitung `tools/cs2-companion/README.md` beschreiben nur den aktuellen Funktionsumfang (Features,
  Möglichkeiten, Grenzen, Capability-Tabelle) ohne Versionsgeschichte; oben steht nur die aktuelle Versionsnummer mit
  Verweis auf `CHANGELOG.md`. Neue oder geänderte Funktionen dort einarbeiten, nicht als Versionsabschnitt anhängen.
- Neue dauerhaft geltende Regeln in diese vorhandene `AGENTS.md` aufnehmen und mit den README-Änderungen committen und auf GitHub hochladen. Nicht nur im Chat oder in einer zweiten Agentendatei festhalten.
- Für Website-Demo-Downloads gilt: Datei-Bytes ausschließlich lokal über Browser-Erweiterung oder Companion übertragen, nie über TecMon/Vercel. Der eigene angemeldete Steam-Browser-Verlauf soll als Alternative zum Bot dienen, ohne Export von Passwörtern oder Cookies und mit SteamID-Prüfung. Keine Match-Zuordnung anhand bloßer Datums- oder Dateinamenähnlichkeit erfinden.
- Nutzerentscheid für vorübergehende Bot-Fehler: sichtbarer 10-Sekunden-Countdown, begrenzte Wiederholungen und Abbruch statt globaler Warteschlange; dauerhafte Zugangsdatenfehler nicht automatisch wiederholen. Hinweis „Wartezeit umgehen? Nutze das Browser-Add-on.“ nicht als Garantie gegen Valve-Ausfälle darstellen.
- Website-Stand mit Add-on 0.2.0: höchstens drei Bot-Versuche und 55 Sekunden je Anfrage. Beim eigenen Steam-Verlauf nur feste `/my/gcpd/730/`-Spielmodus-Adressen verwenden und ausschließlich selbst angelegte Hilfstabs aufräumen. Fehlende Anmeldung sichtbar behandeln; abgelaufene Demos nicht als wiederherstellbar darstellen.

- Vor jedem Push `npm test` und `node scripts/version.mjs check` im Repo-Stamm.
- Tests hinterlassen keine Temp-Ordner (Nutzer-PC 13.12.2026: 5.753 Ordner, 2,9 GB): `npm test` lädt
  `test/cleanup-tmp.mjs`, das jeden `mkdtemp`-Ordner beim Prozessende löscht. Tests nicht am Skript vorbei starten.
- Nutzerentscheid 09.12.2026: Jeder Merge mit geänderter Companion-Funktion erhöht die Version (Patch-Stelle, sonst nach
  Umfang), damit das Update ausrollt und der Nutzer es testen kann. Reine Doku-Merges brauchen keine neue Version.
- Version nur gemeinsam erhöhen: `node scripts/version.mjs set X.Y.Z`. Jeder
  Merge auf `main` mit neuer Version veröffentlicht automatisch ein Release
  (siehe [BUILDING.md](BUILDING.md)); installierte Companions bekommen es als
  Update. Darum nur mit Freigabe mergen.
- Neue Versionen in `CHANGELOG.md` beschreiben (siehe oben), nicht im README.
- Nach jedem Merge die betroffenen README- und CHANGELOG-Dateien beider Repositories (`tecmon-companion` und `tecmon`)
  auf den neuen Stand bringen: README mit Versionsnummer, Funktionsbeschreibung und Capability-Tabelle, CHANGELOG mit
  Stand (gemergt, Commit) und Änderungen. Neue Regeln schriftlich im Repo festhalten (AGENTS.md), nicht nur im Chat.
- Automatische Updates (`autoUpdateTick()` in `server.mjs`) nutzen dieselbe
  Prüfung wie der Knopf (`checkUpdate()`/`downloadUpdate()`), laufen nie bei
  aktivem Download oder aktiver Aufnahme und sind über `/api/update/auto`
  abschaltbar.
- Updater-Regeln seit 0.65.1 (Nutzermeldung 04.12.2026 „Updater hängt manchmal“): `downloadUpdate()` bricht nur bei
  stehendem Download ab (Leerlauf-Timeout, begrenzte Gesamtzeit), nie mit fester kurzer Gesamtzeit. Während des
  Update-Downloads meldet `/api/state` `updates.appBusy`; die Figur behandelt das als Wartung (Menü bleibt offen, Text
  „Update wird geladen …“), nicht als Aufnahme. Automatische Updates auch ohne Hersteller-Updater nie bei laufendem CS2.
  `ApplyUpdate()` wartet vor dem ersten Schreiben auf Dienst und Figur (Figur nach Frist schließen, dann beenden) und
  stellt nach einem Teilfehler die Originale wieder her und startet dann die bisherige Installation neu; nur Figuren mit
  lesbarem, passendem Pfad schließen. CS2-Prüfung: Abfragefehler = läuft; nach dem Download vor der Übergabe erneut prüfen. Ein Update darf den Nutzer nie ohne Companion zurücklassen.
- Update-Anzeige (Nutzermeldung 05.12.2026 „Download bleibt stehen“): Programmprüfung nie als Download bezeichnen.
  `updates.progress` trennt checking/waiting/download/verify/install/error mit Bytes und fester Meldung;
  Browser und natives Menü zeigen denselben Zustand. Bei laufendem CS2 auch manuell und ohne Video-Tools
  vor dem Download warten, nach dem Download erneut prüfen. CS2 zuerst prüfen statt nach drei Video-Prozessen.
  Ein Fehler muss die Aktiv-Sperre freigeben; tatsächlichen Stream-Stillstand, Fortschritt während offener
  Installationsanfrage und native Anzeige testen. Keine Installation oder Spielbeendigung im Prüflauf.
- Browser öffnen nur über `openUrl()` (`server.mjs`): ShellExecute über `url.dll,FileProtocolHandler` mit sichtbarem
  Fenster, Explorer nur als Rückfall, Startfehler protokollieren. Nie `explorer.exe <url>` mit `windowsHide: true`
  (Windows reicht SW_HIDE an den Browser weiter; „Auswertung öffnet den Browser nicht“, 04.12.2026). „Jetzt auswerten“
  öffnet die Seite auch ohne bekannte offene Matches.

## Eigene TecMon-Engine (`internal-recorder.mjs`, `valve-download.mjs`)

- Demo-Entpacker in Rust (Nutzerentscheid 30.12.2026, ab 0.85.1): `.bz2` nur über `createBunzip2()` (`bunzip2-rust.mjs`) entpacken.
  Quelltext `native/bunzip2/bunzip2.rs`, `bunzip2-wasm.mjs` nur über `node scripts/build-bunzip2-rust.mjs` bauen, nie von Hand ändern.
  Quelltext und WebAssembly sind Byte für Byte gleich mit `scripts/bunzip2.rs` und `lib/demoReplay/bunzip2.wasm` in `tecmon`, beide nur
  gemeinsam ändern. `bunzip2.mjs` bleibt als Ersatz; beide müssen auch bei kaputten Dateien dasselbe Ergebnis liefern
  (`test/bunzip2.test.mjs` nicht lockern). Änderungen vorher und nachher an echten Demos messen.
- Vorlauf nach jedem Demo-Sprung mindestens `SETTLE` (3 s, Nutzermeldung 29.12.2026 „Ragdolls springen wieder hoch“): CS2 baut
  Gefallene nach einem Sprung neu auf und lässt sie noch einmal umfallen. Nicht verkürzen, auch nicht zum Beschleunigen,
  außer eine echte Aufnahme zeigt, dass am Szenenanfang alle Toten liegen.
- Port 29000 (Nutzermeldung 01.01.2027 „VConComm failed to listen on port 29000“, ab 0.91.1): CS2 braucht ihn bei jedem Start, die Nummer
  steht fest in CS2. `playInCs2()` prüft ihn vor jedem Start mit `portBlock()`, wartet höchstens zehn Sekunden und startet CS2 sonst nicht.
  „Von Windows gesperrt“ (kein Programm lauscht) und „von einem Programm belegt“ getrennt melden. Nur lesen und nur auf 127.0.0.1 prüfen
  (sonst fragt die Firewall), nie Programme beenden oder Windows-Ports selbst ändern. Scheitert die Prüfung, läuft die Aufnahme normal weiter.
- Download und Aufnahme laufen nur über die eigene Engine, ohne
  CS-Demo-Manager-Programm und ohne PostgreSQL (seit 0.40 kein Rückfall mehr,
  kein Passwort im Setup). Keinen CSDM- oder Datenbank-Weg wieder einbauen.
  Aufträge ohne `slot` je Szene lehnt `internalProblem()` mit `SLOTS_MISSING`
  ab (Bitte um neue Auswertung auf der Webseite).
- Alte Installationen behalten `tools\csdm`, `tools\postgresql` und ihren
  Datenbank-Cluster; der Companion startet sie nicht und löscht sie nicht
  ungefragt. `PrepareUpdate()` in `TecMon.cs` beendet einen noch laufenden
  alten Cluster vor dem Update weiter, falls `installation.json` ihn nennt.
- HLAE (`dependency-manifest.json`, `download-tools.mjs`): Nach CS2-Updates neue
  advancedfx-Releases prüfen (AfxHookSource2 „Adjusted to CS2 update“) und Version, URL und
  SHA-256 im Manifest nachziehen. `updateHlae()` bringt bestehende Installationen vor dem
  CS2-Start mit HLAE auf diese Version (nur älter/unbekannt ersetzen, Rückfall auf die alte
  bei Fehlern); kein Download aus anderen Quellen als dem Manifest.
- Seit 0.50.2 (Nutzerentscheid 25.11.2026) prüft `external-updates.mjs` HLAE und FFmpeg
  zusätzlich direkt in stabilen Hersteller-Releases (`advancedfx/advancedfx`, `GyanD/codexffmpeg`).
  Nur exakter Asset-Name/URL, begrenzte Größe und SHA-256 aus GitHubs Asset-Digest;
  keine Nightlies, keine fremden Repositories und kein Betrieb ohne Prüfsumme. Das
  mitgelieferte Manifest bleibt geprüfte Mindestversion und Rückfall bei API-Problemen.
  Vor jedem Austausch auf laufendes CS2/HLAE/FFmpeg, Clip-Puffer, Downloads und Verarbeitung
  prüfen; Prozessabfragefehler verschieben das Update. Keine Prozesse dafür beenden.
  Vollständigen Paketordner prüfen und atomar tauschen, bei Fehlern wiederherstellen;
  Sicherung eines unterbrochenen Wechsels beim nächsten inaktiven Lauf zurückholen.
  Updates bleiben unter „Updates & Info“ sichtbar/abschaltbar, Fehler werden wiederholt.
  Eng gekoppelte Runtime-/Plugin-/Modellversionen weiter über Companion-Releases verwalten.
- Fremde Binärdateien nur mit fester Prüfsumme: CS2-Plugin über
  `PLUGIN_SHA256` (`recording-engine.mjs`), boiler-writter über die
  npm-Integrität in `BOILER`. Bei Abweichung abbrechen, nie ungeprüft starten.
- Die `cs2.exe` nur nach `checkCs2Exe()` (`cs2-verify.mjs`) benutzen oder starten:
  Links aufgelöst, kein Hardlink, CS2-Ordner einer Steam-Bibliothek mit
  `appmanifest_730.acf`, gültige Authenticode-Signatur von Valve. Keine feste
  Prüfsumme der cs2.exe (bricht bei jedem Update). Neue Stellen, die CS2 starten,
  prüfen direkt davor erneut; nicht lockern.
- Musik-Kits in Aufnahmen stumm (Nutzerwunsch 26.12.2026, „führt zu Copyright-Strikes“): `buildActions()` setzt
  `MUTE_MUSIC` (`internal-recorder.mjs`: Musik, MVP, Rundenstart/-ende, Bombe, Zehn Sekunden, Deathcam, Menü, je Modus)
  auf 0; `volume` und `snd_gamevolume` bleiben. Gilt nur im eigenen Konfigurationsordner (`USRLOCALCSGO`), nie die
  cfg des Spielers ändern. Neue Musik-Regler nur anhängen. Der Clip-Puffer nimmt den Live-Ton auf und bleibt davon unberührt.
- CS2 nie beenden: Läuft CS2 schon, bricht die Aufnahme ab. In `gameinfo.gi`
  nur die eigene Zeile ergänzen und wieder entfernen.
- Befehle in der Aktionsdatei entstehen nur aus geprüften Zahlen und
  bereinigten Namen des Auftrags, nie aus freiem Text der Webseite.
- Das HLAE-Kameraskript (`camera-script.mjs`) bekommt nur den Zahlenplan aus
  `scriptPlan()`; `scriptSource()` prüft ihn. Es läuft nur bei der
  Offline-Demo-Wiedergabe, nie im Live-Match. „Kamera im Spiel setzen“ ändert
  nur den eigenen CS2-Konfigurationsordner (`hlae-config`) und liest
  `console.log`, ohne sie zu löschen. Capabilities: `camera-script-v1`
  (Schnitte `path`/`follow`), `camera-session-v1` (`POST /bridge/camera`), `camera-angle-v1` (optionaler
  Startwinkel `angle` bei `follow`, ohne Angabe 0).

- Hersteller-Updater respektiert die Stats-only-Einrichtung: `manageMissing: false` im Server; fehlende Videotools nur nach bewusster Nachinstallation. Die Nachinstallation reserviert `active`/`externalBusy`, damit Aufnahmen und Tool-Updates nicht parallel starten.

## Spielvorlagen im Fadenkreuz-Studio (28.11.2026)

- Einstieg immer „Spiele“ → Spielauswahl → höchstens fünf passende visuelle Vorlagen.
  Alle Plattformspiele plus Companion-Spiele aufführen; ohne geeignete Vorlage ehrlich
  erklären statt native Zielmarken zu erfinden. Alle bisherigen Regler unter „Selbst
  anpassen“, PNG/Pixel unter „Eigenes Design“ erhalten. Inventar und Mockup synchron halten.
- `game-crosshairs.mjs` enthält eigene statische RGBA-Nachbildungen, keine Original-Assets,
  Pro-Settings oder dynamischen Spielinformationen. Nur beim Vorlagenklick den Entwurf
  ersetzen; reines Browsen darf das gespeicherte Design nicht verändern. Spielwahl ist
  kein Prozessfilter und schaltet das Overlay nie ein. Keine neuen Spiel-Pakete dadurch.
- Vorlagen über denselben geprüften lokalen RGBA-Profilpfad speichern. `gamePreset` ist
  nur eine bekannte Katalogkennung; nach Pixelbearbeitung löschen. Neue CS2-Codeformate
  nicht als unterstützt ausgeben, solange nur der ältere CSGO-Decoder implementiert ist.

## Spielinternes CS2-Fadenkreuz (28.11.2026)

- Spielinterne CS2-Regler unter Spiele → CS2 (`#cs2-fadenkreuz`), Vorschau und
  häufige Werte zuerst, Feinabstimmung/Import darunter eingeklappt. Universelles
  Windows-Overlay steht unter Anpassen › Fadenkreuz (seit 08.12.2026, vorher Overlays), mit Verweis zum CS2-Bereich;
  die CS2-Regler haben dort einen zweiten Zugang.
- CS2-Entwurf und `cs2-crosshair/crosshair.json` getrennt vom Overlay-Profil.
  Alte klassische Auswahl nur als Ausgangspunkt verwenden, native CFG-Änderungen
  dürfen Overlay-Aussehen, Einschaltzustand und Zustimmung nicht verändern.
- CFG-Import liest höchstens 64 KB und ausschließlich numerische Werte aus der
  festen Fadenkreuz-Allowlist. Keine Ausführung oder Weitergabe freier Befehle,
  keine exec-Auflösung, keine Binds/Sensitivity übernehmen. Ungültiges ablehnen,
  ignorierte/unsupported Befehle und Rundungen sichtbar melden. Import nur Entwurf.
- Rückstoß-Fadenkreuz in CS2 (Nutzerwunsch 07.12.2026): CS2-eigene Einstellung `cl_crosshair_recoil` („Folgt dem
  Rückstoß“, optional boolesch `recoil`). Nur schreiben, wenn bewusst gesetzt; Presets und Codes ohne Angabe lassen die
  vorhandene CS2-Einstellung unverändert. Zum Üben gibt es zusätzlich das Spraymuster im bewegten Fadenkreuz (siehe dort).
- Eigene CFG nur über bewussten CS2-Speicherknopf schreiben (CS2-Paket erforderlich),
  nie autoexec oder fremde Dateien ändern; Nutzer lädt exec selbst. Export und
  Dateiimport auch ohne installiertes Spiel möglich, keine neue Bridge-Capability.

- Menüköpfe „Für Fortgeschrittene“ nur anzeigen, wenn darunter für die aktuelle
  Spielauswahl eine sichtbare Expertenkarte bleibt; auf Paket-/Sichtbarkeitsänderungen
  reagieren. Jeder echte Aufklapper erhält einen erkennbaren Plus-/Minus-Punkt im
  eckigen TecMon-Stil und Tastaturfokus, ohne zusätzliche verschachtelte Buttons.

- Herstellerprüfung/Nachinstallation setzt weiter die gemeinsame Aktiv-Sperre,
  meldet aber `updates.toolsBusy` im lokalen State. Natives Menü während dieser
  Wartung offen lassen, nicht als Aufnahmebeginn behandeln. Wechsel Wartung →
  Aufnahme auch bei durchgehend aktivem Status erkennen; Status/Tray passend benennen.
  Mit echtem Popup im isolierten nativen Interaction-Selftest prüfen.

- Classic-Mund ab `face-classic-v2`: in Ruhe nur das obere Lächeln; beim Öffnen Mundwinkel verankern,
  vorhandene Unterlippe spaltenweise anpassen und Mundhöhle schließen. Kein zweiter schwebender Bogen,
  keine harte waagerechte Schnittkante. Augen und alte Paketbytes erhalten; `scripts/revise-classic-mouth.mjs`.
