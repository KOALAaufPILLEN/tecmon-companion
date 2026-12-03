# Skins, Augen und Darstellung · 0.65.0

Stand 04.12.2026: PR #166 auf main gemergt (`d4ce3c1`), Windows-/Ubuntu-CI grün. Release-Veröffentlichung und Installation separat prüfen.

## Texturen

`paint_sheet.py` wählt pro Texel die stärkste sichtbare orthogonale Ansicht. Tiefenprüfung und Modellteil müssen passen;
Lücken werden innerhalb desselben Teils gefüllt. Mesh und UV-Layout bleiben erhalten. `FaceGeometry` schließt Ohr-UVs
im Gesichtsrechteck aus. Kaiju-Zähne werden nur auf den vorderen Kiefer gebacken; zusätzliche LED-Zähne sind editierbar.
Alte Paketbytes bleiben unverändert, neue Motive/Revisionen erhalten neue IDs. Der Modell-Download ändert sich durch den
neuen klassischen Kaiju-Slot. Eigene Entwürfe werden nicht migriert.

32 Skins wurden in echten Windows-Renderbildern geprüft: vorn, seitlich, hinten, UV und Ohransätze. Der native Test prüft
zusätzlich LED-Isolation, Blick/Blinzeln, Export/Import, Galerie und Desktop-Parität. Einzelbefunde und Bildbögen:
[review.json](../scripts/figure-3d/skin-packs-v2/review.json).
Original-Prompts und Generator-Informationen: [prompts.json](../scripts/figure-3d/skin-packs-v2/prompts.json),
Einzelquellen unter `scripts/figure-3d/skin-packs-v2/sources/`; PNG-Originale verlustfrei im dortigen `source-archive`.

## Augen-Downloads

Native Vorlage mit `--figure-eye-preview <ordner>` exportieren, anschließend
`python scripts/figure-3d/build_eye_packs.py --work <ordner>` ausführen.
Zehn feste Pakete unter `assets/figure-eyes-v1`; Katalog und Vorschauen unter `public/figure-eyes` im Companion.
Der lokale Dienst lädt nur feste URLs, prüft Größe/SHA-256 und speichert atomar. Auswahl kopiert 48×32 RGBA-Pixel
in den bestehenden Gesichtsentwurf. Rückgängig funktioniert; erst Speichern übernimmt. Download entfernen erhält den
Entwurf und die gespeicherten Augen. Augen-, Hüllen- und Effekt-Einstellungen sind unabhängig.

## Darstellung

`desktop-settings.mjs` speichert Figurgröße (50–200 %), Blasen-/Chatgröße (75–175 %), Blasenform (classic/round/flat),
Hintergrund-, Akzent- und Textfarbe (sechs Hex-Zeichen) sowie Leuchten. Änderungen werden serialisiert gespeichert.
Drei Regler, vier Farbvorlagen und individuelle Farben unter Einstellungen → Figur, Ansicht und Autostart.
Native Darstellung skaliert High-/Low-Figur, Blase und Chat unabhängig und berücksichtigt Monitorgrenzen.

`AppearanceSelfTest.cs` prüft Download/Auswahl/Rückgängig/Speichern/Entfernen mit echter WinForms-Galerie sowie Größen
und Blasenformen/-farben. `PaintStudioSelfTest.cs` und die vollständige Galerieprüfung bleiben zusätzlich aktiv.
Browser-Prüfung mit isoliertem Profil: Farbvorlage und Figurgröße ändern, Seite neu laden und Persistenz bestätigen.
Eine echte Nutzerinstallation wurde dabei nicht verändert.
