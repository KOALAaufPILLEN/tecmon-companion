---
name: security-audit
description: "Sicherheitsprüfung des TecMon Companion oder eines Teils: Bridge und API, Downloads und Hashes, Prozessstarts, Dateizugriffe, GSI- und Anti-Cheat-Grenzen, Datenschutz, Abhängigkeiten. Ergebnis: Befundliste nach Schwere mit Fix-Reihenfolge. Nutzen vor größeren Releases oder nach neuen Bridge-Wegen, Downloads oder Spielfunktionen."
argument-hint: "[full | bridge | downloads | prozesse | spiele | <datei>]"
---

<!-- Angepasst aus „security-audit“ von Claude-Code-Game-Studios (MIT, © 2026 Donchitos),
     siehe .claude/licenses/claude-code-game-studios-MIT.txt. Für den TecMon Companion umgeschrieben.
     Punkte 8–10 ergänzt nach „security-reviewer“ von ECC (MIT, © 2026 Affaan Mustafa), .claude/licenses/ecc-MIT.txt. -->

# Sicherheitsprüfung

Maßstab sind `AGENTS.md` und der Agent `security-engineer`.

## 1. Umfang

Bereich festlegen; Einstiegspunkte auflisten: Routen in `tools/cs2-companion/server.mjs` (`/bridge/*`, `/api/*`, `/gsi*`),
Prozessstarts (`spawn`, `execFile`), Downloads, Dateischreibzugriffe, native Teile in `tools/cs2-companion/windows/TecMon.cs`.

## 2. Prüfen

1. **Bridge/API:** Origin, Token, Sitzungstoken, Capability, `readInput()`-Limit, Verhalten bei entferntem Spiel-Paket.
2. **Downloads:** feste Quelle, Größe, SHA-256, Teilfehler, Wiederaufnahme, atomarer Tausch, Rückfall.
3. **Prozesse:** Argumente als Liste, keine Shell, PowerShell nur `powershellArgs()`, keine Werte im Skripttext.
4. **Dateien:** nur eigene Ordner, realpath, keine Hardlinks/Verknüpfungen, fremde cfgs unberührt.
5. **Spiele:** GSI-Blöcke unverändert, keine Eingaben, Tastenabfragen nur in den Ausnahmen, Overlays nie aktiviert.
6. **Datenschutz:** Protokolle ohne Chattexte, Pfade des Nutzers oder Tokens.
7. **Abhängigkeiten:** `npm audit --omit=dev`, feste Integrität der Engine-Pakete, Manifest-Versionen.
8. **Fehlerfälle (fail closed):** schlägt eine Prüfung fehl (Hash, Signatur, Token, Prozessabfrage), wird abgelehnt
   bzw. als „läuft“ gewertet, nie durchgelassen; Antworten an die Webseite ohne Stacktraces oder Pfade.
9. **Gleichzeitigkeit:** zwei Anfragen auf dieselbe Datei oder Sperre (Speichern, Downloads, Updates), Wiederholungen
   ohne Grenze, Sperren, die nach Fehlern hängen bleiben.
10. **Fremde Adressen:** jede Anfrage des Dienstes nur an feste Hosts, ohne Weiterleitung, wo `AGENTS.md` das verlangt.

Schutz-Tests (`game-tips`, `dota-tips`, `chat-translate`, `powershell`, `screen-chat`) laufen lassen und nie lockern.

## 3. Bericht

| ID | Schwere | Bereich | Stelle | Angriffsweg | Fix | belegt/vermutet |
|---|---|---|---|---|---|---|

Danach Fix-Reihenfolge und bewusstes Restrisiko. Kritische Funde sofort melden. Hinweise in `SECURITY.md` aktuell halten.
