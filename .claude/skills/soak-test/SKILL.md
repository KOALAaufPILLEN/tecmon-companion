---
name: soak-test
description: "Langzeittest des TecMon Companion: Dienst, Figur, Chat-Übersetzer oder Clip-Puffer über lange Zeit laufen lassen und Speicher, CPU, Handles, Prozesse und Fehler beobachten. Erzeugt Messprotokoll für Node-Teile im Container und eine Anleitung für den PC des Nutzers. Nutzen bei Verdacht auf Lecks, „wird nach Stunden langsam“ oder vor großen Releases."
argument-hint: "[dienst | figur | uebersetzer | clips | full] [minuten]"
---

<!-- Angepasst aus „soak-test“ von Claude-Code-Game-Studios (MIT, © 2026 Donchitos),
     siehe .claude/licenses/claude-code-game-studios-MIT.txt. Für den TecMon Companion umgeschrieben. -->

# Langzeittest

## 1. Ziel

Was läuft wie lange (Standard 30 min im Container, 2 h am PC), mit welchen Wechseln (Spiel starten/beenden,
Menü auf/zu, Sprache wechseln, Übersetzer-Stufe wechseln, Sparmodus an/aus).

## 2. Container (Node-Teile)

Dienst mit `createCompanion()` in einem Testprofil starten, Abläufe per Skript wiederholen (Chatzeilen einspeisen,
`/api/state` abfragen, Einstellungen speichern), alle 5 min `process.memoryUsage()`, offene Handles, Kindprozesse
und Fehler notieren. Zeitgesteuerte Logik über übergebene Uhren beschleunigen statt echte Stunden zu warten.
Testordner danach löschen; keine echten Nutzerdaten.

## 3. Anleitung für den PC

Task-Manager (Details: Arbeitsspeicher, CPU, Handles) für `TecMon Companion.exe`, `node.exe`, `llama-server.exe`
und FFmpeg; Startwerte, dann nach 15/60/120 min. Auffälligkeiten mit Uhrzeit, Protokoll unter dem Profilordner.
Nur die neueste Version, möglichst nicht auf dem Hauptmonitor.

## 4. Auswertung

| Zeit | Speicher Figur | Speicher Dienst | CPU | Handles | Kindprozesse | Fehler |
|---|---|---|---|---|---|---|

Ergebnis: bestanden / bestanden mit Bedenken / nicht bewertet / durchgefallen. Was nach jedem Wechsel wächst
und nicht zurückgeht, ist ein Leck: Stelle suchen (Timer, Listener, Caches, nicht beendete Worker) und an
`perf-profile` bzw. `qa-tester` (roter Test) übergeben. Budgets wie im Agenten `performance-analyst`.
