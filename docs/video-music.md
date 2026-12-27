# Musik in CS2-Videos

Nutzerwunsch 26. und 27.12.2026: Musik, die zum Video passt, und ein Video, das auf den Song geschnitten ist.
Es gibt drei Quellen: freie Songs, eigene Songs (`video-songs-v1`) und berechnete Musik (`video-music-v1`). Dazu kommt der
Videostil (`video-edit-v1`).

## Freie und eigene Songs

- Katalog: acht Titel von Kevin MacLeod ([incompetech.com](https://incompetech.com/)), Lizenz
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Laut [FAQ](https://incompetech.com/music/royalty-free/faq.html)
  auch in monetarisierten YouTube-Videos erlaubt, wenn die Quelle genannt wird. Die Webseite schreibt sie in die Beschreibung.
- Die Dateien liegen mit Herkunft unter `assets/video-songs-v1/`. Der Companion lädt einen Titel erst bei Auswahl vom
  festen Commit und prüft Größe und SHA-256.
- Eigene Songs schickt der Browser an `POST /bridge/song` (höchstens 25 MB, 20 Sekunden bis 10 Minuten). Sie bleiben auf dem PC.
  Ob man den Song verwenden darf, muss man selbst wissen.
- [NCS](https://ncs.io/UsagePolicy) kommt nicht in den Katalog, weil die Regeln keine Weitergabe mit einer Software erlauben.
- `song-beats.mjs` bestimmt Tempo, Schläge und Höhepunkte lokal. Es gibt keine Abfrage bei Musikdiensten.

## Videostil

`planEdit()` kennt Kills und Szenen in Sekunden und die Schläge des Songs. Er wählt den Ausschnitt des Songs, kürzt Vor- und
Nachlauf und passt das Tempo zwischen zwei Kills leicht an, damit Schnitte und Kills auf Schlägen liegen. Passt ein Kill nicht,
läuft er im normalen Tempo mit. Kein Kill wird weggeschnitten.

| Stil | Wirkung |
| --- | --- |
| `clean` „Im Takt“ | Schnitt auf den Schlägen, kleiner Zoom und Blitz beim Kill |
| `cinema` „Kino“ | dazu Balken bei Höhepunkten, langsame Fahrt, Filmfarben, dunkler Rand |
| `hard` „Hart“ | dazu starker Zoom, Wackeln, Unschärfe und wechselnde Farben |

Zeitlupe: `off`, `few` (letzter Kill je Szene), `some` (dazu Kopfschüsse), `all`. Sie wiederholt Bilder der Aufnahme mit 60 Bildern
je Sekunde. Wird ein Short dadurch länger als 3 Minuten, entsteht er ohne Zeitlupe.

Das TecMon-Overlay liegt als zweite Videospur in den Szenen und wird nach allen Effekten aufgelegt. Karte, Webadresse und Logo
bleiben so immer scharf, farbig und über den Balken.

## Berechnete Musik (`video-music-v1`)

`tools/cs2-companion/video-music.mjs` berechnet jedes Stück aus Zahlen (Oszillatoren, Rauschen, Hüllkurven). Es gibt keine
Audiodateien, Samples, Modelle oder Downloads. Dadurch hat niemand anderes Rechte an der Musik, und Aufbau, Höhepunkt und
Schläge lassen sich genau auf den Schnitt legen. Warum sie zusätzlich bleibt:

- [NCS](https://ncs.io/UsagePolicy) erlaubt die Nutzung in eigenen Videos, aber nicht das Verändern über Schneiden hinaus
  und nennt keine Weitergabe mit einer Software.
- Sammlungen wie Pixabay oder CC0-Beats sind frei nutzbar, einzelne Stücke werden aber von Dritten bei Content-ID angemeldet.

Eine Garantie gegen falsche automatische Meldungen bei YouTube gibt auch eigene Musik nicht; das nie versprechen.

## Ablauf der berechneten Musik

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
