# Musik in CS2-Videos (`video-music-v1`)

Nutzerwunsch 26.12.2026: Musik, die zum Video passt, ohne Rechteprobleme.

## Woher die Musik kommt

`tools/cs2-companion/video-music.mjs` berechnet jedes Stück aus Zahlen (Oszillatoren, Rauschen, Hüllkurven). Es gibt keine
Audiodateien, Samples, Modelle oder Downloads. Dadurch hat niemand anderes Rechte an der Musik, und Aufbau, Höhepunkt und
Schläge lassen sich genau auf den Schnitt legen. Fertige Bibliotheken haben wir verworfen:

- [NCS](https://ncs.io/UsagePolicy) erlaubt die Nutzung in eigenen Videos, aber nicht das Verändern über Schneiden hinaus
  und nennt keine Weitergabe mit einer Software.
- Sammlungen wie Pixabay oder CC0-Beats sind frei nutzbar, einzelne Stücke werden aber von Dritten bei Content-ID angemeldet.

Eine Garantie gegen falsche automatische Meldungen bei YouTube gibt auch eigene Musik nicht; das nie versprechen.

## Ablauf

1. Die Webseite schickt `branding.music` als `{ track, level, seed }`, nur wenn der Companion `video-music-v1` meldet.
   `cleanMusic()` lässt nur bekannte Stile (`MUSIC_TRACKS`), drei Lautstärken und eine Zahl von 0 bis 9999 durch.
2. Nach dem Rendern aller Teile kennt `finish()` die genauen Startzeiten (`starts` aus `rewindCuts()`/`crossfadeGraph()`).
   `musicScenes()` rechnet daraus Szenen und Kills in Videosekunden.
3. `planMusic()` wählt das Tempo und legt möglichst viele Kills auf einen Schlag (Tempo zwischen zwei Punkten höchstens 5 %
   anders, Tonhöhe gleich). Der erste Höhepunkt beginnt auf einem Kill, jeder Kill bekommt zusätzlich genau an seiner
   Stelle einen Akzent. Die Musik beginnt mit der ersten Szene und klingt ins Outro aus.
4. `mixMusic()` legt sie unter den Spielton: Schüsse drücken die Musik kurz weg, ein Limiter verhindert Übersteuern.

Schlägt die Berechnung fehl, entsteht das Video ohne Musik und das Protokoll nennt den Grund. Ohne Auswahl ist der Endschnitt
unverändert.

## Regeln für Änderungen

- Stile nur anhängen. Die Datei hat keine Importe und liegt gleich im Website-Repo (`lib/videoMusic/engine.mjs`, Hörprobe);
  beide Tests prüfen dieselbe Prüfsumme. Nur gemeinsam ändern.
- Gleicher Auftrag und gleiche Variante ergeben dieselbe Musik (kein `Math.random()`).
- Keine nachgebauten Melodien bekannter Stücke, keine fremden Namen.
- Nach Klangänderungen Lautheit (rund −14 LUFS vor dem Mischen), Spitzen unter 0 dBFS und eine Hörprobe prüfen.
