# Videostil in CS2-Videos

Nutzerwunsch 27.12.2026 (Vorbild expose.gg, nur die Schnittidee). Capability `video-edit-v1`, Code in
`tools/cs2-companion/video-edit.mjs`. Die Webseite schickt `branding.edit` als `{ style, slow }`; `cleanEdit()` lässt nur bekannte
Kennungen durch. Ohne Angabe bleibt der Endschnitt unverändert.

| Stil | Wirkung |
| --- | --- |
| `clean` „Ruhig“ | kleiner, weicher Zoom nach dem Kill, kurzer heller Akzent am Szenenschnitt |
| `cinema` „Kino“ | dazu Balken und Filmfarben in der Zeitlupe, langsame Fahrt, dunkler Rand |
| `hard` „Hart“ | wie „Kino“, dazu Unschärfe am Schnitt und knappere Szenen |
| `quick` „Schnell“ | knappere Szenen wie „Hart“, nur ein kurzer Akzent, keine Farben |
| `neon` „Neon“ | ganze Szene violett und kräftig, Farbversatz am Szenenschnitt, Zeitlupe pink oder cyan |
| `mono` „Schwarz-Weiß“ | ganze Szene schwarz-weiß, nach jedem Treffer kommt die Farbe weich zurück, Balken in der Zeitlupe |
| `retro` „Retro“ | blasse Farben, Bildkorn, feine Zeilen und leichter Farbversatz am Schnitt, keine Blitze |
| `gold` „Gold“ | ganze Szene warm und golden, Balken in der Zeitlupe |
| `focus` „Fokus“ | nach dem Treffer nah heran, dunkler Rand, etwas schärfer |
| `tempo` „Tempo“ | die ganze Szene läuft 2,4-fach, jeder Kill 0,45 Sekunden davor und danach normal oder in Zeitlupe |
| `replay` „Rückspulen“ | nach dem letzten Kill eines Spielzugs zurückspulen und noch einmal nah und langsam zeigen |
| `comic` „Comic“ | bei jedem Treffer kurzes Standbild wie gezeichnet: wenige kräftige Farben, dunkle Konturen, goldener Rahmen |
| `stutter` „Stakkato“ | der Treffer läuft dreimal hintereinander, jedes Mal näher, dazu knappere Szenen |
| `lens` „Lupe“ | kurz vor dem Treffer fährt ein kleines Fenster mit dem vergrößerten Fadenkreuz herein und verschwindet vor der Außenkamera |
| `split` „Splitscreen“ | auf Treffern kurz drei Bildstreifen mit eigenen Farben |

Die Stile ab `quick` brauchen `video-edit-v2` (Nutzerwunsch 29.12.2026). Bild und kurzen Clip je Stil für die
Webseite rechnet `scripts/preview-video-edit.mjs` mit demselben Schnitt aus einer bereinigten CS2-Szene des Betreibers.

## Eigener Effekt-Modus (`video-edit-v3`)

Nutzerwunsch 31.12.2026 („das wir mehrere effekte benutzen können und unseren eigenen effekt modus kreieren können“). Die Webseite schickt
`{ style: "mix", slow, fx: [...] }`. `cleanEdit()` nimmt nur Kennungen aus `EDIT_FX` und bringt sie in feste Reihenfolge.

| Gruppe | Bausteine | Regel |
| --- | --- | --- |
| Farbe | `teal`, `neon`, `mono`, `retro`, `gold`, `crisp`, `film`, `red` | höchstens eine |
| Moment des Kills | `replay`, `comic`, `stutter`, `poster` | höchstens einer |
| Zusätzliches Bild | `lens`, `split` | höchstens eins; mit `comic` läuft beides nacheinander |
| Kamera und Schnitt | `push`, `bars`, `dark`, `tunnel`, `tempo`, `tight`, `wipe`, `flash`, `shift`, `glow`, `soft`, `drain`, `tilt`, `whip`, `long` | beliebig viele |

