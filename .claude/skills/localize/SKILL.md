---
name: localize
description: "Sprachen des TecMon Companion prüfen und ergänzen: fest eingebaute deutsche Texte finden, fehlende oder verwaiste Einträge in public/i18n/<lang>.json, Platzhalter vergleichen, Längen im Menü prüfen, Stand in docs/localization.md. Nutzen nach neuen Texten, vor dem Merge sichtbarer Änderungen oder wenn eine Sprache fehlerhaft wirkt."
argument-hint: "[scan <datei> | pruefen | stand | hinweise <sprache>]"
---

<!-- Angepasst aus „localize“ von Claude-Code-Game-Studios (MIT, © 2026 Donchitos),
     siehe .claude/licenses/claude-code-game-studios-MIT.txt. Für den TecMon Companion umgeschrieben. -->

# Sprachen prüfen

Regeln im Agenten `localization-lead` und in `AGENTS.md` gehen vor.

## scan <datei>

In `tools/cs2-companion/public/index.html`, `menu.js`, `app.js` und `tools/cs2-companion/windows/TecMon.cs` (Menü, Setup) deutsche Texte finden, die
nicht über den Katalog laufen (`UiText.T()`, `T()`/`F()` im Setup, `TecMonI18n` in der Seite). Tipps und
Sprechblasen nur melden, sie bleiben vorerst deutsch. Ergebnis: `datei:zeile`, Text, Vorschlag.

## pruefen

- Je Sprache: fehlend, verwaist, leer, gleich wie Deutsch; Platzhalter und Auszeichnungen vergleichen.
- `node --test tools/cs2-companion/test/i18n.test.mjs` (über `npm test`, nur bis grün wiederholen).
- Seite `http://127.0.0.1:31977` mit Playwright in jeder Sprache bei 470 px und 980 px öffnen, auf
  abgeschnittene Texte, Untermenüs und Suche achten.

## stand

| Sprache | Einträge | fehlen | gleich wie Deutsch | auffällig |
|---|---|---|---|---|

Danach `docs/localization.md` („Available now“, „Next“) auf denselben Stand bringen.

## hinweise <sprache>

Kurzer Hinweis für Übersetzungen: Ton von TecMon, Begriffe, die Englisch bleiben, Platzhalter, enge Stellen.
