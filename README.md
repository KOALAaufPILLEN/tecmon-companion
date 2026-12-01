# TecMon Companion

## Neu in 0.64.0 · Malstudio nach dem Modell-Nachladen, Skin-Farben, sechs neue Materialien (01.12.2026)

Stand: gemergt in `main` mit PR #160 (`aaa8eca`, 01.12.2026). Der Merge startet die Release-Pipeline für v0.64.0;
ein Merge ist kein Nachweis, dass das Release-Paket schon veröffentlicht oder installiert ist. Keine neue Bridge-Capability,
keine neuen Dateien im Update (Vorschaukugeln werden im Programm gezeichnet).

Website-Stand 01.12.2026: Website [#231](https://github.com/KOALAaufPILLEN/tecmon/pull/231) ist gemergt (`38a0892`):
Singapur-Bracket mit allen Stage-II-Ergebnissen der Runden 1–3. Keine Companion-Änderung, keine neue Capability.

- **Malstudio öffnet wieder zuverlässig, wenn das 3D-Modell fehlt:** Seit 0.62 lädt der Companion das Modell (ca. 10 MB)
  bei Bedarf nach; mit 0.63 hat es sich geändert, also lädt jede aktualisierte Installation es einmal neu. Die Figur
  wartete dabei nur 8 Sekunden auf den lokalen Dienst, das Studio meldete dann „Lokaler Dienst antwortet nicht“.
  Jetzt bis zu 200 Sekunden (der Dienst selbst bricht nach 180 Sekunden ab).
- **Kein stiller Abbruch mehr:** Lief der Download schon (High process), passierte beim Klick auf „Bemalen“ nichts.
  Figur und Studio warten jetzt auf denselben Ladevorgang; das Studio öffnet danach von selbst.
- **Sechs neue Materialien** (Nummern 8–13, nur angehängt): Holo (schillert je nach Blickwinkel), Neon (leuchtet in der
  eigenen Farbe, Kanten glühen), Gold, Satin, Lack (satte Farbe unter Klarlack) und Perlmutt. Für das ganze Modell und
  je Teil wählbar. Visier und Gesicht bleiben beim Modell-Material dunkel und lesbar. Reine Darstellung.
- **Materialien als Kacheln mit Vorschaukugel** statt Ausklappmenü, im Reiter „Modell-Effekte“ und unter „Hülle bemalen
  → Oberfläche“. Gewählte Kachel gold, Erklärung als Tooltip und darunter. „Modell-Effekte“ beginnt mit dem Material,
  dann „Fertige Looks“ (neu: Holo-Folie, Gold, Candy-Lack, Perlmutt; Neon nutzt das neue Material), dann Licht und
  Farbe; Rauheit, Metallanteil und Kantenlicht unter „Feinabstimmung“.
- **Skins sehen im Studio und auf dem Desktop gleich aus:** Die drei Lichter der 3D-Figur waren durch einen
  Initialisierungsfehler immer aus; die Figur bekam nur schwaches Umgebungslicht, Skins wirkten auf dem Desktop deutlich
  dunkler und grauer als im Malstudio. Jetzt beleuchten die Lichter die Farben (Glanz bleibt wie bisher), und die
  2D-Ansichten und die UV-Abwicklung zeigen dieselben Endfarben: Helligkeit, Kontrast, Sättigung und Leuchtstärke wirken
  dort mit. Nur Schatten und Glanz gibt es weiterhin allein im 3D-Bild.
- **Pinker Punkt rechts unten am Visier entfernt:** Ein winziges Teil des 3D-Modells unter dem Visier holte seine Farbe
  aus der Lampen-Textur. Solche Splitter übernehmen jetzt beim Laden die Farbe der Fläche darunter.
- **Grenzen:** Ältere Companions lehnen Design-Dateien oder Bemalungen mit den neuen Modell-Materialien ab (je Teil
  fallen sie auf „Original“ zurück). Glanz der neuen Materialien sieht man nur in 3D, nicht in den 2D-Malansichten.
  Das Original-Gold wirkt etwas heller als bisher, weil die Lichter jetzt ankommen.
- Geprüft: 292 Node-Tests, nativer Studio-Selbsttest unter Mono/Xvfb (jetzt auch: Lichter an, Splitter repariert,
  Helligkeit wirkt in 2D). Die 26 Galerie-Vorschaubilder sind neu, aus echten Windows-Renderbildern der CI (Schritt
  „Render skin gallery natively“) und von Hand auf Ohren, Hintergrund und Visier geprüft.

## Versionsverlauf

Alle früheren Versionen mit Datum, Funktionen und Grenzen: [CHANGELOG.md](CHANGELOG.md).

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

Stand 01.12.2026 · 0.64.0 (gemergt, PR #160 `aaa8eca`): Capability-Tabelle unverändert. Neue Materialien, Skin-Farben
(Lichter, 2D-Ansichten, pinker Visier-Punkt) und das reparierte Modell-Nachladen betreffen nur die lokale Figur.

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

## Demo-Downloads auf der Webseite

Website-PR [#131](https://github.com/KOALAaufPILLEN/tecmon/pull/131) macht direkte Valve-Links im Match-Verlauf und Einrichtungsassistenten sichtbar und kopierbar. Ein leerer Download-Tab gilt nicht als Nachweis, dass Valve keinen Link liefert. Demo-Bytes werden weiterhin nicht über TecMon/Vercel geleitet.

Eine zusätzliche Browser-Erweiterung für lokale Downloads ohne Companion wird im Website-Repository entwickelt (`tools/demo-browser-extension/`), mit Browser-Bildern, Paketen und Anleitung auf `/companion#browser-erweiterung`. Sie ist eine eigenständige Website-Änderung und hier nicht als bereits veröffentlichte Companion-Funktion ausgewiesen. Chromium- und Firefox-Testpakete sind getrennt; Firefox benötigt für dauerhafte Installation noch die Mozilla-Signatur, Safari einen Apple-Build. Aufnahmen in echter CS2-Grafik bleiben Aufgabe des Companion.

Steam-Fehler bei der serverseitigen Ermittlung eines neuen Valve-Links betreffen den eingerichteten Bot-Account, nicht zwangsläufig ein lokal laufendes CS2. Normale Sharecode-Abfragen brauchen weiterhin diesen Bot. Der direkte Steam-Verlauf in Add-on 0.2.0 bietet eine Alternative mit den auf Steam sichtbaren Demo-Links; dabei wird die im Browser angemeldete Steam-Sitzung verwendet, nicht der Nutzer als serverseitiger Bot angemeldet. Ein fehlender oder abgelaufener Valve-Link wird dadurch nicht wiederhergestellt.