`styleOf()` legt die Bausteine zu denselben Werten zusammen, die auch ein fertiger Stil hat; Schnitt und Grenzen (nichts auf dem Schuss,
höchstens drei Blitze je Sekunde, kein Kill fällt weg) gelten unverändert. Ein Test baut jede Zweier-Kombination und alles auf einmal.
Eigene Modi mit Namen speichert nur die Webseite im Browser, der Companion kennt keine Namen.

Die fertigen Designs (Nutzerwunsch 31.12.2026, „10-15 forgefertigte designs“) sind Mischungen aus denselben Bausteinen. Ihre Liste steht nur auf
der Webseite (`EDIT_DESIGNS` in `lib/videoEdit.ts`). Vorschauen: dort `node scripts/edit-designs.mts > designs.json`, hier
`TECMON_DESIGNS=designs.json TECMON_ONLY=design- node scripts/preview-video-edit.mjs …`.

**Beispielvideos für YouTube** (Nutzerwunsch 31.12.2026): `node scripts/youtube-previews.mjs <Plan.json> <Ausgabeordner>` hängt viele Beispiele zu
einem Video zusammen, im Querformat und als Short (höchstens 180 Sekunden), dazu ein Vorschaubild. Jedes Beispiel trägt seinen Namen im Bild und
beginnt auf einer ganzen Sekunde. Die Zeiten stehen in den JSON-Dateien daneben und gehören nach `lib/previewVideoTimes.json` der Webseite,
immer gemeinsam mit der Kennung des hochgeladenen Videos. Als Musik nur eigene Titel. Hochladen macht der Betreiber.

### Soundeffekte und Bilder im Takt (`video-edit-v6`)

Nutzerwunsch 01.01.2027: „ich will mehr effekte im thema haben“, „keine wetter effekte oder staubpartikel die nur auf das bild gepackt werden oder
künstlich eine kugel“, „ein richtig geiles musikkalisches Fragmovie … mit krassen sfx sachen“.

| Baustein | Was passiert |
| --- | --- |
| `impact`, `braam`, `subdrop` | Einschlag, Kinohorn und fallender Bass, beginnen kurz nach dem Schuss |
| `riser`, `suction`, `clockwork` | Spannungston, Sog und tickende Uhr, enden kurz vor dem Schuss |
| `whoosh`, `retrigger` | Luftzug am Schnitt, leiseres Echo des Schusses im Takt |
| `pump`, `rebound` | Farbe schlägt mit dem Bass aus, das Bild federt nach dem Kill zurück |
| `barbeat`, `multiply` | Balken schließen sich im Takt, das Bild teilt sich im Takt in vier und neun Felder |
| `reframe`, `burst` | das Bildformat springt im Takt (breit, schräg, hochkant); nach dem Kill stößt das Bild mit radialer Unschärfe vor |
| `vivid` | heller, klarer Filmlook mit hartem Kontrast, ohne Farbstich |

- **Von Szene zu Szene andere Effekte** (`turns`, Nutzerwunsch 02.01.2027): `branding.edit.turns` sind höchstens sechs Sätze von Bausteinen. Die erste Szene
  nimmt den ersten Satz, die nächste den zweiten, nach dem letzten beginnt es von vorn. Je Gruppe geht der Satz der Grundlage `fx` vor (`sceneEdit()`).
  Die Vorschau zeigt dafür jeden Kill als eigene Szene.
- Die Töne stehen in `video-sounds.mjs` und entstehen beim Rechnen in FFmpeg aus Sinus und Rauschen. Es gibt keine Tondateien und keine fremden
  Aufnahmen, also auch keine Rechte Dritter. Alle Töne eines Teils teilen sich eine Grenze am Ende, sonst verschiebt sich der Ton.
- Der Schuss bleibt der lauteste Ton: nie leiser als ohne Effekt, nie übersteuert.
- `whoosh` hat drei Fassungen (`passes`): Beide Hälften eines Schnitts sind derselbe Luftzug, der nächste Schnitt bekommt einen anderen. `subdrop`
  fällt mit Obertönen, weil Handys Bass unter etwa 200 Hz kaum wiedergeben. Neue Bässe auch mit `highpass=f=200` messen.
