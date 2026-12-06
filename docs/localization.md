# Translating TecMon a little at a time

## Available now

The main README and setup guide are English, with TecMon explaining the product in first person. The guide includes the German labels still used by the app. The user interface remains German; this work does not introduce a language switch. CS2 chat translation is a separate local-model feature.

## Next: one reviewed slice per change

1. **Entry points:** agree a small English/German glossary, extract the six menu headings and basic navigation strings, then introduce one persisted interface-language setting with German as the compatibility default. Review browser and native labels together before expanding it.
2. **Setup and updates:** translate installer steps, first-run tour, pairing and update progress/errors. Preserve placeholders, links, numbers and confirmation meaning. Keep the existing setup choices and defaults.
3. **Games and videos:** translate CS2 tips, recording, clips and other game packages one area at a time. Keep user names, original chat and game terms separate from UI text.
4. **Appearance:** translate the paint studio, skins, eyes, bubble and overlay controls. Display names can change; saved material IDs, package IDs and file formats cannot.
5. **Maintenance documentation:** translate developer, build and security documents in separate passes. Historical changelog entries and raw diagnostics needn't be rewritten with each UI change.

## Before calling a slice translated

- Move strings into a shared, reviewable catalogue instead of introducing a second hard-coded UI.
- Preserve settings, stable IDs, bridge capabilities and untranslated user content. Don't migrate designs just to rename their controls.
- Check browser and native Windows surfaces, fallback behaviour and longer text at normal and small window sizes.
- Add meaningful checks for placeholder loss, missing entries and the selected-language flow when that flow exists. Documentation-only translation doesn't implement or test a language switch.
- Keep a clear list of which surfaces are still German. Don't describe planned work as available.

## Voice and terminology

TecMon speaks warmly and directly: “I can record that for you”, “Let's connect your browser”, “I'll wait until CS2 closes.” Errors should state the problem and next step. Avoid promises of perfect translation or universal anti-cheat approval.

| Concept | English | Current German label |
| --- | --- | --- |
| Main areas | Start / Games / Videos / Overlays / TecMon / Settings | Start / Spiele / Videos / Overlays / TecMon / Einstellungen |
| Display mode | Simple / Advanced | Einfach / Erweitert |
| Pairing | Connect Companion | Companion verbinden |
| Recording | Record in CS2 | In CS2 aufnehmen |
| Analysis | My Stats | Meine Stats |
| Creative tool | Paint studio | Malstudio |
| Apply a draft | Save | Speichern |
| Progress state | Waiting / Downloading / Verifying | Wartet / Wird geladen / Wird geprüft |
