---
name: playtest-report
description: "Rückmeldungen vom Testen des Companion am PC (Nachrichten, Bilder, Protokollzeilen) in einen geordneten Bericht verwandeln: Befunde nach Schwere, Ursache im Code, nächste Schritte. Auch als Vorlage für eine geplante Testrunde nach einem Release. Nutzen, wenn der Nutzer mehrere Eindrücke zu Figur, Menü, Overlay, Übersetzer oder Aufnahme schickt."
argument-hint: "[neu <version> | auswerten <notizen-oder-bilder>]"
---

<!-- Angepasst aus „playtest-report“ von Claude-Code-Game-Studios (MIT, © 2026 Donchitos),
     siehe .claude/licenses/claude-code-game-studios-MIT.txt. Für den TecMon Companion umgeschrieben. -->

# Playtest-Bericht

## Modus „neu“: Vorlage für eine Testrunde

Kurze Checkliste nur mit Punkten, die am PC geprüft werden müssen: Version (aus `CHANGELOG.md`), Windows und
Spiel, 3–8 konkrete Aufgaben („CS2 im Vollbild-Fenster, Chat-Overlay an, 10 Zeilen abwarten“), je Aufgabe
erwartetes Ergebnis und Platz für Auffälligkeiten. Projektregel: nur mit der neuesten Version testen
(Update ausgerollt?), möglichst nicht auf dem Hauptmonitor.

## Modus „auswerten“

1. Jede Aussage wird ein Befund; Wörter des Nutzers wörtlich, eigene Deutung getrennt.
2. Art (Fehler, Bedienung, Leistung, Text/Übersetzung, Spielgrenze) und Schwere (blockiert / stört stark /
   stört / Kleinigkeit).
3. Ursache im Code suchen (`datei:zeile`), belegt oder vermutet. Gegen `CHANGELOG.md` und Projekt-Memory prüfen,
   ob es ein bekanntes Thema ist (z. B. „Start dauert zu lange“, Overlay verschwindet).
4. Bericht:

   | # | Befund (Zitat) | Art | Schwere | Ursache (belegt/vermutet) | Vorschlag |
   |---|---|---|---|---|---|

   Danach höchstens drei nächste Schritte. Leistung an `perf-profile`, Fehler als roten Test (`qa-tester`).

Neue dauerhafte Entscheidungen des Nutzers in `AGENTS.md` festhalten; jeder Merge mit geänderter Funktion
erhöht die Version, damit der Nutzer testen kann.
