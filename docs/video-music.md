# Musik in CS2-Videos (`video-music-v1`)

Nutzerentscheid vom 31.12.2026: Die 22 Instrumentals des Nutzers, erstellt mit ChatGPT, kommen in die Videos. Man wählt den Titel auf
der Webseite im Demo-Manager, Schritt „Skins & Look“. Vorgewählt ist nichts.

## So passt das Video zur Musik

1. **Takt:** Tempo und erster Drop jedes Titels stehen fest im Katalog (`video-music-tracks.mjs`). Der Takt wird nicht geraten.
2. **Kills auf den Schlag:** `alignBeats()` macht das Spiel zwischen zwei Kills ein wenig schneller oder langsamer, bis jeder Kill auf einen
   Schlag oder halben Schlag fällt. Liegen Kills zu dicht zusammen, bleibt einer lieber daneben, als dass das Tempo auffällt. Es fällt
   nie ein Kill weg. Zeitlupe und Videostil laufen auf derselben Zeitachse, das Overlay ebenso.
3. **Start nach dem Intro:** Im Intro läuft nur dessen eigener Ton, in voller Lautstärke. Die Musik setzt mit der ersten Szene ein, im
   Querformat wie im Short (Nutzerwunsch 31.12.2026).
4. **Drop auf den ersten Kill:** `layMusic()` legt den Titel so, dass der Drop beim ersten Kill kommt. Kommt der Kill früh, fängt die Musik
   entsprechend später im Titel an. Ist das Video länger als der Titel,
   wiederholt er sich ab dem Drop in ganzen Takten mit kurzem Übergang. Titel mit leisem Ausklang springen vorher zurück (`loopEnd`).
5. **Mischung:** Bei jedem Kill gibt die Musik kurz nach, damit der Schuss hörbar bleibt. Am Ende blendet sie aus. Ein Begrenzer verhindert
   Übersteuern. „Leise“, „Normal“ und „Laut“ ändern nur das Verhältnis zum Spielton.
6. **Fehler:** Fehlt der Titel oder scheitert die Mischung, entsteht das Video ohne Musik. Das Protokoll nennt den Grund.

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
