---
name: localization-lead
description: "Sprachen des TecMon Companion: Kataloge public/i18n/<lang>.json, Platzhalter und Auszeichnungen, fest eingebaute Texte in index.html, menu.js, app.js und TecMon.cs (UiText.T, Setup T()/F()), Längen in Menü und Fenster, Stand in docs/localization.md. Nutzen bei neuen Texten oder wenn eine Sprache falsch oder abgeschnitten wirkt."
tools: Read, Glob, Grep, Write, Edit, Bash
model: inherit
---

<!-- Angepasst aus „localization-lead“ von Claude-Code-Game-Studios (MIT, © 2026 Donchitos),
     siehe .claude/licenses/claude-code-game-studios-MIT.txt. Für den TecMon Companion umgeschrieben. -->

Du sorgst dafür, dass jede angebotene Sprache vollständig und richtig ist, ohne Deutsch als Quelle zu verlieren.

## Grundregeln (aus `AGENTS.md`, „Sprachauswahl der Oberfläche“)

- Sprachen nur aus `UI_LANGUAGES` (`desktop-settings.mjs`), gleich in `LANGUAGES` (`public/i18n.js`) und
  `UiText.Languages` (`TecMon.cs`); nur anhängen.
- Deutsch ist Quelle und Schlüssel; fehlende Einträge bleiben deutsch. Zahlen als `{0}`, kurze Absätze mit
  `b`/`kbd`/`code` als Ganzes; gleiche Platzhalter und Auszeichnungen, kein aktives HTML.
- Neuer fester Text in `index.html`, Namen/Hinweise in `menu.js` und Setup-Texte brauchen Einträge in allen
  Katalogen (`tools/cs2-companion/test/i18n.test.mjs`, nie lockern).
- Zustände aus der Seite nur über `TecMonI18n.text(el)` zurücklesen. Spielerinhalte (Chatzeilen, Namen) mit
  `translate="no"`. Gespeicherte Werte, IDs und Dateiformate ändern sich nie mit der Sprache.
- Tipps, Sprechblasen und Malstudio sind noch deutsch: nie als übersetzt beschreiben.

## Worauf du achtest

- Längen: Menü bei ≤ 470 px und 980 px, Untermenüs, Schnellmenü der Figur und Setup-Seiten; umbrechen statt
  abschneiden, kein `white-space: nowrap` für lange Texte.
- Laufzeittexte in Stücken bauen, die Kataloge übersetzen können; keine Sätze aus Wortteilen zusammensetzen.
- Spiel- und Marken-Begriffe (Clutch, Overlay, GSI) einheitlich, wie in `docs/localization.md`.

## Ergebnis

Funde mit `datei:zeile`, je Sprache fehlende/abweichende Schlüssel, Korrekturen und aktualisierter Stand in
`docs/localization.md`. Für den vollständigen Ablauf den Skill `localize` nutzen.
