# TecMon Companion · Anleitung

Diese Anleitung beschreibt Einrichtung, Browser-Verbindung, Aufnahme, Video-Branding und Updates im aktuellen Stand.
Was sich wann geändert hat, steht ausschließlich im [Versionsverlauf](../../CHANGELOG.md); dort liegt auch die frühere,
nach Versionen gegliederte Fassung dieser Anleitung.

Download und Aufnahme laufen nur über die eigene TecMon-Engine: ohne CS Demo Manager, ohne PostgreSQL und ohne Passwort
im Setup. Ältere Installationen (bis 0.39) behalten ihre frühere Datenbank und CS-Demo-Manager-Dateien auf der
Festplatte; der Companion startet sie nicht mehr und löscht sie nicht ungefragt.

## Einrichten

1. Setup starten. Es fragt in einfachen Schritten: welche Spiele, (mit CS2) „Videos und Stats“ oder „Nur Stats und
   Tipps“, Ansicht „Einfach“ oder „Erweitert“, dann Zusammenfassung und Lizenzen. Speicherorte erst über
   „Speicherorte ändern …“; alle Laufwerke sind erreichbar, soweit dein Windows-Konto darauf zugreifen darf.
2. Bei fehlender Microsoft-Laufzeit öffnet sich deren offizieller Installer, gegebenenfalls mit Adminfreigabe.
3. Mit „Videos und Stats“ lädt das Setup HLAE und FFmpeg mit Prüfsumme vom Originalanbieter, legt den privaten
   Datenordner und einen eigenen HLAE-Config-Ordner an und hinterlegt alle Tool-Pfade. „Nur Stats und Tipps“ lädt keine
   Video-Werkzeuge; sie lassen sich später unter Einstellungen nachinstallieren.
4. Danach startet TecMon als Figur auf dem Desktop, mit Verknüpfung auf dem Desktop und im Startmenü. Ein Rundgang
   zeigt die wichtigsten Stellen; er lässt sich jederzeit über „Rundgang starten“ wiederholen.

Einstellungen liegen unter `<Datenordner>/TecMon-Private`, mit Windows-Zugriff ausschließlich für dein Konto.
Steam und CS2 müssen bereits installiert sein. Das Einstellungsfenster nutzt Microsoft WebView2; fehlt die Evergreen
Runtime, bleibt die Figur nutzbar und zeigt einen Hinweis mit Browser-Alternative und offiziellem Download.

## Webseite verbinden

1. Auf **https://tecmon.online** „Companion verbinden“ anklicken. Falls der Browser fragt, lokalen Zugriff erlauben.
2. Den Zahlencode vergleichen und im Companion diese Webseite freigeben. Die Verbindung gilt nur für genau diese
   TecMon-Adresse und diesen Browser und bleibt über Neustarts erhalten.
3. „Verbindung vergessen“ auf der Webseite entfernt nur das Token im Browser; „Verbindung widerrufen“ im Companion sperrt
   es dauerhaft.

Chrome und Edge können eine Berechtigung für lokalen Zugriff verlangen. Bei Ablehnung bleibt die Übergabe per
JSON-Auftrag und MP4-Datei unter „Erweitert“ nutzbar.

## Highlights aufnehmen

1. Im Demo-Manager auf tecmon.online ein Match laden, Spieler und Szenen wählen und „In CS2 aufnehmen“ drücken.
2. Ist ein Sharecode bekannt, lädt der Companion die Originaldemo selbst bei Valve. Sonst übergibt die Webseite die bereits
   geladene Demo direkt an den Companion (höchstens 2 GB, geprüfte Stücke bis 4 MiB).
3. Aufnahme, Branding und Übernahme der MP4 in die Webseite laufen automatisch. Fortschritt und Fehler stehen auf der
   Webseite; die Figur zeigt den aktuellen Schritt in einer stehenden Sprechblase.
4. Veröffentlicht wird erst nach einem weiteren Klick auf der Webseite (YouTube öffentlich oder privat, optional
   Discord). Der Companion erhält keine YouTube- oder Discord-Zugangsdaten.

