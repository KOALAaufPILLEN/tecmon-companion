# WebP-Decoder für die Granaten-Pakete

Windows/GDI+ kann WebP nicht auf jedem PC lesen. Damit die TecMon-Sprechblase die Bilder der Granaten-Pakete zeigen kann,
wandelt der lokale Dienst sie mit dem Decoder aus `@jsquash/webp` 1.5.0 um (Apache-2.0, enthält libwebp, BSD-3-Clause).

- Quelle: https://registry.npmjs.org/@jsquash/webp/-/webp-1.5.0.tgz (Projekt https://github.com/jamsinclair/jSquash)
- Übernommen: nur `codec/dec/webp_dec.js` und `codec/dec/webp_dec.wasm`, beide unverändert, zusammen in
  `tools/cs2-companion/webp-decoder.mjs`. Der Encoder ist nicht enthalten, zur Laufzeit wird nichts nachgeladen.
- Erzeugen: `node scripts/build-webp-decoder.mjs <ausgepacktes npm-Paket>`; das Skript prüft die SHA-256 beider Dateien.
- Lizenzen: `LICENSE` (jSquash) und `LICENSE-libwebp` (libwebp), im Installer in `THIRD-PARTY-NOTICES.txt`.
