# Claude-Agenten und Skills im Companion (`.claude/`)

Stand 18.12.2026 (Nutzerentscheid: aus [Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios)
alle sechs vorgeschlagenen Rollen übernehmen; die Webseite hat ihre eigenen Dateien im Repository `tecmon`).
Quelle: Commit `abc0de7` vom 09.11.2026, Lizenz MIT (© 2026 Donchitos), Text in
`.claude/licenses/claude-code-game-studios-MIT.txt`. Die Dateien sind **für den Companion umgeschrieben**, nicht
unverändert kopiert; jede nennt ihre Vorlage im Kopf. Sie werden nicht ausgeliefert (weder Installer noch Update).

Seit 26.12.2026 (Nutzerwunsch: aus [ECC](https://github.com/affaan-m/ECC) übernehmen, was wir nutzen können) kommen
drei Dateien und eine Ergänzung aus ECC dazu, Commit `88e768f` vom 23.12.2026, Lizenz MIT (© 2026 Affaan Mustafa), Text
in `.claude/licenses/ecc-MIT.txt`. Ebenfalls umgeschrieben; der Installer von ECC wurde nicht benutzt.

Seit 01.01.2027 (Nutzerwunsch: „schau was passt für uns und nimm dir die skills“, Liste
[awesome-claude-video-skills](https://github.com/zhuyansen/awesome-claude-video-skills)) gibt es dazu den Skill `video-effekte`. Er ist neu
geschrieben und fasst zusammen, was für unsere Videos passt: viral-video-edit-skills (Commit `c397ea85`, © 2026 BusyBee3333), animeflow
(`b1f6eece`, © 2026 siyuan-liu31), ClipIt (`aa9ed0aa`, © 2026 Shashank Pandey) und claude-music-videos (`82828cba`, © 2026 Bill Zhang), alle MIT,
Texte in `.claude/licenses/`. Code, Skripte und Installer daraus wurden weder übernommen noch ausgeführt.

Seit 02.01.2027 (Links des Nutzers) stehen in `video-effekte` zusätzlich Handwerksregeln für Übergänge, Takt, Ton und Prüfung nach
[HyperFrames](https://github.com/heygen-com/hyperframes) (Commit `a0f3a35`, Apache-2.0, © 2026 HeyGen, Inc., Text in `.claude/licenses/`), neu geschrieben.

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
| Skill | `security-audit` | Sicherheitsprüfung mit Befundliste nach Schwere (Punkte 8–10 seit 26.12.2026 aus ECC) |
| Skill | `soak-test` | Langzeittest auf Lecks in Dienst, Figur, Übersetzer und Clip-Puffer |
| Agent | `code-reviewer` | Prüft `.mjs` und `TecMon.cs` (C# 5) vor dem Merge gegen `AGENTS.md` (seit 26.12.2026, aus ECC) |
| Agent | `silent-failure-hunter` | Findet still verschluckte Fehler, hängende Sperren, Startwege ohne Rückmeldung (seit 26.12.2026, aus ECC) |
| Skill | `e2e-test` | Companion-Seite mit Playwright im unsichtbaren Browser bei 980 und 470 px prüfen (seit 26.12.2026, aus ECC) |
| Skill | `video-effekte` | Effekte, Themen, Filmlooks, Intro und Outro der CS2-Videos entwerfen und am Bild prüfen (seit 01.01.2027) |

## Bewusst weggelassen

- **Hooks, `settings.json`, Regeln und Skripte** aus der Vorlage: würden Commits, Pushes oder Lesezugriffe prüfen
  oder blockieren.
- **Studio-Ablauf** (Gates, Sprints, Epics, GDD-Pflicht): Regeln stehen hier in `AGENTS.md`.
- **Engine-Spezialisten**, Erzählung, Audio, Live-Ops, Community, Release-Manager: kein Bedarf; Releases laufen
  über `BUILDING.md` und die CI.
- Trainer-Rollen (Bots, Gameplay, Wirtschaft, 3D-Optik) gehören zur Webseite und liegen dort.

Aus ECC zusätzlich weggelassen (geprüft 26.12.2026): Hooks, `rules/` und Installer (würden jede Sitzung laden oder
Abläufe ändern), `security-reviewer` als eigener Agent (deckt `security-engineer` ab), `windows-desktop-e2e` (die
nativen Selbsttests prüfen die Figur genauer), `rust-reviewer` (der Rewriter ändert sich selten; bei Bedarf
nachholen), `/astra-review` (schickt Code an Dritte) und Sprachen, die der Companion nicht nutzt.

Aus der Video-Liste weggelassen (geprüft 01.01.2027): Werkzeuge, die Videos von einer KI erzeugen lassen (unsere Bilder kommen aus der Demo),
Dienste mit fremdem Konto oder Hochladen, Untertitel- und Sprecherwerkzeuge, Remotion- und Browser-Renderer (der Companion rechnet mit FFmpeg) sowie
Sammlungen ohne Lizenz.

Aus den drei Video-Links weggelassen (gelesen 02.01.2027, nichts davon ausgeführt):

- **HyperFrames als Renderer, Skills und Bausteine:** macht aus Webseiten Videos, vor allem Werbung, Oberflächen und Schrift. Der Companion hat mit Edge
  und FFmpeg schon beides, die Übergänge gibt es bei uns ähnlich. Dazu kämen Nutzungsstatistik, teils ein HeyGen-Konto und GSAP mit eigener Lizenz.
- **[claude-ffmpeg-skill](https://github.com/ychoi-kr/claude-ffmpeg-skill)** (MIT): Grundrezepte für FFmpeg, die der Companion längst kann. Hochformat dort
  mit schwarzen Balken, unser Short füllt das Bild.
- **[claude-video-effects](https://github.com/vibha-ramprakash/claude-video-effects):** Effekte rund um ein Gesicht vor der Kamera. Die Lizenz (PolyForm
  Noncommercial, im README noch Shield) verbietet den Einbau in ein Programm. Nichts daraus übernehmen, auch nicht umgeschrieben.

## Regeln für diese Dateien

- `AGENTS.md` geht immer vor; Agenten und Skills verweisen darauf statt Regeln zu wiederholen.
- Neue Agenten/Skills nur für wiederkehrende Aufgaben, auf Deutsch, mit echten Pfaden aus diesem Repository.
  Übernommene Fremdinhalte nennen Quelle und Lizenz im Kopf.
- Keine Hooks oder Einstellungen, die Werkzeuge sperren oder Abläufe verändern, ohne eigenen Nutzerentscheid.
- Neue Einträge in der Tabelle oben eintragen.