- Letzte Stufe vor dem Komprimieren ist immer `CEILING`: Ziel sind höchstens −1 dBTP im fertigen Video, auch ohne Musik (68 von 70 Vorschauclips, größter Wert −0,5). Nachmessen am fertigen
  MP4 mit `ebur128=peak=true`, nicht an der Zwischendatei, weil AAC darüber hinausschießt.
- **Nicht mehr angeboten:** `embers`, `snow`, `rain`, `haze`, `leak`, `rays`, `puddle`, `raindrop`, `motes`, `confetti`, `frost`. Der Companion nimmt sie in
  alten Aufträgen noch an, die Webseite zeigt und sendet sie nicht mehr.

### Zurückgeholte Bausteine (`video-edit-v7`)

Nutzerwunsch 02.01.2027: „wir hatte früher noch andere schau das diese wieder reinkommen“.

| Baustein | Gruppe | Was passiert |
| --- | --- | --- |
| `worlds`, `thaw` | Farbe | eine Bildhälfte warm, die andere kalt, nach dem wichtigsten Kill wird alles warm; das Bild ist kalt und blass, nach jedem Kill kommt kurz Wärme zurück |
| `echo`, `panel` | Zusatzbild | in der Zeitlupe steckt die Szene mehrfach in sich selbst; das Spielbild schwebt schräg als Leinwand im Raum |
| `blinds`, `clock`, `blocks` | Übergang | schräge Lamellen, ein goldener Zeiger oder riesige Pixel geben die Szene frei |
| `ghost` | Zeitbild | zwei Farbgeister laufen dem Bild nach dem Kill hinterher, nie über einen Kamerawechsel hinweg (`seam`) |
| `paint`, `print` | Material | Pinselstriche und Druckpunkte, rund um Schüsse ist das Bild wieder klar |
| `finder` | frei | Sucherecken, feine Linien und ein roter Aufnahmepunkt |

### Regie: eigene Effekte je Szene (`video-edit-v8`)

Nutzerwunsch 02.01.2027: „für jedes ACE ein vorgefertigte effekte … dann ein für he kills, smoke kills, double kills … nicht jeder kill dann gleich“.

`sequences[].fx` ist eine Liste bekannter Kennungen, geprüft mit `cleanSceneFx()` und nur bei `style: "mix"`. `jobEdit()` hängt sie an den Schnitt,
`sceneEdit()` entscheidet je Szene: eigene Effekte, dann der Satz aus `turns`, dann die Grundmischung `fx`, je Gruppe zählt der erste. Die Kill-Arten
und ihre Sätze stehen nur auf der Webseite (`lib/killRegie.ts`), hier keine zweite Liste anlegen.

### Eigener Schnitt je Szene (`video-edit-v9`)

Nutzerwünsche 02.01.2027: „jede szene selber einstellen“, „themes verbinden … das jede map sein eigenes thema bekommt“.

`sequences[].edit` ist `{ slow, fx }`, geprüft mit `cleanSceneEdit()`. Es ersetzt in dieser Szene Thema, Durchlauf und Zeitlupe des Videos, auch wenn fürs ganze
Video kein Stil gewählt ist. Eine leere Liste heißt „ohne Stil“. Die Webseite rechnet Thema, Wechsel und Kill-Art vorher aus und schickt nur das
Ergebnis. Alles, was je Szene rechnet, nimmt `sceneEdit(jobEdit(job), szene)`, auch die Stufe der Zeitlupe.

### 30 zusätzliche Bausteine und Schussschutz (`video-edit-v5`)

Die Gruppe `memory` läuft seit 0.94.0 nur noch als Nachbild direkt nach einem Kill (`AFTERIMAGE`, gut eine Sekunde, weich ein- und ausgeblendet).
Vorher lag sie dauerhaft über der Szene und machte das Bild milchig. Neue Nachbilder nie wieder dauerhaft laufen lassen.

`optics`, `memory` und `texture` stehen am Ende des Katalogs. Jede Gruppe akzeptiert einen Eintrag. Der eigene Effekt-Modus hat damit
deutlich über hundert Bausteine. Die Website plant für jedes Thema eine eigene Folge von `follow` und `player`. Automatische Schnitte weichen
manuellen Kameras, Deathcams, gesonderten Kinofahrten und bekannten Schüssen. Ältere Companions bekommen keine v5-Mischung.

