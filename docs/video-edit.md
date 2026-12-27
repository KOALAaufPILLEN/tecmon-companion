# Videostil in CS2-Videos

Nutzerwunsch 27.12.2026 (Vorbild expose.gg, nur die Schnittidee). Capability `video-edit-v1`, Code in
`tools/cs2-companion/video-edit.mjs`. Die Webseite schickt `branding.edit` als `{ style, slow }`; `cleanEdit()` lässt nur bekannte
Kennungen durch. Ohne Angabe bleibt der Endschnitt unverändert.

| Stil | Wirkung |
| --- | --- |
| `clean` „Ruhig“ | kleiner Zoom und kurzer Blitz beim Kill |
| `cinema` „Kino“ | dazu Balken und Filmfarben in der Zeitlupe, langsame Fahrt, dunkler Rand |
| `hard` „Hart“ | dazu starker Zoom, Wackeln, Unschärfe, wechselnde Farben und knappere Szenen |

Zeitlupe: `off`, `few` (letzter Kill je Szene), `some` (dazu Kopfschüsse), `all`. Sie wiederholt Bilder der Aufnahme mit 60 Bildern
je Sekunde. Wird ein Short dadurch länger als 3 Minuten, entsteht er ohne Zeitlupe.

## Ablauf

1. `editScenes()` rechnet die Kills je Szene aus dem geprüften Auftrag in Sekunden um.
2. `planEdit()` legt Zeitlupe und Schnitt fest. Nur „Hart“ kürzt: höchstens 2,6 Sekunden Vorlauf vor dem ersten und
   2,4 Sekunden nach dem letzten Kill. Deathcams und Szenen mit eigenem Kamera-Intro behalten ihren Vorlauf.
3. `editGraph()` baut daraus feste FFmpeg-Filter. Zwischen zwei Blitzen liegen mindestens 0,36 Sekunden.
4. Das TecMon-Overlay liegt als zweite Videospur in den Szenen und wird nach allen Effekten aufgelegt. Karte, Webadresse und Logo
   bleiben so immer scharf, farbig und über den Balken.

Scheitert dieser Weg, entsteht das Video im normalen Schnitt und das Protokoll nennt den Grund.

## Keine Musik

Nutzerentscheid 27.12.2026: TecMon legt keine Musik unter Videos. Freie Songs passten dem Nutzer nicht zum Stil. Songs aus
Streamingdiensten gehen nicht: Spotify verbietet Apps die Verbindung mit Videos
([Developer Policy](https://developer.spotify.com/policy)), und YouTube sperrt Shorts über einer Minute mit aktivem
Urheberrechtsanspruch ([YouTube-Hilfe](https://support.google.com/youtube/answer/13053317)). Wer Musik möchte, legt sie selbst unter die
fertige Datei.
