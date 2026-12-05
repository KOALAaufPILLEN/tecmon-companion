# Rumänische Chat-Grüße: Prüfung am 5. Dezember 2026

Stand: Fix für 0.68.4 mit PR #183 gemergt (`a0167ea`, 05.12.2026), Windows- und
Ubuntu-CI grün. Release v0.68.4 ist veröffentlicht; eine Installation ist nicht bestätigt.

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

26 gezielte Übersetzer-Tests erfolgreich. Vollsuite: 321 Tests, 319 erfolgreich,
zwei bestehende Tests plattformabhängig übersprungen; `version.mjs check` erfolgreich.


## Alle stabilen Sprachmodelle abgleichen

Am 05.12.2026 den offiziellen [Mozilla-Remote-Settings-Katalog](https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models/records) gelesen: 742 Dateieninträge, 114 Richtungen für Windows Release. Leere Filter sowie der Windows erlaubende Android-Filter wurden berücksichtigt; Nightly-/Beta-only-Einträge ausgeschlossen. Alle 114 Richtungen sind nach der Ergänzung erreichbar; automatisch geprüft sind auch alle 58 × 57 unterschiedlichen Quell-/Zielkombinationen.

Die bisherigen 57 Sprachen sind bereits auswählbar. Hinzu kommt die traditionelle chinesische Schriftvariante (zh-Hant), insgesamt 58 Optionen. zh bleibt vereinfachtes Chinesisch, gespeicherte Einstellungen behalten ihre Bedeutung. Die zwei zusätzlichen Modelle stammen aus Firefox Release 2.0 mit festen URLs, Bytezahlen und SHA-256 im Quellcode. Die produktive Anwendung lädt keinen dynamischen Katalog. Maltesisch und Nynorsk liegen dort nur einseitig als Nightly 1.0a1 vor.

Echte Bergamot-Engine 0.4.9: neue Dateien zunächst über ensureModel heruntergeladen und auf Größe/Hash geprüft, danach Netzabrufe im Übersetzungslauf gesperrt. Eigenes temporäres Profil, nur synthetische Nachrichten, kein CS2-Pfad und keine CFG-Ausgabe.

| Richtung | Eingabe | Echte Modellausgabe |
| --- | --- | --- |
| zh-Hant → en → de | 請等我，我們一起玩遊戲。 | Bitte warten Sie auf mich, wir spielen das Spiel zusammen. |
| de → en → zh-Hant | Bitte warte auf mich, wir spielen zusammen. | 請等我,我們一起玩。 |

Beide neuen Richtungen funktionieren; eingehende Nachricht besitzt Status done und Sprache zh-Hant, eigene Antwort written=false. Originaltext bleibt erhalten. Regression prüft beide Cache-Richtungen mit vollständigen Sprachkennungen und Wiederverwendung des geprüften Caches. Keine erneute Qualitätsprüfung sämtlicher bestehender 112 Modelle; vollständige Routenabdeckung ist kein Qualitätsversprechen. Gemeinsame Han-Zeichen bleiben bei zh, japanische Kana gewinnen weiter.
