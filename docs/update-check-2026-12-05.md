# Update-Prüfung am 5. Dezember 2026

Stand: Fix für 0.68.5 mit PR #185 gemergt (`a98e0aa`, 05.12.2026), Windows-/Ubuntu-CI
grün. Der Release-Build ist erfolgreich und v0.68.5 veröffentlicht; eine Installation ist nicht bestätigt.

## Beobachtet

- Installierter und laufender Companion: 0.68.3. Letztes installiertes Update
  laut update-result.json ebenfalls 0.68.3. CS2 läuft weiter.
- GitHub-Release v0.68.4 ist vollständig veröffentlicht, Release-Build grün.
  Die installierte checkUpdate-Funktion erkennt es korrekt.
- Separater Download mit der installierten downloadUpdate-Funktion gelingt:
  8.048.128 Bytes, SHA-256
  e0c48e270372f0fc52edb61ebc9c5aa6740db5f7aa702995a9421d3285be738a.
  Datei nur gespeichert, nicht ausgeführt.
- Der echte Browser-Update-Knopf deaktiviert sich zunächst während der Prüfung
  laufender Programme. Danach kommt „Update wartet: Zuerst Spiel, Clip-Puffer
  oder laufende Verarbeitung beenden.“ Kein neuer Installer wird gestartet.
- Das beweist keinen Netzwerkstillstand des ursprünglich gemeldeten Versuchs.
  Bisher zeigte das native Menü schon vor der Programmprüfung „wird geladen“;
  reale Bytezahlen wurden weder dort noch im Browser dargestellt.

## Änderung

Ein gemeinsamer Status unterscheidet checking, waiting, download, verify,
install und error. Download-Fortschritt stammt aus den tatsächlich empfangenen
Chunks. Die bisherige Größen-/Hashprüfung und Leerlauffrist bleiben erhalten.
Browser, immer sichtbare Statusleiste und natives Menü lesen denselben Stand.
Die Programmprüfung prüft CS2 zuerst. Auch ohne Video-Tools muss ein manueller
Versuch vor und nach dem Download den Spielschutz bestehen.

## Prüfung

Node-Regression: langsame fortlaufende Chunks, abgebrochener Stream-Stillstand,
keine Prüfsummenphase für einen unvollständigen Download, manuelles Update mit
laufendem CS2 ohne externe Tools, parallel abrufbarer 40-Prozent-Status während
offener Installationsanfrage sowie Freigabe der Aktiv-Sperre nach Downloadfehler.

Natives C# kompiliert. DesktopInteractionSelfTest erfolgreich: Prozent/MB im
Menü, konkreter CS2-Wartegrund und offenes Menü während des Updates. Synthetische
Testfenster, kein Eingriff in die laufende Spielpartie.

Im separaten lokalen Vorschau-Dienst mit temporärem Profil und synthetischem
Download sind Prozent/MB sichtbar; nach absichtlichem Testfehler bleibt der
Fehler in der Statusleiste und der Installieren-Knopf ist wieder aktiv.
Dieser Dienst kann keinen Installer starten. Keine installierten Programmdateien
oder Nutzereinstellungen ersetzt; keine Behauptung einer erfolgreichen Installation.

Vollsuite: 326 Tests, davon 324 erfolgreich und zwei bestehende plattformabhängig
übersprungen. Versionsprüfung 0.68.5 und git diff --check erfolgreich.