Steam muss angemeldet und CS2 vor dem Start geschlossen sein; läuft CS2 schon, bricht die Aufnahme ab, statt das Spiel zu
beenden. Es läuft höchstens ein Download- oder Aufnahmeauftrag gleichzeitig. Ein Seitenwechsel unterbricht nur die
Statusanzeige, nicht den lokalen Auftrag.

**Team-Videos:** Mehrere Spieler, „Alle Spieler“ oder „Team des gewählten Spielers“ landen nacheinander in einer
gemeinsamen MP4, kein Splitscreen. Ein gemeinsames Zeitbudget begrenzt die Summe aller Szenen. Bei einem Spielerwechsel
fügt der Companion einen kurzen animierten Übergang mit dem nächsten Namen ein; Szenen werden dafür nicht gekürzt.

**Kamera:** Egoansicht, feste Freikamera-Punkte (bis zu 12 Schnitte je Szene, nur als Zahlen), weiche Kamerafahrten und
Verfolger-Kamera über das TecMon-Skript in HLAE sowie „Kamera im Spiel setzen“ (Punkte mit F8 direkt in CS2 merken).
X-Ray ist standardmäßig an. Browser-Kameras, Zeitlupe, Musik und Web-Overlays werden nicht übertragen.

**JSON-Aufträge:** Im Replay lässt sich der Auftrag als `.tecmon.json` exportieren und im Companion unter „Erweitert“
öffnen, dann die Originaldemo wählen und die Aufnahme bestätigen. Sharecode-Exporte enthalten bis zu zehn Sharecodes,
keine API-Schlüssel oder Anmeldecodes.

Grenzen: höchstens 40 Szenen und 20 Minuten pro Auftrag. HLAE nur für Demos verwenden, nie mit Matchmaking verbinden;
nach CS2-Updates kann eine neue HLAE-Version nötig sein (der Companion holt sie selbst, siehe Updates).

## Chat übersetzen

Auswahl: [57 Sprachen mit 58 Sprachvarianten](../../docs/chat-languages.md), jeweils für eingehende Nachrichten und eigene Antworten.
Vereinfachtes und traditionelles Chinesisch besitzen getrennte Modelle und Auswahlpunkte.
Die benötigten Modelle werden einmalig geladen und geprüft; danach ist keine Verbindung zum Übersetzungsanbieter nötig.

Unter CS2 liest der Übersetzer neue Chatzeilen aus `console.log` (`-condebug`) und
übersetzt sie lokal mit Bergamot. Kurze rumänische Grüße wie „salutare“, „te pup“
und „vă pup“ werden als ganze Wendung erkannt, auch mit Satzzeichen und Smileys.
Bei „va pup“ wird nur in dieser Wendung das fehlende rumänische „ă“ ergänzt.
Spracherkennung und Modellqualität bleiben begrenzt; unbekannte Nachrichten
bleiben im Original. Chattexte werden nicht an einen Übersetzungsdienst gesendet.

## Companion aktualisieren

Unter „Updates & Werkzeuge“ zeigt die Aktualisierung die laufende Programmprüfung,
den konkreten Wartegrund, geladene Prozent und MB sowie die Prüfsummenprüfung.
Das native Menü zeigt denselben Stand. Auch manuelle Updates warten auf das Ende
von CS2 und laufenden Verarbeitungen; das Spiel wird dafür nicht beendet.
Bei einem Downloadfehler wird die Sperre freigegeben und der Fehler bleibt sichtbar.

## Video-Branding

Intro, Spielernamen, Wasserzeichen, Freitext, HUD am Radar, Spielerwechsel und optionales Outro kommen aus festen
Branding-Paketen. Ein Spieler erhält „Spielername · HIGHLIGHTS“, mehrere „TEAM-HIGHLIGHTS“. Dekorative Zeichen werden
für die Videoschrift bereinigt; originale Namen und Steam-IDs bleiben im Auftrag erhalten.

Die Pakete lädt der Companion von festen Release-Adressen; Paket- und Einzeldatei-SHA-256 stehen im Code. Geänderte
Downloads oder Cache-Dateien werden abgelehnt, URLs und Prüfsummen aus Aufträgen nie verwendet. Vor FFmpeg öffnet der
native Helfer alle Eingabedateien schreibgeschützt, prüft SHA-256 über die geöffneten Handles und hält sie bis zum Ende
offen; Texte gehen wörtlich als UTF-8 mit `drawtext expansion=none` ein. Als Ergebnis wird nur die erfolgreich gebrandete
MP4 angeboten. Diese Kette schützt vor beschädigten Downloads und Dateiaustausch während des Renderns, nicht vor jemandem,
der den Companion-Code oder den laufenden Prozess mit ausreichenden Rechten verändert.

