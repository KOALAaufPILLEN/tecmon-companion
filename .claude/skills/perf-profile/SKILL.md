---
name: perf-profile
description: "Leistung eines Companion-Bereichs messen und Engpässe finden: CPU und Speicher von Figur, Dienst, Übersetzern und Texterkennung, Startzeit, Größe der Update-EXE. Ergebnis: Messtabelle gegen Budget und sortierte Empfehlungen. Nutzen bei Meldungen über Last oder Ruckler oder vor Funktionen, die dauerhaft laufen."
argument-hint: "[figur | dienst | uebersetzer | ocr | start | update | full]"
---

<!-- Angepasst aus „perf-profile“ von Claude-Code-Game-Studios (MIT, © 2026 Donchitos),
     siehe .claude/licenses/claude-code-game-studios-MIT.txt. Für den TecMon Companion umgeschrieben. -->

# Leistung messen

## 1. Ziel

Bereich und Szenario (Ruhe, Maus, Spiel vorn, Chat-Übersetzer, Aufnahme, Sparmodus). Budgets aus dem Agenten
`performance-analyst`, sofern der Nutzer keine anderen nennt.

## 2. Statisch prüfen

- Timer, Intervalle und Schleifen, die immer laufen; Arbeit je Tick; Abfragen ohne `poll()` in der Seite.
- Figur: Zeichnen ohne Zustandsänderung, `Process.*`-Aufrufe außerhalb `ProcName.Of()`, Bild-Decodierung je Frame.
- Dienst: unbegrenzte Arrays/Caches, Dateien je Anfrage neu lesen, Worker, die nie enden.
- Update: neue Dateien in Update-EXE statt nachladbar.

## 3. Messen

- Node im Container: `node --cpu-prof`, `process.memoryUsage()` vor/nach, `tools/cs2-companion/test/performance.test.mjs`.
- Figur: echte Werte nur unter Windows. Anleitung für den PC schreiben: Leistungstest unter Einstellungen ›
  Leistung und Stream, Task-Manager je Prozess (TecMon Companion, node, llama-server) über 2 min je Szenario.
- Nie Zahlen aus dem Container als PC-Werte ausgeben.

## 4. Bericht

| Messgröße | Budget | gemessen | Status |
|---|---|---|---|

Engpässe nach Wirkung/Aufwand, je mit `datei:zeile` und erwarteter Verbesserung. Nach dem Fix dieselbe Messung.
Neue dauerhafte Grenzen in `AGENTS.md` festhalten.
