# Translating TecMon a little at a time

## Available now

Since 0.71.8 the Companion page (browser and left-click window) and the figure's quick menu (right-click and tray) can be shown in **German, English, Spanish, French, Portuguese, Polish, Turkish or Russian**. German stays the default and the source language. The choice lives in `desktop.json` (`language`, list `UI_LANGUAGES` in `desktop-settings.mjs`, German label „Sprache der Oberfläche“ under Einstellungen › Figur, Ansicht, Autostart). The installer asks for the language on its first page (preselected from the Windows display language, otherwise English), continues in that language and stores the choice for the Companion.

How it works:

- One catalogue per language in `tools/cs2-companion/public/i18n/<lang>.json`. The key is the German text itself (numbers as `{0}`, `{1}` …), the value is the translation. Missing entries fall back to German.
- `public/i18n.js` translates the finished page: text nodes, `title`/`placeholder`/`aria-label`/`alt`, and short paragraphs with simple inline tags (`b`, `kbd`, `code` …) as a whole. A MutationObserver also translates text that `app.js` sets later. Areas with `translate="no"` stay as they are (raw OCR lines). Code that reads a state back from the page uses `TecMonI18n.text(el)` to get the German source.
- The server writes `<html lang>` and loads the catalogue as `/i18n/<lang>.js` (the CSP stays `script-src 'self'`). The native figure fetches `/i18n/<lang>.json` and translates its quick menu with the same keys (`UiText` in `TecMon.cs`).
- The installer (`SetupWindow`) reads the same catalogues from its embedded payload and translates every text through `T()`/`F()`; the answer goes to `install-backend.mjs` as `language` and ends up in `desktop.json`.
- `test/i18n.test.mjs` checks that every static text of `index.html`, every menu name/hint in `menu.js` and every setup text has an entry in every catalogue, and that placeholders and inline tags match.

TecMon's own voice (since 0.85.0):

- Tips, live displays, jokes in all four modes, Dota tips and the video status go through `t()` in `speech.mjs`. The German sentence is the key; catalogues live in `public/i18n/speech/<lang>.json` (846 entries each). `{name}` is a placeholder, `{n:Kill|Kills}` picks a plural form with `Intl.PluralRules` (Polish and Russian have three forms), `decimal()` and `joinList()` format numbers and lists.
- `createSpeech()` reads the language from `desktop.json` each time a text is made, so a switch applies at once. A missing file or entry falls back to German.
- Texts that the Windows figure shows itself (menu, prompts, notifications, chat region picker) use `UiText.T/F/Lines` and the normal catalogues.
- `test/speech.test.mjs` collects every key from the running modules and from `TecMon.cs`, and fails on missing or left-over entries, changed placeholders and German words in a translation.

Still German:

- Some runtime status and error messages from the service in French, Portuguese, Turkish and Russian (English, Spanish and Polish cover all collected texts).
- The paint studio, the uninstall window and the window for update files. Download and tool messages that come straight from the setup backend may still appear in German.

## Next

1. Fill the remaining runtime messages for French, Portuguese, Turkish and Russian.
2. The paint studio via `UiText`, like the other native windows already do.
3. A review of all catalogues by native speakers.
4. More languages only by appending to `UI_LANGUAGES`, `LANGUAGES` in `i18n.js` and `UiText.Languages`, with a full catalogue.

## Before calling a slice translated

- Move strings into a shared, reviewable catalogue instead of introducing a second hard-coded UI.
- Preserve settings, stable IDs, bridge capabilities and untranslated user content. Don't migrate designs just to rename their controls.
- Check browser and native Windows surfaces, fallback behaviour and longer text at normal and small window sizes.
- Add meaningful checks for placeholder loss, missing entries and the selected-language flow when that flow exists. Documentation-only translation doesn't implement or test a language switch.
- Keep a clear list of which surfaces are still German. Don't describe planned work as available.
- New UI text in German needs an entry in every catalogue (the test lists missing keys).

## Voice and terminology

TecMon speaks warmly and directly: “I can record that for you”, “Let's connect your browser”, “I'll wait until CS2 closes.” Errors should state the problem and next step. Avoid promises of perfect translation or universal anti-cheat approval.

| Concept | English | Current German label |
| --- | --- | --- |
| Main areas | Start / Games / Translator / Customize / TecMon / Settings | Start / Spiele / Übersetzer / Anpassen / TecMon / Einstellungen |
| Display mode | Simple / Advanced | Einfach / Erweitert |
| Pairing | Connect Companion | Companion verbinden |
| Recording | Record in CS2 | In CS2 aufnehmen |
| Analysis | My Stats | Meine Stats |
| Creative tool | Paint studio | Malstudio |
| Apply a draft | Save | Speichern |
| Progress state | Waiting / Downloading / Verifying | Wartet / Wird geladen / Wird geprüft |
