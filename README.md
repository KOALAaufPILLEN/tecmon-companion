# TecMon Companion

Lokales Windows-Programm zu [tecmon.online](https://tecmon.online): nimmt Highlight-Videos aus CS2-Demos auf, gibt
VAC-sichere Rundentipps über die offizielle Game State Integration, übersetzt den CS2-Chat offline und bringt die
TecMon-Figur auf den Desktop. Alles läuft auf deinem PC.

**Aktuelle Version: 0.69.0.** Was sich in welcher Version geändert hat, steht ausschließlich im
[Versionsverlauf (CHANGELOG.md)](CHANGELOG.md). Dieses README beschreibt nur, was der Companion kann.

## Was der Companion kann

### Highlight-Videos aus CS2-Demos

- **„In CS2 aufnehmen“ auf tecmon.online:** Du wählst im Demo-Manager Szenen und Spieler, der Companion erledigt den Rest: Demo per Sharecode über dein Steam laden (oder direkt aus dem Browser übernehmen), in CS2 aufnehmen, mit TecMon-Branding zu einer MP4 verarbeiten und an die Webseite zurückgeben. Fortschritt und Fehler siehst du auf der Webseite, die Figur sagt dir nebenbei, an welchem Schritt sie gerade ist.
- **Eigene TecMon-Engine:** Download und Aufnahme laufen komplett im Companion, ohne CS Demo Manager und ohne Datenbank.
- **Demos für die Webseite laden:** Öffnest du auf tecmon.online eine Demo aus deinem Match-Verlauf, lädt der Companion sie direkt bei Valve (`demo-fetch-v1`), statt dass sie über den TecMon-Server läuft. Er speichert dabei nichts; die Webseite entpackt und wertet selbst aus.
- **Kamera:** Egoansicht, feste Freikamera-Punkte, weiche Kamerafahrten über bis zu 8 Punkte, Verfolger-Kamera, Spieler-Intro von vorn und „Kamera im Spiel setzen“ (Punkte mit F8 direkt in CS2 merken).
- **Branding:** Animiertes TecMon-Intro in zwei Stilen (Neon-Raster oder Hologramm), Esport-Titelbild, Spielerwechsel im Teamvideo, animiertes HUD am Radar, Outro und weiche Übergänge.
- **Kill-Anzeige und Deathcam:** „1K · KILL“ bis „ACE · ALL 5 ENEMIES“ neben dem TecMon-Logo, mit Headshot-Hinweis; bei Deathcams oben „DEATHCAM: Name“ mit kurzem Intro von vorn.
- **36 Filter:** je Szene ein Filter nur aufs Gameplay, auf Wunsch ein eigener für Intro, Spielerwechsel und Outro.
- **Skin-Tausch für Videos (Zusatz-Addon):** andere Waffenskins, Messer und Handschuhe in einer umgeschriebenen Kopie der Demo; Original-Demo und Live-Spiel bleiben unberührt. Getauschte Waffen tragen das Namensschild „www.TecMon.Online“. Standardmäßig aus, Einschalten nur nach bestätigtem Hinweis.
- **Agenten-Tausch und Huhn-Modus:** je Spieler und Seite ein anderer Agent fürs ganze Video, mit passenden Handschuhen; als Experiment wird der Spieler zum Huhn. Beides schreibt der eigene TecMon-Demo-Rewriter.

Grenzen: höchstens 40 Szenen und 20 Minuten Spielzeit pro Auftrag. Steam und CS2 müssen installiert sein, und CS2 darf während der Aufnahme nicht schon laufen.

### Nach dem Match: Highlight-Video und Stats

- **Highlight-Video nach dem Match** (in CS2 standardmäßig an): Nach einem fertigen Premier-, Wettkampf- oder Wingman-Match fragt TecMon im Hauptmenü „Neues Highlight-Video erstellen?“, ohne CS2 den Fokus zu nehmen. Nach „Ja“ lädt der Companion die Demo, sobald CS2 zu ist; die TecMon-Seite wählt deine besten Szenen (höchstens 3 Minuten), nimmt sie auf und lädt das Video hoch.
- **Stats nach dem Spielen** (standardmäßig an): Beim Schließen von CS2 kennt der Companion deine letzten Matches. Sobald Steam die Liste geliefert hat, öffnet TecMon „Meine Stats“ auf tecmon.online, wo sie im Browser ausgewertet und hochgeladen werden; auf Wunsch fragt er vorher „Stats hochladen?“. „Jetzt auswerten“ im Menü öffnet dieselbe Seite jederzeit. Den Fortschritt (Phase, Matches, Prozent) zeigt die Figur in der Sprechblase und im Overlay-Feld, damit du nicht im Browser nachsehen musst.

Hochladen zu YouTube oder Discord macht nur die Webseite mit den Einstellungen in deinem Browser. Der Companion bekommt keine YouTube- oder Discord-Zugangsdaten und lädt selbst keine Stats hoch.

### Clip-Puffer für alle Spiele

Standardmäßig aus. Eingeschaltet nimmt TecMon den Bildschirm laufend auf und behält nur die letzten 10 bis 120 Sekunden. **Strg+Alt+T** speichert sie als Clip. Die Aufnahme nutzt wenn möglich die Grafikkarte (NVENC, AMF, Quick Sync). „Branding erstellen“ setzt Logo, Titel und Abspann; nur gebrandete Clips kann TecMon.online abholen und zu YouTube hochladen. Kein Hook, keine Injektion, kein Mitlesen der Tastatur.

### Spiele: CS2

Diese Funktionen gehören zum Spiel-Paket CS2 (standardmäßig installiert, entfernbar). In CS2 ist alles standardmäßig an, außer dem Fadenkreuz-Overlay. Was einen bestätigten Hinweis braucht (Chat-Overlay und Chat-Fenster, Skin-Tausch, HUAN-Modus), bleibt bis zur Bestätigung aus.

- **Rundentipps:** Hinweise in der Kaufzeit (Wirtschaft, Kauf-Check, Spray-Muster, Map-Übersicht mit Callouts), nach deinem Tod, zur Halbzeit und am Matchende. Höchstens 3 Tipps pro Kaufzeit; sobald die Runde läuft und du lebst, ist TecMon still. Live-Anzeigen (Kaufzeit, Bomben-Timer und -Vorschau nach dem Plant, Rundenbilanz, Magazin) sind stehende Werte ohne neue Tipps. Jede Tippart lässt sich einzeln abschalten.
- **Tipps aus „Meine Stats“:** Die Webseite schickt eine Zusammenfassung deiner eigenen Matches (je Map, dazu Gewohnheiten und deine 8 meistgenutzten Waffen). Daraus kommen persönliche Tipps. Die Daten bleiben lokal in `insights.json` und lassen sich löschen.
- **Chat-Übersetzer:** liest den CS2-Chat aus `console.log` (Startoption `-condebug`), übersetzt offline mit Bergamot und zeigt ihn in der Sprechblase oder als Overlay über dem Chat. Antworten per Zwischenablage oder eigener cfg-Taste.
  Kurze rumänische Chat-Grüße wie „salutare“ und „te pup“ werden ebenfalls erkannt.
  Die Auswahl umfasst [57 Sprachen mit 58 Sprachvarianten](docs/chat-languages.md), einschließlich vereinfachtem und traditionellem Chinesisch; benötigte Modelle werden einmalig geladen.
  Die Sprache bleibt eine Schätzung; nicht erkennbare Nachrichten bleiben im Original.
- **Fadenkreuz:** spielinterne CS2-Regler mit Vorschau, Import aus cfg-Dateien und Export als `tecmon_crosshair.cfg`.
- **Fertige Configs:** 16 cfgs zum Speichern mit einem Klick, etwa Pro-Viewmodel oder Granaten-Training. Jede ist eine eigene Datei `tecmon_cfg_<name>.cfg`; deine Sensitivity und fremde cfgs bleiben unverändert.
- **Quiz:** Callout-Quiz und Waffenpreis-Quiz.

Die Rundentipps nutzen nur Valves offizielle Game State Integration und nur deine eigenen Werte. Keine Gegnerdaten, keine Eingaben ans Spiel. Bei FACEIT oder in Turnieren können eigene Regeln für Zusatzprogramme gelten; Bomben-Timer sind dort oft verboten. Ein Hinweis erscheint beim Einschalten.

### Spiele: Dota 2 und Wardogs

- **Dota 2** (installierbares Paket, standardmäßig aus): Tipps über die offizielle Game State Integration, etwa Last-Hit-Tempo, Gold für Buyback und nicht ausgegebenes Gold. Nur in Pausen, nach deinem Tod und am Matchende; nur eigene Werte. Dota 2 braucht in Steam die Startoption `-gamestateintegration`.
- **Wardogs** (installierbares Paket, standardmäßig aus): Auf **Strg+Alt+S** liest der Companion ein Scoreboard-Foto lokal per Windows-Texterkennung aus, nur die eigene Zeile. Fotos werden danach gelöscht; die Werte sind als „per Texterkennung gelesen“ gekennzeichnet.
- Valorant und Deadlock stehen als geplant in der Liste.

### Overlays

- **Fadenkreuz-Overlay** für jedes Spiel: eigenes, durchklickbares Fenster mit Formen, Spielvorlagen oder eigenem Pixel-Design, Hotkey zum Pausieren und optionaler Sniper-Automatik für CS2. Standardmäßig aus, Einschalten nach bestätigtem Hinweis. Andere Anti-Cheats können Overlays verbieten.
- **Bewegtes Fadenkreuz (Experiment)** für Spiele ohne eigenes Fadenkreuz wie Bodycam: Das Overlay ahmt eine Waffe nach
  (Schwanken, Nachziehen bei Mausbewegung, Laufpendel, Sprint, Ducken, Zielen, Rückstoß mit einstellbarer Kadenz,
  Aufspreizen). Es ist nur eine Schätzung aus den eigenen Eingaben: Solange es an ist und die gewählte App vorn liegt,
  liest die Figur die relative Mausbewegung (Raw Input) und ob W, A, S, D, Umschalt, Strg, C sowie linke/rechte Maustaste
  gedrückt sind. Kein Zugriff auf das Spiel, nichts wird gespeichert oder verschickt. Regler und eine Testfläche im
  Browser zum Kalibrieren; standardmäßig aus, eigener Hinweis. Overlays und Programme, die Eingaben lesen, können gegen
  Spielregeln verstoßen.
- **Chat-Overlay und Chat-Fenster** für den übersetzten CS2-Chat, ebenfalls erst nach bestätigtem Hinweis. Beide sind
  getrennt gestaltbar, jeweils mit eigener Position: freie Farben für Schrift, Namen, Rahmen und Hintergrund, fünf
  Formen (abgeschnittene Ecken, eckig, abgerundet, HUD, Pixel), Rahmen und Schriftschatten abschaltbar, Breite, Zeilen,
  Schriftgröße, Deckkraft, Anzeigedauer und Vorlagen mit Vorschau. Im Menü steht das Chat-Overlay unter „Overlays“
  und zusätzlich unter „Spiele → CS2“, Chat-Fenster und Chat-Sprechblase mit ihrer Gestaltung unter „TecMon“, der
  Übersetzer selbst unter „Spiele → CS2“.
- **Sprechblase & Größe** (unter „TecMon“): Größe von Figur, Sprechblase und Chat, Vorlagen, Form, Farben, Deckkraft,
  freie Position und das Overlay-Feld.
- **Overlays je Spiel:** Der Bereich „Overlays“ zeigt oben die Overlays für alle Spiele (Fadenkreuz), darunter eine
  Spielauswahl mit den Overlays des gewählten Spiels (CS2: Chat-Overlay). Gibt es für ein Spiel noch keine eigenen
  Overlays, steht das dort. Die Spielauswahl ist dieselbe wie unter „Spiele“.

### Die TecMon-Figur

- **Desktopfigur:** TecMon schwebt als 3D-Figur über dem Desktop, mit Augen, die je Stimmung Farbe und Ausdruck wechseln. „High process“ zeichnet das echte 3D-Modell live, „Low process“ nutzt sparsame, vorab gerenderte Bilder. Während Spielen schaltet die Figur selbst in den Sparmodus. Bewegung still, gemütlich oder hyper.
- **Sprechblase:** Tipps in einer goldenen Holo-Sprechblase, die CS2 nie den Fokus nimmt; wahlweise an der Figur, auf dem CS2-Bildschirm oder an beiden. Sie liegt nie auf oder hinter TecMon. Ziehst du sie mit der Maus, löst sie sich von der Figur und bleibt an dieser Stelle (Figurmenü „Sprechblase“ oder Einstellungen: „hängt an TecMon“ / „eigene Position“); ein Klick blendet sie aus.
- **Sprechblasen-Designs:** sechs Formen (abgeschrägt, rund, eckig, HUD-Visier mit Scanlines, Comic mit hartem Schatten, Retro-Pixel), neun Vorlagen (TecMon, Neon, Papier, Minimal, Terminal, Comic, Glas, Retro-Pixel, Sonnenuntergang), eigene Farben, Leuchten, Deckkraft (40–100 %) und Größe.
- **Overlay-Feld (optional):** ein eigenes, verschiebbares Feld zeigt dauerhaft die letzten Meldungen der Sprechblase, Live-Werte und laufende Auswertungen mit Fortschrittsbalken. Standardmäßig aus; es nimmt nie den Fokus und blendet sich während einer laufenden Runde aus, solange du lebst. Auf kleinen Bildschirmen verkleinert es sich und lässt zuletzt die ältesten Zeilen weg.
- **Malstudio:** Hülle bemalen (auf dem Modell, in sechs Seitenansichten oder flach), eigene Augen entwerfen, 3D-Striche mit Effekten und Modell-Effekte. Oben mehrere Bereiche wählen (z. B. beide Ohren und den Kamm); ein Klick im Menü „Effekte“ färbt sie alle sofort um, mit 24 Effekten wie Metallic, Chamäleon, Glitzer, Glut, Frost, Carbon oder Galaxie. 20 Materialien von Gold über Holo und Perlmutt bis Samt und Eloxiert. 42 nachladbare Skins und zehn Augen-Designs mit Vorschau. Alles bleibt ein Entwurf bis „Speichern“. Designs lassen sich als `.tecmon-design` teilen.
- **Ein Menü überall:** Rechtsklick auf Figur oder Tray-Symbol, Linksklick-Fenster und Companion-Seite im Browser zeigen dieselben sechs Bereiche: Start, Spiele, Videos, Overlays, TecMon, Einstellungen. Ansicht „Einfach“ oder „Erweitert“, Rundgang für Einsteiger, optionale Menütaste.
- **Persönlichkeit:** Super nett, Normal, Nerdy oder **HUAN-Modus (ab 18)** mit derbem Trashtalk über dein eigenes Spiel, nie über Personen. HUAN muss vor dem Einschalten bestätigt werden. Der Modus ändert nur den Ton der Tipps, nicht Inhalt oder Zeitpunkt.
- **Mit TecMon spielen:** Level, Laune, Energie und Freundschaft (lokal in `pet.json`), Energie-Snack, dazu Minispiele wie Reaktionstest, Schere-Stein-Papier und Zahl raten.

### Updates

- **Companion:** sucht zwei Minuten nach dem Start und danach alle sechs Stunden nach einem neuen Release, prüft Manifest, Größe und SHA-256 und installiert es selbst. Nie während Download, Aufnahme, Clip-Puffer oder laufendem CS2. Abschaltbar unter „Einstellungen → Updates & Info“.
  Die Anzeige unterscheidet Programmprüfung, Warten, Download (Prozent und MB), Prüfsumme und Installationsstart.
  Ein laufendes CS2 blockiert auch manuelle Updates vor dem Download; der Wartegrund bleibt sichtbar.
- **HLAE und FFmpeg:** prüft der Companion direkt in den stabilen Hersteller-Releases (feste Asset-Namen, SHA-256) und tauscht sie nur, wenn nichts davon läuft. Bei Fehlern bleiben die bisherigen Tools erhalten.
- **3D-Modell, Skins und Augen** lädt der Companion erst bei Bedarf von festen Release-Adressen mit Prüfsumme, damit die Update-EXE klein bleibt.

## So fängst du an

1. Setup von [tecmon.online/companion](https://tecmon.online/companion) installieren und den Companion starten. TecMon erscheint auf dem Desktop.
2. Auf tecmon.online den Companion einmal verbinden und die Seite im Companion freigeben.
3. Im Demo-Manager ein Match wählen, Szenen auswählen und „In CS2 aufnehmen“ klicken. Das fertige Video erscheint auf der Webseite und unter „Letzte Videos“.
4. Optional: Rundentipps, Highlight-Video nach dem Match, Chat-Übersetzer und „Stats hochladen?“ sind in CS2 schon an. Unter „Videos“ lässt sich der Clip-Puffer einschalten, unter „Spiele“ der Skin-Tausch, unter „Overlays“ das Fadenkreuz-Overlay.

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

Seit wann es welche Capability gibt, steht im [Versionsverlauf](CHANGELOG.md).

### Tests

`npm test` führt rund 300 automatisierte Tests aus, darunter die Prüfung, dass Rundentipps und Dota-2-Tipps keine verbotenen GSI-Blöcke anfordern und die CFG-Sammlung nur erlaubte Befehle enthält. Bei jedem Release wird zusätzlich eine isolierte Windows-Neuinstallation getestet. Die Tests sind kein Nachweis, dass jede Demo mit jeder CS2-Version aufgenommen werden kann. Regeln für Beiträge stehen in [AGENTS.md](AGENTS.md).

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