`sequences[].fire` enthält bis zu 2.048 streng aufsteigende ganzzahlige Schussticks der gezeigten Spieler innerhalb der Szene. Sie zählen
weder als Kill noch als Taktziel. Die Montage reserviert die Schussphase in Vorwärtsabschnitten mit diesen Daten für Normaltempo.
Nur freie Abschnitte nehmen die Taktanpassung auf. Die Maske wird aus der fertigen Zeitachse je Durchlauf berechnet, auch beim Rücklauf.
Sie legt dort das Spielbild ohne Zusätze ein: je Kill von 200 ms davor bis 220 ms danach (`KILL_FREE`), je anderem Schuss von 60 ms davor bis
120 ms danach (`FIRE_FREE`). Die Überblendung liegt außerhalb. Seit `video-edit-v6` läuft der
Filmlook samt Kamerafahrt und dunklem Rand dabei weiter, und eine Zeitlupe nach dem Kill bleibt ganz. Vorher riss das Thema bei jedem Schuss ab.
Das Overlay bleibt darüber. Ältere Aufträge schützen weiterhin die bekannten Killmarken. Die Schutzzeiten gelten für die vorliegenden Daten.

Prüfung mit `node scripts/check-fire-frames.mjs <ffmpeg> [Designs.json]` und den normalen Tests.
Die optionale Datei enthält die serialisierten `EDIT_DESIGNS` der Website. Ohne Demo vergleicht der Bildtest die kompletten FFmpeg-Ausgaben
mit einer neutralen Referenz desselben Zeitplans. Die bereinigten Einzelclips der Website liegen unter `public/video-edit/fx-v3/` und `fx-v4/`.
Für neue Vorschauaufnahmen kann die Datei aus `TECMON_MOMENTS` zusätzlich `fire` in Sekunden der Quelldatei enthalten.

### Große Erweiterung (`video-edit-v4`)

Nutzerwunsch 01.01.2027 („die Effekte einzeln sollten deutlich mehr sein“, am selben Tag nach Ansicht der ersten Fassung: „die 30 themen sind
alle schrecklich … die effekte anschaust und diese bitte bearbeitest“). 58 Bausteine kommen dazu, zusammen 87, und zwei Gruppen. Alle laufen
im Querformat und im Short, dort je Sicht.

| Gruppe | Bausteine ab v4 | Regel |
| --- | --- | --- |
| Filmlook | `blockbuster`, `midnight`, `noir`, `steel`, `cyber`, `dusk`, `celluloid`, `bleach`, `cctv`, `twotone`, `fever`, `spot`, `club` | höchstens einer, zusammen mit den alten Farben |
| Moment des Kills | `photo` | höchstens einer |
| Zusätzliches Bild | `mirror`, `wall`, `slices` | höchstens eins |
| Stimmung | `embers`, `snow`, `rain`, `haze`, `leak`, `rays` | höchstens eine |
| Übergang | `iris`, `shade`, `tube`, `ink`, `burn`, `tiles`, `slip`, `sketch`, `focuspull`, `through`, `spin`, `glitch`, `dip` | höchstens einer |
| Beliebig dazu | `tease`, `inhale`, `surge`, `ramp`, `steps`, `slide`, `breathe`, `fisheye`, `prism`, `heart`, `narrow`, `silence`, `hall`, `pencil`, `neonline`, `scan`, `crt`, `inkrim`, `rack`, `drop`, `beatcut`, `onbeat` | beliebig viele |

Die Filmlooks stehen in `video-tones.mjs`, die übrigen Ebenen in `video-layers.mjs`. Alles rechnet FFmpeg selbst, es gibt keine Bilddateien,
keine fremden Vorlagen und keine Töne von außen. Regeln für diese Ebenen:

- **Zur Musik:** `drop` hält das Bild bis zum ersten Kill schmal und öffnet es mit dem Drop, `beatcut` setzt den Ausschnitt auf den Schlag um, `onbeat`
  lässt Licht und Rand pulsieren, `club` wechselt die Farbe. Alle lesen `part.rhythm`, also Tempo und Akzente des gewählten Titels auf der
  fertigen Zeitachse. Ohne Musik gilt ein Schlag von einer halben Sekunde (`QUIET_BEAT`).
