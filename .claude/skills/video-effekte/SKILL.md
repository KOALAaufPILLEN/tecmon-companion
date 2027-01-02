---
name: video-effekte
description: "Effekte, Themen, Filmlooks, Übergänge sowie Intro und Outro der CS2-Videos entwerfen, verbessern und prüfen: eine starke Idee je Thema, Filmlook als Rezept, Tempo-Rampe um den Schuss, Bildbögen an echten Kills, Vorschauen für die Webseite. Nutzen bei „die Themen sind schlecht“, neuen Effekten in video-edit.mjs, video-layers.mjs oder video-tones.mjs und neuen Looks für Intro und Outro."
argument-hint: "[thema | effekt | filmlook | intro] [kennung]"
---

<!-- Auswahl und Ideen aus vier Sammlungen, alle MIT, für den Companion neu geschrieben, kein Code übernommen:
     viral-video-edit-skills (© 2026 BusyBee3333, Commit c397ea85), animeflow (© 2026 siyuan-liu31, b1f6eece),
     ClipIt (© 2026 Shashank Pandey, aa9ed0aa), claude-music-videos (© 2026 Bill Zhang, 82828cba).
     Seit 02.01.2027 dazu Handwerksregeln für Bewegung, Ton und Prüfung aus HyperFrames (Apache-2.0, © 2026 HeyGen, Inc.,
     Commit a0f3a35, skills/hyperframes/references), ebenfalls neu geschrieben, kein Code.
     Lizenztexte unter .claude/licenses/. Gefunden über die Liste zhuyansen/awesome-claude-video-skills. -->

# Video-Effekte

Regeln aus `AGENTS.md` („Videostil“) gehen vor. Das Wichtigste daraus: Auf dem Schuss liegt nichts, kein Kill wird weggeschnitten, höchstens drei
Blitze je Sekunde, das TecMon-Overlay bleibt unverändert, alles rechnet FFmpeg ohne Bilddateien.

## 1. Erst die Idee, dann der Filter

Schreib einen Satz: „Man sieht, wie …“. Beispiele, die funktionieren: „Das Licht zieht sich auf den Letzten zusammen“ (`clutch`), „Der Herzschlag
bremst das Bild vor dem Schuss“ (`pulse`). Beispiele, die durchgefallen sind: „Es regnet“, „alles golden“, „ein Rahmen darum“. Steht im Satz nur
Wetter, Farbe oder Rahmen, ist es kein Thema.

Je Thema genau:

1. **ein Filmlook**, für jede Szene gleich (außer beim Wechsel, siehe unten)
2. **eine starke Idee**, die den Kill erzählt (Tempo, Blick, Ton oder zweites Bild)
3. **ein Übergang**, der zur Idee passt
4. **viele passende Effekte** rund um dieselbe Idee, mindestens 10 je Szene (Nutzer 01.01.2027: „ich will mehr effekte im thema haben“), verteilt auf
   Aufbau vor dem Kill, Wucht danach, Takt der Musik und mindestens zwei Soundeffekte

Oder ein Thema, das **von Szene zu Szene wechselt** (`turns`, Nutzer 02.01.2027: „themen die bestimmte effekte durch gehen“): Grundlage aus Takt, Tempo
und Ton, dazu drei bis vier Sätze mit eigenem Look, Übergang und Bild. Die Looks unterscheiden sich deutlich, mindestens einer ist hell und klar (`vivid`,
`crisp`). Nie zwei Effekte zugleich, die das Bild zerteilen (`reframe`, `barbeat`, `multiply`, `split`, `slices`, `wall`), sonst erkennt man nichts mehr.

Nie: Wetter, Staub, Partikel oder eine gemalte Kugel (Nutzer 01.01.2027). Ein Effekt verändert das echte Spielbild, das Tempo oder den Ton, er klebt
nichts darauf.

Steigern: Der letzte oder besonderste Kill bekommt am meisten, die übrigen weniger (`peak()` in `video-layers.mjs`).

## 2. Filmlook (`video-tones.mjs`)

Ein Farbstich allein sieht billig aus. Rezept in dieser Reihenfolge:

| Schritt | Worauf achten |
|---|---|
| Filmkurve | tiefes Schwarz, weiche Lichter; Gegner im Schatten müssen erkennbar bleiben |
| Farben trennen | Schatten kühl, Lichter warm (oder umgekehrt), Haut und Waffe nicht verfärben |
| Licht | nur helle Stellen blühen weich auf |
| Rand | dunkler Rand, nie so stark, dass Radar oder Leben verschwinden |
| Korn | fein, in dunklen Stellen mehr als in hellen |

Mindestens an drei Szenen ansehen: hell draußen, dunkel drinnen, Smoke im Bild.

## 3. Tempo um den Schuss (`video-edit.mjs`)

