# Claude-Agenten und Skills im Companion (`.claude/`)

Stand 18.12.2026 (Nutzerentscheid: aus [Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios)
alle sechs vorgeschlagenen Rollen übernehmen; die Webseite hat ihre eigenen Dateien im Repository `tecmon`).
Quelle: Commit `abc0de7` vom 09.11.2026, Lizenz MIT (© 2026 Donchitos), Text in
`.claude/licenses/claude-code-game-studios-MIT.txt`. Die Dateien sind **für den Companion umgeschrieben**, nicht
unverändert kopiert; jede nennt ihre Vorlage im Kopf. Sie werden nicht ausgeliefert (weder Installer noch Update).

## Was es gibt

| Art | Name | Wofür |
|---|---|---|
| Agent | `performance-analyst` | CPU/Speicher von Figur, Dienst, Übersetzern und Texterkennung gegen die Budgets in `AGENTS.md` |
| Agent | `qa-tester` | Testfälle, `node:test`-Tests, native Selbsttests, reproduzierbare Fehlerberichte |
| Agent | `localization-lead` | Kataloge `public/i18n`, Platzhalter, Längen, Stand in `docs/localization.md` |
| Agent | `security-engineer` | Bridge, Downloads mit Hash, Prozessstarts, Dateien, GSI- und Anti-Cheat-Grenzen, Datenschutz |
| Skill | `perf-profile` | Messablauf mit Budget-Tabelle und PC-Anleitung |
| Skill | `playtest-report` | PC-Rückmeldungen ordnen bzw. Testrunde nach einem Release vorbereiten |
| Skill | `localize` | Fest eingebaute Texte finden, Kataloge prüfen, Stand je Sprache |
| Skill | `security-audit` | Sicherheitsprüfung mit Befundliste nach Schwere |
| Skill | `soak-test` | Langzeittest auf Lecks in Dienst, Figur, Übersetzer und Clip-Puffer |

## Bewusst weggelassen

- **Hooks, `settings.json`, Regeln und Skripte** aus der Vorlage: würden Commits, Pushes oder Lesezugriffe prüfen
  oder blockieren.
- **Studio-Ablauf** (Gates, Sprints, Epics, GDD-Pflicht): Regeln stehen hier in `AGENTS.md`.
- **Engine-Spezialisten**, Erzählung, Audio, Live-Ops, Community, Release-Manager: kein Bedarf; Releases laufen
  über `BUILDING.md` und die CI.
- Trainer-Rollen (Bots, Gameplay, Wirtschaft, 3D-Optik) gehören zur Webseite und liegen dort.

## Regeln für diese Dateien

- `AGENTS.md` geht immer vor; Agenten und Skills verweisen darauf statt Regeln zu wiederholen.
- Neue Agenten/Skills nur für wiederkehrende Aufgaben, auf Deutsch, mit echten Pfaden aus diesem Repository.
  Übernommene Fremdinhalte nennen Quelle und Lizenz im Kopf.
- Keine Hooks oder Einstellungen, die Werkzeuge sperren oder Abläufe verändern, ohne eigenen Nutzerentscheid.
- Neue Einträge in der Tabelle oben eintragen.