- **Schärfe verlagern** (`rack`): Der Blick geht von der Waffe auf den Gegner. Vor dem Schuss ist alles scharf.
- **Kein Licht quer über dem Bild:** keine Streifen, Laser oder Farbkegel. Helle Stellen bleiben fast neutral.
- **Ein Filmlook ist ein Rezept**, kein Farbfilter: Filmkurve mit tiefem Schwarz, getrennte Farben für Schatten und Lichter, weiches Aufblühen
  heller Stellen, dunkler Rand und feines Korn. Er gilt für jede Szene des Videos gleich, sonst wirkt der Schnitt zusammengewürfelt.
- **Ein Thema hat eine starke Idee und viele passende Effekte.** Filmlook, Übergang, Tempo, Zoom, Takt und Soundeffekte erzählen denselben Kill:
  Aufbau vorher, sauberer Schuss, Wucht danach.
- **Nichts auf das Bild legen:** kein Wetter, kein Staub, keine Partikel, keine gemalte Kugel (Nutzer 01.01.2027). Die Gruppe Stimmung ist stillgelegt.
- **Übergänge** liegen nur am Anfang und Ende einer Szene und decken nie einen Kill ab. Ohne genug Platz fallen sie weg.
- **Ton:** `silence` macht die Zeit vor dem letzten Schuss dumpf und leise, der Schuss kommt voll. `hall` hängt nur einen Nachhall an. Kein Kill
  wird dadurch leiser.
- **Tempo:** `inhale` bremst vor dem Schuss, `surge` beschleunigt zwischen zwei Kills, `ramp` zieht kurz vor dem Schuss an und fällt danach in die
  Zeitlupe. Beim Schuss selbst läuft das Bild normal.
- Neue Bausteine vor dem Einbau mit allen vorhandenen vergleichen, in Zahlen und mit dem Auge. Was zu ähnlich ist, wird ersetzt.

Die 56 Themen sind Mischungen davon. Ihre Liste mit passenden Kamerafahrten steht nur auf der Webseite (`EDIT_DESIGNS`).

### Was die Demo über den Moment verrät (`demo-moments-v1`)

Nutzerwunsch 01.01.2027 („schau bitte was du aus der demo rauslesen kannst oder machen kannst für die videos“). Je Szene optional
`sequences[].moments`, geprüft in `cleanMoments()` (`demo-moments.mjs`), nur Zahlen:

| Feld | Inhalt | Wirkung |
| --- | --- | --- |
| `alone` | ab wann der Spieler allein ist und gegen wie viele | `narrow` und `silence` richten sich nach dem Clutch |
| `hp` | eigene Lebenspunkte im Verlauf | `heart` schlägt schneller, je weniger Leben |
| `kills` | Art (ohne Zoom, durch Smoke, durch Wand, blind, im Sprung), Entfernung, Drehung, Zeit zwischen Drehung und Schuss | der besonderste Kill bekommt die längste Zeitlupe, der Zoom richtet sich nach der Entfernung |
| `aim` | wo der Gegner im Bild steht, bis zum Schuss | Zoom, `scan` und `spot` folgen dem Gegner statt der Bildmitte |

Ohne diese Angaben laufen alle Effekte wie bisher. Gezeigt wird nie eine Zahl daraus. Gemessen wird der Ort im Bild nur ohne Zoom der Waffe,
weil die Demo das Sichtfeld beim Zoomen nicht sicher genug hergibt.

### Umgebaute frühere Kinoeffekte

Aus den Entwürfen vom Vormittag des 31.12.2026 blieb, was ohne etwas Gemaltes auf dem Schuss auskommt:

