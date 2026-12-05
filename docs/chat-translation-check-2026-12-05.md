# Rumänische Chat-Grüße: Prüfung am 5. Dezember 2026

Stand: vorbereiteter Fix für 0.68.4, noch nicht gemergt oder installiert.

Der gemeldete Screenshot zeigt „salutare“ und „te pup“. Beide ergeben mit der
bisherigen Erkennung eine leere Sprachkennung (`unknown`), wodurch gar kein
Modellaufruf entsteht. „va pup“ wurde sogar als Vietnamesisch geraten.
Das ist kein nachgewiesener Engine-Absturz. Die installierte lokale API verlangte
Authentifizierung (HTTP 401); Einstellungen und laufende Prozesse wurden nicht verändert.

## Verfahren und Ergebnis

Windows, Bergamot 0.4.9 aus dem bestehenden lokalen Cache. `ensureModel()` prüft
Größe und SHA-256 aller verwendeten roen-/ende-Dateien. Netzabrufe im Prüflauf
explizit abgelehnt. Eigener temporärer Profilordner ohne CS2-Pfad; die Beispiele
gehen über `feed()` und dieselbe Warteschlange bis `messages()` durch. Kein
Spielstart, keine cfg-Dateien, kein Zugriff auf den Spielprozess. Originaltext
und Absender bleiben erhalten.

| Eingabe | Erkannte Sprache | Tatsächliche Ausgabe nach Deutsch |
| --- | --- | --- |
| salutare | ro | Gruß |
| te pup | ro | Ich küsse dich |
| va pup | ro | Ich küsse dich |
| Nu te pup. | ro | Ich küsse dich nicht. |
| salutare, te pup! :D | ro | Hallo, ich küsse dich! :D |

Alle fünf Zeilen erhalten `done`; die vollständige Nachricht wird gemeinsam
übersetzt. Es werden keine deutschen Übersetzungen im Code hinterlegt.

## Grenzen und Gegenproben

„salutare“ allein ist sprachlich mehrdeutig; im Chat wird es nun als rumänischer
Gruß eingeordnet. Italienische Sätze „salutare è importante“ und „questo è
salutare“ bleiben Italienisch. `te` allein bleibt unklar; `pup`, `@salutare`,
Links und typische CS2-Rufe werden nicht durch die neue Regel als Rumänisch
übernommen. Die enge Ergänzung `va pup` → `vă pup` erhält Verneinung, lässt
`va fi bine` und zitierte Beispiele unverändert und gilt nur bei Quellsprache ro.

Das Modell unterscheidet im Test bei `vă pup` die Plural-/Höflichkeitsform nicht
korrekt vom Singular. Das ist eine dokumentierte Modellgrenze, kein garantierter
universeller Übersetzungsfix. Allgemeiner Kontext über mehrere Nachrichten wird
nicht eingeführt. Sprachlicher Vergleich: [DEX: pupa](https://dexonline.ro/definitie/pupa/880770),
[Universität Timișoara: rumänische Grußformeln](https://ciccre.uvt.ro/sites/default/files/2023-06/qr_x_1_ilona_badescu_daniela_dinca.pdf).

24 gezielte Übersetzer-Tests erfolgreich. Vollsuite: 319 Tests, 317 erfolgreich,
zwei bestehende Tests plattformabhängig übersprungen; `version.mjs check` erfolgreich.