- Kurz vor dem Schuss schneller werden (1 bis 4 Bilder), **beim Schuss normal**, danach weich in die Zeitlupe (0,35 bis 0,5).
- Ein ruhiger Moment davor macht den Kill stärker als jeder Effekt darauf: Bild fast still, Ton dumpf (`inhale`, `silence`).
- Zoom läuft weich aus (schnell rein, langsam zur Ruhe) und zielt auf den Gegner, wenn die Demo ihn kennt (`hit.aim`), sonst auf die Mitte.
- Unschärfe muss vor dem Schuss weg sein.
- Ruhige Teile dürfen länger stehen, in schnellen Teilen reichen harte Schnitte.

## 4. Übergänge

Nur am Anfang und Ende einer Szene. Die Bewegung geht in dieselbe Richtung weiter wie das Bild davor. Ein Thema benutzt einen Übergang durchgehend.

- Der Schnitt liegt auf dem schnellsten Bild der Bewegung, mit gleicher Richtung und gleichem Tempo auf beiden Seiten.
- Schnelle Bewegung dauert 0,3 bis 0,6 Sekunden und ist dort am unschärfsten, wo sie am schnellsten ist.
- Ankommen läuft lang aus, Verschwinden ist etwa halb so lang.
- Wirkt es unruhig, zuerst ein Drittel der Bewegung wegnehmen, statt einen weiteren Effekt dazuzulegen.

## 4a. Takt und Ton

- Schläge immer aus der Nummer rechnen (`zero + k * beat`), nie gerundete Abstände aufaddieren, sonst läuft das Bild der Musik davon.
- Ein Schnitt passt auf jeden Schlag, ein Wechsel des ganzen Aufbaus (`turns`, zweites Bild) gehört auf den Taktanfang.
- Jeder Soundeffekt braucht einen Grund, den man sieht. Seine erste laute Stelle kommt höchstens ein Bild nach dem Bild, nie davor. Ausnahme ist
  der Anlauf: Er endet wie bisher vor dem Schuss.
- Derselbe Klang bei jedem Schnitt verrät die Vorlage: für wiederholte Töne zwei bis drei Fassungen abwechseln.
- Bass unter 150 Hz hört man am Handy nicht. Jeder tiefe Effekt braucht Obertöne; mit Hochpass bei 200 Hz nachmessen.
- Fertiges Video: Spitze höchstens −1 dBTP nach dem Komprimieren, Lautheit etwa −16 bis −14 LUFS (`ebur128=peak=true`).

## 5. Angaben aus der Demo nutzen

`demo-moments.mjs` liefert: allein gegen wie viele, Lebenspunkte, Art, Entfernung und Drehung je Kill, Ort des Gegners im Bild. Ein Effekt, der
darauf hört, wirkt gewollt statt aufgesetzt. Ohne diese Angaben muss er trotzdem gut aussehen. Nie eine Zahl daraus einblenden.

## 6. Intro und Outro

Etwas zeigen, das nur dieses Match hat (Weg, Karte, eigene Szenen), nicht nur das Logo drehen. Höchstens fünf Sekunden, Adresse und Logo am Ende
lesbar mindestens eine Sekunde, im Hochformat eigene Aufteilung. Schrift kommt ganz zur Ruhe und steht dann 0,5 Sekunden plus 0,3 je Wort. Ablauf für neue Looks: `docs/title-looks.md`.

## 7. Prüfen

1. Clip rechnen: `TECMON_DESIGNS=<json> TECMON_MOMENTS=scripts/preview-moments.json TECMON_ONLY=design-<id> node scripts/preview-video-edit.mjs …`,
   dasselbe mit `TECMON_SHORT=1`. Quelle nur die bereinigte Szene des Betreibers.
2. Bildbogen aus 9 bis 12 Bildern ansehen: je Kill eins davor, eins auf dem Schuss, eins danach, dazu Anfang und Ende der Szene.
3. Ohne den Namen zu kennen sagen, was das Thema macht. Klappt das nicht, ist die Idee zu schwach.
4. Alle Themen nebeneinander auf einen Bogen: Sehen zwei gleich aus, wird eins ersetzt.
5. Bild auf dem Schuss vergrößern: Mündungsfeuer, Treffer und Gegner genau so sichtbar wie im Original?
   Dazu jeden Schnitt als Streifen von 0,2 Sekunden davor bis danach und einen Bogen in Handybreite (360 Pixel).
6. Ton messen: Der Kill ist nie leiser als ohne Effekt, nichts übersteuert, Soundeffekte sind auch mit Musik zu hören.
7. `node --test tools/cs2-companion/test/video-edit.test.mjs`, danach Vorschauen und YouTube-Videos neu bauen (`docs/video-edit.md`).

Befunde so notieren: Zeit, Stelle im Bild, was stört, genaue Änderung. Erst Fehler, dann Geschmack.

Ergebnis an den Nutzer: kurzes Video und Bildbogen, dazu offen, was nur gerechnet und nicht in CS2 aufgenommen wurde.