| Baustein | Frühere Idee | Umbau |
| --- | --- | --- |
| `film` | Kinofarben | kühle Schatten, warme Lichter, feines Korn, ohne Lichteffekte |
| `red` | schwarz-weißes Finale | nur kräftiges Rot bleibt farbig |
| `poster` | Standbild mit Schrift | ohne Schrift, frühestens 0,3 Sekunden nach dem letzten Kill einer Serie |
| `glow` | Lichtstrahlen | nur helle Stellen strahlen weich aus, rund um jeden Schuss ausgeblendet |
| `soft` | Druckwelle mit Unschärfe | nur der Bildrand wird in der Zeitlupe unscharf |
| `drain` | Farbwechsel beim Finale | Farbe läuft vor dem Kill aus und kommt mit ihm zurück |
| `tilt` | Kamerarolle | langsames Kippen in der Zeitlupe |
| `whip` | Reißschwenk | nur am Szenenschnitt, nie vom Schützen zum Opfer |
| `long` | Zeit anhalten | jede Zeitlupe läuft länger |

Nicht übernommen: gemaltes Mündungslicht, Funken, Staub, Druckwelle, Kugelflug, Wackeln und Blitz auf dem Treffer (Nutzer 31.12.2026: „die
ziehen es etwas ins lächerliche“). Kugelkamera, Seitenfahrt und Dolly-Zoom gibt es als Kamerafahrten mit eigener CS2-Aufnahme, siehe unten.

## Zeitlupe

Zeitlupe (seit 0.80.3, Nutzerwunsch 29.12.2026 „nicht nach jedem Kill“):

| Stufe | Wo Zeitlupe läuft |
| --- | --- |
| `off` | nirgends |
| `few` | am Ende eines Spielzugs: letzter von mehreren Kills eines Spielers in einer Runde, dazu der letzte Kill im Video |
| `some` (Vorwahl der Webseite) | wie `few`, dazu beim letzten Kill einer schnellen Serie (höchstens 5 Sekunden zwischen zwei Kills) und bei Kills, die höchstens 1,2 Sekunden auseinanderliegen |
| `all` | bei jedem Kill mit genug Platz |

Liegen Kills höchstens 1,2 Sekunden auseinander, läuft eine Zeitlupe über beide, höchstens über drei. Zwischen zwei Zeitlupen einer
Szene geht es mit 1,6-facher Geschwindigkeit weiter, vor dem nächsten Treffer wieder normal (Nutzerwunsch 29.12.2026). Vorgespult
wird nie durch einen Kill.

Der Spielzug zählt über Szenen hinweg, weil der Demo-Manager für fast jeden Kill eine eigene Szene anlegt. Kopfschüsse allein lösen
keine Zeitlupe mehr aus. Sie wiederholt Bilder der Aufnahme mit 60 Bildern je Sekunde. Wird ein Short dadurch länger als 3 Minuten, entsteht er ohne Zeitlupe.

## Ablauf

1. `editScenes()` rechnet die Kills je Szene aus dem geprüften Auftrag in Sekunden um und markiert Serien und Enden (`series`, `finale`).
2. `planEdit()` legt Zeitlupe und Schnitt fest. Nur „Hart“, „Schnell“ und „Stakkato“ kürzen: höchstens 2,6 Sekunden Vorlauf vor dem ersten und
   2,4 Sekunden nach dem letzten Kill. Deathcams und Szenen mit eigenem Kamera-Intro behalten ihren Vorlauf.
3. `editGraph()` baut daraus feste FFmpeg-Filter. Zwischen zwei Blitzen liegen mindestens 0,36 Sekunden.
   Auf dem Schuss liegt nichts (Nutzerwunsch 31.12.2026): kein Blitz, kein Wackeln, kein Farbversatz, keine gemalten Kugeln oder
   Funken. Nach dem Schuss fährt das Bild nur weich heran. Helle Akzente und Farbversatz gibt es allein am Szenenschnitt.
4. Das TecMon-Overlay liegt als zweite Videospur in den Szenen und wird nach allen Effekten aufgelegt. Karte, Webadresse und Logo
   bleiben so immer scharf, farbig und über den Balken.

Seit 0.80.3 läuft das je Szene in einem eigenen FFmpeg-Lauf, mehrere gleichzeitig. Das Spielbild wird dabei nur einmal komprimiert;
die fertigen Teile werden ohne neues Komprimieren aneinandergehängt und der Ton einmal am Stück umgewandelt.