## Lokale Browser-Verbindung und Sicherheit

Der HTTP-Dienst bindet nur an `127.0.0.1:31977`. CORS ist auf `https://tecmon.online`, `https://app.tecmon.app` und
`https://tecmon-app.vercel.app` begrenzt; Preview-Domains sind nicht freigegeben. Jede Verbindung braucht einen fünf
Minuten gültigen Code und die ausdrückliche Freigabe im Companion; höchstens 16 gespeicherte Verbindungen. Der Companion
speichert nur den SHA-256 des Browser-Tokens und die genaue Website-Adresse in `bridge-devices.json` im privaten Profil.

Freigegebene Webseiten dürfen nur Sharecodes laden, validierte Szenen aufnehmen und ihren eigenen Auftragsstatus und ihre
fertigen Videos abrufen. Sie dürfen keine lokalen Pfade, Programme, Spielbefehle oder Updates vorgeben. Welche Funktionen
der Companion anbietet, meldet er unter `/bridge/state` als Capabilities (Tabelle im [README](../../README.md)).

## Updates

**Companion:** Zwei Minuten nach dem Start und danach alle sechs Stunden prüft der Companion das neueste stabile Release
(Manifest, Größe, SHA-256) und installiert es selbst; manuell über „Auf Updates prüfen“. Er wartet, solange ein Download,
eine Aufnahme, der Clip-Puffer oder CS2 läuft. Ein langsamer Download bricht nur ab, wenn längere Zeit keine Daten mehr
kommen. Danach beendet sich der lokale Dienst, ein eigener Update-Prozess wartet, bis Dienst und Figur geschlossen sind,
ersetzt nur eigene Programmdateien (unveränderte werden per SHA-256 übersprungen) und startet den Companion neu. Schlägt
das fehl, startet er die bisherige Version wieder; das Ergebnis steht im Programmordner unter `update-result.json`.
Tools, Zugangsdaten, Demos, Videos und Einstellungen bleiben erhalten.

Ohne laufenden Companion geht es auch von Hand: die kleine `TecMon-Companion-Update.exe` aus dem neuesten
GitHub-Release starten. Sie erkennt den Programmordner über den Deinstallationseintrag; vorher den Companion beenden.

**HLAE und FFmpeg:** Unter „Einstellungen → Updates & Info → Externe Komponenten“ stehen installierte und neueste Version,
letzter Prüflauf und offene Fehler. Geprüft wird beim Start, alle sechs Stunden und vor Aufnahme oder Kamera, nur gegen
stabile Hersteller-Releases mit SHA-256; FFmpeg zusätzlich mit Encoder-Test vor dem Austausch. Der Austausch wartet auf
laufende Spiele, Clip-Puffer und Aufträge, beendet keine Prozesse und stellt bei Fehlern die bisherigen Tools wieder her.
Fehlende Video-Werkzeuge einer „Nur Stats“-Einrichtung werden erst nach bewusster Nachinstallation einbezogen.

Das Browser-Add-on aktualisiert der Browser; das Companion-Update ersetzt keine installierte Add-on-Kopie.

## Entwickler

Für den vollständigen Installer `scripts/build-companion-installer.ps1` verwenden (Details in
[BUILDING.md](../../BUILDING.md)). Der Build prüft `windows/dependency-manifest.json`, extrahiert unveränderte
Originalpakete und kompiliert Launcher und Setup mit dem Windows-.NET-Framework-Compiler; der TecMon-Demo-Rewriter wird
mit `cargo build --locked` gebaut. Keine Laufzeit-Binaries gehören ins Git-Repository.

Tests: `npm test` im Repo-Stamm. Der reale Einrichtungstest verwendet einen eigenen Test-Datenordner. Automatisierte
Tests ersetzen keinen echten CS2-Aufnahmetest. Paketversionen und Lizenzhinweise: `windows/THIRD-PARTY-NOTICES.txt`,
`windows/dependency-manifest.json`.
