# Musik in CS2-Videos (`video-music-v1`)

Nutzerentscheid vom 31.12.2026: Die 22 Instrumentals des Nutzers, erstellt mit ChatGPT, kommen in die Videos. Man wählt den Titel auf
der Webseite im Demo-Manager, Schritt „Skins & Look“. Vorgewählt ist nichts.

## So passt das Video zur Musik

1. **Takt und Akzente:** Tempo, erster und zweiter Drop sowie elf starke Akzente je Titel (`hits`) stehen fest im Katalog
   (`video-music-tracks.mjs`). Sie stammen aus der Sync-Anleitung des Nutzers vom 31.12.2026 und werden nicht geraten.
2. **Der hörbare Schuss zählt:** Der Kill-Tick der Demo kommt 30 bis 70 ms nach dem Schuss. `shot-onset.mjs` sucht den Schuss jedes Kills
   deshalb in der Tonspur der Aufnahme, und dieser Moment kommt auf die Musik. Bild und Knall bleiben zusammen, es gibt keinen festen
   Versatz. Zeitlupe und Standbild beginnen erst mit dem Treffer, sonst verlöre der Knall seinen Anschlag. Ist ein Schuss nicht klar zu hören, gilt der übliche Vorsprung der anderen Kills im selben Video.
3. **Kills auf die Musik:** `alignParts()` macht das Spiel zwischen zwei Kills ein wenig schneller oder langsamer, bis jeder Kill auf
   einem starken Akzent liegt, sonst auf einem Schlag oder halben Schlag. Gerechnet wird für das ganze Video auf einmal. Liegen Kills zu
   dicht zusammen, bleibt einer lieber daneben, als dass das Tempo auffällt. Es fällt nie ein Kill weg. Zeitlupe und Videostil laufen
   auf derselben Zeitachse, das Overlay ebenso.
4. **Start nach dem Intro:** Im Intro läuft nur dessen eigener Ton, in voller Lautstärke. Die Musik setzt mit der ersten Szene ein, im
   Querformat wie im Short (Nutzerwunsch 31.12.2026). Ebenso endet sie mit der letzten Szene: Im Outro läuft wieder nur dessen Ton.
5. **Zweiter Drop auf den ersten Kill:** `layMusic()` legt den Titel so, dass der zweite, größere Drop beim ersten Kill kommt. Kommt der
   Kill früh, fängt die Musik entsprechend später im Titel an. Ist das Video länger als der Titel, springt er am Ende einer ganzen
   Phrase (vier Takte) zum ersten Drop zurück und bleibt im Takt. Titel mit leisem Ausklang springen vorher zurück (`loopEnd`).
6. **Mischung:** Bei jedem Kill gibt die Musik kurz nach, damit der Schuss hörbar bleibt. Zum Ende der letzten Szene blendet sie aus, möglichst
   erst nach dem letzten Kill. Ein Begrenzer verhindert
   Übersteuern. „Leise“, „Normal“ und „Laut“ ändern nur das Verhältnis zum Spielton.
7. **Fehler:** Fehlt der Titel oder scheitert die Mischung, entsteht das Video ohne Musik. Das Protokoll nennt den Grund.

## Mehrere Songs in einem Video (`video-music-v2`)

`sequences[].track` nennt für eine Szene einen anderen Titel als `branding.music`, nur neben einer gewählten Musik. `songSpans()` macht daraus Abschnitte:
Jeder hat eigenen Takt, eigene Akzente und seinen zweiten Drop auf seinem ersten Kill. Ein Spielerwechsel gehört noch zum Song davor. Mehr als `MAX_SONGS`
(24) Wechsel gibt es nicht, dann läuft der Hauptsong durch. Lautstärke, Ducking und Grenzen gelten für alle Songs gemeinsam (`mixSongs()`).

## Woher die Dateien kommen

Die Titel liegen als AAC unter `assets/video-music-v1/`. Der Companion lädt nur den gewählten Titel (etwa 1 MB) von einem festen Commit,
prüft Größe und SHA-256 und behält ihn im Ordner `Musik` seines Profils. Installer und Update enthalten keine Musik.

## Rechte

- Nach den [Nutzungsbedingungen von OpenAI](https://openai.com/policies/eu-terms-of-use/) gehört die Ausgabe dem Nutzer. Andere können
  ähnliche Ergebnisse bekommen, deshalb sind die Titel nicht als einmalig oder von Menschen komponiert zu bezeichnen.
- Die Webseite nennt den Titel mit KI-Hinweis in der Beschreibung und setzt beim Hochladen die Angabe
  [`status.containsSyntheticMedia`](https://developers.google.com/youtube/v3/docs/videos).
- Ein Content-ID-Anspruch lässt sich trotzdem nicht ausschließen.
- Freie Songs hatte der Nutzer am 27.12.2026 abgelehnt. Streamingdienste gehen nicht: Spotify verbietet Apps die Verbindung mit Videos
  ([Developer Policy](https://developer.spotify.com/policy)), und YouTube sperrt Shorts über einer Minute mit aktivem Anspruch
  ([YouTube-Hilfe](https://support.google.com/youtube/answer/13053317)).