Scheitert dieser Weg, entsteht das Video im normalen Schnitt und das Protokoll nennt den Grund.

## Gegner-Sicht (`enemy-view-v1`)

Nutzerwunsch 30.12.2026 („bei splitscreen die gegner view kurz zeigen … oder auch allgemein … gerade beim double kill“). Code in
`tools/cs2-companion/enemy-view.mjs`. Die Webseite schickt je Szene `enemies` als `[{ tick, steamId, playerName, slot }]`: Tick des Kills,
dazu der Getötete. `cleanEnemies()` nimmt nur Ticks aus `kills` derselben Szene an, höchstens 5 je Szene und 24 je Auftrag, nie bei
einer Deathcam.

1. **Aufnehmen:** Jede Sicht ist eine eigene kurze Aufnahme hinter den normalen Szenen, 2 Sekunden vor bis 0,6 Sekunden nach dem
   Kill, ohne Ton, mit der Kamera beim Getöteten. CS2 springt dafür jedes Mal neu in der Demo und braucht denselben Vorlauf wie eine
   Szene. Das kostet 11 bis 12 Sekunden je Sicht (30.12.2026, Referenz-PC, neun Sichten in 1080p60).
   Im Short beginnt die Aufnahme schon mit der Szene (oder wenn der vorige Gegner fertig ist) und endet 0,6 Sekunden nach dem Kill, sie
   dauert also um die Länge der Szene länger.
2. **Zeigen:** `enemyWindows()` blendet die Sicht 0,9 Sekunden vor dem Treffer ein. Kills kurz nacheinander teilen sich ein Fenster,
   beim Double Kill stehen also beide Gegner im Bild. Mit der Außenkamera ist das Fenster zu Ende. Nach dem Tod wird die Sicht grau.
   Im Short läuft unten durchgehend der Gegner (Nutzerwunsch 30.12.2026, „oben meine ansicht … unten die des gegners“): `enemyTurns()`
   teilt die Szene auf. Es ist immer nur ein Gegner zu sehen, über die ganze Breite und so groß wie die eigene Sicht. 0,9 Sekunden nach dem
   Treffer folgt der nächste, bei schnellen Kills schon nach der halben Pause. `shortEnemies()` legt die Bilder vor Schnitt und Zeitlupe auf, so laufen beide Sichten immer gleichzeitig.
3. **Aussehen:** „Splitscreen“ teilt im Querformat das Bild (Spieler und ein oder zwei Gegner). Jeder andere Stil und auch
   das Video ohne Stil bekommt kleine Fenster mit Goldrand. Im Short steht die eigene Sicht in jedem Stil oben und der Gegner unten,
   mit Schild „ENEMY · Name“. Ohne Gegner-Sicht steht dort eine Nahaufnahme vom Fadenkreuz. Alle Ansichten laufen in der Zeitlupe mit, das TecMon-Overlay liegt darüber.
4. **Fehler:** Fehlt eine Sicht, ist sie zu kurz oder scheitert ihr Filter, entsteht das Video ohne sie. Das Protokoll nennt den Grund.

Nach einem fertigen Video löscht TecMon die kurzen Gegner-Aufnahmen, sie sind keine eigenen Szenen.

## Kamerafahrten (`cinema-shot-v1`, `cinema-shot-v2`)

Nutzerwunsch 31.12.2026 („in richtung Cinema effects, cinema shots … wir können die demo auch auslesen und mehr mit der camera
arbeiten“). Code in `tools/cs2-companion/cinema-shots.mjs`. Die Webseite schickt je Szene höchstens `cinema: { shot, keys }`, jeder
Punkt ist `[Tick, x, y, z, Neigung, Drehung, Bildwinkel]`.

