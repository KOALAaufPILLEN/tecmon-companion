# Intro und Outro der CS2-Videos

Nutzerwunsch 29.12.2026 („ein neues intro und outro video … das man da auch eine auswahl hat“). Capability `title-looks-v1`, Kennungen in
`tools/cs2-companion/title-looks.mjs`. Die Webseite schickt `branding.titles` als `{ intro, outro }`; `cleanTitles()` lässt nur bekannte
Kennungen durch. Ohne Angabe bleibt `rewind`. Intro und Outro sind unabhängig voneinander wählbar.

| Kennung | Intro | Outro | Länge Intro / Outro |
| --- | --- | --- | --- |
| `rewind` „Rewind“ | Filmstreifen aus der eigenen Szene, spult zurück | Film läuft aus, Logo und Adresse | 5 / 5 s |
| `scope` „Visier“ | Zielfernrohr sucht, rastet ein, Schuss, Glas splittert und gibt Logo und Titel frei | ein Schuss trifft das letzte Bild, dahinter stehen Logo und Adresse, am Ende schließt sich das Zielfernrohr | 5 / 5 s |
| `holo` „Hologramm“ | Projektor baut TecMon aus Licht auf, die Szenen kreisen um ihn | das letzte Bild wird zum Hologramm, TecMon verschwindet im Projektor, Logo und Adresse | 5 / 5 s |
| `map` „Holo-Karte“ (`title-looks-v2`) | die Karte des Matches steigt als Hologramm aus dem Boden, die Kamera fliegt den echten Weg des Spielers bis zur ersten Szene | dieselbe Karte von oben, jeder gezeigte Kill mit Linie vom Schützen zum Getroffenen, dazu Kills, Kopfschüsse und der weiteste Treffer, dann Logo und Adresse | 5 / 5 s |
| `flash` „Kurz“ | schräge Streifen der eigenen Szene schlagen zusammen, der Titel kommt sofort | ein Schnitt teilt das letzte Bild, dahinter Logo und Adresse | 2,6 / 3,2 s |

- Alle zeichnen live über `public/rewind/draw.js` mit Bildern der eigenen Aufnahme, in Quer- und Hochformat. Gemeinsame Teile
  liegen in `kit.js`, je Look ein Modul (`scope.js`, `holo.js`, `flash.js`, `map.js`).
- Feste Texte sind englisch und stehen in `video-text.js`. `www.TecMon.Online` steht in jedem Intro und Outro.
- Die Töne sind reine Effekte ohne Musik und werden mit `node scripts/build-title-sounds.mjs` berechnet, keine fremden Aufnahmen.
- Fehlt Edge oder WebGL, entsteht wie bisher das einfache FFmpeg-Intro mit fünf Sekunden, egal welcher Look gewählt ist.
- Shorts reservieren weiter zweimal fünf Sekunden (`TITLE_SECONDS`), auch bei „Kurz“; 170 Sekunden bleiben für die Szenen.

## Holo-Karte (`map`)

Nutzerwunsch 01.01.2027 („ein intro und outro erstellst … mit den skills ein neues“, „schau bitte was du aus der demo rauslesen kannst“). Die
Webseite schickt dafür `branding.map`, geprüft in `cleanTitleMap()` (`title-map.mjs`): ein Raster mit der Höhe des Bodens, auf dem im Match jemand
stand, den Weg des Spielers und die gezeigten Kills. Nur Zahlen, keine Namen, kein Text, kein Kartenbild aus dem Spiel. Fehlt die Karte oder ist
sie nicht brauchbar, erscheint der Look „Rewind“; ein Video scheitert nie daran. Die Zahlen im Outro zählen nur, was im Video zu sehen war.

## Neuer Look

Kennung hinten in `TITLE_LOOKS` anhängen, neue Capability (`title-looks-v3`), Modul und Töne unter `public/rewind`, Eintrag in `draw.js` und
in `scripts/rewind-manifest.mjs`, danach `node scripts/rewind-manifest.mjs`. Höchstens fünf Sekunden, höchstens drei Blitze je Sekunde.
Auf der Webseite `lib/titleLooks.ts` und die Vorschauen unter `public/title-looks/` ergänzen.