| Art | Was sie zeigt | Länge im Spiel |
| --- | --- | --- |
| `crane` | Kran von der Schulter nach oben, bei mehreren Kills kurz nacheinander | 0,6 bis 2,4 s |
| `descent` | Anflug von oben bis hinter die Schulter, am Anfang einer Runde; endet mit der Landung | 1 bis 2 s |
| `portrait` | ruhiges Bild des Spielers von vorn nach dem letzten Kill | 0,3 bis 0,8 s |
| `orbit` | kurze Rundfahrt beim Kill, Spieler und Getöteter zusammen im Bild | 0,15 bis 0,4 s |
| `bullet` (v2) | auf der Schusslinie vom Spieler bis kurz vor den Gegner, beim Treffer angekommen | 0,4 bis 1 s |
| `pan` (v2) | Reißschwenk: erst der Schütze, nach dem Treffer schnell zum Gegner | 0,5 bis 1,4 s |
| `zoom` (v2) | Schwindel-Zoom: Kamera fährt zurück und zoomt heran, der Spieler bleibt gleich groß | 0,6 bis 1,4 s |
| `track` (v2) | neben dem laufenden Spieler her, vor dem ersten oder zwischen zwei Kills | 0,6 bis 1,6 s |
| `reverse` (v2) | über die Schulter des Gegners auf den Schützen | 0,6 bis 1,5 s |
| `drone` (v2) | nach dem Kill hoch und weg vom Spieler | 0,8 bis 1,8 s |
| `hero` (v2) | Heldenbild: Bild hält an, Spieler freigestellt mit leuchtendem Umriss | 0,4 bis 0,8 s |

1. **Weg:** Die Webseite berechnet ihn aus den Positionen der Demo und prüft ihn gegen das Kartenmodell. Der Companion prüft nur
   Grenzen und Reihenfolge und lehnt alles andere ab.
2. **Aufnehmen:** Eigene Aufnahme hinter den normalen Szenen, mit 240 bis 960 Bildern je Sekunde, damit die Zeitlupe echt ist.
   CS2 verschluckt am Anfang und manchmal am Ende ein paar Bilder. Darum läuft sie 16 Ticks vor der Fahrt an und 8 Ticks nach.
3. **Schneiden:** Die Fahrt ersetzt im fertigen Schnitt genau ihr Zeitfenster. Ton, Musik und Overlay laufen weiter. Ihre Lage zählt
   zuerst vom Ende der Datei (`cinemaWindow()`). Bei einem Treffer vergleicht `soundShift()` die Knalle in der Tonspur der Fahrt mit denen
   der Szene und legt sie genau übereinander. Passt der Ton nicht klar, bleibt es beim Dateiende. Reicht die Datei nicht, beginnt die Fahrt
   später oder endet früher, statt mit einem Standbild.
4. **Umrisse:** Leuchtende Umriss-Linien der Spieler (X-Ray) zeigt die Fahrt nach derselben Wahl wie die normalen Szenen. Heldenbild und
   Gegenschuss laufen ohne sie: Im Gegenschuss steht der Gegner groß vorn und würde ganz rot.
5. **Fehler:** Fehlt die Aufnahme oder scheitert ihr Filter, bleibt an dieser Stelle die normale Sicht.

**Heldenbild** (`hero-frame.mjs`): Die Kamera steht. CS2 nimmt dieselben Ticks zweimal auf, beim zweiten Mal ohne Spielerfiguren
(`r_drawcsplayers 0`). `heroMask()` vergleicht beide Bilder: Was nur im ersten steht, ist die Figur. Schatten, Blut und Einschusslöcher
fallen heraus, ein Durchblick zwischen Arm, Waffe und Beinen bleibt frei (nur bei genug Licht, sonst bekäme dunkles Haar Löcher). Eine Figur im Schatten wird aufgehellt. Ab `heroMoment()` ersetzt der Companion die Aufnahme durch gerechnete Bilder: Hintergrund unscharf in Violett und Gold, der
Umriss zieht sich zusammen, die Figur bleibt scharf. Ist keine klare Figur zu erkennen oder ist sie am Rand abgeschnitten, bleibt das Porträt.
Ein Heldenbild braucht zwei Aufnahmen und etwa zwölf Sekunden Rechenzeit in Full HD. Die Webseite plant höchstens eins je Video.

Stand 31.12.2026: Aufnahme und Schnitt sind mit Wegen der Webseite in echtem CS2 geprüft. Der Start über die Webseite selbst steht noch aus.

## Musik

Musik ist eine eigene Auswahl und geht mit jedem Stil, siehe [Musik in CS2-Videos](video-music.md).
