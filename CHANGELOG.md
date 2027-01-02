# TecMon Companion · Versionsverlauf

Neueste Version zuerst. Alle Änderungen stehen nur hier; das [README](README.md) beschreibt den aktuellen
Funktionsumfang ohne Versionsgeschichte (Regel seit 04.12.2026, siehe AGENTS.md).

## 0.97.0 · Carbon mit Relief (02.01.2027)

Nutzerwunsch vom 02.01.2027: „ja das und auch vllt bessere materiale für den companion ? :D“, nach der Probe mit drei Materialien: „carbon gibt halt
wirklich mehr dazu“. Stand: mit diesem Eintrag gemergt.

- Neues Muster und neuer Effekt **„Carbon Gewebe“** im Malstudio: geköperte Kohlefaser, deren Fäden das Licht je nach Richtung anders fangen. Beim
  Drehen wandert der Glanz über das Gewebe. Lässt sich mit jeder Pinselfarbe einfärben, etwa rot.
- Das bisherige „Carbon“, das Design „Carbon Racer“ und alle gespeicherten Bemalungen bleiben unverändert.
- Das Gewebe wird beim Start berechnet, ohne neue Bilddatei. Das Modellpaket bleibt gleich, niemand lädt es neu. Die Idee stammt aus einer Probe mit
  Material Maker, aus dem Programm ist nichts enthalten.
- Entwürfe mit „Carbon Gewebe“ brauchen diese Version. Ältere Companions können sie nicht laden.
- Geprüft unter Windows: nativer Selbsttest grün, 262 von 264 Bildern der Skin-Prüfung Byte für Byte wie vorher, die zwei übrigen (Studio-Fenster)
  unterscheiden sich nur im Fokusrahmen eines Reiters. Gemessen auf einem i9-13900HX: Eine neu gezeichnete Pose kostet mit dem Gewebe 0 bis 7 % mehr
  Rechenzeit als mit dem alten Carbon. Das Berechnen beim Start dauert rund 70 ms.
- Nicht geprüft: schwächere PCs.

## 0.96.1 · Soundeffekte auch am Handy (02.01.2027)

Nutzerentscheid vom 02.01.2027 („ja“ zu den drei Korrekturen am Ton). Stand: mit 0.97.0 gemergt (PR #301).

- **Bass-Drop** ist auch auf Lautsprechern ohne tiefen Bass zu hören: Spitze ab 200 Hz vorher −24 dB, jetzt −13 dB. Der tiefe Bass bleibt.
- **Luftzug** hat drei Fassungen statt einer. Zwei Schnitte nacheinander klingen nie gleich, das fertige Video ist trotzdem jedes Mal dasselbe.
- **Spitzen:** Vor dem Komprimieren ist der Ton auf −1,9 dB begrenzt. Ziel im fertigen Video ist höchstens −1 dBTP; gemessen an allen 70 neuen
  Vorschauclips halten es 68 ein, „Karussell“ und „Gezeichnet und echt“ liegen durch AAC bei −0,5 und −0,7. Nichts übersteuert. Die Lautstärke insgesamt bleibt gleich, der Ton verschiebt sich nicht.
- Keine neue Capability, Aufträge der Webseite bleiben gleich. Die Vorschauclips der Webseite haben bis zum nächsten Rechnen noch den alten Ton.
- Nicht geprüft: eine neue Aufnahme in CS2 und der Ton mit den Ohren.

## 0.96.0 · Jede Kill-Art mit eigenen Effekten (02.01.2027)

Nutzerwunsch vom 02.01.2027: „schauen das die Effekte sich etwas abwechseln und nicht jeder kill dann gleich ist“. Stand: mit diesem Eintrag gemergt
(#299), die passende Webseite im selben Schritt.

- Neue Capability `video-edit-v8`: Jede Szene darf eigene Effekte mitbringen (`sequences[].fx`). Sie gehen dem Durchlauf und der
  Grundmischung vor, je Gruppe gilt weiter nur eine Wahl. Erkannt wird die Kill-Art auf der Webseite, hier zählen nur bekannte Kennungen.
- Nutzerwünsche vom 02.01.2027, „entferne bitte oben rechts das copyright vom video“ und „nimm das ganze weg bis auf unser logo“: Oben rechts steht nur
  noch unser Logo. Copyright-Zeile und Hashtags (`#CS2`, Karte, Kill-Art) sind weg, auch im FFmpeg-Ersatzweg.
- **Team-Intro** (`title-looks-v3`, Nutzerwunsch vom 02.01.2027: „kannst du auch ein Team Intro bauen ? Wo er automatisch wenns Furia ist das Furia
  logo einblendet und dann text dazu“): Der Teamname kommt mit der ersten Szene in den Buchstaben, das Logo schlägt ein, dazu Gegner, Karte und
  Spieler. 61 Team-Logos sind dabei, eigene berechnete Töne, quer und als Short. Ohne Team bleibt „Rewind“.
- Die eigenen Effekte je Szene gelten nur im Effekt-Modus (`style: "mix"`). Fertige Stile und ältere Aufträge bleiben Bild für Bild gleich.
- Nicht geprüft: eine neue Aufnahme in CS2 und der Ton mit den Ohren.

## 0.95.1 · Heldenbild im Short (02.01.2027)

Stand: mit diesem Eintrag gemergt (#298 über #297). 0.95.0 erscheint nicht einzeln, ihre Neuerungen kommen mit dieser Version. Die neue Capability `cinema-hero-short-v1` erlaubt auf Wunsch ein Heldenbild im oberen Spielfenster.
Die untere Ansicht läuft weiter. Bei Schüssen im Zeitfenster oder bei Überschreitung der drei Minuten entfällt das Heldenbild.
Die Freistellung schließt Lücken an Kinn und Headset vor ähnlich gefärbten Wänden. Zwei vorhandene Dust-II-Szenen mit vier
Kameraspuren lokal in beiden Formaten geschnitten. Eine neue Aufnahme in CS2 steht aus.

Nur Doku, ohne neue Version (02.01.2027): Der Skill `video-effekte` hat Regeln für Übergänge, Takt, Ton und Prüfung nach HyperFrames (Apache-2.0).
Zwei weitere Sammlungen geprüft und nicht übernommen, Gründe in [Claude-Agenten](docs/claude-agenten.md).

## 0.95.0 · Frühere Videoeffekte wieder da (02.01.2027)

Nutzerwunsch vom 02.01.2027: „schau wegen den Effekten wir hatte früher noch andere schau das diese wieder reinkommen“. Stand: mit diesem Eintrag
gemergt, die passende Webseite im selben Schritt. Geprüft mit Tests und fertig gerechneten Videos aus einer echten CS2-Szene, quer und als Short.
Nicht geprüft: eine neue CS2-Aufnahme über die Webseite mit diesen Themen.

- **Elf frühere Effekte zurück** (`video-edit-v7`), alle neu gerechnet: Zwei Welten, Auftauen, Bild im Bild, Schwebende Leinwand, Jalousie, Uhrzeiger, Pixelaufbau,
  Farbgeister, Ölgemälde, Rasterdruck und Kamerasucher. Auf dem Schuss liegt auch bei ihnen nichts.
- **Bleibt draußen:** Regen, Schnee, Nebel, Funken, Konfetti und die gemalte Kugel, wie am 01.01.2027 gewünscht.

## 0.94.0 · Videos ohne Längengrenze, Themen als Fragmovie (02.01.2027)

Nutzerwunsch vom 02.01.2027: „wenn ich 5matches auswähle sollte auch trotzdem meine mates auswählbar sein und das auch ohne längen begrenzung“.

- **Keine 20-Minuten-Grenze mehr, bis zu 500 Szenen je Video** (`scenes-500-v1`). Die Aufnahme läuft in Echtzeit, lange Videos dauern also lange und
  brauchen Platz auf der Festplatte. Eine einzelne Szene darf weiter höchstens 20 Minuten lang sein. Geprüft mit Tests und einem gerechneten
  Musikplan mit 600 Kills, nicht mit einer echten Aufnahme über 40 Szenen.

### Themen als Fragmovie: mehr Effekte, Soundeffekte, kein Wetter

Nutzerwunsch vom 01.01.2027: „ich will mehr effekte im thema haben“, „keine wetter effekte oder staubpartikel die nur auf das bild gepackt werden“,
„ein richtig geiles musikkalisches Fragmovie … mit krassen sfx sachen“. Stand: gemergt mit #296 (206810c), veröffentlicht, die passende Webseite im selben
Schritt. Geprüft mit Tests und fertig gerechneten Videos aus einer echten CS2-Szene, quer und als Short, Ton gemessen. Nicht geprüft: eine neue
CS2-Aufnahme über die Webseite mit diesen Themen.

- **Warum es zu wenig war:** Seit dem Schussschutz in 0.89.0 verschwanden rund um jeden Schuss auch Filmlook und Zeitlupe. Bei vielen
  Schüssen blieb vom Thema kaum etwas übrig. Jetzt laufen Farbe, Kamerafahrt und Zeitlupe durch, nur auf dem Schuss selbst liegt weiter nichts.
- **Acht Soundeffekte** (`video-edit-v6`): Einschlag, Kinoschlag, Spannungston, Bass-Drop, Sog, Luftzug, Ticken und Schuss-Echo. TecMon berechnet sie
  selbst, es gibt keine fremden Aufnahmen. Der Schuss bleibt immer der lauteste Ton.
- **Sechs Bildeffekte im Takt:** Farbschlag, Nachschlag, Balken im Takt, Vervielfachung, Rahmenwechsel und Zoomstoß.
- **Neuer Look „Brillant“:** helle, klare Farben mit hartem Kontrast, ohne Farbstich.
- **Jede Szene anders** (Wunsch vom 02.01.2027: „viele forgefertigte themen die bestimmte effekte durch gehen“): Ein Thema darf bis zu sechs Sätze von
  Effekten mitbringen (`turns`). Szene für Szene kommt der nächste dran.
- **Nachbilder nur noch direkt nach dem Kill:** Zehn Effekte wie Lichtspur, Relief oder Doppelbelichtung lagen bisher die ganze Szene über dem Bild und
  machten es milchig oder grau. Jetzt sind sie gut eine Sekunde nach dem Treffer zu sehen, danach ist das Bild wieder klar.
- **Geteilte Schärfe:** Die unscharfe Kante liegt neben dem Fadenkreuz und verdeckt den Gegner nicht mehr.
- **Ruhigere Ränder:** Die Filmstreifen in „Filmrolle“ sind dunkel statt grellweiß, und der Druck in „Plakat“ ist violett statt blau.
- **Kein Wetter, Staub oder Partikel mehr:** elf Effekte sind nicht mehr wählbar. Ältere Aufträge laufen weiter.

## 0.93.0 · CS2 beim Aufnehmen verstecken (02.01.2027)

Nutzerfrage vom 01.01.2027: „wäre es möglich die ingame szenen ohne CS2 aufzunehmen … das sie im background dann erstellt werden kann ?“. Ganz ohne
CS2 geht es nicht, im Hintergrund schon; Nutzerentscheid vom 02.01.2027: „Ja, als Schalter einbauen“.
Stand: gemergt mit PR #295 (92c9437). Geprüft mit Tests, der Oberfläche im Browser und einer echten Aufnahme auf dem PC des Nutzers (drei Szenen): das Fenster war
0 Sekunden auf dem Bildschirm, alle Bilder da, Ton gleich. Nicht geprüft: am PC arbeiten oder spielen, während aufgenommen wird, lange Aufträge,
Kamerafahrten und Gegner-Sicht, eine Aufnahme aus der installierten Version 0.93.0.

- **Schalter „CS2 beim Aufnehmen verstecken“** unter Spiele › CS2 › Aufnahme-Setup, anfangs aus. Das Fenster von CS2 liegt dann neben dem
  Bildschirm, und das zuletzt benutzte Programm bleibt vorn.
- **Zurückholen:** Schaltet man ihn während der Aufnahme aus, kommt das Fenster wieder auf den Bildschirm.
- **Kein Risiko für das Video:** Geht das Verstecken auf einem PC nicht, läuft die Aufnahme wie bisher sichtbar.
- Sprechblase und Fortschritt auf der Webseite sagen, dass der PC frei bleibt und nur CS2 belegt ist.
- **Kein Browser mehr nach der Aufnahme:** TecMon hielt das CS2 der eigenen Aufnahme bisher für ein beendetes Match und öffnete danach „Meine
  Stats“. Das passiert nur noch nach einem wirklich gespielten Match.
- Grenzen: CS2 kann beim Start kurz aufblitzen und steht in der Taskleiste. Selbst spielen kann man CS2 solange nicht.

## 0.92.0 · Ein Video aus mehreren Demos (01.01.2027)

Nutzerfrage vom 01.01.2027: „was ich wenn ich aus 10 demos die besten kills von mir haben möchte ?“. Stand: mit diesem Eintrag gemergt (PR #294,
Webseite: tecmon #386). Geprüft mit Tests; ein echter Auftrag der Webseite aus drei Demos wird angenommen. Nicht geprüft: eine echte
CS2-Aufnahme aus mehreren Demos auf einem Windows-PC.

- **Bis zu zehn Demos in einem Auftrag** (`multi-demo-v1`): TecMon nimmt Demo für Demo auf und schneidet danach ein Video mit einem Intro und
  einem Outro. CS2 startet für jede Demo einmal neu.
- **Eine kaputte Demo kostet nicht das Video:** Die übrigen Matches laufen weiter, das fehlende wird mit Grund genannt. Nach zwei Fehlern
  hintereinander hört TecMon auf.
- Der Fortschritt zeigt, welche Demo gerade dran ist.

## 0.91.1 · Klare Meldung, wenn CS2 wegen Port 29000 nicht starten kann (01.01.2027)

Nutzermeldung vom 01.01.2027: Beim Aufnehmen blieb CS2 mit „VConComm failed to listen on port 29000“ stehen. Ursache auf dem PC: Windows hatte die
Ports rund um 29000 selbst reserviert, kein Programm benutzte sie. CS2 braucht diesen Port bei jedem Start. Stand: mit diesem Eintrag gemergt.
Geprüft mit Tests; dieselbe Port-Abfrage hat die Sperre auf dem betroffenen PC erkannt. Nicht geprüft: eine ganze Aufnahme mit dieser Version.

- **Prüfung vor dem Start:** TecMon prüft den Port, bevor CS2 startet, auch bei „Kamera im Spiel setzen“. Bisher wartete der Auftrag am
  Fehlerfenster und endete mit einer unklaren Meldung.
- **Grund statt Rätsel:** Die Webseite zeigt, ob Windows den Port sperrt oder welches Programm ihn belegt, und was dann hilft.
- **Kurz belegt ist kein Fehler:** Startet CS2 gleich nach der vorigen Aufnahme noch einmal, wartet TecMon bis zu zehn Sekunden.
- Die Anleitung zum Freigeben steht im README unter „Port 29000“. TecMon ändert an Windows nichts selbst.

## 0.91.0 · Bis zu 100 Szenen in einem Video (01.01.2027)

Nutzerfrage vom 01.01.2027: „warum so wenig szenen ?“. Stand: mit diesem Eintrag gemergt (PR #292, Webseite: tecmon #385). Geprüft mit Tests und einem echten FFmpeg-Lauf über 100 kurze
Testszenen. Nicht geprüft: eine CS2-Aufnahme mit mehr als 40 Szenen und der Sperr-Helfer auf einem echten Windows-PC.

- **100 statt 40 Szenen je Auftrag** (`scenes-100-v1`), weiter höchstens 20 Minuten Spielszenen. Die Aufnahme dauert mit jeder Szene länger.
- **Mehr Platz im Auftrag:** Eingaben, Kameras und Kills von 100 Szenen passen in einen Auftrag, die „Holo-Karte“ zeigt bis zu 250 Kills.
- **Lange Videos ohne weiche Blenden:** Ab der 41. Szene werden die Szenen direkt aneinandergehängt. Der Spielerwechsel bleibt.

## 0.90.0 · Wurfkarte mit Map-Kacheln und Ortsliste (01.01.2027)

Der Entwurf vom 25.12.2026 (PR #262), auf den heutigen Stand gebracht und mit diesem Eintrag gemergt. Dieselbe Auswahl gibt es auf der Webseite
unter „Callouts“. Geprüft mit Tests und die Oberfläche im unsichtbaren Browser. Nicht geprüft: das Fenster auf einem echten Windows-PC.

- **Erst die Karte:** „Lineups üben“ beginnt mit sieben Map-Kacheln samt Radar und Anzahl der Würfe.
- **Ziel oder Abwurf über den Namen:** Neben dem Radar steht eine Ortsliste, häufige Orte zuerst. Das Foto lädt erst, wenn du einen Ort oder Wurf wählst.
- **Radar ohne Internet:** Die sieben Kartenbilder liegen im Paket. Karte und Ortsliste gehen deshalb auch offline.
- „Map wechseln“ führt zurück zu den Kacheln, vorgemerkte Würfe der anderen Karten bleiben bis zum Schließen erhalten. Filter und Suche sowie
  „Pro-Lineups nach Seite“ stehen zugeklappt dabei.

## 0.89.0 · Schussschutz und 30 neue Effekte (01.01.2027)

Mit diesem Eintrag kommt der Companion-Stand `3eb5b7d` in `main`. Die passende Website-Änderung ist `87c589b`.
Die Windows-Pakete erstellt der Release-Workflow nach dem Merge. Getestet mit lokalen CS2-Aufnahmen auf Dust II und
Inferno in beiden Formaten. Der komplette Start einer Aufnahme über die produktive Website steht noch aus.

- 117 Bausteine insgesamt. Objektive und Raum, Zeitbilder sowie Material und Partikel sind in beiden Formaten kombinierbar.
- `video-edit-v5` übernimmt einzelne Schussticks. Bei überlappenden Schutzzeiten läuft das Originalbild ohne Unterbrechung. Die Musik passt freie Abschnitte an.
- Nach dem Rücklauf erhalten die Aufnahmen eine einheitliche Zeitbasis. Bei zu kurz aufgenommener letzter Szene erscheint ein Hinweis.

## 0.88.0 · 58 neue Videoeffekte, Effekte nach der Demo, Intro und Outro „Holo-Karte“ (01.01.2027)

Nutzerwünsche vom 01.01.2027: „die Effekte einzeln sollten deutlich mehr sein“, nach der ersten Fassung „die 30 themen sind alle schrecklich …
die effekte anschaust und diese bitte bearbeitest“, „ein intro und outro“ und „schau bitte was du aus der demo rauslesen kannst“. Stand: mit diesem
Eintrag gemergt. Geprüft mit Tests, einer bereinigten CS2-Szene des Betreibers und zwei Test-Demos, jeder Effekt und jedes Thema im Bild angesehen.
Dazu eine neue CS2-Aufnahme auf Dust II (sechs Szenen, elf Kills, fünf Kamerafahrten) mit Musik und Holo-Karte. Nicht geprüft: eine Aufnahme, die von der
Webseite aus mit diesen Effekten startet, und der Klang von Stille und Nachhall mit dem Ohr.

- **87 statt 29 Effekte** (`video-edit-v4`): dreizehn Filmlooks, ein Moment, drei Zusatzbilder, sechs Stimmungen, dreizehn Übergänge und zweiundzwanzig
  Effekte, die sich frei dazumischen lassen, etwa Herzschlag, Tempo-Rampe, Bleistift und Stille vor dem Schuss.
- **Filmlooks statt Farbfilter:** Filmkurve mit tiefem Schwarz, getrennte Farben für Schatten und Lichter, weiches Licht, feines Korn.
- **Ein Thema zur Musik:** „Nachtclub“ bleibt bis zum ersten Kill schmal und öffnet sich mit dem Drop. Danach springt der Ausschnitt, das Bild pulsiert
  und die Farbe wechselt auf den Schlag des gewählten Titels. Ohne Musik gilt ein festes Tempo.
- **Keine Lichtstreifen und Farbstrahlen mehr** (Nutzerwunsch vom selben Tag). Helle Stellen bleiben in allen Filmlooks fast neutral, damit helle
  Karten weder gelb noch blau kippen.
- **Zwei neue Gruppen:** Stimmung und Übergang. Je Video gilt eine Stimmung und ein Übergang.
- **Effekte hören auf die Demo** (`demo-moments-v1`): Zoom und Zielrahmen folgen dem Gegner im Bild, der Herzschlag richtet sich nach den eigenen
  Lebenspunkten, die Stille nach dem Clutch, und der besonderste Kill bekommt die längste Zeitlupe.
- **Intro und Outro „Holo-Karte“** (`title-looks-v2`): Die Karte des Matches steigt als Hologramm auf, die Kamera fliegt den echten Weg des
  Spielers. Am Ende stehen alle gezeigten Kills auf der Karte, dazu Kills, Kopfschüsse und der weiteste Treffer.
- **Auf dem Schuss bleibt es frei:** Partikel blenden rund um jeden Schuss aus, Übergänge liegen nur am Rand der Szene, der Schuss bleibt laut.
- **27 fertige Themen** auf der Webseite sind Mischungen daraus. Alte Stile und selbst gespeicherte Mischungen ergeben dasselbe Video wie vorher.

## 0.87.0 · Eigene Sticker auf Skins im Video (31.12.2026)

Nutzerwunsch vom 31.12.2026 („Wir brauchen auch bei der skins Auswahl eine Sticker Auswahl es gibt ja 5 Plätze für Sticker wir lassen
mal die custom Platzierung weg“). Stand: mit diesem Eintrag gemergt. Geprüft mit Tests und an einer echten Demo: Die Kopie enthält genau
die gewählten Sticker auf ihren Plätzen, alles andere ist gleich geblieben. Dazu eine echte CS2-Aufnahme auf dem Nutzer-PC (CS2 1.42.0.2)
mit AK-47, AWP, M4A4 und M4A1-S. Nicht geprüft: die übrigen Waffen im laufenden CS2 und der ganze Weg von der Webseite bis zu YouTube.

- **Fünf feste Plätze je Waffe:** Die Webseite schickt je Waffe mit gewähltem Skin fünf Sticker-Nummern (`skin-sticker-pick-v1`). Der
  Demo-Rewriter schreibt sie in die Demo-Kopie, die Original-Demo bleibt unverändert.
- **Echte Sticker** dieser Waffe verschwinden dabei, auch wenn „Original-Sticker behalten“ an ist. Für die anderen Waffen gilt der Haken weiter.
- Gilt auch für Gegner und Mitspieler, deren Skins gewählt sind. Messer und Handschuhe haben keine Sticker.
- **Behoben beim Test in CS2:** Der Rewriter schrieb manche Felder doppelt in die Demo-Kopie, dann fehlten Sticker oder der ganze Skin.
  Er erkennt jetzt gleiche Felder zuverlässig (`same_field()`).
- **Fünfter Platz:** Die meisten Waffenmodelle haben nur vier eigene Stickerstellen, CS2 zeichnete den fünften genau auf den ersten. Er
  bekommt jetzt je Waffe eine berechnete freie Stelle (`sticker_spots.rs`). Bei kleinen Pistolen wie Five-SeveN, P2000 und P250 kann er
  einen Nachbarn etwas überlappen. Bei einigen Waffen ist er aus der eigenen Sicht verdeckt, etwa am Schaft der M4A1-S oder am Griff der M4A4.

## 0.86.1 · Eigener Effekt-Modus, Kamerafahrten ohne Standbild (31.12.2026)

Gefunden in der ersten echten CS2-Aufnahme mit Kamerafahrten vom 31.12.2026. Stand: mit diesem Eintrag gemergt. Geprüft mit
Node-Tests und fünf weiteren echten CS2-Aufnahmen. Nicht geprüft: der Start über die Webseite und eine neue Aufnahme mit eigenem Effekt-Modus.

- **Mehrere Effekte und eigener Effekt-Modus** (Nutzerwunsch vom 31.12.2026, `video-edit-v3`): 29 Effekte lassen sich frei zusammenstellen,
  etwa Gold mit Comic, Lupe und Kinobalken. Je Video gelten eine Farbe, ein Moment-Effekt und ein Zusatzbild, alles andere beliebig.
  Eigene Modi speichert die Webseite. Jede Zweier-Kombination ist im Test, vier Mischungen sind als Video geprüft.
- **14 fertige Designs und neun umgebaute frühere Effekte** (Nutzerwunsch vom 31.12.2026): Die Webseite bietet fertige Mischungen an, etwa
  Blockbuster, Rote Spur, Plakat oder Film noir. Dafür kamen neun frühere Kinoeffekte umgebaut zurück: Kinofilm, Nur Rot, Plakat, Leuchten,
  Unscharfer Rand, Farbe läuft aus, Schräglage, Reißschwenk und Lange Zeitlupe. Auf dem Schuss liegt weiter nichts. Alle 14 Designs sind
  als Video aus einer CS2-Szene gerechnet und angesehen.
- **Heldenbild** (`cinema-shot-v2`): Nach dem letzten Kill hält das Bild kurz an, der Spieler steht frei vor unscharfem Hintergrund und bekommt
  einen leuchtenden Umriss in Weiß, Gold und Violett. CS2 nimmt den Moment dafür zweimal auf, einmal ohne Spieler. Klappt das Freistellen nicht,
  bleibt ein ruhiges Porträt.
- **Beispielvideos für YouTube** (Nutzerwunsch vom 31.12.2026): `scripts/youtube-previews.mjs` baut aus den Beispielen je Bereich ein Video mit Namen
  und Zeitmarken, im Querformat und als Short. Nur ein Werkzeug für den Betreiber, am installierten Companion ändert es nichts.
- **Gegenschuss:** Die Kamera bleibt näher am Gegner, und er wird beim Treffer nicht mehr rot überdeckt.
- **Sechs weitere Kamerafahrten** (Nutzerwunsch vom 31.12.2026, `cinema-shot-v2`): Kugelflug, Reißschwenk, Schwindel-Zoom, Mitfahrt,
  Gegenschuss und Drohnenflug. Es gelten dieselben Grenzen wie bei den ersten vier; findet die Webseite keinen freien Weg, bleibt die Szene, wie sie ist.
- **Musik endet vor dem Outro:** Sie blendet mit der letzten Szene aus. In Intro und Outro läuft nur deren eigener Ton.
- **Umrisse in Kamerafahrten:** Die leuchtenden Umrisse der Spieler fehlten dort. Jetzt gilt dieselbe Wahl wie in den
  normalen Szenen, in CS2 bei Kranfahrt und Rundfahrt gesehen.
- **Kein Standbild mehr:** Die Rundfahrt blieb kurz stehen, weil CS2 beim Start jeder Aufnahme 17 bis 62 ms verliert. Fahrten laufen jetzt
  früher an und etwas länger nach.
- **Bild und Schuss zusammen:** Auch am Ende einer Aufnahme fehlen manchmal Bilder. TecMon vergleicht deshalb die Knalle der Fahrt mit denen
  der Szene und legt sie übereinander. In der Zeitlupe der Kranfahrt lag das Bild vorher bis zu 0,1 s neben dem Schuss, jetzt höchstens
  0,04 s, in der Rundfahrt praktisch genau darauf. Zu hören ist weiter nur der Ton der normalen Szene.
- **Rundfahrt:** Beim Treffer steht die Zeit fast, danach dreht die Kamera weiter hinter die Schulter. Den passenden Weg schickt die Webseite.

## 0.86.0 · Musik im Takt deiner Kills und Kamerafahrten (31.12.2026)

Nutzerentscheid vom 31.12.2026: Die eigenen, mit ChatGPT erstellten Titel kommen in die Videos. Das ersetzt „keine Musik“ vom 27.12.2026
für genau diese Titel. Stand: mit diesem Eintrag gemergt. Geprüft mit Node-Tests, dem echten Download aller 22 Titel und fertig
geschnittenen Beispielvideos aus echten CS2-Aufnahmen (Querformat: alle 7 Schüsse höchstens 21 ms neben Drop, Akzent oder
Schlag, im fertigen Ton nachgemessen). Nicht geprüft: der
ganze Weg am Stück unter Windows und ein echter YouTube-Upload. Ob YouTube einen Anspruch meldet, lässt sich vorher nicht sagen.

- **22 Titel** von Drift Phonk über Drum & Bass bis Nu Metal, wählbar auf der Webseite im Schritt „Skins & Look“. Ohne Auswahl bleibt es
  beim Spielton.
- **Im Takt:** Das Spiel läuft zwischen den Kills minimal schneller oder langsamer, damit jeder Kill auf einen Schlag fällt. Der zweite,
  größere Drop kommt beim ersten Kill, weitere Kills landen bevorzugt auf den elf stärksten Akzenten des Titels. Kein Kill fällt weg, und es geht mit jedem Videostil, der Zeitlupe und im Short.
- **Der Schuss zählt, nicht der Kill-Tick:** Die Demo meldet einen Kill 30 bis 70 ms nach dem Schuss. TecMon misst den Schuss in der
  Tonspur und legt genau ihn auf die Musik. Die Zeitlupe beginnt erst danach, damit der Knall kräftig bleibt.
- **Erst nach dem Intro:** Im Intro läuft nur dessen eigener Ton. Die Musik setzt mit der ersten Szene ein, auch im Short.
- **Mischung:** Bei jedem Schuss, der trifft, gibt die Musik kurz nach. Drei Lautstärken.
- **Schüsse ohne aufgesetzte Effekte** (Nutzer, 31.12.2026: „die ziehen es etwas ins lächerliche“): Weißblitz, Wackeln und Farbversatz
  beim Treffer sind aus allen Videostilen entfernt. Nach dem Schuss fährt das Bild nur noch weich heran, helle Akzente gibt es allein am
  Szenenschnitt. „Hart“ wechselt die Farben nicht mehr je Kill. Mündungsfeuer und Treffer sind genau so zu sehen wie in CS2.
- Der gewählte Titel (etwa 1 MB) wird einmal geladen und geprüft. Klappt das nicht, entsteht das Video ohne Musik.
- **Tags und Copyright oben rechts** (Nutzerwunsch, 31.12.2026): Links am Logo stehen im Querformat `#CS2`, die Karte und der beste Moment
  der Szene, etwa `#QUADKILL`, dazu „© 2026 www.TecMon.Online“. Der Moment erscheint erst mit dem Kill. Der Killfeed bleibt frei, unten
  ändert sich nichts.
- **Kamerafahrten** (Nutzer, 31.12.2026: „in Richtung Cinema effects … mehr mit der camera arbeiten“): Kranfahrt bei mehreren Kills kurz
  nacheinander, Anflug zum Rundenstart, Porträt nach dem letzten Kill und Rundfahrt beim Kill, jeweils in echter Zeitlupe. Wählbar auf der
  Webseite, nur im Querformat, ohne Wahl bleibt alles wie bisher. Jede Fahrt ist eine zusätzliche kurze Aufnahme. Klappt sie nicht, zeigt das
  Video dort die normale Sicht. Geprüft: Schnitt mit echten CS2-Aufnahmen solcher Kamerawege. Nicht geprüft: eine Aufnahme, die von
  der Webseite aus mit diesen Wegen startet.
- Neue Capabilities `video-music-v1` und `cinema-shot-v1`. Musik-Kits aus CS2 bleiben stumm.

## 0.85.2 · Fadenkreuz-Overlay sitzt mittig (31.12.2026)

Nutzermeldung vom 31.12.2026 mit Bild („wenn du dichter ranzoomst siehst du, das Fadenkreuz ist bei CS2 nicht mittig“). Stand: mit
diesem Eintrag gemergt. Geprüft mit Node-Tests, dem Windows-Selbsttest in der CI und den Pixeln des Nutzerbilds. Nicht geprüft: ein
neues Bild aus dem laufenden Spiel.

- **Ein Pixel daneben:** Bei ungerader Strichbreite lag das Overlay einen Pixel weiter rechts und unten als das eigene Fadenkreuz von
  CS2, und links war der Abstand zum Strich einen Pixel größer als rechts. Jetzt liegt der Strich auf demselben Pixel wie im Bild aus
  CS2, und alle Seiten haben gleich viel Abstand.
- **Punkt, Kreis und eigenes Bild** sitzen ebenfalls mittig. Der Punkt wird dafür höchstens einen Pixel größer, wenn er sonst nicht zur
  Strichbreite passt. Auch gedreht und in Fenstern mit ungerader Größe bleibt die Mitte gleich.
- Die Vorschau auf der Companion-Seite zeichnet dieselben Maße.
- Grenze: Bildschirme haben eine gerade Zahl an Pixeln. Ein Strich mit ungerader Breite liegt deshalb immer einen halben Pixel neben der
  rechnerischen Mitte, auch in CS2 selbst.

## 0.85.1 · Demos schneller entpacken (30.12.2026)

Nutzerentscheid vom 30.12.2026 („Ja, einbauen“ auf die Frage nach dem schnellen Rust-Entpacker im Companion). Stand: mit diesem
Eintrag gemergt. Geprüft mit Node-Tests und mit zwei echten Demos des Nutzers im Linux-Container, das Ergebnis ist Byte für Byte
gleich. Nicht geprüft: Zeiten auf dem PC des Nutzers und ein echter Download von Valve unter Windows.

- **Rust statt JavaScript:** Lädt der Companion eine Demo selbst von Valve (Sharecode, Highlight-Video nach dem Match), entpackt sie
  jetzt derselbe Rust-Kern wie auf der Webseite, als WebAssembly und weiter nur auf dem PC. Im Test sank die Zeit für Lesen, Entpacken
  und Speichern bei einer Demo mit 269 MB von 29,7 auf 8,5 Sekunden und bei 367 MB von 39,4 auf 11,8 Sekunden. Der Download selbst
  wird dadurch nicht schneller.
- **Weniger Stocken:** Der Dienst war beim Entpacken bis zu 148 ms am Stück beschäftigt, jetzt höchstens 66 ms.
- Lässt sich der Rust-Teil nicht starten, springt der bisherige Entpacker ein. Das steht dann im Protokoll.

## 0.85.0 · TecMon spricht acht Sprachen (30.12.2026)

Nutzerwunsch vom 30.12.2026 („der tecmon auf der webseite braucht auch in den anderen sprachen texte genauso wie der companion“).
Stand: mit diesem Eintrag gemergt (PR #283, Webseite: tecmon #370). Geprüft mit Node-Tests und mit Bildern der Sprechblasen und des
Schnellmenüs in sieben Sprachen, gezeichnet unter Linux. Nicht unter Windows und nicht im Spiel angesehen. Die Übersetzungen hat
noch niemand mit Muttersprache geprüft.

- Rundentipps, Live-Anzeigen, Dota-Tipps, Sprüche aller vier Modi und der Videostatus erscheinen in der gewählten Sprache: Deutsch,
  Englisch, Spanisch, Französisch, Portugiesisch, Polnisch, Türkisch oder Russisch. Ein Wechsel in den Einstellungen gilt sofort.
- Auch Hinweise, Fragen, der Chatbereich-Wähler und das Schnellmenü der Figur sind übersetzt. Mehrzahl, Kommazahlen und
  Aufzählungen folgen der jeweiligen Sprache.
- Weiter deutsch: das Malstudio, die Fenster zum Deinstallieren und für Update-Dateien und einzelne Fehlermeldungen in
  Französisch, Portugiesisch, Türkisch und Russisch.

## 0.84.0 · Shorts: oben du, unten der Gegner (30.12.2026)

Nutzerwünsche vom 30.12.2026 („schau mal das du das design einmal für shorts bitte besser festlegst“ und „schau mal das wir das bild
format besser ausnutzen, gerade weil wir bei short mehr views einblenden könnten“, „das man oben meine ansicht abspielt und dann unten die
des gegners“, „mach doch die tasten einblendung wie im video und mach sie durchsichtig ohne background“, „in der mitte … über beide so das es mittig bleibt“, „es geht nicht um das intro sondern um die anordnung im video“). Stand: mit diesem Eintrag gemergt (PR #282). Geprüft mit
Node-Tests und mit Bildern aus einer echten Aufnahme des Nutzers: ohne Stil, Splitscreen, Lupe, Kino, Rückspulen mit Filter, Deathcam, mit und
ohne Tasten und im Ersatzweg ohne Browser-Ebene. Die Gegner-Sicht im Short ist mit echten
CS2-Aufnahmen aus einer Demo des Nutzers gerendert. Nicht geprüft: der ganze Weg mit einer neuen Aufnahme unter Windows.

- **Zwei Sichten gleichzeitig:** Der Short füllt das ganze Hochformat. Oben läuft die eigene Sicht, unten zur selben Zeit die des Gegners, den man in
  der Szene erwischt, von Anfang an. Beide Bilder sind gleich groß und gehen über die ganze Breite. Nach dem Kill wird das untere Bild grau,
  dann folgt der nächste Gegner; bei schnellen Kills wechselt es nach der halben Pause. Dafür nimmt der Companion die Gegner-Sicht im Short über die ganze Szene auf, das dauert länger. Fehlt sie, steht unten eine
  Nahaufnahme vom Fadenkreuz.
- **Radar:** Es steht oben links in der eigenen Sicht. Vorher fiel es im Hochformat weg.
- **Eigene Sicht:** Punktestand, Lebensanzeige und Munition von CS2 sind ganz zu sehen. Vorher war das Bild stark vergrößert und seitlich
  abgeschnitten.
- **Feste Plätze:** Die Kopfzeile ist flacher, „HEADSHOT“ bis „ACE“ erscheint kurz unter dem Radar. Kopfzeile mit Badges und Goldschild „TecMon Admin“ liegt nicht mehr über dem Spiel. Wo YouTube Titel und Knöpfe zeigt, steht
  nur Bild, nie Text oder Tasten.
- **Tasten:** Im Short liegen Tasten, Maus und Mausweg (geschätzt aus der Blickrichtung) wie gewohnt nebeneinander, jetzt nur als Umrisse ohne
  Hintergrund und mittig über beiden Sichten. Gedrückte Tasten werden gold. Das dunkle Band dazwischen ist weg, beide Sichten sind dadurch
  größer. Leben und Munition von CS2 stehen direkt über den Tasten. Im Querformat bleibt die Anzeige wie bisher.
- **Videostile** laufen in jeder Ansicht für sich, Radar, Kopfzeile und Tasten bleiben unverändert.
- **Behoben:** 13 der Pro- und Intense-Filter malten graue Flecken in helle, kräftig gefärbte Wände und ins Mündungsfeuer, auch in Videos im
  Querformat. Die Vorschaubilder auf der Webseite sind dafür neu gerechnet.

## 0.83.0 · Smoke-Bild bleibt nach Rundenstart stehen (30.12.2026)

Nutzerwunsch vom 30.12.2026 („schau das das Bild auch nach rundenstart noch etwas angezeigt wird bzw man das einstellen kann“).
Stand: mit diesem Eintrag gemergt (PR #281). Geprüft mit Node-Tests, der Karte im Browser und dem Fenster-Selbsttest der Figur.
Nicht in einem echten CS2-Match geprüft.

- Das Bild der Standard-Smoke bleibt nach Rundenstart 15 Sekunden stehen. In Spiele › CS2 › Granaten-Pakete stellst du
  „Bild nach Rundenstart zeigen“ auf „Gar nicht“, 5, 10, 15, 20 oder 30 Sekunden.
- Tod, gelegte Bombe, Rundenende oder ein Klick blenden es früher aus. Alle anderen Tipps verschwinden weiter beim Rundenstart, und
  während der Runde erscheint kein neues Bild.
- Behoben: In der Kaufzeit verdrängte die Geld-Anzeige das Smoke-Bild nach acht Sekunden. Es bleibt jetzt bis zum Rundenstart stehen,
  spätere Tipps kommen darunter.

## 0.82.0 · Gegner-Sicht beim Kill (30.12.2026)

Nutzerwunsch vom 30.12.2026 („kannst du auch bei splitscreen die gegner view kurz zeigen? oder auch allgemein … gerade beim double
kill“). Stand: mit diesem Eintrag gemergt (PR #280, Webseite: tecmon #367). Geprüft mit Node-Tests und mit einer echten CS2-Aufnahme unter Windows: neun
Gegner-Sichten aus einer Demo, geschnitten in fünf Stilen und ohne Stil. Im Hochformat nur mit einem Ersatzbild geprüft.

- TecMon nimmt auf Wunsch zusätzlich die letzten zwei Sekunden aus der Sicht des Getöteten auf und zeigt sie kurz neben der eigenen
  Sicht. Beim Double Kill stehen beide Gegner gleichzeitig im Bild. Nach dem Tod wird die Gegner-Sicht grau.
- „Splitscreen“ teilt dafür das Bild (im Short übereinander). Alle anderen Stile und Videos ohne Stil zeigen kleine Fenster mit Goldrand.
- Neue Capability `enemy-view-v1`, Feld `sequences[].enemies`, höchstens 5 je Szene und 24 je Video. Ohne Auswahl ändert sich nichts.
- Jede Gegner-Sicht ist eine eigene kurze Aufnahme und verlängert die Aufnahme um 11 bis 12 Sekunden (gemessen). Das fertige Video wird nicht
  länger. Fehlt eine Sicht, entsteht das Video ohne sie.

## Ohne neue Version · Beispielvideos der Videostile (29.12.2026)

Stand: mit diesem Eintrag gemergt (PR #279, Webseite: tecmon #366). Am Companion selbst ändert sich nichts.

- `scripts/preview-video-edit.mjs` rechnet je Videostil und Zeitlupen-Stufe einen kurzen Clip samt Bild mit dem echten Schnitt aus
  `video-edit.mjs`, statt nur ein Bild aus dem Testbild der Webseite. Die Webseite zeigt die Clips in der Stil-Auswahl.

## 0.81.0 · Intro und Outro zur Auswahl (29.12.2026)

Nutzerwunsch vom 29.12.2026 („ein neues intro und outro video … das man da auch eine auswahl hat“).
Stand: mit diesem Eintrag gemergt (PR #278, Webseite: tecmon #365) nach Freigabe des Nutzers.
Geprüft mit Node-Tests und einem ganzen Schnittlauf mit echtem Browser und FFmpeg (Querformat und Short). Nicht geprüft: neue
CS2-Aufnahme unter Windows mit Edge.

- Drei neue Looks neben dem bisherigen „Rewind“, je mit Intro und Outro und getrennt wählbar: **Visier** (Zielfernrohr sucht, rastet
  ein, das Glas splittert und gibt den Titel frei), **Hologramm** (TecMon und deine Szenen entstehen aus Licht) und **Kurz** (nur
  2,6 und 3,2 Sekunden). Alle zeigen Bilder aus der eigenen Aufnahme, im Querformat und als Short.
- Eigene Toneffekte zu jedem Look, berechnet mit `scripts/build-title-sounds.mjs`. Keine Musik.
- Neue Capability `title-looks-v1`, Auftrag `branding.titles` mit `{ intro, outro }`. Ohne Auswahl bleibt „Rewind“, auch für ältere
  Webseiten. Intro und Outro lassen sich weiter nicht abschalten.
- Grenze: Ohne Microsoft Edge oder WebGL entsteht wie bisher das einfache Intro mit fünf Sekunden, egal welcher Look gewählt ist.

## 0.80.3 · Videos entstehen schneller, zwölf neue Videostile, Zeitlupe an den Höhepunkten, Gefallene bleiben liegen (29.12.2026)

Stand: mit diesem Eintrag gemergt (PR #277, enthält #275); 0.80.1 wurde nicht einzeln veröffentlicht. Node-Tests bestanden. Alter und neuer
Schnitt mit denselben Testszenen Bild für Bild verglichen: gleiche Bildzahl, gleiche Zeitlupe, gleicher Ton. Am 29.12.2026 mit einer neuen
CS2-Aufnahme unter Windows geprüft (10 Szenen, Dust II): Gefallene liegen ab dem ersten Bild.

**Schneller**

- Nutzerwunsch 29.12.2026 („es dauert extrem lange“): Ich zeichne Spielerkarten und schneide Szenen jetzt gleichzeitig statt
  nacheinander. Wie viele, richtet sich nach Prozessor und Arbeitsspeicher (1 bis 6).
- Jede Szene wird nur noch einmal komprimiert. Vorher entstand erst eine Zwischendatei und dann noch einmal das ganze Video am
  Stück. Das spart Zeit und erhält etwas mehr Bildqualität.
- Den Ton nach der Aufnahme und die Prüfung der Szenen erledige ich ebenfalls gleichzeitig.
- Geht der Videostil bei einer Szene nicht, entsteht das ganze Video wie bisher im normalen Schnitt.
- Fehlt nach der Aufnahme eine Rohdatei, bleiben jetzt alle Rohaufnahmen liegen, statt dass schon ein Teil umgewandelt ist.
- Das Protokoll nennt am Ende, wie lange Branding und Schnitt gedauert haben.
- Gemessen am 29.12.2026 auf dem PC des Nutzers (i9-13900HX, RTX 4080 Laptop) mit denselben zehn Szenen: Branding und Schnitt 80 statt
  300 Sekunden, ohne die Aufnahme in CS2.
- Grenze: Die Aufnahme in CS2 läuft in Echtzeit und wird dadurch nicht kürzer. Beim Schneiden ist der PC stärker ausgelastet
  als vorher, dafür kürzer.

**Videostile und Zeitlupe**

- Sechs neue Videostile (Nutzerwunsch): „Schnell“ mit knappen Szenen ohne Farblook, „Neon“ in Violett und Pink, „Schwarz-Weiß“ mit Farbe nur nach
  Treffern, „Retro“ mit blassen Farben und Bildkorn, „Gold“ mit warmen Farben und „Fokus“ mit Heranfahren und dunklem Rand. Neue Capability
  `video-edit-v2`. Alle Stile sind als ganze Szene mit
  Overlay gerendert und angesehen. „Neon“, „Gold“, „Retro“ und „Fokus“ brauchen im Endschnitt bis zu einem Drittel länger als „Kino“.
- Sechs weitere Stile, die anders schneiden statt nur anders zu färben (Nutzerwunsch): „Tempo“ läuft durchgehend mit 2,4-facher
  Geschwindigkeit und nur bei jedem Kill kurz normal, mit eingeschalteter Zeitlupe werden Kill-Serien und das Ende langsam. „Rückspulen“
  zeigt den letzten Kill eines Spielzugs noch einmal nah und langsam. „Comic“ zeichnet Konturen und hält bei Treffern kurz an. „Stakkato“ wiederholt den
  Treffer dreimal. „Lupe“ vergrößert das Fadenkreuz in einem Fenster. „Splitscreen“ teilt das Bild kurz in drei Streifen. Alle sind an
  einer echten CS2-Szene gerendert und angesehen, der Ton nur gemessen.
- Fallen Kills höchstens 1,2 Sekunden nacheinander, läuft jetzt eine Zeitlupe über beide. Bis zur nächsten geht es kurz schneller weiter
  (Nutzerwunsch).
- Zeitlupe (Nutzerwunsch): Sie läuft nur noch am Ende eines Spielzugs, also beim letzten von mehreren Kills einer Runde und beim
  letzten Kill im Video, und bei schnellen Kill-Serien. Vorher bekam der letzte Kill jeder Szene Zeitlupe. Weil fast jeder
  Kill eine eigene Szene ist, lief sie dadurch nach fast jedem Kill. Im Video des Nutzers sind es jetzt 17 statt 32 von 34 Kills.
- Kopfschüsse allein lösen keine Zeitlupe mehr aus. Wer sie überall möchte, wählt „Alle Kills“.
- Behoben: Am Anfang einer Szene richteten sich schon getötete Spieler noch einmal auf und fielen erneut um. CS2 baut sie nach dem Sprung in der
  Demo neu auf. Der Companion springt jetzt 3 Sekunden statt 1 Sekunde vor die Szene und zeigt schon dort die richtige Sicht.
- Grenze: Die Aufnahme dauert dadurch je Szene etwa 2 Sekunden länger.

## 0.80.2 · Schon geladene Demos nicht noch einmal laden (29.12.2026)

Stand: mit diesem Eintrag gemergt (Webseite: „Demo-Manager ohne Umwege“ vom 29.12.2026). Geprüft mit Node-Tests samt nachgestellter
Übergabe aus dem Browser; eine echte CS2-Aufnahme mit übernommener Demo steht noch aus.

- Nutzerwunsch 29.12.2026: Liegt die Demo eines Matches schon auf dem PC, prüfe ich sie nur kurz (Größe und Dateianfang) und
  benutze sie. Kein zweiter Download bei Valve, keine zweite Übertragung aus dem Browser (`demo-reuse-v1`).
- Kommt eine Demo aus dem Browser, lege ich sie unter ihrer Match-ID ab. Das nächste Video aus demselben Match startet damit
  direkt. Kaputte oder abgeschnittene Dateien zählen nicht als vorhanden und werden neu geladen.
- Es bleibt bei der bisherigen Frist: Geladene Demos räume ich 14 Tage nach der letzten Nutzung auf.
- Für die Webseite: Die Beispielbilder der 50 Filter entstehen jetzt aus einer echten CS2-Szene statt aus einer Zeichnung
  (`scripts/generate-filter-preview-videos.mjs`). Am Aussehen der Filter ändert sich nichts.

## 0.80.0 · Granaten-Pakete: Standard-Smokes mit Bild (29.12.2026)

Stand: gemergt am 29.12.2026 (PR #273, Webseite: tecmon #351) nach Freigabe des Nutzers. Node-Tests bestanden, Karte und echter Paket-Download im Browser bei 980 und 460 px geprüft,
Sprechblase mit Mono gezeichnet; im echten CS2 und auf echtem Windows noch nicht geprüft.

- Neue Karte „Granaten-Pakete“ unter Spiele › CS2 (Nutzerwunsch 29.12.2026): je Karte ein kleines Paket (1,6 bis 2,8 MB) mit
  den Standard-Smokes für T und CT laden, ansehen und löschen. Pakete gibt es für Dust II, Mirage, Inferno, Ancient, Anubis,
  Cache und Nuke, zusammen 78 Smokes. Geladen wird nur per Knopf.
- In der Kaufzeit zeigt TecMon von selbst eine Smoke der eigenen Seite mit Bild: wo man steht, wohin man zielt, wie man
  wirft, dazu ein Radarausschnitt und wie die Smoke liegt. In der ersten Runde kommt sie vor allen anderen Tipps, danach der
  Reihe nach. Sobald die Runde läuft, verschwindet sie. Abschaltbar unter Rundentipps.
- Fehlt das Paket der gespielten Karte, weist TecMon einmal je Sitzung darauf hin.
- „In CS2 üben“ schickt eine Smoke oder alle einer Seite in den eigenen Übungsserver (wie „Lineups üben“).
- Fehler behoben: Die „Wurfkarte · Singapur 2026“ unter „Lineups üben“ war seit 0.77.0 nicht mehr zu sehen, weil die
  Seite ihre Skripte nicht mehr lud. Ein Test hält das jetzt fest.
- Fehler behoben: Die Map-Übersicht konnte zu Beginn einer Seite mehrfach kommen, wenn sie abgeschaltet oder leer war.
- Grenzen: Für Office, Overpass, Train und Vertigo gibt es noch keine Bilder. Namen und Anleitungen der Smokes sind
  deutsch, die Bedienung gibt es in allen acht Sprachen.

## 0.79.0 · Videostil mit Zeitlupe und Effekten (27.12.2026)

Stand: gemergt am 27.12.2026 (PR #272, Webseite: tecmon #339) nach Freigabe des Nutzers. Node-Tests bestanden, Beispielvideo aus einer echten
Demo (TecMon-3D-Ansicht statt CS2) mit dem echten Renderer erstellt. Mit einer echten CS2-Aufnahme unter Windows noch nicht
geprüft.

- Neue Capability `video-edit-v1` (Nutzerwunsch, Vorbild expose.gg): drei Stile für Highlight-Videos und Shorts. „Ruhig“ (kleiner
  Akzent auf Treffern), „Kino“ (Balken, Filmlook, sanfte Fahrt) und „Hart“ (Zoom, Blitz, Wackeln, Farbwechsel, knappere
  Szenen). Dazu Zeitlupe für den letzten Kill, Kopfschüsse oder alle Kills.
- Nur „Hart“ kürzt Vor- und Nachlauf einer Szene, nie einen Kill. Ohne Auswahl bleibt das Video wie bisher.
- Spielerkarte, Webadresse und Logo liegen über allen Effekten und bleiben auch mit Kinobalken lesbar.
- Neue Capability `badge-times-v1` (Nutzerwunsch): Badges erscheinen erst bei dem Kill, mit dem sie verdient wurden, und bleiben danach
  stehen. Vorher ist weder ein Platzhalter noch eine leere Leiste zu sehen. Aufträge älterer Webseiten laufen wie bisher.
- Musik ist nicht dabei (Nutzerentscheid 27.12.2026). Wer welche möchte, legt sie selbst unter das fertige Video.
- Grenzen: Die Zeitlupe wiederholt Bilder der Aufnahme mit 60 Bildern je Sekunde. Die Kamera hinter dem Spieler kann an engen
  Stellen kurz in einer Wand stecken.

## 0.78.4 · Alte Aufnahmen und Demos selbst aufräumen (26.12.2026)

Stand: gemergt mit PR #271 nach Freigabe des Nutzers (26.12.2026). Node-Tests bestanden, Karte im Browser bei
980 und 470 px geprüft; auf echtem Windows noch nicht geprüft.

- TecMon löscht jetzt selbst, was bisher liegen blieb (Nutzerwunsch 26.12.2026): Reste abgebrochener Aufnahmen nach
  24 Stunden, Einzelszenen ohne Antwort nach 7 Tagen und geladene Demos 14 Tage nach der letzten Nutzung.
- Fertige Highlights, bewusst behaltene Szenen, Clips aus dem Clip-Puffer und eigene Demos bleiben immer. Während einer
  Aufnahme oder eines Clip-Brandings löscht TecMon nichts.
- Alle Fristen beginnen frühestens mit dem ersten Start dieser Version. Direkt nach dem Update verschwindet also nichts.
- Karte „Letzte Videos“: abgebrochene Aufnahmen und ältere Highlights stehen mit Größe und Löschzeitpunkt in der Liste,
  dazu „Jetzt löschen“ und „Behalten“. Der Schalter „Alte Aufnahmen und Demos selbst aufräumen“ ist standardmäßig an.
- Neue Texte in allen acht Sprachen.

## 0.78.3 · Webseite sieht, ob CS2 noch offen ist (26.12.2026)

Stand: gemergt am 26.12.2026 (PR #270, cc5ca60) nach Freigabe des Nutzers. Gehört zum Website-PR #337 „Demo-Manager in fünf Schritten“. Node-Tests bestanden; auf
echtem Windows noch nicht geprüft.

- Neue Capability `cs2-running-v1` (`GET /bridge/cs2`): Der Startklar-Check im Demo-Manager zeigt damit vor der Aufnahme
  „CS2 ist noch offen“. Der Companion schaut dafür nur in die Prozessliste von Windows und antwortet ja, nein oder
  unbekannt. Er beendet CS2 nie; die eigene Prüfung direkt vor der Aufnahme bleibt.
- Release-Bau: Antwortet GitHub bei der Prüfung der Ersatzdateien mit 429 oder 5xx, wird sie höchstens dreimal wiederholt.
  Prüfsummen und Größen bleiben Pflicht.

## 0.78.2 · Waffen ohne Skin im Video (26.12.2026)

Stand: gemergt am 26.12.2026 (PR #269, a4de9da) nach Freigabe des Nutzers. Gehört zu Website-PR #336. Rust- und Node-Tests bestanden;
mit einer echten CS2-Aufnahme noch nicht geprüft.

- Neue Capability `skin-vanilla-v1`: Waffen-Skins mit Paintkit 0 sind erlaubt und zeigen die Standardlackierung
  („No-money-Skin“, Nutzerwunsch 26.12.2026). Handschuhe brauchen weiter einen Skin, `legacy` ist dabei verboten.
  Der eigene Rewriter nimmt solche Einträge an; ohne Eintrag bleibt wie bisher der Skin aus der Demo.

## 0.78.1 · Chat-Finder: Chat automatisch finden und überdecken (18.12.2026)

Stand: gemergt am 26.12.2026 (PR #249) nach Freigabe des Nutzers; mit echten Spielen auf Windows noch ungetestet. Nutzerwunsch 18.12.2026: „Chat-Finder, der erkennt, was ein Chat ist, und diesen Chat auch
überdeckt, im Prinzip Google Translate für einen Bereich, ein universeller Gaming-Übersetzer“.

- Neuer Knopf „Chat automatisch finden“ in der Karte „Chat-Übersetzer für alle Spiele“ (dazu Häkchen „Gefundenen Chat überdecken“,
  Standard an). Nach 5 Sekunden fotografiert TecMon einmal den Bildschirm des Spiels im Vordergrund (nur Arbeitsspeicher), liest
  ihn mit der Windows-Texterkennung und wählt den Block, der am meisten nach Chat aussieht: linksbündige Zeilen untereinander,
  ähnliche Schriftgröße, Zeilen wie „Name: Text“, Kanäle oder Uhrzeiten (dieselbe Erkennung wie beim Lesen); die Bildmitte zählt
  kaum. Der Vorschlag erscheint im vorhandenen Bereichswähler zum Prüfen; gespeichert wird erst mit „Speichern“.
- Mit Häkchen schaltet das Speichern „Originalchat verdecken“ ein: die Übersetzung liegt direkt über dem gefundenen Chat.
- Strg+Alt+C in einem Spiel ohne Bereich sucht zuerst automatisch. Im Wähler sucht „Chat suchen“ erneut (Wähler ist dabei zu).
- Laufend gelesen wird weiter nur der bestätigte Bereich; der Hinweis bleibt deshalb in Version 1.
- Grenzen: braucht mindestens zwei Chatzeilen mit Namen (oder eine plus zwei weitere Zeilen darunter), ein leerer Chat wird nicht
  gefunden. Chats ohne „Name:“-Form (etwa nur Sprechblasen) erkennt der Finder nicht. Nur unter Linux/Mono gebaut und mit
  Node-Tests geprüft (Erkennung mit nachgebauten OCR-Zeilen); echtes Windows mit echten Spielen offen.
## Ohne neue Version · Prüf-Agenten aus ECC (26.12.2026)

Gemergt am 26.12.2026 (PR #266). Nur Dateien unter `.claude/` und `docs/`; nichts davon geht in Installer oder Update,
deshalb keine neue Versionsnummer.

- Aus [ECC](https://github.com/affaan-m/ECC) (MIT, Commit `88e768f`) umgeschrieben: Agent `code-reviewer` (`.mjs` und
  `TecMon.cs` mit C# 5), Agent `silent-failure-hunter` und Skill `e2e-test` (Companion-Seite mit Playwright, im Container
  bei 980 und 470 px ohne Fehler ausprobiert).
- `security-audit` prüft zusätzlich Fehlerfälle, Gleichzeitigkeit und fremde Adressen.

## 0.78.0 · Skins und Agenten für Gegner in Szenen (26.12.2026)

[PR #265](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/265), gemergt 26.12.2026 (Commit `cd95f05`), zusammen mit tecmon PR #330 (Commit `a5bb11e`).
Veröffentlicht als [v0.78.0](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.78.0) am 26.12.2026 nach dem Release-Test-Fix PR #267 (Commit `8a3f5c9`).
Prüfungen unter Windows und Ubuntu bestanden. Eine echte Aufnahme mit Gegner-Skins in CS2 ist noch nicht geprüft.

Release-Bau 26.12.2026: Der Installer-Test erwartete noch ein Video ohne Intro und Outro (feste 2,9 s) und brach deshalb
den Bau von 0.77.0 und 0.78.0 ab. Er prüft jetzt relativ: längere Szenen verlängern das Video um genau diese Zeit, ein
neuer Spieler fügt einen Wechsel von 1,1 s ein, ein wiederholter POV keinen. 0.77.0 wurde dadurch nie veröffentlicht;
sein Inhalt kommt mit 0.78.0.

- Neue Fähigkeit `skin-others-v1`: Ein Videoauftrag darf je Szene bis zu neun weitere Spieler mit eigenen Skins und
  Agenten nennen, etwa Gegner, deren Waffen der aufgenommene Spieler aufhebt. Der eigene Rewriter tauscht sie im selben
  Durchgang und im selben Szenenbereich. Es kommen nur SteamID, Name und Zahlen an; der aufgenommene Spieler selbst,
  doppelte Einträge und unbekannte Nummern lehnt die Prüfung ab.
- Die Webseite nutzt das im geführten Skin-Schritt des Demo-Managers (Schritt „Gegner“). Ältere Companions bekommen das
  Feld nicht.

## 0.77.0 · Profil-Badges und kürzere Spielerwechsel (24.12.2026, ergänzt 26.12.2026)

Gemergt 26.12.2026 als PR #264 (Commit `1818788`), nicht einzeln veröffentlicht (Release-Bau brach ab, siehe 0.78.0), ausgeliefert mit 0.78.0. PR #264 = Codex-PR #259 mit `main` zusammengeführt (zuerst 0.76.2, dann 0.76.3 aus #263; Konflikte nur bei Versionsnummer, CHANGELOG, README und der Capability-Liste in `server.mjs`). Lokal 501 Tests bestanden. Der FFmpeg-Ersatz zeigt die englischen Namen der Badges.

- CS2-Demovideos enthalten immer Wasserzeichen, Intro und Outro. Auch alte Aufträge mit deaktivierten Schaltern werden mit allen drei Elementen ausgegeben. Shorts lassen für die Szenen 2:50 zu. Überlange Aufträge werden abgewiesen.
- Der FFmpeg-Ersatz verwendet im Hochformat eigene Titelbilder und zeigt die optionalen Demo-Eingaben auch im Querformat. Deathcams bleiben ohne Eingaben.
- Rewind zeigt unter der goldumrandeten Adresse bis zu drei Badges je Spieler, in Shorts unter der Zeitlinie. Aufträge mit `profile-badges-v1` verwenden ausschließlich feste Kennungen für sechs Profil-Badges und zwölf automatisch berechnete Leistungen. Die Grafik nutzt ausschließlich geprüfte lokale Symbole.
- Badges sind animiert (Nutzerwunsch 26.12.2026): Die Leiste klappt nach dem Namensschild auf, die Badges springen nacheinander mit Ring, Funken und Glanzstreifen hinein, der Glanz wiederholt sich alle sechs Sekunden. Admin trägt einen wandernden Goldschimmer. Triple, Quad und Ace warten als gestrichelter Platz und erscheinen erst beim passenden Kill der Szene. Bewegung reduziert zeigt den Endzustand ohne Animation.
- TecMon Admin ist ein besonderes Badge (Nutzerwunsch 26.12.2026): eigenes goldenes Schild mit Krone, das unter der Badge-Reihe an der Unterkante der Karte herausfährt, funkelt und alle fünf Sekunden glänzt; es belegt keinen Platz mehr in der Reihe. Die Kill-Anzeige (HEADSHOT, DOUBLE KILL bis ACE) bleibt oben über dem Namensschild. Im Short hängt das Schild ebenfalls unter der Badge-Reihe. Der goldene Streifen rechts läuft jetzt bündig bis zur Unterkante der ganzen Karte.
- Der POV-Wechsel zeigt den nächsten Spielernamen im violett-goldenen Filmstreifen des Intros. Rewind nutzt Bilder der nächsten Perspektive. Im FFmpeg-Ersatz stammen die Standbilder aus den beiden benachbarten Szenen. Beide Wechsel dauern 1,1 Sekunden. Die Spielzeit bleibt vollständig erhalten. Beim gleichen Spieler und bei Deathcams entfällt der Übergang.

## 0.76.3 · Fortschritt eines Videoauftrags auf der Webseite (26.12.2026)

Gemergt 26.12.2026 als PR #263 (Commit `091a5ff`), zusammen mit Webseiten-PR #328 (Commit `ad27349`). Auf Windows nicht geprüft.

- Anlass (Nutzermeldung 26.12.2026): Nach der Aufnahme schließt sich CS2 absichtlich, danach rendert der Companion das
  Branding noch einige Minuten. Die Webseite zeigte in dieser Zeit nur „CS2-Auftrag läuft …“; das sah wie ein Absturz aus.
- Neue Capability `job-progress-v1`: `/bridge/job` liefert zusätzlich `progress` mit Schritt (1–5), festem Text zum
  aktuellen Teilschritt, „Szene x von y“ (während der Aufnahme aus den fertigen Rohszenen, im Branding aus dem
  Fortschritt), Sekunden im Schritt und insgesamt. Spielernamen aus Fortschrittszeilen gehen nicht hinaus.
- Bei einem Fehler nennt `progress` den Schritt, in dem er auftrat, und die eigene Fehlermeldung (eine Zeile, ohne Pfade).
  Auch das bisherige Feld `error` zeigt jetzt diesen Grund statt eines allgemeinen Satzes, ältere Webseiten profitieren mit.
- Musik-Kits in Aufnahmen stumm (Nutzerwunsch 26.12.2026, wegen Copyright-Ansprüchen auf YouTube): MVP-Hymne,
  Rundenstart und -ende, Bomben- und Zehn-Sekunden-Musik, Deathcam- und Menümusik stehen während der Aufnahme auf 0,
  Schüsse, Schritte und Stimmen bleiben. Die Werte gelten nur in TecMons eigenem CS2-Konfigurationsordner der Aufnahme,
  die Einstellungen des Spielers bleiben unberührt, auch nach einem Absturz. Gilt für Querformat und Shorts; schon
  fertige Videos und der Clip-Puffer (Live-Ton) sind nicht betroffen. In echtem CS2 noch nicht nachgehört.
- Video nach dem Upload löschen (Nutzerwunsch 26.12.2026): neue Capability `job-delete-v1`. Hat man auf der Webseite
  „Auf dem PC behalten“ abgewählt, bittet sie nach bestätigtem YouTube-Upload, den fertigen Auftragsordner zu löschen
  (Video, Einzelszenen, Zwischendateien). Nur Aufträge dieser Verbindung mit Status fertig, nie während einer Aufnahme
  oder eines Clip-Brandings, keine Verknüpfungen, keine anderen Aufträge.
- Grenze: Ein laufender Auftrag lässt sich weiter nicht von der Webseite abbrechen (dafür müsste der Companion CS2 oder
  FFmpeg beenden). CS2 selbst zu schließen beendet die Aufnahme; die Webseite meldet das dann als Abbruch mit Grund.

## 0.76.2 · Interaktive Wurfkarte für CS2 (25.12.2026)

[PR #260](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/260) wurde mit `1c7038f` gemergt und als
[v0.76.2](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.76.2) veröffentlicht. Das Tag
entspricht dem geprüften Quellstand. Die PR-Prüfungen unter Windows und Ubuntu sowie die isolierte Erstinstallation
bestanden. Die Updateprüfung von 0.76.0 erkannte das Paket mit 18.024.448 Bytes. Die Prüfsumme des Downloads
und die enthaltenen Dateien der Wurfkarte stimmen mit dem freigegebenen Stand überein.

Für den [Bilderzweig](https://github.com/KOALAaufPILLEN/tecmon-companion/tree/3f27b716dfb733f5c2809a9bb40a6fb8be8285c1)
stimmen alle 4.188 Prüfsummen mit dem Index überein. Je drei Ansichten von jeder Karte wurden öffentlich abgerufen
und verglichen. Im Testprofil wurden Einzelübung und Listenwechsel mit eigenen Übungsdateien geprüft. Eine
In-Game-Prüfung aller Würfe war kein Bestandteil des Freigabetests.

- Unter „Spiele › CS2 › Lineups üben“ lassen sich 1.396 Würfe auf sieben Karten am Abwurf oder Ziel auswählen. Filter, Zoom und drei Demoansichten helfen bei der Vorbereitung.
- Die Anleitung zeigt Bewegung, Ducken, Gehen, Sprung und Maustasten je nach gemessener Eingabe. Die Zeit bezieht sich auf das Loslassen. Hinweise kennzeichnen eingeschränkte Sicht und fehlende Bestätigung des Brandbeginns.
- Einzelne Würfe oder bis zu zehn Würfe derselben Karte in gewählter Reihenfolge übernehmen. Das Ansehen ändert keine aktive Übung. Zwei blockierte Standpunkte auf Dust II bleiben nur zur Ansicht.
- Die 4.188 WebPs liegen in einem separaten Bilderzweig im Companion-Repository. Für die gewählte Perspektive prüft der Companion Dateigröße, Format und SHA-256. Die Fotos vergrößern den Installer nicht. Die Website verwendet denselben Bildstand. Die bestehende Schnittstelle `lineup-practice-v1` bleibt kompatibel.

## 0.76.0 · Handschuhe, Messer und aufgehobene Waffen (24.12.2026)

[PR #257](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/257) wurde am 24.12.2026 mit `6deef5d` gemergt und als [v0.76.0](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.76.0) veröffentlicht. Das Tag entspricht dem geprüften Quellstand. Die Prüfungen unter Windows und Ubuntu bestanden. Die lokale Suite umfasste 488 bestandene und drei übersprungene Tests sowie 15 bestandene Rewriter-Tests.

Die lokale Aufnahme einer Demo mit 20 Szenen in 1080p60 verlief vollständig. Die größte Abweichung der Bildspur von den Demo-Ticks betrug 50 ms. Der Datenvergleich über 3.376.288 Entity-Ereignisse ergab keine Abweichung außerhalb der vorgesehenen Felder. Das Update wurde über die Prüfung von 0.75.9 heruntergeladen und seine Prüfsumme bestätigt. Der enthaltene Rewriter erzeugte die identische Demo-Kopie. Ein zusätzlicher Rotationsauftrag wurde in den Demo-Daten geprüft. Er traf 20 Handschuh-, sieben Messer- und 23 Schusswaffeneinsätze.

- Die Handschuhgruppe richtet sich nach dem konkreten Agenten. Beim FBI-Operator und den anderen CT-Varianten bleibt die Gruppe für das Entschärfungskit unabhängig davon erhalten.
- Der Companion prüft vorab, wer die Waffe in den gewählten Szenen trägt. Auch eine aufgehobene AK oder AWP erhält so die Lackierung des aufgenommenen Spielers. Benutzen zwei Spieler denselben Gegenstand, entscheidet die erste aufgenommene Verwendung in der Demo.
- Bei Messern stimmen Modell, Kennung und Lackierung überein. Fehlt das benötigte Skelett in der Demo, sucht der Companion ein verfügbares Messer mit derselben Lackierung. Bei Doppler bleibt die Phase erhalten. Ist keine passende Kombination vorhanden, bleibt das Original. Das Protokoll nennt Ersatz und Grund.
- Die Änderungen gelten ausschließlich für die lokale Demo-Kopie bei aktiviertem Skin-Addon. Der Auftrag bleibt mit den bisherigen Skin-Fähigkeiten kompatibel.

## 0.75.9 · Englische Videotexte für YouTube (24.12.2026)

Am 24.12.2026 mit [#255](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/255) (`2e25297`) gemergt und als [v0.75.9](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.75.9) veröffentlicht. Der PR bestand die Prüfungen unter Ubuntu und Windows. Beim Release bestanden 488 Tests, drei wurden übersprungen. Erstinstallation, erneute Installation und Videoexport mit Spielerwechsel waren erfolgreich. Die englischen Texte wurden lokal mit vorhandenen Aufnahmen im Quer- und Hochformat geprüft.

Der Updater erkennt 0.75.9 ausgehend von 0.75.8. Größe (17.722.368 Bytes) und SHA-256 stimmen mit dem veröffentlichten Manifest überein. Alle 26 Rewind-Dateien, beide goldenen Grafiken und acht weitere geänderte Dateien im Update stimmen mit dem geprüften Quellstand überein.

- Das Intro bleibt bei „HIGHLIGHTS“. Das neue Rewind-Outro zeigt in beiden Formaten „YOUR MATCH. YOUR MOMENTS.“. Der Clip-Abspann verwendet „YOUR GAME. YOUR MOMENTS.“.
- Spielerkarte, Eingabeanzeige und Shorts verwenden englische Beschriftungen. Zeitangaben wie „IN 3.69s“ verwenden einen Dezimalpunkt. Die Menüsprache, Spielernamen und selbst gewählte Titel bleiben erhalten.

## 0.75.8 · Rewind, Deathcam und Companion-Menü (24.12.2026)

Am 24.12.2026 mit #252 (`7c7f837`) und #253 (`e189ebf`) gemergt und als [v0.75.8](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.75.8) veröffentlicht. Ubuntu- und Windows-Prüfungen beider PRs bestanden. Der erste Installer-Test erkannte den fehlenden Spielerwechsel vor der Veröffentlichung. Mit der Korrektur bestanden Erstinstallation, Reparatur und der geschützte Videoexport. 487 Tests bestanden, drei plattformbedingt übersprungen.

Der Updater erkennt 0.75.8 ausgehend von 0.75.7. Größe (17.721.856 Bytes) und SHA-256 stimmen mit dem veröffentlichten Manifest überein. Alle 25 Rewind-Dateien und beide goldenen Grafiken wurden im veröffentlichten Paket gegen die Prüfsummen im Quellcode geprüft.

Lokal unter Windows mit vorhandenen Aufnahmen und einem nachgestellten Deathcam-Wechsel geprüft. 31 vorhandene Szenen lagen innerhalb der Toleranz ihrer Demo-Ticks. Ein neuer Durchlauf mit CS2 und HLAE steht noch aus. Die Website bleibt unverändert.

- Rewind zeichnet ein fünfsekündiges Intro und Outro mit eigenen Sounds und Bildern des aktuellen Auftrags. Die Auswahl im Auftrag gilt weiter. Bei Shorts hat das Gameplay Vorrang vor den Titeln. Die Animation läuft in einem temporären Edge-Profil. Bei fehlendem Edge oder WebGL protokolliert der Companion den Wechsel zum FFmpeg-Branding.
- Ein Overlay für Querformat und Shorts. Das Eingabefeld verwendet ausschließlich mitgelieferte Demo-Daten und verschwindet während der Deathcam. Rewind schneidet auf ganze Bilder und erhält auch kurze Perspektiven vollständig.
- Teamvideos im Querformat zeigen eine eigene Animation beim Spielerwechsel. Wiederholte Perspektiven, Deathcams und Shorts wechseln direkt.
- Die gesperrten Filterdateien lassen sich mit FFmpeg 9.1 laden. Auch der Clip-Abspann enthält die goldene Webadresse.

- Browser und Fenster teilen sich eine Seitenleiste mit Suche, aktiver Bereichsmarkierung und Rückkehr über das Logo. Die Startseite öffnet Clip-Puffer, letzte Videos und Fadenkreuz direkt. Die sechs Bereiche, Favoriten und die vorhandenen Karten bleiben verfügbar.
- Der goldene Schriftzug verwendet die Flächen von T und M aus dem Emblem, eine kräftigere schwarze Kontur und ein violettes Fadenkreuz auf transparentem Grund. Beide Videoformate verwenden die geprüfte PNG-Datei der Anwendung. Die veröffentlichten Branding- und Motion-Pakete bleiben unverändert.
- Die goldene Grafik für www.TecMon.Online ist im Videoexport über eine Prüfsumme gesichert. Intro, Spielerkarte, Short und Outro verwenden dieselbe Vorlage.
- Kamerafahrten sind an die Szenennummer gebunden. Der Recorder bereitet die Spieleransicht vor dem Aufnahmestart vor und vergleicht die Bilddauer mit den Demo-Ticks, wenn FFprobe verfügbar ist. Das schützt auch den Wechsel vom Opfer-Intro zur Angreiferperspektive in der Deathcam.
- Bei der Endmontage setzt FFmpeg die Bildrate nach dem Zurücksetzen der Zeitstempel. Dadurch erhalten die Standbilder von Titel und Spielerwechsel fortlaufende Zeiten. Bild und Ton verwenden für Überblendungen denselben auf ganze Bilder gerundeten Zeitraum.

## 0.75.7 · Neue Lineup-Bilder (21.12.2026)

Stand: am 21.12.2026 zusammen mit Webseiten-PR #311 gemergt; Release folgt automatisch, Test auf dem Nutzer-PC offen.
Lokal `npm test` grün; nicht auf echtem Windows geprüft.

- Drei Lineups neu im Übungsserver aufgenommen: inferno-09 zeigt jetzt auch die Wurfvorschau, ancient-07 und ancient-09
  ohne Flash-Weiß bzw. fremden Smoke. `lineup-shots.mjs` ist wieder eine genaue Kopie der Liste der Webseite (neue
  Dateinamen `-v2`, 39 Bilder für 20 Lineups). Schon geladene alte Bilder passen nicht mehr zum Hash; der Companion löscht
  sie beim nächsten Anzeigen und lädt die neuen nach.

## 0.75.6 · Lineups üben und Pro-Lineups in der Kaufzeit (20.12.2026)

Stand: am 20.12.2026 mit PR #248 (`ef49ed7`) gemergt; Release folgt automatisch, Test auf dem Nutzer-PC offen. Lokal 481/481 Tests, C#-Prüfung mit `mcs` grün; nicht auf echtem Windows und
nicht mit CS2 geprüft. Nutzerentscheid 20.12.2026: „Lineups üben und Kaufzeit-Tipps“, alles wie im Entwurf empfohlen;
dazu Bilder aus dem eigenen Übungsserver (Nutzerwunsch am selben Abend).

- Neue Karte Spiele › CS2 › Lineups üben: Karte und Seite wählen, die häufigsten Pro-Lineups von tecmon.online übernehmen
  oder von der Callout-Seite schicken („In CS2 üben“, Bridge `lineup-practice-v1`). TecMon schreibt eigene cfgs für einen
  Übungsserver: eine Taste stellt dich auf den Abwurfpunkt und dreht den Blick aufs Ziel, eine schaltet weiter, eine wirft
  die letzte Granate nochmal (F5, F6, F9; Tasten des Chat-Übersetzers werden übersprungen). „Übungsserver starten“ öffnet
  CS2 über Steam mit Karte und `exec tecmon_practice`; ohne Steam-Start den angezeigten Konsolenbefehl kopieren.
- Jedes Lineup nennt die Wurfart (stehend, nach vorn laufen, Sprungwurf, Links- oder Rechtsklick). Für 20 Pro-Lineups auf
  Inferno und Ancient zeigt die Karte Bilder aus dem Übungsserver: Blick beim Abwurf mit Zielpunkt und
  die Wurfvorschau von CS2. Geladen nur bei offener Karte, mit fester Größe und SHA-256.
- Kaufzeit-Blase: jede dritte Kaufzeit zwei Pro-Lineups der eigenen Seite mit Strich auf dem Radar (neue Funktion
  „Pro-Lineups in der Kaufzeit“ unter Rundentipps, standardmäßig an, zählt zu den höchstens drei Tipps).
- Fehlende Radarbilder lädt TecMon einmal von tecmon.online (feste Adresse, Größe und SHA-256), statt nur Text zu zeigen.
- Grenzen: Pro-Lineups und Bilder kommen erst, wenn die Webseite mit diesem Stand live ist und die Pro-Demos neu
  importiert sind; während der Wartung meldet die Karte das. Teleport und Tasten wirken nur auf einem eigenen Server mit
  `sv_cheats`.

## Ohne neue Version · Claude-Agenten und Skills (18.12.2026)

Stand: am 20.12.2026 mit PR #248 (`ef49ed7`) gemergt, nur Dateien für die Entwicklung, keine Änderung am Companion selbst (daher keine neue Version).
Nutzerentscheid 18.12.2026: passende Rollen aus Claude-Code-Game-Studios (MIT) auch für den Companion übernehmen.

- Neue Agenten `performance-analyst`, `qa-tester`, `localization-lead`, `security-engineer` und Skills `perf-profile`,
  `playtest-report`, `localize`, `security-audit`, `soak-test` unter `.claude/`, auf C#, Selbsttests, CPU-Budgets und
  die Bridge-/Anti-Cheat-Regeln dieses Repositorys umgeschrieben. Übersicht in [Claude-Agenten](docs/claude-agenten.md).

## 0.75.5 · Leistungs-Presets, Leistungstest und „Im Stream unsichtbar“ (17.12.2026)

Stand: am 17.12.2026 mit PR #246 (`bf217e8`) gemergt; enthält #244 (0.75.3) und #245 (0.75.4), die nicht einzeln veröffentlicht wurden. Ubuntu-/Windows-CI grün, Release folgt automatisch, Test auf dem Nutzer-PC offen. Nutzerwünsche 17.12.2026: Sparsam ohne Mausblick,
Presets, ein Test vor dem Spielen, TecMon im Stream ausblenden, die Wahl schon im Installer.

- Neue Karte Einstellungen › Leistung und Stream mit vier Presets: Sparsam (einfache Figur, steht still, kein Mausblick, „Schnell“,
  Chat alle 2 s), Ausgewogen (wie bisher), Gaming (3D, steht still, kein Mausblick, Chat alle 1,5 s), Highend (alles an, auch beim
  Spielen, bester geladener Übersetzer, Chat alle 0,5 s). Presets ändern nie Clip-Puffer, Aufnahmen, Overlays oder Spiel-Pakete.
- Leistungstest: liest Prozessor, Arbeitsspeicher und Grafikkarten, misst Posen der Figur, ein Foto der Texterkennung und die
  geladenen Übersetzer, empfiehlt ein Preset mit Begründung (auch: Prozessor mit höchstens 8 Threads in grafisch aufwendigen Spielen).
  Übernommen wird erst per Klick, „Rückgängig“ stellt die vorigen Werte her. Läuft nicht während Spiel, Aufnahme oder Download.
- „TecMon in Aufnahmen und Streams ausblenden“ (Standard aus): Figur, Sprechblasen, Menü, Fadenkreuz, Chat-Overlay und Übersetzer
  fehlen in OBS, Discord, Bildschirmfotos und im eigenen Clip-Puffer (Windows 10 ab 2004). Die Karte zeigt, wenn Windows ablehnt.
- Setup: neue Seite „Wie viel Leistung darf TecMon nutzen?“ (automatisch nach PC, Sparsam, Highend) und „Ich streame“.
- Die Figur meldet ihren Prozessoranteil; die Karte zeigt ihn.
- Grenzen: nur unter Linux/Mono und in Tests geprüft; Test, Stream-sicher und Setup-Seite auf echtem Windows noch offen.

## 0.75.4 · Figur braucht kaum noch CPU, erkennt mehr Spiele (17.12.2026)

Stand: ursprünglicher PR #245; am 17.12.2026 zusammen mit #246 (`bf217e8`) in 0.75.5 gemergt, keine separate Veröffentlichung. Nutzermeldung 17.12.2026: die Figur brauchte zu viel CPU. Messung auf dem
Nutzer-PC (0.75.2, kein Spiel offen, „High process“, Mausblick an): 9 % eines Kerns bei ruhender Maus, 34 % bei etwas
Bewegung, 95 % (Spitze 194 %) bei viel Bewegung. Jede neue Kopfdrehung rechnete das 3D-Modell neu (18 ms CPU), dazu
schickte die Figur alle 15 ms ein unverändertes Bild an Windows.

- Figur zeichnet und schickt ein Bild nur noch, wenn sich etwas sichtbar ändert (`Draw3D()` vergleicht den Zustand).
- Mausblick in „High process“ auf ganze Grad gerundet und wie im Sparmodus zwischengespeichert (`paintFrames`);
  eine neue Pose höchstens 15-mal je Sekunde (`PoseInterval`). Im Sparmodus beim Spielen schwebt die Figur nicht mehr.
- Sprechblase zeichnet nur noch laufend neu, solange sie wirklich leuchtet (`Glows()`), sonst einmal.
- Vordergrundprüfungen für Chat-Overlay, Verdecken und Spielsitzung lesen den Prozessnamen über `ProcName.Of()`.
- Fehler behoben: Lief ein Spiel mit Adminrechten, warf `Process.HasExited`; sobald das Spiel nicht mehr vorn lag,
  fiel der Sparmodus weg. Jetzt nur Exit-Code mit begrenzten Leserechten (`StillRunning()`).
- Spielerkennung (Nutzer-PC 17.12.2026: Dawn of War 4 wurde nicht erkannt, der Mausblick lief im Spiel mit 116 % eines
  Kerns): Als Spiel zählen jetzt auch Programme aus den Spieleordnern von Steam (`steamapps\common`), Epic, GOG, Ubisoft,
  EA und XboxGames (ohne Launcher, Absturzmelder, Installer, Redistributables und bekannte Werkzeuge wie Crosshair X,
  Game Chat Translator, s&box-Editor, GameMaker) sowie Spiele im exklusiven Vollbild (nicht Browser und Videoplayer).
- Einstellungen › Figur: neuer Abschnitt „Spiele erkennen“ mit dem zuletzt erkannten Spiel samt Grund, Knopf „Kein Spiel“
  und eigenen Regeln je Programmname („Kein Spiel“ / „Immer ein Spiel“, `gameRules` in `desktop.json`, höchstens 64).
- Messung auf dem Nutzer-PC (Testkopie neben der echten Figur, % eines Kerns): Maus ruhig 8 → 0,3, etwas Bewegung 36 → 3,4,
  viel Bewegung 97 → 16,5 (Spitze 183 → 50); Arbeitsspeicher +12 MB für zwischengespeicherte Posen.
- Grenzen: Spielerkennung nur per Mono-Selbsttest geprüft; im Spiel noch nicht mit dieser Version gemessen.

## 0.75.3 · Sparmodus-Haken sichtbar, Spieleliste als Menü (17.12.2026)

Stand: ursprünglicher PR #244; am 17.12.2026 zusammen mit #246 (`bf217e8`) in 0.75.5 gemergt, keine separate Veröffentlichung. Nutzerwünsche 17.12.2026: Ist der Sparmodus für den Übersetzer an, soll die
gewählte Stufe ausgegraut sein, mit Tooltip und einer Möglichkeit, ihn direkt zu entfernen; TecMon selbst bleibt sparsam.

- Übersetzer › Lokale Übersetzer: Bei Haken „Im Sparmodus beim Spielen „Schnell“ nutzen“, geladenem Zusatzmodell und
  eingeschaltetem „Beim Spielen automatisch sparsam“ sind Ausgewogen und Genau ausgegraut und gesperrt (Zusatz „beim
  Spielen Schnell“, Tooltip). Darunter steht der Grund mit dem Knopf „Übersetzer vom Sparmodus ausnehmen“. Die gespeicherte
  Stufe bleibt; nach dem Knopf gilt sie sofort auch beim Spielen. Die Figur bleibt beim Spielen sparsam.
- Chat aller Spiele: Ab zwei markierten Spielen ist die Spieleliste ein Menü (Auswahl „Spiel“ mit an/aus und Zählung),
  darunter nur die Einstellungen des gewählten Spiels; ab acht Spielen kommt ein Suchfeld dazu (Nutzerwunsch 17.12.2026,
  „wird sonst zu lang, wenn man 40 Spiele durch hat“).
- Chat aller Spiele: höchstens 64 statt 16 Spiele (`MAX_PROFILES`); vorher kam ab dem 17. Spiel eine Fehlermeldung.
  Wer auf eine ältere Version zurückgeht, behält dort nur die ersten 16.
- Neue Texte in allen sieben Katalogen.
- Grenzen: beides im Browser mit nachgestelltem Zustand geprüft (40 Spiele), auf dem Nutzer-PC noch nicht.

## 0.75.2 · Übersetzung verschwindet nicht mehr (17.12.2026)

Stand: am 17.12.2026 mit PR #242 (`57eca25`) gemergt; Ubuntu-/Windows-CI grün. Release v0.75.2 am 17.12.2026 veröffentlicht und auf dem Nutzer-PC installiert; Anzeige mit Testprozess geprüft, echtes CS2 offen. Nutzermeldung 17.12.2026: „Übersetzungen werden nicht
angezeigt, das Fadenkreuz bleibt, nur der Translator nicht“. Auf dem PC übersetzten alle drei Stufen; die Anzeige fehlte.

- CS2-Chat-Fenster hängt nicht mehr am Schalter „Chat-Overlay“: Es erscheint mit Chat-Übersetzer, Haken „Als eigenes
  Chat-Fenster“ und einmal bestätigtem Overlay-Hinweis (`cs2ChatShown()`). Vorher blieb es bei ausgeschaltetem Overlay
  leer, obwohl der Haken gespeichert war; der Haken ist jetzt auch ohne Overlay sichtbar.
- „Originalchat verdecken“: Ohne frische Zeilen fällt die Anzeige auf das Chat-Fenster zurück, wenn es an ist, statt nach
  der Anzeigedauer (Standard 30 s) ganz zu verschwinden. Die Abdeckung bleibt so klein wie bisher.
- Grenzen: Fenster-Wechsel zwischen Abdeckung und Chat-Fenster nur per Code und Mono-Build geprüft, nicht in CS2.

## 0.75.1 · Originalaugen und vollständige Modellwahl (15.12.2026)

Stand: am 15.12.2026 mit PR #240 (`ae66f1b`) gemergt. Ubuntu-/Windows-CI vollständig grün: 450 aktive Node-Tests, 3 bestehende Auslassungen; native Galerie-, Modell-, Gesichts-, Updater- und Dateisperren-Prüfungen erfolgreich. Release v0.75.1 am 15.12.2026 veröffentlicht; vollständiger Setup-/Updater-Build und isolierte Installation geprüft. Öffentlicher Updater gegen Manifest/SHA-256 geprüft (15.119.360 Bytes).

- Fehlende Original-TecMon-Augen als bereits enthaltene Kachel ganz vorn in „Augen & Münder“ ergänzt.
  Auswahl erhält die Hülle und stellt auf dem Originalmodell dessen echte native Animationen wieder her;
  kein neues Classic-Bild. Undo/Redo und Speichern geprüft.
- „Designs“ zeigt alle 31 Modellstände inklusive früherer Revisionen als Kacheln. Original-Skins und alle
  Augen/Münder bleiben von dort direkt erreichbar; Vorschau mit den zugeordneten LED-Gesichtern.
- „Passende Augen mitladen“ bei Modellwahl im Studio und in der Companion-Seite (vorausgewählt, abwählbar).
  Beispielsweise Kaiju lädt sein detailliertes Augen-/Ruhe-/Sprechmundpaket mit. Eigene Gesichter im Zielprofil
  bleiben erhalten; ein Paketfehler wechselt weder Modell noch Profil. Kein automatischer Eingriff in alte Profile.
- Modellwechsel berücksichtigt ungespeicherte Entwürfe und öffnet das Studio für das gewählte Modell wieder.
- Native Oberfläche inklusive Auswahl, Originalaugen, Undo/Redo und Speichern geprüft; API-Test für Zuordnung,
  optionale Downloads, Profilerhalt und fehlgeschlagene Downloads. Neue Option in allen UI-Sprachen.

## 0.75.0 · Weitere Meshy-Modelle und passende LED-Augen (14.–15.12.2026)

Stand: am 15.12.2026 mit PR #233 (`29de92d`) gemergt; Ubuntu-/Windows-CI vollständig grün (449 aktive Node-Tests, 3 bestehende Auslassungen, native Modell-/Gesichts-/Updater-/Dateisperren-Prüfungen). Release v0.75.0 am 15.12.2026 veröffentlicht; vollständiger Setup-/Updater-Build und isolierte Installation geprüft. Enthält main bis Setup 0.72.2, Chat-Farben, Sprachwahl und Fortnite.

- Update-Paket enthält durch die Galerie 238 Dateien: feste native Grenze auf 512 erweitert, 60-MB-Grenze und sämtliche Pfad-/Rollback-Prüfungen bleiben. Der isolierte Update-Test nutzt den vorhandenen CLI-Fehlerpfad, damit Fehler keinen unsichtbaren Dialog offen halten.
- Neue Basismodell-Regler in allen sieben zusätzlichen UI-Sprachen; aktuelle Chat-, Setup-, Recoil- und Fortnite-Änderungen erhalten.

- Nutzerentscheid 15.12.: kleinere und feinere LED-Augen für die 23 zusätzlichen Modellbasen, mit image_gen
  erzeugt und strikt auf 48×32 Pixel gebunden. Passende Farben, dezente Brauen und kleine Ruhe-/Sprechmünder;
  ausgewählte Drachen-/Knochen-/Kaiju-/Tiger-/Wolf-Varianten mit winzigen Fangzähnen aus denselben Quellpixeln.
  Auf den echten Modellen vorn/bei 35° geprüft; Abstände für Tiger/Wolf und Mundhöhe der Knochenkrone angepasst.
- Original-TecMon behält sein aktuell aktives Originalgesicht. Ausgearbeitete Gesichter und die ersten einfachen
  LED-Entwürfe bleiben erhalten und werden vorerst aus der Galerie ausgeblendet. Gespeicherte Gesichter bleiben.

- 16 weitere vom Nutzer texturierte Basismodelle: Knochenkrone, Knochendrache, Cyber-Tiger Orange/Weiß,
  Mecha Blau-Gold/Rot-Cyan/Rot-Silber, Feuer-/Kupferphönix, Industrie, Riff, Rosegold, Schuppenkamm, Wolf, Silber-Türkis und Skarabäus.
- Neue Revisionen der sieben bisherigen Meshy-Basen isolieren das Visier in einem eigenen Atlasbereich.
  Keine gemeinsamen Pixel mit der Rückseite oder Hülle. Original-GLBs unverändert; Geometrie, Normalen und
  Dreiecksrichtung bleiben beim Trennen erhalten. Alte Modell-IDs, Pakete und Bemalungen bleiben auswählbar.
- Zurückgestellter Entwurf: Classic-Mundkorrektur als zusätzliche Revision `face-classic-v2`: ein geschlossenes Lächeln, verbundene
  Mundwinkel beim Sprechen statt zweier schwebender Bögen; Augen unverändert. Alte Paketbytes bleiben erhalten.
- Zurückgestellter Entwurfsstand: zehn komplette Gesichtspakete mit getrennten Augen, Ruhe- und Sprechmündern.
  Herunterladen, Auswählen als Entwurf, Bearbeiten und Speichern; Entfernen eines Downloads erhält das Gesicht.
  Classic-Augen erhalten, Orbit ohne Goldringe; Cyber, Classic, weicher Tiger, Amethyst und Orbit ohne Zähne.
- Mundzustände verwenden dieselben Ober-/Unterkieferpixel; geschlossene Lippen verdecken untere Zähne,
  beim Sprechen wird derselbe Unterkiefer abgesenkt. Blinzeln verändert weiterhin nur die Augen.
- Hashgebundene Pakete, strenge Ebenenprüfung, native Galerie-/Undo-/Speicher-/Export-/Animationsprüfung und
  geometrische Prüfung der UV-Trennung. Einzelbilder/Prüfstand: `docs/base-models-and-faces-0.75.md`.

## 0.74.0 · Augen und Münder separat malen oder als PNG laden (13.12.2026)

Stand: ursprünglicher PR #213; am 15.12.2026 zusammen mit #233 (`29de92d`) in 0.75.0 gemergt, keine separate Veröffentlichung.

- Malstudio → Gesicht entwerfen: Augen, Mund in Ruhe und Mund beim Sprechen getrennt auswählen, malen,
  radieren, als lokales PNG laden oder leeren. Ganze Gesichtsfläche ausrichten oder zugeschnittene Motive einpassen.
- PNG-Grenzen vor Dekodierung prüfen: echte Signatur, höchstens 32 MB und 4096²; Transparenz erhalten.
  Gespeichert werden 48×32 RGBA-Pixel pro Ebene, keine Quelldateien oder Pfade. Kein Detailgewinn durch große Quellen.
- Sprechmund wechselt mit Ruhemund im vorhandenen Sprechzustand; Blinzeln verändert nur Augen. Ohne eigene
  Sprechvariante gilt der Ruhemund. Bei neuen Ebenengesichtern behalten sonstige Gefühle das eigene Ruhegesicht.
  Keine Audio-Lippensynchronisation. Alte einteilige Gesichter behalten ihr bisheriges Verhalten.
- Ebenen bleiben in Undo/Redo, Entwürfen, Design-Dateien und basismodellspezifischen Profilen erhalten.
  `faceLayers` ergänzt das bestehende Format; `face` bleibt als abgeflachte Ruheansicht abwärtskompatibel.
- Native PNG-/Studio-/Mundwechsel-/Rückseitenprüfung für alle acht Basismodelle sowie strenge Server-Tests.

## 0.73.0 · Meshy-Basismodelle im Companion (13.12.2026)

Stand: ursprünglicher PR #209; am 15.12.2026 zusammen mit #233 (`29de92d`) in 0.75.0 gemergt, keine separate Veröffentlichung.

- Basismodell unter Anpassen → TecMon gestalten wählen: Original, Tiger, freigegebener Meshy-Kaiju,
  Drache, Amethyst, Orbit, Stahl und Tiefsee. Verkleinerte Laufzeitpakete mit eigenen Texturen und Visiermasken.
- Desktop und Malstudio laden dasselbe Modell. Jedes Basismodell behält Bemalung, Augen, Striche,
  Materialien und Effekte getrennt; die bisherigen Skins bleiben beim Original. Unpassende Design-Dateien ablehnen.
- Augen/Mund auf den neuen Visieren weiter als LED gestalten und animieren; eingebrannte Kaiju-Mimik nur in
  der Laufzeitkopie entfernen. Kleine UV-Splitter mit konservativer Maske gegen Leuchten auf Rückseiten sperren.
- Installer enthält alle Modelle. Kleiner Updater übernimmt Katalog und Code; fehlende Modelle erst bei
  Auswahl nachladen, Größe/Hash prüfen, atomar ablegen. Fehlversuche wechseln das aktive Modell nicht.
- Modellwechsel bei geöffnetem Malstudio sperren; alte Studio-Speicheraufträge dürfen keinen anderen
  Modellstand überschreiben. Sparmodus nutzt bei neuen Modellen gespeicherte Ansichten ihrer eigenen Geometrie.
- Native Modell-/Studio-/LED-/Projektionsprüfung und API-Tests; alte Galerie-Renders bleiben pixelgleich.
  Weitere lokale Exporte ohne fertige Farbtextur/UVs bleiben vorerst außerhalb des Katalogs.

## 0.72.0 · Lokale Bilder auf das Modell projizieren (12.12.2026)

Stand: ursprünglicher Projektionsstand; am 15.12.2026 zusammen mit #233 (`29de92d`) in 0.75.0 gemergt, keine separate Veröffentlichung.

- „Bilder auftragen“ ersetzt die UV-Abwicklung in der Bedienung. 3D-Malen, Seitenansichten, 3D-Striche und
  bisherige Designs bleiben erhalten; UVs dienen weiterhin intern der Zuordnung.
- PNG/JPEG je Ansicht (vorn, links, hinten, rechts; oben/unten optional), lokal laden, ziehen, skalieren, drehen,
  spiegeln und mit Deckkraft platzieren. Die Vorschau verändert keinen Entwurf; sie ist auch in 3D sichtbar.
- Sichtbare Oberflächen mit Tiefentest projizieren. Bei überlappenden Seiten entscheidet die stärkste Ausrichtung
  zur Kamera. Kleine UV-Inseln durch tatsächlich sichtbare Oberflächenproben ergänzen; LED-Gesicht schützen.
- Alle Seiten zusammen als einen rückgängig machbaren Malschritt übernehmen. Speichern/Design-Export übernehmen
  vorbereitete Bilder ebenfalls. Gespeichert werden nur die bisherigen 256²-Malpixel; feine Fotodetails sind begrenzt.
- Kein Bild-Upload an einen Dienst, keine neue Geometrie, keine Aktivierung weiterer Meshy-Basismodelle in diesem PR.
  Eingaben: PNG/JPEG, höchstens 32 MB/4096² Pixel, interne Bildvorschau höchstens 2048².
- 219 native Galerie-/UV-/Gesichts-Renderbilder vor/nach der Renderer-Ergänzung pixelgleich; bestehende Paketbytes
  und Galeriebilder bleiben erhalten, nur der Renderer-Fingerabdruck wird mit diesem Nachweis aktualisiert.

## 0.72.2 · Setup: Paketfrage passt wieder zur Spielauswahl, Clip-Puffer startet nie von selbst (15.12.2026)

Stand: gemergt am 15.12.2026 als PR #237 (`f8e9020`), CI (Ubuntu, Windows) grün; auf dem PC ungetestet. Dazu: Setup bricht bei
unlesbarer `clips.json` ab statt still weiterzumachen, schreibt sie atomar und Bildschirmleser hören „Ausgewählt.“ weiter.

- Fehler aus dem Zusammenführen von 0.72.0 und 0.72.1: Beim Abwählen von CS2 zeigte die Paketfrage weiter HLAE und
  CS2-Stats statt „Clips aufnehmen (FFmpeg)“. Sie wechselt jetzt wieder mit der Spielauswahl.
- Nach Review (CodeRabbit): Das Setup schaltet einen in einem behaltenen Profil eingeschalteten Clip-Puffer aus (Neuinstallation,
  Setup-Wiederholung). „Ohne Clip-Puffer“ nimmt nicht mehr auf, und mit FFmpeg schaltet man ihn wie im Setup-Text beschrieben
  selbst ein. Ohne Setup-Frage (ältere Installer) bleibt alles, wie es war.

## 0.72.1 · Setup bietet jedes Paket an, Rundgang wieder vollständig (15.12.2026)

Stand: gemergt am 15.12.2026 als PR #234 (`6b3ca9c`), CI (Ubuntu, Windows) grün; Setup-Seiten unter Linux mit Mono gerendert, Rundgang im Browser (Chromium) durchgeklickt, auf dem PC ungetestet.

- Prüfung auf Nutzerwunsch („Installer: alle Pakete optional? Rundgang funktioniert?“).
- Setup: Ohne CS2 fehlte die Frage zum Paket „Highlights & Clips“; der Clip-Puffer anderer Spiele bekam nie FFmpeg.
  Die Paketfrage steht jetzt immer da: mit CS2 wie bisher HLAE und FFmpeg oder nur Stats und Tipps, ohne CS2
  „Clips aufnehmen (FFmpeg nachladen)“ oder „Ohne Clip-Puffer“ (nur FFmpeg, nie HLAE). Schritte jetzt immer 1 bis 6.
- Setup: Der mittlere Übersetzer „Ausgewogen“ (Hy-MT3, rund 1,3 GB) ist neben „Genau“ (Gemma) wählbar. Wie Gemma wird
  er nur vorgemerkt (`pending: "balanced"` in `gemma.json`), nach dem Start im Hintergrund geladen und danach eingeschaltet.
- Rundgang: Seit dem Menü mit Bereichen fielen 5 von 10 Schritten still weg, weil Karten in anderen Bereichen oder unter
  einem noch nicht gewählten Spiel als versteckt galten. Jetzt zählen nur wirklich nicht verfügbare Karten (etwa ohne
  CS2-Paket); der Rundgang öffnet Bereich, Spiel und Klappkarte selbst und rahmt die Klappkarte samt Kopfzeile ein.
- Rundgang: neue Schritte „Alles in sechs Bereichen“ (Leiste links, Suche mit Strg+K) und „Dein TecMon“ (Anpassen ›
  TecMon gestalten); der Chat-Schritt zeigt den Chat-Übersetzer für alle Spiele. `TUTORIAL_VERSION`/`TOUR_VERSION` = 2:
  bestehende Installationen zeigen den Rundgang einmal neu, wenn das Fenster das nächste Mal aufgeht.
- `--setup-preview` rendert zusätzlich Paketfrage und Zusammenfassung ohne CS2.
- Optimierung: Das versteckte Linksklick-Fenster und ein Browser-Tab im Hintergrund fragen den Dienst nicht mehr alle
  1,5 bis 10 Sekunden ab (sieben Abfragen, PC-Messung 13.12.: rund 38 % eines Kerns im versteckten Menü). Die Figur meldet
  Zeigen und Verstecken (`tecmonPanelVisible`); beim Zeigen läuft jede Abfrage einmal sofort. Das ausgeklammerte
  Scoreboard fragt gar nicht mehr ab. Im Browser geprüft (versteckt 0 Anfragen in 6 s), auf dem PC noch nicht gemessen.
- Nach Review (CodeRabbit): Die Paketkarte ohne CS2 sagt, dass man den Clip-Puffer danach selbst unter Spiele › Für alle
  Spiele einschaltet (FFmpeg schaltet ihn nie still ein). Eine eigene Wahl der Übersetzer-Stufe hebt die Setup-Vormerkung auf,
  ein laufender Download schaltet danach nicht mehr um. Wiederholt man ein abgebrochenes Setup mit „Schnell“, wird eine alte
  Vormerkung zurückgenommen (fehlt das Feld, bleibt sie). Der Rundgang wendet die Paket-Sichtbarkeit vor dem Start an; ohne
  CS2 zeigte er sonst die versteckten CS2-Schritte (jetzt 10 statt 12 Schritte, im Browser geprüft).

## 0.72.0 · Fortnite-Paket mit Replay-Liste (15.12.2026)

Stand: gemergt mit [#235](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/235) (`6f975f3`), Windows-/Ubuntu-CI grün; Release v0.72.0 am 15.12.2026 veröffentlicht, auf dem PC nicht geprüft. Danach Replay-Lesen gehärtet (nur geprüfte Datei, keine Verknüpfungen in der Ordnerkette), Spiel-Icon ausgeliefert.

- Nutzerwunsch „Fortnite wie CS2 ausbauen“: neues Spiel-Paket **Fortnite (ALPHA)** unter der Gruppe „Epic Games“,
  im Setup als eigene Karte wählbar, im Menü unter Spiele › Fortnite mit der Karte „Fortnite-Replays“.
- Der Companion liest nur den festen Ordner `%LOCALAPPDATA%\FortniteGame\Saved\Demos`, nur `*.replay` direkt darin
  (keine Verknüpfungen, höchstens 50 Dateien, je höchstens 512 MB) und zeigt Zeit und Größe.
- Neue Capability `fortnite-replays-v1` (nur mit installiertem Paket): `GET /bridge/fortnite/replays` (Kennung, Zeit,
  Größe, keine Pfade) und `GET /bridge/fortnite/replay?id=` (Bytes unverändert). Die Auswertung macht später die Webseite.
- Fortnite hat keine Game State Integration und nutzt Easy Anti-Cheat: kein Zugriff auf das laufende Spiel, keine
  Live-Tipps, keine Dateien im Spielordner. Karte, Landeplan und öffentliche Stats stehen auf tecmon.online.
- Grenzen: Die Webseite nutzt die Capability noch nicht (Replay-Parser braucht eine echte aktuelle Replay-Datei).

## 0.71.12 · Spielfarben im Chat gehen seltener verloren (14.12.2026)

Stand: gemergt am 14.12.2026 als PR #231 (`4a7c6e3`), CI (Ubuntu, Windows) grün; auf dem PC noch nicht mit echtem Spielbild geprüft.

- Nutzermeldung „Bergamot nimmt die Farben nicht mit“: Ursache war nicht der Übersetzer, sondern das Lesen. Auf dem
  PC hatten 37 von 40 CS2-Zeilen keine Namensfarbe. Die Farben hängen bei Bergamot, Hy-MT3 und Gemma gleich an der Zeile.
- Umbruch direkt nach „Name@Ort:“ wird jetzt mit der nächsten Zeile zu einer Nachricht mit Namen verbunden (vorher
  landete beides ohne Namen an der Nachricht davor). Textfarbe kommt dann aus der Folgezeile.
- Nachrichten ohne erkannten Namen bekommen die Textfarbe ihrer Zeile.
- Farben werden je Nachricht über mehrere Fotos gemerkt (nur Arbeitsspeicher, 60 s): fehlte die Farbe genau im Foto, in
  dem die Nachricht gemeldet wird, ging sie vorher verloren.
- Companion-Seite: die Liste „Gerade erkannt“ färbt jetzt auch den Text, nicht nur den Namen.
- Nach Review: Ein Kopf „Name@Ort:“ ohne gelesenen Text wird verworfen statt als Text gezeigt, ein zweiter Kopf ist
  nie Text des ersten, eine umgebrochene Spielmeldung unter einem Kopf wird als Ganzes geprüft. Ein einzelnes Wort mit
  Doppelpunkt („this:“) hinter einer Nachricht bleibt deren Umbruch (Sperren und Kanal gelten weiter). Leicht anders
  gelesene Fassungen derselben Nachricht behalten ihre gemessene Farbe.
- Ausdrücke „ausblenden“ und „zensieren“ gelten auch für den Namen (der bei „Name:“ allein in einer Zeile aus der
  Texterkennung abgeleitet ist); angezeigt wird der zensierte Name, Spieler-Ausblenden, eigene Namen und das Ersetzen
  abgeschnittener Zeilen prüfen weiter den gelesenen. Eine Betragszeile wie „+$2400 next round …“ darf umgebrochener Text unter einem Namen sein.
- Grenzen: Warum die Namensfarbe auch bei sauber erkannten Namen oft leer bleibt (dünne Schrift auf unruhigem Grund?),
  ist noch nicht belegt. Weißer und grauer Text zählt absichtlich nicht als Farbe.

## 0.71.11 · „Recoil nachzeichnen“ entfernt, Fadenkreuz-Overlay ohne Ruckeln (14.12.2026)

Stand: gemergt am 14.12.2026 als PR #230 (`b1e5c78`), CI (Ubuntu, Windows) grün; auf dem PC ungetestet.

- „Recoil nachzeichnen“ ist entfernt (Nutzerwunsch 14.12.2026 nach dem Test in CS2): keine Karte unter Spiele › CS2,
  kein Menü- und Sucheintrag, keine Spraymuster, kein „CS2-genau“, kein lila Zielpunkt, kein Lesen von Sensitivity,
  m_yaw und m_pitch. Das bewegte Fadenkreuz bewegt sich in CS2 nicht mehr und liest dort keine Eingaben. Gespeicherte
  Werte und Code bleiben, alte Links führen zum Fadenkreuz-Overlay. Für CS2 bleibt dessen eigenes `cl_crosshair_recoil`.
- Fehlerursache (PC-Messung in CS2): Die Figur las bei jeder Mausmeldung den Prozessnamen des Vordergrundfensters neu
  (9 ms bei rund 500 Prozessen). Das lastete fast einen Kern aus (97 %), das Fadenkreuz hing beim Schießen bis 0,8 s.
  Der Name kommt jetzt aus einem Zwischenspeicher je Prozess-ID (höchstens 1 s alt); Fenster und Prozess-ID werden weiter
  jedes Mal frisch geprüft. Gilt für alle Vordergrundprüfungen der Figur.
- Bewegtes Fadenkreuz (Bodycam usw.): Hing der Takt, holt es die Zeit in Teilschritten nach (höchstens 1 s); Mausbewegung
  vor dem ersten Schuss zählt nicht mehr.

## 0.71.10 · TecMon-Bereich und Fadenkreuz-Karte überarbeitet (14.12.2026)

Stand: gemergt am 14.12.2026 als PR #228 (`a87223b`), CI (Ubuntu, Windows) grün. PC-Test 14.12.2026 mit 530d0d4 im Testfenster auf dem
Nebenmonitor (Hintergrund, Minispiele, Fadenkreuz-Vorschau gegen den nativen Zeichencode, Info-Feld, 980/460 px); die zwei
dabei gefundenen Fehler sind behoben. Offen: Overlay live über einem Spiel, Nachtest der Korrekturen auf dem PC.

- Minispiele (Nutzermeldung 14.12.2026, „das Zielen geht nicht“): „Ziele treffen“ zählt Treffer beim Drücken. Vorher
  rückte das Ziel durch das allgemeine Knopf-Nachgeben beim Drücken zur Seite, das Loslassen traf daneben und der Klick
  zählte nicht. Klicks daneben zählen jetzt als Fehlschuss (+0,5 s), am Ende stehen Zeit und Treffsicherheit.
- Reaktionstest: „Zu früh“ und das Ergebnis starten mit dem nächsten Klick eine neue Runde (vorher tat der Klick nichts),
  gezählt wird beim Drücken. Ein Spielwechsel beendet laufende Timer und das Muster-Merken sauber.
  Schere, Stein, Papier zeigt den Stand, Zahlenraten den noch möglichen Bereich, das gewählte Spiel ist markiert.
- Level und Persönlichkeit: Zählerzeile mit Komplimenten und Snacks, Hinweis, wenn TecMon schläft oder zu müde ist,
  Starttext statt leerer Zeile. Ein Minispiel weckt TecMon (vorher blieb er beim Spielen „schlafend“).
- Sternenhimmel im Hintergrund entfernt (Nutzerwunsch 14.12.2026), schlichter dunkler Hintergrund.
- Kartenköpfe: Stern und i stehen in allen Karten untereinander, auch bei längerem Zustand wie „Level 1“.
- Fadenkreuz-Overlay (Nutzermeldung 14.12.2026, „schlecht aufgebaut, falsche Anzeige beim Testen“):
  - Reiterwechsel ändert den Entwurf nicht mehr. Vorher stellte „Selbst anpassen“ eine gewählte Vorlage still auf das
    Kreuz um, die Vorschau zeigte danach ein anderes Fadenkreuz. Erst eine Änderung dort wechselt die Form; ein Hinweis
    im Reiter sagt das.
  - Die Testfläche des bewegten Fadenkreuzes zeichnet dieselbe Form wie Vorschau und Overlay (Umriss, Punktgröße,
    Deckkraft, Drehung, Skalierung), nicht mehr eine vereinfachte Form mit festem Punkt.
  - Aufbau: Overlay an/aus oben, dann Vorschau und Gestaltung, dann „Bildschirm, Position & Taste“, das Experiment
    „Bewegtes Fadenkreuz“ am Ende. Die lange Erklärung steht hinter dem i, der CS2-Knopf nur noch im Reiter Spiele,
    die Speichern-Leiste ist deckend.
- Nach Review: Strichstärke, Länge und Abstand der Testfläche runden wie der native Renderer (mindestens 1 px), die
  Punktgröße verlässt ein gewähltes Bild, gehaltene Leertaste zählt im Ziel- und Reaktionstest nur einmal, eine noch
  ladende Quizfrage ersetzt nach einem Spielwechsel nicht das neue Spiel, das Info-Feld scrollt, wenn es höher als das Fenster ist.
- Zweites Review: Ziel- und Reaktionstest lassen sich auch per Tastatur, Sprachsteuerung und Hilfsmitteln auslösen
  (Klick ohne Maus, gehaltene Taste zählt einmal); ein beendeter Reaktionstest ist gesperrt und ersetzt kein anderes
  Spiel; Tab vom i springt in ein langes Info-Feld (Pfeiltasten scrollen, Tab zurück); ein ungültiger Spielwert weckt TecMon nicht;
  „Nochmal“ einer beendeten Runde ersetzt kein anderes Spiel mehr; Esc im Info-Feld gibt den Fokus an das i zurück.
- Nach PC-Test (14.12.2026, Testfenster auf dem Nebenmonitor): Das Ziel im Zielen-Spiel ist wieder hell sichtbar (der
  allgemeine Knopf-Look überdeckte es, auch schon in 0.71.9); die Fadenkreuz-Vorschau rundet ,5-Werte wie das native
  Overlay zur geraden Zahl (Lücke -3,5/-1,5/0,5/2,5/4,5 war eine Stufe zu groß).
- Antworten und „Nochmal“ gehören der Runde, die sie erzeugt hat; eine alte Preisfrage, Quizantwort oder Zahl ersetzt
  kein inzwischen gestartetes anderes Spiel (auch Schere-Stein-Papier); scheitert das Laden einer Quizfrage, steht dort
  „Nochmal versuchen“.
- Neue Texte in allen sieben Übersetzungen.

## 0.71.9 · Mittlere Übersetzer-Stufe „Ausgewogen“ (14.12.2026)

Stand: gemergt am 14.12.2026 als PR #227 (`91736e1`), CI (Ubuntu, Windows) grün. Auf dem PC noch ungetestet.

- Übersetzer › Lokale Übersetzer: neue Stufe **Ausgewogen (Hy-MT3)** zwischen Schnell (Bergamot) und Genau (Gemma).
  Hy-MT3 1.8B von Tencent (Apache-2.0, 1,35 GB) ist ein reines Übersetzungsmodell; auf dem Referenz-PC am 13.12.2026 im
  Median 0,09 s je Zeile auf der RTX 4080 und 0,5 s auf dem Prozessor, rund 1,6 GB Speicher bzw. Grafikspeicher
  (Gemma 0,17 s, 3,4 GB). Gut bei Russisch, Polnisch, Spanisch; Slang und Türkisch versteht Gemma besser.
- Eigene Knöpfe „Hy-MT3 laden“ und „Hy-MT3 entfernen“; Gemma und Hy-MT3 lassen sich unabhängig laden und löschen.
  Grafikkarten-Wahl, Sparmodus-Schalter und der Rückfall auf Bergamot gelten für beide. Automatisch reicht für Hy-MT3
  eine eigene Karte ab 2,5 GB.
- Wechsel der Stufe startet `llama-server` mit dem anderen Modell neu. Oberflächentexte in allen acht Sprachen.
- Nach Review (CodeRabbit): Entfernen eines Modells behält einen angefangenen Download des anderen Modells, beendet
  `llama-server` nur, wenn er das entfernte Modell nutzt, und sperrt währenddessen neue Downloads. Abbruch eines
  Hy-MT3-Downloads nimmt den Installer-Wunsch „Gemma laden“ nicht zurück. „Prozessor“ ist auch ohne gefundene
  Grafikkarte wählbar; nach erneutem Laden fragt die Seite die Karten wieder ab.

## 0.71.8 · Sprachauswahl für die Oberfläche (13.12.2026)

Stand: gemergt am 14.12.2026 als PR #220 (`9b90dd3`), CI (Ubuntu, Windows) grün. Auf dem PC noch ungetestet, auch das
Setup mit Sprachwahl.

- Neue Einstellung „Sprache der Oberfläche“ unter Einstellungen › Figur, Ansicht, Autostart: Deutsch (Standard), English,
  Español, Français, Português, Polski, Türkçe, Русский. Gilt für die Companion-Seite im Browser, das Linksklick-Fenster
  (Leiste, Untermenüs, Suche, Karten, Rückfragen) und das Schnellmenü der Figur (Rechtsklick und Tray).
- Kataloge unter `public/i18n/` mit dem deutschen Text als Schlüssel; alles Fehlende bleibt deutsch. Englisch, Spanisch
  und Polnisch decken alle gesammelten Texte ab; Französisch, Portugiesisch, Türkisch und Russisch decken Seite und Menü
  ab, einige Status- und Fehlermeldungen des Dienstes sind dort noch deutsch.
- Installer: neue erste Seite „Sprache“ mit allen acht Sprachen (Vorauswahl nach der Windows-Anzeigesprache, sonst
  Englisch); danach läuft das ganze Setup in dieser Sprache, und der Companion startet gleich darin. Einige Download- und
  Werkzeugmeldungen des Setup-Hintergrunds können noch deutsch sein.
- Noch deutsch in allen Sprachen: Tipps, Witze und Sprechblasen der Figur, Malstudio und andere Fenster der Figur
  und Windows-Hinweise. Die Suche (Strg+K) findet Einträge in der gewählten Sprache und auf Deutsch.
- Sprachwechsel lädt die Seite einmal neu; gespeicherte Einstellungen, Karten-IDs und Capabilities bleiben unverändert.

## 0.71.7 · Chat aller Spiele: Overlay verschiebbar, Farben aus dem Spiel (13.12.2026)

Stand: gemergt am 14.12.2026 als PR #224 (`9c802b8`), CI (Ubuntu, Windows) grün. Recoil in einer echten CS2-Runde noch ungeprüft.

- Nach dem PC-Test: Löschbestätigung gilt nur für die Haken beim ersten Klick, ohne Haken heißt der Knopf „Alle Szenen löschen“,
  „Ansehen“ je Szene, Größen mit Komma. „Highlights & Clips“ entfernen löscht nur `tools/` im eigenen Programmordner.
- Einzelszenen nach dem Highlight (Nutzerwunsch 13.12.2026): Neben jedem fertigen Highlight liegen die Einzelszenen
  (`sequence-…mp4`). Nach jedem Highlight fragt TecMon (Sprechblase der Figur, Auswahl unter Spiele › CS2 › Letzte Videos):
  einzelne behalten und den Rest löschen, nur 24 Stunden behalten oder alle behalten, auf Wunsch als feste Wahl gemerkt.
  Das fertige Highlight wird nie gelöscht, ohne Antwort nichts, während Aufnahme oder Branding auch nichts. Ältere Aufträge
  nur über „Ältere Einzelszenen prüfen“. Nachbesserungen nach dem PC-Test von Recoil nachzeichnen: „Einschalten“ klappt den
  Hinweis des bewegten Fadenkreuzes gleich auf, Sensitivity wird auch beim direkten Sprung auf die Karte gelesen, die
  Vorschau zeigt bei „Automatisch“ „Waffe aus CS2“, veraltete Texte korrigiert.
- Neues Paket „Highlights & Clips“ (Nutzerentscheid 13.12.2026): In den Spiel-Paketen steht jetzt die Gruppe „Valve“ mit
  CS2, Dota 2, Deadlock und diesem Paket. Es bringt FFmpeg (Clip-Puffer und Branding, auch für Dota 2 und Deadlock) und
  mit CS2-Paket HLAE für Highlight-Videos aus Demos, lässt sich einzeln installieren und entfernen (nur die Werkzeuge im
  Programmordner, Videos und Clips bleiben). Wer die Werkzeuge schon hat, sieht es gleich als installiert.
- Recoil nachzeichnen genauer (Nutzerwunsch 13.12.2026): Der Knopf heißt „Einschalten“ und stellt alles für CS2 ein
  (App cs2, „CS2-genau“, Waffe) und übernimmt Sensitivity sowie neu `m_yaw`/`m_pitch` nur lesend aus der CS2-Datei
  (Nutzerentscheid 13.12.2026; auf dem Nutzer-PC m_pitch 0,0165, vorher 33 % zu viel Mausweg senkrecht). Kurze Feuerstöße
  machen im Muster weiter statt bei Schuss 1, nach dem letzten Musterpunkt gilt das Magazin als leer und der Punkt geht zur
  Mitte, Linksklick bei sichtbarem Mauszeiger (Kaufmenü, Scoreboard) zählt nicht. Waffenwechsel mit „Automatisch“ in rund
  0,2 s statt bis zu 1,9 s. CS2-genau erholt sich mit fester Rate. Hinweis neu (Version 4), muss einmal neu bestätigt werden.
  Erklärtext der Karte ins i verschoben. Grenzen: echte Schüsse/Nachladen kennt TecMon nicht; Negev-Muster ist eine
  Schätzung; in einer echten CS2-Runde noch ungeprüft.
- Menü übersichtlicher (Nutzerwunsch 13.12.2026): Karten mit langer Erklärung zeigen links neben dem Stern ein **i**; die Erklärung erscheint erst beim Zeigen, Antippen oder per Tab-Fokus als Info-Feld (Esc schließt). 20 Karten haben ein i (etwa Chat aller Spiele, Lokale Übersetzer, Chat-Fenster & Sprechblase, Rundentipps, Demos herunterladen, Clip-Puffer, Fadenkreuz-Overlay); bei Rundentipps und Dota-2-Tipps steht zuerst, was die Funktion macht; kurze Texte, Statuszeilen und Karten ohne Erklärung nicht. Fehlermeldungen in diesen Texten bleiben sichtbar.
- Absturz behoben (PC-Test, schon länger vorhanden): Kamen kurz nach dem Start Chatzeilen in verschiedenen Sprachen, während
  der Bergamot-Worker noch lud, beendete `delete()` auf dem Platzhalter den ganzen Dienst. Alte Worker werden jetzt erst
  nach dem Laden beendet, Fehler dabei abgefangen.
- Spielfarben: Liest die Texterkennung „Name@Ort“ als ein Wort, zählt nur der Teil vor dem @ für die Namensfarbe (der
  Name bekam sonst die grüne Ortsfarbe).
- Nutzermeldung: Das Overlay des Chat-Übersetzers für alle Spiele stand fest unten mittig und ließ sich nicht verschieben
  („Overlay verschieben“ gab es nur beim CS2-Chat). Die Karte „Chat-Übersetzer für alle Spiele“ hat jetzt „Overlay
  verschieben“ und „Nach unten mittig“, solange kein eigenes Chat-Fenster gewählt ist; `/api/chat/overlay-move` nimmt den
  Auftrag auch ohne CS2-Chat an. Die Stelle bleibt wie beim CS2-Overlay in `chatPos` gespeichert.
- Nutzerwunsch: „Farben aus dem Spiel“ (Standard an) übernimmt die Farben von Namen und Text aus dem Spielchat, etwa
  Team- oder Kanalfarben. Der Lese-Helfer misst sie im selben Foto im Arbeitsspeicher und gibt nur Farbwerte weiter;
  weiße oder graue Schrift behält die eigene Gestaltung, eigene Zeilen, Erwähnungen und Regelfarben gehen vor.
- Nutzer-PC: Lag die gespeicherte Stelle von Chat-Fenster oder Overlay etwas über dem Bildschirmrand (Unterkante 16 px
  darunter), sprang es unten in die Mitte, auch beim Ziehen. Jetzt wird es bis 200 px Abstand in den nächsten Bildschirm
  geschoben (`Snap()`); nur weit außerhalb, etwa bei abgezogenem Monitor, gilt die Standardlage.

## 0.71.5 · Chat-Fenster verdeckt die neueste Chatzeile nicht mehr, Abdeckung nur so groß wie nötig (13.12.2026)

Stand: PR [#222](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/222) am 13.12.2026 gemergt (`e153add`), Release über die Pipeline. Auf dem Nutzer-PC mit Testfenstern geprüft; echte CS2-Runde ungeprüft.

- PC-Test in CS2: Das Chat-Fenster lag auf der untersten, neuesten Zeile des markierten Chats. Die Texterkennung schwärzt
  eigene Fenster, las diese Zeile dann als Unsinn („Alil“) und übersetzte nichts. Das Chat-Fenster ist jetzt aus
  Bildschirmfotos ausgenommen (wie „Originalchat verdecken“), die Texterkennung sieht den Chat darunter.
- „Originalchat verdecken“ hat Vorrang vor dem Chat-Fenster, solange ein markiertes Spiel vorn liegt; sonst steht das
  Chat-Fenster an seiner Stelle. Vorher wirkte Verdecken bei eingeschaltetem Chat-Fenster gar nicht.
- Nutzermeldung 13.12.2026 („versteckt zu viel von CS2, nicht einstellbar“): Die Abdeckung ist nur noch so hoch wie die
  frischen Übersetzungen, unten am markierten Bereich; ohne frische Zeilen verdeckt sie nichts. Wie lange und wie viele
  Zeilen stehen, gilt aus „Aussehen“ (Anzeigedauer, Zeilen). Neu: Deckkraft 40–100 % (`coverOpacity`, Standard 100).
  Die Kopfzeile steht in der Abdeckung nur noch bei einer Warnung. Grenze: Die Höhe richtet sich nach den übersetzten
  Zeilen, nicht nach der Lage der Originalzeilen; ist das Original höher gesetzt, kann es oben herausschauen.
- Die Abdeckung zeigt nur Zeilen des Spiels, das gerade vorn liegt (vorher konnte nach einem Spielwechsel der Chat des
  anderen Spiels darüber stehen). Warnungen bleiben auch ohne Zeilen sichtbar. Schlägt das Ausnehmen des Chat-Fensters
  aus Fotos einmal fehl, sperrt das nicht mehr das Verdecken.

## 0.71.4 · Symbolleiste links mit Suche, Videos je Spiel, alles zu CS2 unter Spiele › CS2 (13.12.2026)

Stand: PR #219 am 13.12.2026 gemergt (`038aba8`), Release über die Pipeline. Auf dem PC mit Testfenstern geprüft;
echtes Spiel und echte CS2-Runde noch ungeprüft.

- Highlight-Video nach dem Match, CS2-Quiz und Skins & Agenten für Videos stehen jetzt unter Spiele › CS2 (neue
  Zwischenüberschrift „Extras“), damit dort später weitere Spiele gleich aufgebaut werden können.
- Neue Navigation (Nutzerentscheid 13.12.2026, ersetzt die zuerst gebaute Leiste oben): schmale Symbolleiste links mit
  den sechs Bereichen als Symbol und Name, Untermenü rechts daneben, unten Favoriten und Erweitert. Oben „Suchen“ bzw.
  Strg+K: Option tippen, Enter öffnet genau diese Karte. Das Logo steht im Fensterkopf. Auf dem PC mit Testfenstern geprüft.
- Kein eigener Bereich Videos mehr (sechs statt sieben Bereiche): Videos stehen je Spiel unter Spiele. CS2 bekommt die
  Überschrift „Videos“ mit Highlight-Video, Letzte Videos und (Erweitert) Aufnahme-Setup, Aufträge und Demos; der
  Clip-Puffer steht unter „Für alle Spiele“. Dota 2 und Deadlock tragen „ALPHA“ und zeigen Clips und Replays.
  Alte Sprünge auf Videos führen zu Spiele, das CS2-Quiz bleibt unter TecMon als zweiter Zugang.
- Sparmodus spart mehr Arbeitsspeicher (Messung auf dem Nutzer-PC beim Spielen: Gemma 3,5 GB, Dienst 575 MB,
  verstecktes Menüfenster 262 MB): Neuer Schalter unter Übersetzer › Lokale Übersetzer, standardmäßig aus, lässt beim
  Spielen im Sparmodus „Schnell“ (Bergamot) statt Gemma übersetzen und beendet Gemma. Im Sparmodus wird das versteckte
  Menüfenster nach einer Minute ganz beendet. Ersparnis auf dem PC noch nicht nachgemessen.
- Linksklick-Fenster passt sich dem Bildschirm an (etwa 62 % × 86 % des Arbeitsbereichs, mindestens 980×760, höchstens
  1600×1300) und lässt sich an allen Rändern ziehen, an den abgeschrägten Ecken mit eigener größerer Greiffläche; die
  gezogene Größe gilt bis zum Beenden. Ein Sprung aus dem Untermenü
  landet nicht mehr hinter der Fortschrittsleiste unten (Karte steht oben). Das Logo steht dort nur
  noch im Fensterkopf, nicht doppelt in der Leiste.
- Spiele zeigt je Spiel nur eine Kachel mit Icon und Namen (Icons wie auf tecmon.online); erst ein Klick öffnet die
  Optionen des Spiels, ein zweiter klappt sie zu. „Für alle Spiele“ bleibt darüber sichtbar.
- Untermenüs scrollen bei wenig Platz nach unten statt seitwärts (PC-Test: im Spiele-Untermenü lagen bei 980 px Breite
  Aufnahme-Setup, Aufträge, Demos und Fertige Configs außerhalb).
- Overlay-Feld und freies Chat-Fenster zeigen nicht mehr „ziehen zum Verschieben“; Ziehen geht weiter.
- Wardogs-Paket entfernt (Nutzerentscheid 13.12.2026: ohne Schnittstelle bringt eine eigene Wardogs-Statistik auf
  Dauer nichts): kein Scoreboard-Foto auf Strg+Alt+S mehr, keine Karte unter Spiele, kein `/api/wardogs/*`, keine
  Bridge-Capability `scoreboard-v1` (die Webseite nutzte sie nicht). Eigene Spiel-Statistik gibt es damit vorerst keine (siehe nächster Punkt). Alte Auswahl mit Wardogs lädt still, alte Dateien im Ordner `wardogs/` bleiben liegen. Das Setup bietet
  statt Wardogs „Andere Spiele“ ohne Paket an; „Nur Stats und Tipps“ lädt kein FFmpeg mehr. Wardogs bleibt als Spiel im
  Clip-Puffer, bei den Fadenkreuz-Vorlagen und in der Sparmodus-Erkennung.
- „Scoreboard für alle Spiele“ vorerst ausgeklammert (Nutzerentscheid 13.12.2026): Karte und Menüeintrag sind
  ausgeblendet, der Dienst meldet es fest als aus (`GAME_SCOREBOARD_PAUSED`), die Figur fragt keine Scoreboard-Taste mehr
  ab und macht keine Fotos. Code, Tests, gespeicherte Spiele und Werte bleiben für später erhalten.
- Setup: Kann die installierte EXE am Ende nicht starten, zeigt das Setup einen Hinweis und bleibt offen.
- Setup und Deinstallation (gefunden bei einer kompletten Neuinstallation auf dem Nutzer-PC): Der Deinstaller entfernt den
  Programmordner wieder (der Löschhelfer startete in diesem Ordner und sperrte ihn); „TecMon starten“ am Ende des Setups
  startet die installierte EXE als eigenen Prozess, sodass die Figur erscheint; die Signaturprüfung der cs2.exe erbt
  keinen PowerShell-7-Modulpfad mehr und lehnt die echte cs2.exe nicht mehr ab; die Setup-Zusammenfassung nennt HLAE und
  FFmpeg statt des alten Demo-Managers.
- Deinstallation schützt Nutzerordner: Liegt der Daten-, Demo-, Video- oder Profilordner im Programmordner oder lässt
  sich `installation.json` bzw. `installation.pending.json` nicht lesen, entfernt der Deinstaller nichts und sagt das.
  Das Setup lehnt einen Demo-Ordner im Programmordner ab (wie schon den Datenordner). Der Löschhelfer löscht nur mit
  seiner eigenen Kennung; solange diese jünger als zwei Minuten ist, entpackt das Setup nicht in denselben Ordner, eine
  ältere entfernt es vorher, und lässt sie sich nicht entfernen, bricht es ab (Hinweise von CodeRabbit zu #219).
  Die Prüfung folgt auch Junctions und symbolischen Links; die Kennung wird vor dem Entfernen des App-Eintrags
  geschrieben, damit ein Fehler die Deinstallation wiederholbar lässt.
- Sparmodus-Schalter: Speichern läuft nacheinander, ein fehlgeschlagenes Speichern nimmt die Änderung zurück. Alte
  Sprünge auf die Videos-Seite öffnen Spiele › CS2 mit den Aufnahme-Karten.

- Fadenkreuz-Overlay (Nutzermeldung 13.12.2026: „keine Speichertaste“, „erst nach aus/an sichtbar“, „F9 geht nicht“): Der
  Knopf „Fadenkreuz speichern“ steht jetzt am Ende der Karte und bleibt beim Scrollen sichtbar, daneben ein Hinweis bei
  nicht gespeicherten Änderungen. Der Hinweis erscheint auch nach Vorlagen, „Standard laden“ und
  „Eigenes Design“, nicht aber für „Bewegtes Fadenkreuz“ (eigener Knopf) und die Spielauswahl (filtert nur). Bisher übernahm nur Aus-/Einschalten (speichert vorher) die Änderungen. Status und Hilfe
  nennen die echte Tastenkombination (Standard Strg+Alt+F9, F9 allein tut nichts). Auf dem PC noch ungetestet.

- Sparmodus erkennt auch Unreal-Spiele am Prozessnamen `*-Win64-Shipping`/`*-WinGDK-Shipping` (gefunden mit „Edge of
  Memories“ auf dem Nutzer-PC 13.12.2026), nicht nur die festen Namen. Auf dem PC noch ungetestet.
- Fadenkreuz-Overlay („aktives Fenster“) blendet sich über TecMons eigenem Menü nicht mehr ein. Vorher holte es sich dort
  alle 250 ms den Fokus, sodass Tippen und Strg+K im Menü nicht zuverlässig ankamen. Overlays erscheinen jetzt ohne Aktivieren
  (SW_SHOWNA), auch Chat-Overlay und Zielpunkt; holt Windows ein Overlay über einem eigenen TecMon-Fenster trotzdem
  nach vorn, bekommt dieses Fenster den Fokus sofort zurück. Nachtest auf dem PC: Schon das Anlegen des Fensters
  (Form.TopMost) holte den Vordergrund. Chat-Overlay, Fadenkreuz und Zielpunkt setzen kein TopMost mehr (oben hält sie
  WS_EX_TOPMOST), und der Vordergrund wird vor dem Anlegen gemerkt.
- Neu „Originalchat verdecken“ (Nutzerwunsch 13.12.2026, Vorbild Game Chat Translator), Übersetzer › Chat aller Spiele,
  standardmäßig aus: Liegt ein markiertes Spiel vorn, steht das Overlay deckend genau über dem markierten Chat und zeigt
  dort nur die übersetzten Zeilen (neueste unten). Das Fenster ist aus Bildschirmfotos ausgenommen
  (WDA_EXCLUDEFROMCAPTURE, ab Windows 10 2004), die Texterkennung liest also weiter den echten Chat darunter; Aufnahmen
  und Clips zeigen den Originalchat. Klappt das Ausnehmen nicht, bleibt es das normale Overlay. Auf dem PC mit Testfenster geprüft;
  im echten CS2 verdeckte es zu viel, das behebt 0.71.5.
- Sparmodus erkennt Unreal-Spiele ohne „-Shipping“ (etwa SWZeroCompany.exe) am Exe-Pfad `\Binaries\Win64\`, nicht unter
  `\Engine\Binaries\` (Editor, Absturzmelder). Auf dem PC noch ungetestet.

## 0.71.3 · Menü neu sortiert, eigener Bereich für den Übersetzer (13.12.2026)

Stand: PR [#217](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/217) am 13.12.2026 gemergt (`aadd15c`), PC-Test
bestanden.

- Übersetzer: drei Kategorien „Direkt im Spiel übersetzen“ (Chat aller Spiele, CS2-Chat als zweiter Zugang), „Lokale
  Übersetzer“ (neue Karte Bergamot und Gemma, vorher ein Aufklapper in Chat aller Spiele) und „Anzeige“.
- Spiele: CS2-Chat-Übersetzer bleibt unter CS2; Scoreboard und Spiel-Pakete stehen einmal unter „Für alle Spiele“;
  der Eintrag „Weitere Spiele“ fällt weg, alle Pakete sind dort immer sichtbar.
- CS2-Quiz unter TecMon, Updates & Werkzeuge unter Einstellungen, Video-Werkzeuge in der Karte Clip-Puffer.
- Untermenü ohne leere Lücke (Spalten statt Raster), Wechsel per Hover zwischen Bereichen erst nach 220 ms, damit
  schräge Mauswege nicht das falsche Untermenü öffnen.
- Veraltete Hinweise „Overlays → …“ auf „Übersetzer → …“ korrigiert, Kopfzeilen „GAMES“ heißen „SPIELE“.
- Keine Funktion entfernt: 234 Bedienelemente vorher und nachher, alle Karten erreichbar.
- Nach PC-Test: Untermenü Spiele ohne leere Fläche (Dota 2 und Wardogs links, CS2 rechts) und mit gleich hohen
  Überschriften; Spiel-Reiter ohne installiertes Paket zeigen einen Weg zu den Spiel-Paketen; Meldungen nennen die neuen
  Orte (Spiele › Spiel-Pakete, Videos › Clip-Puffer); Rechtsklick-Menü beschreibt Start, Anpassen und TecMon neu.
- Nach Code-Prüfung: Video-Werkzeuge auch ohne CS2-Paket erreichbar, Esc bricht ein verzögertes Öffnen ab, bis 680 px
  stehen Untermenü-Gruppen in einer Spalte.

## 0.71.2 · Menü zeigt alles richtig an (13.12.2026)

Stand: PR [#215](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/215) am 13.12.2026 gemergt (`da0a9dc`), Release
über die Pipeline; vorher auf dem Nutzer-PC geprüft (echte CS2-Runde noch offen). Nutzerwunsch 13.12.2026 („Menüführung
optimieren, bestimmte Dinge werden nicht korrekt angezeigt“) nach einer Menüprüfung auf dem Nutzer-PC.

- Absturz behoben: Wurde ein Spiel mit markiertem Chat beendet, konnte das Chat-Overlay mit „Ungültiger Parameter“
  abstürzen (Windows meldet für ein schließendes Fenster 0×0). Overlay zeichnet dann nichts, Fehler im Takt blenden nur aus.
- Chat markieren und Scoreboard-Spiel eintragen lehnen Windows-Oberflächen (Suche, Startmenü) und unsichtbare Fenster ab
  („Erst ins Spiel klicken“).
- Zwischenüberschriften („Für alle Spiele“, „Für Fortgeschrittene“) verschwinden nicht mehr, wenn ihre Karte gerade
  über die Favoriten oder den zweiten Zugang geöffnet ist.
- Untermenüs rutschen nicht mehr unter die Fußleiste oder den Fensterrand: sie werden nach oben geschoben, wo Platz
  ist, und scrollen sonst in sich. Etwas breiter; lange Namen und Hinweise brechen um statt abgeschnitten zu werden.
- Fadenkreuz-Overlay, Chat-Overlay und Recoil nachzeichnen zeigen rechts wieder „an“/„aus“ (Menüzeile, Untermenü, Favoriten).
- Schmales Fenster: Untermenüs öffnen nicht mehr beim Überfahren (man landete im falschen Bereich); ein zweiter Tipp
  auf den gewählten Bereich öffnet sein Untermenü, auch auf Touch-Geräten.
- „Verbindung zur Webseite“ und „Aktueller Auftrag“ haben einen Favoriten-Stern; „Weitere Spiele“ heißt überall gleich.
- Chat markieren bei laufendem Spiel (Nutzermeldung 13.12.2026, CS2 randlos): Der Rahmen holt sich jetzt den
  Vordergrund über die Eingabe des Spiels, gibt den gefangenen Mauszeiger frei und fasst eine Sekunde lang nach, falls
  das Spiel den Fokus zurückholt. Vorher behielt das Spiel nach dem Knopf (5 s Wartezeit) Maus und Tastatur, es ließ
  sich nichts aufziehen. Im exklusiven Vollbild erklärt ein Hinweis, auf randloses Fenster zu stellen; ist
  Strg+Alt+C von einem anderen Programm belegt, kommt einmal ein Hinweis auf den Knopf.
- Chat aller Spiele liest in CS2 keine Spielmeldungen mehr als Chat (Nutzermeldung 13.12.2026, nur im Profil „cs2“):
  Geldzeilen („+$2400 team income …“), „… just saved you by killing …“, „… attacked a teammate“, Kaufmenü-Zeilen sowie
  Granaten- und Bombenrufe mit „!“ („Flashbang!“, „Planting!“, „I dropped the bomb“), auch leicht verlesen oder
  abgeschnitten. Sie werden vor der Übersetzung verworfen und nie mehr an die Chatnachricht davor gehängt. Getippter
  Chat bleibt, auch „smoke“, „cover me“ oder „team income is low“; echte Umbrüche bleiben zusammen. Andere Spiele
  filtern nichts davon. Zeilen ohne Namen vor der ersten Nachricht fallen in Chats mit Namen weg (Rest einer schon
  gelesenen Nachricht). Über mehrere Zeilen umgebrochene Meldungen („… just saved you by“ / „killing …“) werden als Ganzes
  erkannt; bricht direkt davor eine Chatnachricht um, bleibt deren Fortsetzung erhalten. Overlay und Chat-Fenster werden beim Lesen geschwärzt; solange der Bereichswähler offen ist, liest TecMon
  gar nicht (sonst kamen dessen Knöpfe „Verschieben“/„Speichern“ als Chat).
- Schnellmenü: „Anstupsen“ und der Hinweis beim Übersetzer werden nicht mehr abgeschnitten.

## 0.71.1 · Weniger Speicher und kein Stau bei langsamer Grafik (13.12.2026)

Stand: gemergt am 13.12.2026 mit PR #212 (Commit 44b0bc2), Release über die Pipeline; vorher auf dem Nutzer-PC mit
46dcc8b geprüft. Nutzerentscheid 13.12.2026 nach der
Gesamtmessung auf dem Nutzer-PC.

- Bergamot-Worker wird nach 5 Minuten ohne Übersetzung beendet (`ENGINE_IDLE_MS`); neben Gemma blieben vorher
  rund 0,35 GB im Hintergrunddienst belegt. Der nächste Satz startet ihn neu (einmal rund 0,5 s länger).
- Wartet eine Zeile länger als 6 s auf Gemma (`STALE_MS`), übersetzt Bergamot sie, sofern seine Modelle geladen
  sind oder im Cache liegen (sonst bleibt Gemma, damit kein Download die Schlange aufhält). Eine Gemma-Zeile, die über
  ihre Frist läuft, hält die Schlange nicht mehr auf: bis sie fertig ist, übersetzt Bergamot alle Zeilen. Dieser
  Rückfall lädt nie etwas herunter; scheitert Bergamot oder hängt es, gilt die Gemma-Antwort. Zeilen ohne erkannte Sprache
  bekommen dieselbe Frist und bleiben danach im Original. Auf eingebauter Grafik kamen Übersetzungen vorher 10–38 s zu spät.
- Chat aller Spiele: Liest die Texterkennung eine Zeile erst abgeschnitten und nach dem Scrollen ganz, ersetzt die
  ganze Zeile die abgeschnittene (gleicher Name und gleiches Programm, höchstens 20 s; kurze Anfänge nur an einer Wortgrenze ab zwei Wörtern, ab drei Wörtern oder 12 Zeichen auch mitten im Wort mit bis zu zwei verlesenen Endzeichen; nicht, solange die alte Zeile im aktuellen Foto noch für sich steht), statt beide zu übersetzen.
- Wahl der eingebauten Grafik für Gemma zeigt eine deutliche Warnung (eigene Zeile in Warnfarbe über dem Hinweis und Meldung), passend zur tatsächlich
  benutzten Karte, auch wenn sich die Vulkan-Nummern nach einem Neustart ändern.

## 0.71.0 · Chat-Übersetzer für alle Spiele (12.12.2026)

Stand: gemergt am 13.12.2026 mit PR #206 (Commit 0c92a4c), Release über die Pipeline; Nachtrag Doku und Test-Aufräumen mit PR #210 (Commit 6825f19) gemergt, Gesamtmessung auf `claude/project-thread-3lpw0s`. Nutzerwunsch
12.12.2026 nach dem Vorbild der Steam-App „Game Chat Translator“ (nur die Funktionsidee, kein Code und keine Grafiken
übernommen). Nutzerentscheid 12.12.2026: Der markierte Chatbereich darf laufend gelesen werden.

- README (Nutzerwunsch 13.12.2026): Tabelle „How fast is it? (reference PC)“ mit den auf dem Nutzer-PC gemessenen
  Zeiten je Chatzeile (Gemma auf RTX 4080, Prozessor, eingebauter Grafik; Lese-Takt), dazu CPU je Kern, Arbeits- und
  Grafikspeicher der Teile (Messung 13.12.). Nachgetragen: Bergamot (Englisch 27 ms, andere Sprachen 34–47 ms, erster
  Satz nach Sprachwechsel 0,6–0,7 s, ~550 MB), Texterkennung 26 ms je Foto, ganze Kette Chatzeile → Übersetzung Median
  3,3 s bei 1,5 s Lese-Pause, Gemma-Neuladen nach Pause ~4–5 s, genaue Hardware (i9-13900HX, 64 GB). Anleitung nennt
  die neuen Menüpfade (Übersetzer › Einrichten, Spiele › Für alle Spiele). Nachtrag nach dem Merge: CPU je Zeile und
  Arbeitsspeicher für Bergamot und Gemma (RTX/Prozessor), Grundlast der laufenden Teile, gerechnete Summen beim Spielen
  und Faustformel für andere Chatmengen; Grafikkarten-Last, Strom und Speicherplatz (FPS-Einfluss noch ungemessen). Danach als Ganzes
  gemessen (alle Companion-Prozesse): Bergamot 12 %/0,75 GB, Gemma RTX 21 %/3,9 GB, Prozessor 190 %/6 GB, Intel-Grafik
  65 %/6,3 GB und staut bei einer Nachricht alle 3 s; Faustformel gilt nur, solange der Übersetzer hinterherkommt. Tests löschen ihre Temp-Ordner jetzt selbst (`test/cleanup-tmp.mjs`), auf dem
  Nutzer-PC hatten sich 5.753 Ordner mit 2,9 GB angesammelt.
- Sparmodus der Figur springt jetzt auch bei selbst markierten Spielen (Chat aller Spiele, Scoreboard) an, nicht nur bei
  neun festen Spielen (PC-Messung 13.12.: Figur 14–15 % eines Kerns statt 4–5 %; auf dem PC bestätigt: 5,2–5,5 %).

- Neue Karte „Chat-Übersetzer für alle Spiele“ unter Spiele › Alle Spiele (`screen-chat.mjs`): einschalten nach Hinweis,
  im Spiel Strg+Alt+C drücken (oder „Chatbereich markieren“) und den Chat aufziehen. Je Spiel ein Bereich (Programmname,
  bis 16 Spiele), wählbare Lese-Pause 0,5–3 s und OCR-Sprache je Spiel.
- Ein dauerhaft laufender Windows-PowerShell-Helfer liest nur dieses Rechteck, nur wenn das Spiel vorn liegt
  (GDI-Bildkopie im Arbeitsspeicher, Windows.Media.Ocr), und überspringt unveränderte Bilder. Nichts wird gespeichert.
- Neue Zeilen („[Team] Name: Text“, „Name: Text“, Umbrüche) gelten erst nach zwei gleichen Lesungen als neu und werden
  trotz OCR-Schwankungen nicht doppelt übersetzt. Übersetzung mit dem vorhandenen Bergamot; Anzeige im Chat-Overlay über
  dem jeweiligen Spiel und in der Sprechblase, ohne „[ALLE]“-Kennung, wenn das Spiel keinen Kanal zeigt.
- Antworten: übersetzen und in die Zwischenablage, TecMon drückt keine Tasten im Spiel.
- Zweite Code-Prüfung: Die Chatliste im Menü aktualisiert sich wieder (Fehler beim Neuzeichnen), die Sprechblase lässt sich beim Chat-Übersetzer für alle Spiele auch ohne CS2-Paket schalten, das Overlay nutzt dort seine eigene Anzeigedauer, ein genau passender Name gewinnt im Scoreboard gegen ähnliche Namen, Abbrechen stoppt auch die Prüfung eines fertigen Gemma-Teildownloads, und eine Aufnahme beendet den Texterkennungs-Helfer nach spätestens 0,5 s.
- Gestaltung des Übersetzers (Nutzerwunsch 13.12.2026): Schriftgröße, Farben, Form und Vorlagen stehen jetzt direkt in der Karte „Chat-Übersetzer für alle Spiele“ und sind dort auch sichtbar, wenn der CS2-Chat aus ist (vorher versteckt). Neu sind Hintergrund-Muster (Nur Farbe, Carbon, Raster, Scanlines, Punkte, Sternenhimmel, Verlauf, per Code gezeichnet), eine Schriftart aus den auf dem PC installierten Schriften (Zeilen mit Kyrillisch, Japanisch, Arabisch usw. immer in der Standardschrift) und fünf weitere Vorlagen. Die Kopfzeile heißt „TecMon - Spielname - DE“ mit der gewählten Sprache am Ende. Stern-Knöpfe ohne Kartennamen haben jetzt eine Beschriftung.
- Favoriten statt schmaler Ansicht (Nutzerwunsch 13.12.2026): Das Menü-Fenster öffnet immer groß. Jede Option lässt sich mit einem Stern als Favorit markieren (Stern in der Kopfzeile links neben „an“/„aus“, auch bei zugeklappter Option, oder im Untermenü); der Stern oben im Fenster (im Browser „★ Favoriten“) zeigt nur diese Optionen und wechselt zurück zum ganzen Menü. Die Liste liegt lokal in `desktop.json` und gilt für Fenster und Browser. Die Favoritenseite ist nach Bereichen gruppiert und zeigt unter jedem Namen einen kurzen Hinweis; die Sterne im Untermenü sind nur noch Symbole ohne Kasten.
- Test auf einem Windows-PC (13.12.2026, Testfenster, noch kein echtes Spiel): Liegt das Chat-Overlay im markierten Bereich, liest TecMon seine eigenen Übersetzungen nicht mehr als neue Nachrichten. „[Team]“ wird auch erkannt, wenn die Texterkennung die Klammer als l, I, 1 oder | liest. Gibt Gemma einen Text unverändert zurück, übersetzt Bergamot. Die Meldung bei Gemma auf dem Prozessor stimmt jetzt, und Ausschalten des CS2-Chats löscht nicht mehr den Chat anderer Spiele.
- Chatregeln (Nutzerwunsch 13.12.2026, nach dem Vorbild der Namensfunktionen des Game Chat Translators, benannte Kanäle
  gehen darüber hinaus): Unter „Chatregeln“ benennt man Kanäle mit festen Kennwörtern, Farbe und Modus (anzeigen, nicht
  übersetzen, ausblenden), für alle Spiele oder je Spiel. Fertige Regeln: Alle, Team, Gruppe, Gilde, Raid, Umgebung,
  Handel, Flüstern. Erkannt werden jetzt auch „Gruppe: Name: …“, „[1. General] [Name]: …“, „[2] [Trade] Name: …“,
  Uhrzeit vorn, „Name [Alle]: …“ und Flüstern („Kim whispers:“, „An Kim:“, „Von Kim:“); vorher wurden Gilde und Party
  als Team gezeigt und Raid/Flüstern gar nicht erkannt (25 Schreibweisen als Test). Eigene Namen (auch je Spiel) färben
  eigene Zeilen und Erwähnungen, optional mit Windows-Ton. Testfeld zum Ausprobieren, „Gerade erkannt“-Zeilen lassen
  sich anklicken, unbekannte Kennungen direkt als Regel anlegen. Auf echtem Windows noch nicht getestet.
- Zweiter PC-Test (13.12.2026): Mit großer Schrift kamen eigene Übersetzungen wieder als Echo zurück. Der Lesehelfer
  schwärzt jetzt vor der Texterkennung die Flächen der eigenen Fenster „TecMon Chat“ im Bild (nur im Arbeitsspeicher).
  Hintergrund-Muster sind dezenter (Carbon vor allem), die Grundfarbe bleibt sichtbar. Untermenü ruhiger: Knöpfe in der
  Seitenschrift, gleich hohe Einträge mit einzeiligem Hinweis, Zustand in fester Spalte, „Für Fortgeschrittene“ nur unter
  normalen Einträgen.
- Nach der Code-Prüfung: Eine neue Nachricht, die sich nur in einem Buchstaben von einer älteren unterscheidet, geht nicht
  mehr verloren; bekannte Zeilen gelten je Spiel weiter, auch nach einem Wechsel ins Menü. Während Aufnahmen läuft der
  Lesehelfer nicht. Der Bereichswähler hat eine Verschiebe-Leiste, weil Klicks in die klare Mitte ans Spiel gehen.
  CS2-Antworten nutzen ebenfalls Gemma, wenn „Genau“ an ist. Die Sprechblase zeigt Übersetzungen auch ohne CS2-Paket.
  Scoreboard: zwei Lesungen gleichzeitig ausgeschlossen, kein Wardogs-HUD-Geld bei anderen Spielen, Fotoordner auch bei
  Abbruch gelöscht. Gemma: Prozessor-Auswahl erscheint in der Liste, der Installer-Wunsch behält die gewählte Karte.
- Grenzen: Texterkennung kann Namen/Buchstaben falsch lesen; echtes Vollbild geht nicht; Windows liest nur Schriften mit
  installierter OCR-Sprache. Sprachchat ist nicht dabei.
- Scoreboard für alle Spiele (Nutzerentscheid 12.12.2026, `game-scoreboard.mjs`): Spiel per Knopf eintragen, Scoreboard-Taste je
  Spiel wählen (Standard Tab, Halten oder Umschalten). Nur solange an, bestätigt und dieses Spiel vorn liegt, prüft die
  Figur genau diese Taste; beim Öffnen bis zu drei GDI-Fotos, Windows-Texterkennung liest nur die eigene Zeile, Fotos
  werden sofort gelöscht. Braucht kein FFmpeg. Auf echtem Windows noch nicht getestet.
- Chatbereich wie gewohnt aus Chat-Übersetzer-Apps: Der Wähler zeigt einen schon markierten Bereich, der Rahmen lässt
  sich verschieben und an Ecken/Kanten ziehen, gespeichert wird erst mit „Speichern“, Enter oder Doppelklick. Die Karte
  zeigt „Gerade erkannt“ (nur Arbeitsspeicher), je Spiel Name ändern, an/aus, „Neu markieren“ und OCR-Sprachen mit
  deutschen Namen samt Hinweis, wie man weitere Windows-Sprachen hinzufügt.
- Spracherkennung: einfache spanische, portugiesische und englische Spielsätze („no tengo munición …“, „estou quase morto“,
  „finish him behind …“) blieben im Windows-Test ohne Sprache und damit unübersetzt; die Wortlisten kennen jetzt typische
  Spielwörter.
- Genauer Übersetzer mit Gemma (Nutzerentscheid 12.12.2026, `chat-gemma.mjs`): Bergamot bleibt „Schnell“ und Standard,
  „Genau“ nutzt Gemma 4 E4B (Q4_K_M, 4,98 GB, Apache-2.0) über llama.cpp b12418 (Vulkan, MIT). Beides ist nicht in EXE
  oder Installer, sondern ein freiwilliger Download von den Originalquellen mit fester Prüfsumme (auf dem Nutzer-PC
  geprüft), fortsetzbar, abbrechbar und löschbar; Platz wird vorher geprüft. Der Installer hat eine neue Frage
  „Schneller Übersetzer“ oder „zusätzlich genauer Übersetzer“; gewählt lädt der Companion nach dem Start im Hintergrund,
  ein Fehler stört die Installation nicht. Gemma läuft nur lokal (127.0.0.1), nur auf einer eigenen Grafikkarte ab 5 GB
  (eingebaute Grafik: rund 13 s je Zeile gemessen), nur solange gebraucht; bei jedem Fehler übersetzt Bergamot. Gilt für
  CS2-Chat, alle Spiele und eigene Antworten. Messung auf dem Nutzer-PC (RTX 4080 Laptop, Vulkan): Median 0,22 s je
  Zeile, Laden 15 s, +3,1 GB Grafikspeicher. Nach dem Laden lässt sich die Grafikkarte wählen (Nutzerwunsch
  12.12.2026): „Automatisch“ nimmt die beste eigene Karte, man kann aber jede gefundene Karte festlegen, etwa die
  eingebaute Grafik, damit die Spiel-Grafikkarte frei bleibt (dort sehr langsam: TecMon wartet bis 30 s je Zeile,
  danach übersetzt Bergamot), oder den Prozessor (4 Threads, auf dem Nutzer-PC 1,3–1,5 s je Zeile, kein Grafikspeicher).
  Fehler behoben, auf dem Nutzer-PC gefunden: „Automatisch“ nahm die Intel-RaptorLake-Grafik, weil ihr Name nicht als
  eingebaut erkannt wurde und sie 32 GB geteilten Speicher meldet; Intel zählt jetzt als eingebaut (außer Arc), und die
  gewählte Karte wird zusätzlich über ihren Namen wiedergefunden. Ob das Vulkan-Paket den Prozessor-Betrieb enthält
  und wie viel FPS beide Wege im Spiel kosten, ist noch nicht auf Windows geprüft. Der Download- und Übersetzungsweg im Companion ist auf echtem Windows noch
  nicht getestet.
- Windows-Test des OCR-Helfers mit einem Testfenster (12.12.2026): Umlaute kamen kaputt an (Ausgabe jetzt UTF-8, ebenso
  im Wardogs-Scoreboard), und bei ruhigem Bild blieben neue Zeilen liegen (das letzte Ergebnis wird jetzt einmal
  wiederholt, damit die zweite Lesung zustande kommt). Overlay, Strg+Alt+C und echte Spiele sind noch ungetestet.
- Chat-Fenster für alle Spiele (Nutzerwunsch 13.12.2026): In der Karte „Chat aller Spiele“ zeigt „Als eigenes Fenster“ die Übersetzungen in einem frei verschiebbaren Fenster statt im Overlay über dem Spiel, auch auf einem anderen Bildschirm. Die Stelle bleibt gespeichert, sichtbar nur, solange eines der markierten Spiele läuft. Bisher gab es das nur für CS2.
- Moderation (Nutzerwunsch 13.12.2026): Spieler ausblenden (Knopf je Nachricht oder Liste, für alle Spiele oder ein Spiel; ab 6 Zeichen auch bei einem verlesenen Zeichen) und eigene Ausdrücke mit „Nicht übersetzen“, „Zensieren“ (***) oder „Nachricht ausblenden“. Gilt für den Chat aller Spiele und den CS2-Chat, wird vor der Übersetzung angewendet und gilt nur in TecMon. Eigene Namen lassen sich nicht ausblenden. Auf dem PC noch ungetestet; ob Bergamot und Gemma die Platzhalter für „Nicht übersetzen“ behalten, muss sich zeigen (sonst bleibt die Nachricht im Original). PC-Test 13.12.: „Nicht übersetzen“, Ausblenden und Spieler ausblenden funktionieren; „Zensieren“ ließ Gemma das Wort hinter *** raten (aus „a ****“ wurde ein Schimpfwort) – behoben: Sternchen gehen nur als Platzhalter durch das Modell, zensierte Ausdrücke werden auch in der Übersetzung ersetzt. Die Grenze je Chatregel zeigt wieder 12 Kennwörter statt 100.
- Fixes nach PC-Test 13.12.2026: Das Chat-Overlay folgt dem Bildschirm des Spiels (gespeicherte Stelle gilt relativ zum Bildschirm; das freie Chat-Fenster bleibt, wo es ist). Kanal und Name stehen bei Russisch nicht mehr doppelt versetzt: Zeile und farbiger Kopf werden mit demselben Format gezeichnet. Chat- und Fadenkreuz-Overlay prüfen, ob ein fremdes Fenster sie überdeckt (in den ersten 5 s nach dem Einblenden viermal, danach einmal je Sekunde, nur über die Fensterliste), und holen sich dann wieder nach vorn (Spiele heben sich teils mehrmals ohne Fokuswechsel).
- Menü neu gruppiert und zweiter PC-Test (Nutzerentscheid 13.12.2026): Neuer Bereich „Übersetzer“ direkt nach Spiele mit „Einrichten“ (Chat aller Spiele, CS2-Chat) und „Anzeige“ (Chat-Overlay, Chat-Fenster & Sprechblase); Spiele zeigt „Für alle Spiele“, dann die Spielauswahl und je Spiel „Im Spiel“, „Nach dem Spiel“, „Einrichten“, leere Überschriften verschwinden. In der Karte „Chat-Übersetzer für alle Spiele“ stehen Übersetzungsstufe und Aussehen jetzt in eigenen Aufklappern, Spieleliste und „Gerade erkannt“ direkt unter dem Einrichten. Behoben: Chat- und Fadenkreuz-Overlay rutschten ab dem zweiten Spielstart hinter ein Spiel, das selbst „immer oben“ liegt; bei japanischen und anderen Zeilen mit Ersatzschrift standen Kennung und Name doppelt und versetzt.

## 0.70.2 · Chat-Übersetzer wie der CS2-Chat (09.12.2026)

Stand: mit [#203](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/203) am 09.12.2026 gemergt (`8ade0fc`). Der
Release-Bau für 0.70.1 und 0.70.2 brach zunächst ab, weil Microsoft die Datei hinter `aka.ms/vc14/vc_redist.x64.exe`
ausgetauscht hat (Prüfsumme passte nicht mehr). 0.70.1 wurde deshalb nie veröffentlicht; 0.70.2 enthält dessen Änderungen.
Der Fix [#204](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/204) (gemergt `4837cbd`) trägt die neue Prüfsumme ein,
prüft zusätzlich die Microsoft-Signatur und lädt eine veraltete Datei im lokalen Cache einmal neu. Release
[v0.70.2](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.70.2) am 09.12.2026 veröffentlicht.

- Overlay und Chat-Fenster zeigen alle Nachrichten in einem Kasten direkt untereinander, ohne Leerraum dazwischen.
- Kennung wie in CS2 ganz vorn: „[ALLE] Name: …“, „[TEAM] Name: …“ (vorher „Name [CT]: …“), auch in der Sprechblase
  und in der Liste der Companion-Seite.
- Namen in der Teamfarbe (CT blau, T gelb). Die Sprechblase kann keine Farben und schreibt „(CT)“/„(T)“ dahinter.
- Grenze: console.log nennt im Allchat kein Team. Gefärbt werden nur du selbst (eigene GSI) und Mitspieler, die im
  Team-Chat geschrieben haben; neue Map setzt das zurück. Andere Namen behalten die gewählte Namensfarbe.

## 0.70.1 · „Recoil nachzeichnen“ CS2-genau mit Sensitivity und DPI (09.12.2026)

Stand: Code mit [#200](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/200) am 09.12.2026 gemergt (Merge `c5cb0b6`), Version 0.70.1 mit [#202](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/202) gemergt (`878557d`).
Version 0.70.1 auf Nutzerwunsch, damit das Update ausrollt; der Merge auf `main` startet das Release, erst nach dem
Workflow-Lauf veröffentlicht. Der normale Modus des bewegten
Fadenkreuzes (Schwanken, Laufen, Maus) bleibt unverändert; „CS2-genau“ ist nur eine zusätzliche Wahl. Nutzerwunsch: Recoil in CS2 nicht nur zusammen mit der
geschätzten Laufbewegung, Größe passend zu DPI und Sensitivity, „man muss dem Fadenkreuz folgen, um zu treffen“.

- Neuer Modus „CS2-genau“ im bewegten Fadenkreuz (`exact`): nur Rückstoß, keine geschätzte Lauf-, Schwank- oder
  Mausbewegung. Der Einschlagpunkt kommt aus dem Spraymuster in Grad (18,5 Mustereinheiten je Grad wie
  `lib/cs2RecoilSim.ts`), davon 55 % als Versatz zur Bildmitte (CS2-Kamera folgt zu 45 %, `view_recoil_tracking`),
  umgerechnet mit dem CS2-Sichtfeld (fov 90, tan 0,75 vertikal) auf die echte Bildschirmhöhe; „4:3 gestreckt“ als Option.
- Zweiter Punkt (lila Raute, eigenes durchklickbares Fenster `AimMark`) zeigt beim Sprayen, wohin das anvisierte Ziel durch
  die eigene Mausbewegung gewandert ist: Raw-Input-Zählschritte × 0,022 × Sensitivity. Liegt er auf dem Fadenkreuz, ist
  der Ausgleich richtig. Keine neuen Eingaben: dieselbe relative Mausbewegung wie bisher.
- „Recoil nachzeichnen“ bekommt Felder für CS2-Sensitivity und Maus-DPI (`sens` × 100, `dpi`) und zeigt eDPI und den
  geschätzten Mausweg fürs ganze Magazin in cm. „Für CS2 einrichten“ schaltet „CS2-genau“ ein und bei schon bestätigtem
  Hinweis das Experiment gleich mit; das allgemeine Fadenkreuz-Overlay bleibt eine eigene Wahl. Versatz im Fenstermodus
  nach der Höhe des CS2-Fensters. `MOTION_NOTICE_VERSION` 3 (neuer Hinweisabsatz, einmal neu bestätigen).
- Grenzen: Muster bleiben Schätzungen ohne Zufallsstreuung; `view_recoil_tracking` 0,45 und `m_yaw` 0,022 sind
  CS2-Standards, die TecMon nicht ausliest. Nur die Sensitivity liest TecMon (Nutzerentscheid 09.12.2026) auf Knopfdruck bzw.
  einmal beim ersten Öffnen nur lesend aus `cs2_user_convars*.vcfg` (nur lokale Steam-Ordner, keine Netzfreigaben); ohne Fund bleibt die Eingabe von Hand. Nur Node- und Mono-Prüfung;
  im echten CS2 unter Windows noch ungeprüft.

## 0.70.0 · Hover-Menü, Recoil nachzeichnen, Spraymuster und YouTube Shorts (08.12.2026)

Stand: Versionserhöhung auf Nutzerwunsch 08.12.2026, gemergt mit PR #198 (Commit 1e5f67b). Release `v0.70.0` am
08.12.2026 vom Workflow „Windows release installer“ veröffentlicht; installierte Companions bekommen es als Update.
Diese Version fasst die bisher versionslosen Abschnitte darunter zusammen:

- Hover-Untermenü, Bereich „Anpassen“ und CS2-Option „Recoil nachzeichnen“ (#194, #197).
- YouTube Shorts (9:16) mit Tasten- und Mausweg-Panel aus der Demo (`shorts-v1`, `input-overlay-v1`, #195).
- Rückstoß-Fadenkreuz in CS2 und Spraymuster im bewegten Fadenkreuz samt Nachbesserungen (#190, #192).

Grenzen wie in den einzelnen Abschnitten; das neue Menü ist nur im Browser mit `?desktop=1`, nicht in einem echten
Windows-WebView-Fenster geprüft.

## 8. Dezember 2026 · Hover-Menü mit „Anpassen“ und eigene CS2-Option „Recoil nachzeichnen“ (in 0.70.0)

Stand: gemergt mit PR #194 am 08.12.2026 (Commit c7e41f2), CI grün; Release mit 0.70.0.
In einem echten Windows-WebView-Fenster nicht geprüft, nur im Browser mit dem lokalen Dienst (`?desktop=1`).

- Nutzerwunsch 08.12.2026: Hover-Untermenü wie die Spieleauswahl der Webseite. Aussehen und Aufbau des Menüs bleiben wie
  bisher (Leiste links, Klappkarten rechts); beim Überfahren eines Bereichs öffnet sich ein Feld mit Gruppen (Spiele je
  Spiel), jeder Eintrag mit kurzem Hinweis und Zustand. Ein Klick öffnet genau diese Karte und wählt bei Spiele das Spiel.
  Tastatur: Pfeil nach unten öffnet, Pfeile wandern, Esc schließt nur das Untermenü. Ein erster Entwurf mit neuer
  Bereichsleiste oben und Bühne in der Mitte wurde auf Wunsch des Nutzers wieder zurückgenommen.
- Neuer Bereich „Anpassen“ ersetzt „Overlays“ und bündelt TecMon gestalten, Sprechblase & Größe, Fadenkreuz-Overlay,
  CS2-Fadenkreuz, Chat-Overlay, Chat-Fenster und Skins in Videos, ohne Spielauswahl. Alte Sprünge auf Overlays landen
  dort; das Schnellmenü der Figur heißt entsprechend.
- „Recoil nachzeichnen“ ist eine eigene Option unter Spiele › CS2 und erscheint nur mit CS2-Paket: Waffen als Kacheln mit
  gezeichnetem Spraymuster, große Vorschau, die das Muster in Schussrate abfährt, Zustand und „Für CS2 einrichten“.
  Die Auswahlliste im allgemeinen Experiment „Bewegtes Fadenkreuz“ entfällt dort; es verweist nur noch auf die CS2-Option.
  Die Waffenwahl der Karte bleibt ein Entwurf, bis „Für CS2 einrichten“ sie speichert; die Vorschau startet nur bei
  anderem Muster neu und steht bei reduzierter Bewegung still. Ein gespeichertes Muster lässt sich im Experiment auf
  „Allgemein“ zurücksetzen, ohne die App zu ändern: ohne CS2-Paket immer, mit Paket nur, wenn die Bewegung für eine
  andere App als CS2 eingestellt ist (sonst über die CS2-Karte).
- Pfeiltasten im Untermenü überspringen in „Einfach“ ausgeblendete Expertenzeilen.

## 8. Dezember 2026 · YouTube Shorts mit Eingabe-Anzeige (in 0.70.0)

Stand: gemergt am 08.12.2026 (#195, Commit 7b2cb1d); Release mit 0.70.0. Nutzerwunsch 08.12.2026:
Shorts wie im Beispiel mit eingeblendeten Tasten unten, dazu der Mausweg als Linie.

- Neue Capabilities `shorts-v1` und `input-overlay-v1` (verwaltete Installation). Auftrag mit `short: true` ergibt ein
  Hochkant-Video 1080 × 1920: Kopfzeile mit Logo, Spielername (gesperrte Textdatei) und Map, mittig zugeschnittenes
  Gameplay (1080 × 1200), unten das Eingabe-Panel. Mehrfach-Kills stehen rechts in der Kopfzeile. Keine 16:9-Filme
  (Intro, Spielerwechsel, Outro); Szenen werden weich überblendet. Höchstens 3 Minuten, Branding ist dabei immer an.
- Eingaben kommen je Szene als Zahlen von der Webseite (`inputs`: `every`, `dx`, `dy`, optional `keys`, `gun`;
  `cleanInputs()` in `input-overlay.mjs`). Der Companion liest dafür weder Tastatur noch Maus mit.
- `renderInputPanel()` zeichnet das Panel mit einem eigenen kleinen Rasterer als APNG (30 Bilder/s, nur geänderte
  Bereiche, gleiche Bilder zusammengefasst) im TecMon-Stil: abgeschnittene Ecken, lila Kanten, gedrückte Tasten gold,
  Waffenplatz 1–5, Maustasten, Mausweg der letzten 0,7 s als ausblendende goldene Linie. Beschriftungen nur aus festen
  Wörtern. Das APNG ist eine gehashte Arbeitsdatei wie alle anderen Branding-Eingaben.
- `/bridge/capture` nimmt bis 512 KB an (Eingaben vieler Szenen).
- Grenzen: Ohne Tastendaten (ältere Auswertungen) zeigt das Panel nur den Mausweg. Echte CS2-Aufnahme in Windows noch
  nicht geprüft; geprüft mit Linux-FFmpeg und Testbild (Graph, APNG-Decoder, Überblendung).

## 7. Dezember 2026 · Nachbesserungen Spraymuster (in 0.70.0)

Stand: PR [#192](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/192) gemergt, Commit `948f0548ff69b02925c8d00e21f415611fba174c`,
Windows-/Linux-Tests grün. Release mit 0.70.0. Beim Entfernen des CS2-Pakets wird die
GSI-Datei jetzt auch dann gelöscht, wenn nur „Automatisch“ sie brauchte.

- „Automatisch“ legt die eigene CS2-GSI-Datei an, auch wenn Rundentipps, Auto-Highlights und Sniper-Automatik aus sind;
  vorher blieb es dann beim allgemeinen Rückstoß. Während einer Aufnahme wird keine GSI-Waffe verwendet.
- Vorschau zeigt bei „Automatisch“ die gerade gemeldete Waffe statt einer gespeicherten festen Wahl und aktualisiert
  sich beim Waffenwechsel.
- „Folgt dem Rückstoß“ im CS2-Editor zeigt ohne bewusste Wahl einen halb gesetzten Haken (unverändert lassen) statt „aus“.
- Menü-Mockup: Auswahl der Spraymuster mit sichtbaren Optionen.

## 7. Dezember 2026 · Rückstoß-Fadenkreuz und Spraymuster (in 0.70.0)

Stand: PR [#190](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/190) gemergt, Commit `65b211763121fb2510d61f0abf385ae609941273`,
Windows-/Linux-Tests grün. Release mit 0.70.0; installierte Companions bekommen es mit diesem Update.

- Nutzerwunsch 07.12.2026: Fadenkreuz soll beim Sprühen (etwa mit der AK-47) mitgehen. Der CS2-Fadenkreuz-Editor
  bekommt den Schalter „Folgt dem Rückstoß“; er schreibt die CS2-eigene Einstellung `cl_crosshair_recoil` in
  `tecmon_crosshair.cfg` (Standard 0). CS2 zeichnet die Bewegung selbst, für alle Waffen exakt.
- `cl_crosshair_recoil` wird nur geschrieben, wenn der Schalter bewusst gesetzt ist; Presets und Codes ohne Angabe
  lassen die CS2-Einstellung unverändert. CFG-Import liest den Wert (nur 0/1).
- Bewegtes Fadenkreuz bekommt „Spraymuster beim Linksklick“: gehaltene linke Taste fährt das hinterlegte Spraymuster
  der Waffe ab (17 Vollautomaten mit eigener Schussrate). „Automatisch“ nimmt die aktive eigene Waffe aus der CS2-GSI,
  sonst eine feste Waffe oder die bisherige allgemeine Schätzung. „Rückstoß“ regelt die Größe; Testfläche zeigt es.
  Hinweis auf Version 2 (FACEIT-/Turnier-Risiko), daher einmal neu bestätigen. Grenzen: Schüsse, Munition und Nachladen
  kennt TecMon nicht; im echten CS2 noch ungeprüft. Native Figur nur unter Mono kompiliert, nicht unter Windows getestet.

## 0.69.1 · Repository-Downloads und drei aktive Releases (06.12.2026)

Stand: PR [#189](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/189) am 06.12.2026 nach `main`
gemergt, Commit `c5b443abc8632fe3c6f92a9765640a505e7b8800`. Windows-/Linux-CI und
[Release-Pipeline](https://github.com/KOALAaufPILLEN/tecmon-companion/actions/runs/47656787528) vollständig erfolgreich.
0.69.1 ist mit Setup, Update, Manifest und Prüfsummen veröffentlicht. Bereinigung erfolgreich: 125 ältere Releases
mit Downloads gelöscht; genau `v0.69.1`, `v0.69.0` und `v0.68.5` bleiben. Git-Tags und Quellhistorie erhalten.

- Modell, Branding-v3 und Motion-v4 aus festen Repository-Commits statt löschbarer Release-Anhänge laden;
  vorhandene Prüfsummen bleiben erhalten. Skins/Augen nutzen bereits das Repository.
- Jeder Installer enthält die vollständigen drei TecMon-Pakete. Branding/Animationen zuerst aus der lokalen
  Installation prüfen und cachen, erst bei fehlenden Paketen herunterladen. Der Updater bleibt klein.
- Setup-Frage zum HLAE-/FFmpeg-Download ausdrücklich benannt; alternativ nur Stats/Tipps, später nachinstallierbar.
- Workflow behält die drei neuesten veröffentlichten Releases, entfernt ältere samt Downloads, erhält Tags/Historie
  und Entwürfe. Nach Veröffentlichung und täglich automatisch löschen; nur manuelle Läufe starten standardmäßig
  als Vorschau. Latest, vollständige
  Paginierung, Mindestversion und geprüfte Repository-Dateien als Löschvoraussetzung.
- Alte Installationen müssen erst aktualisieren, um die neuen Downloadquellen zu kennen. Löschen von Release-Dateien
  aktualisiert keine installierten Programme und beseitigt dort keine Fehler oder Sicherheitslücken.
- Veröffentlichung und Bereinigung teilen eine Sperre auf Job-Ebene, ohne den aufrufenden Workflow zu blockieren.
  Latest samt erforderlichen Dateien vor jeder Löschung erneut prüfen. Offline-Payload-Prüfung erst ab 0.69.1,
  damit dokumentierte Neu-Builds älterer Tags ihre bisherigen Prüfungen behalten.

Prüfung: 341 Node-Tests (339 erfolgreich, 2 übersprungen), Version 0.69.1 konsistent,
alle drei echten Repository-Downloads samt Hashes geprüft, Workflow-YAML gelesen, nativen Launcher unter Windows
kompiliert und alle Installer-Seiten als Vorschau gerendert. Keine bestehende Nutzerinstallation verändert.
Read-only-Vorschau hat alle 127 vorhandenen Releases eingelesen und vor Veröffentlichung von 0.69.1 korrekt gestoppt;
auch das historische Release mit Schreibfehler `v.0.3.1` wird beim späteren Aufräumen berücksichtigt.
Der vollständige Installer-Durchlauf mit entpacktem Payload ist erfolgreich: Modell/Branding/Animationen ohne Netz,
isolierte Neu-/Reparatureinrichtung und nativer FFmpeg-Render. Veröffentlichte Setup-/Update-Aliasse stimmen per
GitHub-SHA-256 überein; Update-Manifest geprüft, Update-EXE 8.067.072 Bytes (unter älterer 20-MiB-Grenze).

## Dokumentation · Englische README und TecMon-Thementrenner (06.12.2026)

Stand: PR #188 am 06.12.2026 nach `main` gemergt, Commit `31bf25884b14358bc24270806db220b546dd4d1f`.
GitHub-CI auf Windows und Linux vollständig erfolgreich. Keine neue App-Version; 0.69.0 bleibt unverändert.

- Beide READMEs auf Englisch aus TecMons Ich-Perspektive: schneller Einstieg, Funktionen, Grenzen und eingeklappte Details.
  Unveränderte gelieferte TecMon-Figur plus fünf selbst gezeichnete SVG-Thementrenner mit Sternenhimmel, Gold und Violett.
- Deutsche UI-Texte zugeordnet; schrittweise UI-Lokalisierung in `docs/localization.md` geplant. Die Oberfläche bleibt Deutsch.
- Bergamot-/Firefox-Translations-Lizenz anhand der Anbieterquellen geprüft: MPL-2.0. Ungeklärten README-Vorbehalt entfernt;
  tatsächlichen Windows-Patch, vollständige Lizenz, geänderten Wrapper-Quellcode und Prüfsummen zugänglich gemacht.
  Die ausgelieferten Drittanbieterhinweise nennen jetzt die Änderung und Modelllizenz korrekt.

Prüfung: 332 Node-Tests (330 erfolgreich, 2 übersprungen), Versionsprüfung 0.69.0,
Offline-Prüfung der Bergamot-Quell-/Lizenzhashes und des Laufzeit-Patches, lokale Dokumentlinks sowie gerenderte README und SVG-Trenner.

## 0.69.0 · Bewegtes Fadenkreuz für Bodycam (06.12.2026)

Stand: mit [#186](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/186) auf main gemergt (`041bab5`), CI grün (Ubuntu und
Windows inkl. nativer Selbsttests). Der Merge löst das Release 0.69.0 aus; im echten Bodycam-Spiel noch nicht geprüft.

- Nutzerwunsch: Bodycam hat kein Fadenkreuz und einen Kernel-Anti-Cheat. Neues Experiment „Bewegtes Fadenkreuz“
  im Fadenkreuz-Overlay: Schwanken, Nachziehen bei Mausbewegung, Laufpendel, Sprint, Ducken, Zielen (optional
  ausblenden), Rückstoß mit Kadenz und Aufspreizen. Reine Schätzung aus eigenen Eingaben, kein Spielzugriff.
- Gelesen wird nur bei eingeschaltetem Experiment, eingeschaltetem Overlay und gewählter App vorn (Standard
  `bodycam`, Präfix des Prozessnamens): relative Mausbewegung über Raw Input und der Zustand von W, A, S, D,
  Umschalt, Strg, C, linker und rechter Maustaste über `GetAsyncKeyState`. Kein Hook, nichts gespeichert oder gesendet.
- Standardmäßig aus, eigener Hinweis (`MOTION_NOTICE`, Version 1), Einstellungen in `crosshair-motion.json`,
  `POST /api/crosshair/motion`. Keine neue Bridge-Capability.
- Gleiche Rechnung im Browser (`public/crosshair-motion.js`, Testfläche zum Kalibrieren) und in der Figur
  (`CrosshairMotion` in `TecMon.cs`); ein Mono-Vergleich über 600 Schritte ergab identische Werte.
- Nach Review: Die Figur prüft vor jedem Einlesen erneut, ob die gewählte App vorn liegt und der Dienst die Erlaubnis
  in den letzten 6 Sekunden bestätigt hat; sonst stoppt sie sofort. Kadenz behält die Restzeit (unabhängig von der
  Bildrate), Aufspreizen bleibt auch gedreht im Overlay-Fenster, Testfläche zeigt eigene Bild-Designs, „.exe“ allein
  wird abgelehnt, fehlgeschlagenes Speichern ändert den Zustand nicht, Ausschalten schickt keine ungespeicherten Werte.
  Änderungen laufen vollständig nacheinander (gleichzeitiges Speichern schaltet ein Ausschalten nicht zurück), der erste
  Druck feuert genau einen Schuss, die 6-Sekunden-Frist nutzt eine monotone Uhr.

Prüfung: 332 Node-Tests erfolgreich (neu: `crosshair-motion.test.mjs`), Versionsprüfung 0.69.0, natives Kompilieren mit Mono, Windows-CI
mit `CrosshairSelfTest` grün. Das Verhalten im echten Bodycam-Spiel ist noch ungeprüft.

## 0.68.5 · Update-Status und Downloadfortschritt (05.12.2026)

Stand: gemergt mit [PR #185](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/185)
(`a98e0aa`, 05.12.2026), Windows- und Ubuntu-CI grün. Der automatische
[Release-Build](https://github.com/KOALAaufPILLEN/tecmon-companion/actions/runs/47568328659)
ist erfolgreich abgeschlossen; [v0.68.5](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.68.5)
ist mit Setup, Update-Paket, Manifest und Prüfsummen veröffentlicht. Installation separat prüfen.

- Nutzermeldung „Download bleibt stehen“: Die installierte Version 0.68.3 erkennt
  das veröffentlichte 0.68.4-Paket; ein separater Download mit derselben Prüfung
  von Größe/SHA-256 gelingt. Im reproduzierten UI-Versuch wartet der Knopf auf die
  Programmprüfung und meldet anschließend ein laufendes Spiel. Ein tatsächlicher
  Netzwerkstillstand des ursprünglichen Nutzer-Versuchs ist damit nicht belegt.
- Programmprüfung nicht mehr als Download bezeichnen. Browser, Statusleiste und
  natives Menü unterscheiden Prüfung, Warten mit Grund, Download mit Prozent/MB,
  Prüfsumme, Installationsstart und Fehler. CS2 zuerst statt nach drei Video-Prozessen prüfen.
- Auch manuelle Updates ohne Video-Tools prüfen vor und nach dem Download auf CS2.
  Fehler lösen die Aktiv-Sperre und bleiben sichtbar. Kein Spiel wird beendet,
  keine Prüfung oder Downloadfrist gelockert.
- Isolierte Tests für Stream-Fortschritt und Stillstand, Statusabfrage während
  offener Installationsanfrage, manuellen Spielschutz ohne Video-Tools sowie
  native Prozent-/Warteanzeige. [Prüfprotokoll](docs/update-check-2026-12-05.md).

Prüfung: 326 Node-Tests, 324 erfolgreich, zwei bestehende plattformabhängige Skips;
Versionsprüfung 0.68.5, natives Kompilieren und DesktopInteractionSelfTest erfolgreich.

## 0.68.4 · Chat-Sprachabdeckung und rumänische Grüße (05.12.2026)

Stand: gemergt mit [PR #183](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/183)
(`a0167ea`, 05.12.2026), Windows- und Ubuntu-CI grün. Der automatische
[Windows-Release-Build](https://github.com/KOALAaufPILLEN/tecmon-companion/actions/runs/47535426196)
ist erfolgreich abgeschlossen; [v0.68.4](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.68.4)
ist veröffentlicht. Die Installation auf dem Nutzer-PC ist damit nicht bestätigt.

- „salutare“ und „te pup“ blieben wegen fehlender Spracherkennung unverändert,
  ohne Engine-Fehlermeldung. Ganze kurze rumänische Grüße werden nun erkannt,
  auch mit Satzzeichen, Smiley und Verneinung. Italienische Sätze, Links und
  Handles werden nicht durch die neue Gruß-Regel übernommen.
- „va pup“ erhält vor dem Modell nur das fehlende „ă“. Das Zukunfts-„va“ in
  „va fi“, Zitate und die vollständige Nachricht bleiben erhalten. Keine direkte
  Übersetzungstabelle, kein neuer Dienst oder Modell-Download.
- Echte lokale Bergamot-Engine mit den bereits vorhandenen, SHA-geprüften Modellen
  und gesperrtem Netzwerk geprüft: „Gruß“, „Ich küsse dich“, „Ich küsse dich nicht.“
  und „Hallo, ich küsse dich! :D“. Die Modellqualität bleibt begrenzt; etwa geht
  bei „vă/va pup“ in diesem Test die Plural-/Höflichkeitsunterscheidung verloren.
- Der Auto-Update-Test verwendet einen festen Prozess-Prüfer statt des echten
  laufenden CS2 auf dem Test-PC. Die produktive Spielsperre bleibt unverändert.
- Auf Nutzerwunsch alle stabilen Firefox-Release-Sprachen abgeglichen: 57 Sprachen
  waren bereits vorhanden; traditionelles Chinesisch ergänzt die Auswahl auf 58 Varianten.
  Zwei feste, SHA-256-geprüfte Release-Modelle, automatische Erkennung typischer traditioneller
  Zeichen und eigene Antwort-Auswahl. Bestehendes `zh` bleibt vereinfacht. Beide neuen
  Richtungen mit echter Engine geprüft; gemeinsam verwendete Han-Zeichen bleiben mehrdeutig.
  Maltesisch und Nynorsk liegen im Katalog nur als einseitige Nightly-Modelle vor und bleiben außen vor.

Prüfung: 321 Node-Tests, davon 319 erfolgreich und zwei bestehende plattformabhängig
übersprungen; Versionsprüfung erfolgreich. [Realer Prüflauf](docs/chat-translation-check-2026-12-05.md).

## 0.68.3 · Kein Startfehler mehr bei doppeltem Start (05.12.2026)

Stand: gemergt mit PR #181 (`14bad20`, 05.12.2026), Ubuntu-/Windows-CI grün; Release-Auslieferung separat prüfen.
Keine neue Bridge-Capability. Nutzermeldung vom 05.12.2026 (Screenshot „Companion
konnte nicht starten“ nach den Updates auf 0.68.1/0.68.2).

- **Vermutete Ursache:** Der Updater startet den Companion neu, während Autostart oder ein Klick ihn ebenfalls startet.
  Solange der erste Dienst noch lädt (nach Updates bis über zwei Minuten), sieht ein zweiter Starter keinen Dienst und
  startet einen zweiten `node.exe`. Belegt der erste den Port, endet der zweite sofort („Companion läuft bereits“), und
  der Starter meldete den Fehler, obwohl der Companion lief. Das Protokoll auf dem PC war nicht lesbar, daher nicht belegt.
- **Fix:** Starter warten über einen eigenen Mutex aufeinander. Endet der Dienstprozess, prüft der Starter noch bis 10 s,
  ob der richtige Dienst antwortet. Echte Fehler zeigen nun Exit-Code und die letzten Zeilen aus `companion.log`.

## 0.68.2 · Chat-Overlay auch unter CS2, Overlays je Spiel (05.12.2026)

Stand: gemergt mit PR #178 (`f3d6e0e`, 05.12.2026), Ubuntu-/Windows-CI grün; Release-Auslieferung separat prüfen. Keine neue Bridge-Capability, keine Änderung an Figur oder Diensten.
Nutzerwunsch vom 05.12.2026. Baut auf 0.68.1 (#177) auf.

- **Chat-Overlay auch unter Spiele → CS2:** Die Karte samt Gestaltung (Vorlagen, Formen, Farben) hat dort einen zweiten
  Zugang. Sie wandert beim Aufklappen mit und wird nie kopiert; IDs, Eingaben und Listener bleiben dieselben.
- **Overlays mit Liste je Spiel:** Oben „Für alle Spiele“ (Fadenkreuz), darunter eine Spielauswahl (CS2, Dota 2,
  Wardogs) mit den Overlays des gewählten Spiels. Für Dota 2 und Wardogs steht ehrlich, dass es noch keine eigenen gibt.
  Die Spielwahl ist dieselbe wie unter „Spiele“.
- **Sprechblasen-Gestaltung unter TecMon:** Größen, Vorlagen, Form, Farben, Deckkraft und Overlay-Feld standen bisher
  versteckt unter Einstellungen → „Figur, Ansicht und Autostart“. Jetzt eigene Karte „Sprechblase & Größe“ unter TecMon
  (Nutzermeldung 05.12.2026: „Sprechblasen-Changer funktioniert nicht, der drin sein sollte“). Speichern und Übernehmen
  waren nicht kaputt (geprüft mit lokalem Dienst: Vorlage und Form landen in `desktop.json`).
- Chat-Fenster und Chat-Sprechblase samt Gestaltung bleiben unter TecMon (seit 0.66.1). Noch nicht im echten
  Windows-WebView angesehen; geprüft mit `test/cockpit-navigation.test.mjs`.
## 0.68.1 · Start bricht nach Update oder Windows-Start nicht mehr ab (05.12.2026)

Stand: gemergt mit PR #177 (`ee0f71a`, 05.12.2026), Ubuntu-/Windows-CI grün; Release-Auslieferung separat prüfen.
Keine neue Bridge-Capability. Nutzermeldung vom 05.12.2026 (Screenshot „Start dauert zu lange“ beim Schritt „Companion-Dienst starten …“).

- **Ursache:** Nach dem Update auf 0.68.0 brauchte der lokale Dienst auf dem Nutzer-PC über zwei Minuten bis zur
  Bereitschaft (Start 09:47:55, Meldung „TecMon Companion: …“ erst gegen 09:50). Der Starter wartete nur 180 × 250 ms
  plus Prüfzeit (rund 45–60 s) und meldete dann den Fehler, obwohl der Dienst kurz danach normal lief. Eine Messung auf
  demselben PC ergab danach 9,4 s, davon 7,8 s allein für das Laden der Module (unter Linux 0,07 s): Die Zeit geht beim
  Lesen der Programmdateien verloren, beim ersten Start nach Update/Windows-Start mit Virenscan deutlich länger.
- **Starter wartet bis zu 5 Minuten,** solange der Dienstprozess lebt (`StartWaitSeconds`). Ab 15 s zeigt das Startfenster
  „Dienst startet noch … N s (nach Update/Windows-Start länger)“. Beendet sich der Prozess, kommt wie bisher sofort die
  Fehlermeldung mit Protokollpfad; nach Ablauf der Frist sagt sie, dass der Dienst eventuell noch läuft.
- **Protokoll:** Der Dienst schreibt nach dem Start „Bereit nach N s (Zeit).“ in `companion.log`, damit langsame Starts
  erkennbar sind.

## 0.68.0 · Zehn neue nachladbare Skins (04.12.2026)

Stand: gemergt mit PR #174 (`9366acc`, 05.12.2026), Ubuntu-/Windows-CI grün; Release-Auslieferung separat prüfen.
Keine neue Bridge-Capability. Nutzerwunsch vom 04.12.2026.

- **Zehn neue Skins in der Design-Galerie:** Prototyp, Drachenhort, Prisma, Damaststahl, Blutmond, Neon-Schaltkreis,
  Ödland-Schrott, Kintsugi-Marmor, Nacht-Sakura und Neonbestie. Vom Nutzer als fertige 1024²-UV-Atlanten
  (Nanobanana) geliefert; die Paketbytes sind unverändert übernommen und per Größe/SHA-256 im Katalog gebunden.
  Materialien je Skin: Matt, Gold, Glanz, Metall, Lack, Keramik bzw. Comic (Gold/Lack brauchen 0.64+). Nacht-Sakura war mit
  Perlmutt geliefert; das hellte die dunkelblaue Hülle im nativen Render fast weiß auf, darum Lack.
- **Neutrale Namen:** Gelieferte Kennungen mit CS2-Skinnamen (Asiimov, Dragon Lore, Fade, Hyper Beast) und „Matrix“
  wurden vor der Veröffentlichung umbenannt (`prototype-v2`, `hoard-v2`, `prism-v2`, `beast-v2`, `circuit-v2`,
  `marble-v2`); die Kennungen sind ab jetzt fest.
- **Bestehende Skins unverändert:** Die 32 bisherigen Katalogeinträge, Pakete und Material-Vorgaben bleiben bytegleich;
  das Material eines neuen Skins gilt nur für ihn. Nur angehängt in `AtlasIds`/`PACK_ATLAS_IDS`.
- **Paketbau:** Einträge mit `"source": "atlas"` in `skin-pack-catalog.json` haben keinen Bemal-Bogen; `build_skin_packs.py`
  und `archive_skin_sources.py` überspringen sie und prüfen nur die veröffentlichten Bytes.
- Visier und Lichter der Atlanten mit der Modelltextur abgeglichen (gleiche Abweichung wie bestehende Pakete). An einigen
  Inselkanten von Prisma und Neonbestie gibt es sichtbare Farbsprünge (Ohr, Kinn). Galerie-Vorschauen aus der
  Windows-CI; Sichtprüfung der nativen Prüfbögen 7–9 in `review.json` festgehalten (Kanten bei Prisma/Neonbestie notiert).

## 0.67.0 · Malstudio: Effekte färben gewählte Bereiche sofort, sechs neue Materialien (04.12.2026)

Stand: über [#173](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/173) auf main gemergt (`3c1ab69`), Windows-/Ubuntu-Prüfungen grün; Release-Auslieferung separat prüfen. Noch nicht im echten Windows-WebView angesehen. Keine neue Bridge-Capability. Nutzerwunsch vom 04.12.2026. Offen aus der Review: Glut-Risse leuchten noch unabhängig von der Leuchtstärke des Bereichs.

- **Mehrere Bereiche wählen:** Unter „Bereich wählen“ schaltet ein Klick einen Bereich dazu oder wieder weg (vorher
  immer nur einer). Eine Gruppe (Gesicht, Ohren, Gehäuse) ersetzt ihre einzelnen Flächen, eine einzelne Fläche löst
  ihre Gruppe auf; nichts gewählt = „Alles“. Pinsel, „Pinselfarbe drauf“, Oberfläche, Muster und Effekte wirken auf alle
  gewählten Bereiche; die 2D-Ansichten heben alle hervor.
- **Effekte-Menü statt „Teil einfärben“:** Der Knopf „Teil einfärben“ entfällt. Unter dem aufklappbaren Menü
  „Effekte“ (standardmäßig zu) färbt ein Klick alle gewählten Bereiche sofort mit Farbe, Material und Leuchten um,
  Plattenkanten bleiben. 24 Effekte: elf in der eigenen Pinselfarbe (Nur Farbton, Metallic, Glanzlack, Neon-Glühen,
  Chamäleon, Glitzer, Eloxiert, Samt, Comic, Matt, Satin) und 13 fertige (Gold poliert, Chrom, Glut, Frost, Holo-Folie,
  Perlmutt, Carbon, Galaxie, Tarnung, Drachenhaut, Eiskristall, Tiger, Cyber-Raster, Lava). „Nur Farbton“ behält das
  Material. Jeder Klick ist ein Schritt für Rückgängig. „Oberfläche“ und „Muster“ sind ebenfalls aufklappbar und
  standardmäßig zu.
- **Sechs neue Materialien (14–19, nur angehängt):** Chamäleon (Farbe kippt mit dem Blickwinkel), Glitzer (funkelnde
  Flocken), Glut (dunkle Kruste mit glühenden Rissen), Frost, Samt und Eloxiert. Gibt es für einzelne Teile und als
  Material für das ganze Modell; reine Darstellung, nichts wird nachgeladen. `figure-paint.mjs` nimmt `f`/`finish` bis 19
  an; ältere Companions lehnen Dateien mit diesen Materialien ab, eigene alte Dateien laden weiter.
- **Geprüft:** Mono/Linux-Selbsttest (`--figure-paint-selftest`) mit Menü zu/auf, Mehrfachauswahl, Effekt auf zwei
  Ohren, „Nur Farbton“, Rückgängig, Gruppenwechsel und „Pinselfarbe drauf“ nur in den gewählten Bereichen. Echtes Windows
  nur über die CI-Selbsttests. Galeriebilder ändern sich nicht: der native Windows-Galerie-Render der CI ergab alle 32
  Vorschaubilder bytegleich, darum ist nur `rendererSha256` in `previews.json` nachgezogen.

## 0.66.1 · Chat-Einstellungen aufgeteilt, Menü ohne Seitwärtsscrollen (04.12.2026, PR #171)

Stand: PR #171 auf `main` gemergt (Squash-Commit `1ff47c8`). Ein Merge ist kein Nachweis, dass Release und Update schon
ausgeliefert sind. Keine neue Bridge-Capability. Nutzerwunsch vom 04.12.2026.

- **Chat-Einstellungen dort, wo man sie sucht:** Die eine große Chat-Karte unter „Overlays“ ist aufgeteilt.
  Der Chat-Übersetzer (Einrichtung, Sprache, Tasten, Antworten, Verlauf) steht unter „Spiele → CS2“, das Chat-Overlay
  mit seiner Gestaltung unter „Overlays“, Chat-Fenster und „Übersetzungen in der Sprechblase“ unter „TecMon“
  („Chat-Fenster & Sprechblase“). Die Gestaltung wandert in die geöffnete Karte und bearbeitet dort Overlay bzw.
  Chat-Fenster; die Umschalter „Overlay/Chat-Fenster“ entfallen. Ist das Overlay aus, nennt die TecMon-Karte, dass das
  Chat-Fenster es braucht, mit Link dorthin. IDs, Einstellungen und Bestätigungen bleiben unverändert.
- **Kein Seitwärtsscrollen im Menü:** Lange Häkchen-Texte (`white-space: nowrap`) schoben das Linksklick-Fenster auf
  658 px Breite. Sie brechen jetzt um, Felder schrumpfen mit, Knöpfe brechen um. Im Browser-Layout bei 300, 340, 400,
  470, 700 und 900 px Breite gemessen: keine Seite breiter als das Fenster. Kürzere Beschriftungen: „Breite (%)“,
  „Schrift (px)“, „Anzeigedauer (s)“, „Textfarbe“, „Namen“, „Rahmen“, „Füllung“, „Standard“, „Nach unten mittig“.
  Im echten Windows-Fenster (WebView) noch nicht geprüft.

## 0.66.0 · Freie Sprechblase, Overlay-Feld, neue Designs, Auswertungsanzeige (04.12.2026, PR #168)

Stand: PR #168, mit Freigabe des Nutzers vom 04.12.2026 auf `main` gemergt (Squash-Commit `9300ea5`, nach 0.65.1, PR #167;
CI auf Ubuntu und Windows grün, inklusive AppearanceSelfTest). Ein Merge ist kein Nachweis, dass Release und Update schon
ausgeliefert sind.
Keine neue Bridge-Capability. Nutzerwunsch vom 04.12.2026.

- **Sprechblase lag hinter TecMon:** Am Bildschirmrand wählte die Platzsuche die Stelle nur nach Nähe zur Figur und
  schob die Blase auf sie; die Figur kam danach als oberstes Fenster wieder nach vorn. Jetzt zählt die Figur bei der
  Platzwahl als Hindernis (acht statt vier Kandidaten), und liegt die Blase doch darauf, bleibt sie ohne Aktivierung
  obenauf. Die Blase meidet auch wieder offene Menüs (seit 0.53 bekam die Haupt-Blase keine Hindernisse mehr).
- **Sprechblase von der Figur lösen:** Ziehen verschiebt die Blase und speichert die Stelle (`bubbleAnchor: "free"`,
  `bubblePos` in `desktop.json`); ein einfacher Klick blendet weiter aus. Schnellmenü (Rechtsklick/Tray: „Blase an
  Figur“/„Blase frei“, Schalter „Overlay-Feld mit Infos“) und Einstellungen schalten um. Die Kopie auf dem CS2-Monitor bleibt unverändert. Die Spitze zeigt nur noch zur Figur, wenn die
  Blase daneben steht (über/unter der Figur zeigte sie früher ins Leere).
- **Overlay-Feld (`infoPanel`, standardmäßig aus):** eigenes, nie aktiviertes und verschiebbares Fenster mit den
  letzten 2–8 Meldungen, dem aktuellen Live-Wert und laufenden Auswertungen/Videos. Respektiert „quiet“ der
  Rundentipps und pausiert im Malstudio. Position in `infoPanelPos`. Passt es bei großer Schrift nicht auf den
  Bildschirm, zeichnet es kleiner (bis 50 %) statt unten abzuschneiden; reicht das nicht, fallen die ältesten Zeilen
  weg und eine Zeile nennt ihre Zahl.
- **Designs:** neue Formen HUD-Visier, Comic und Pixel; Deckkraft 40–100 % (`bubbleOpacity`); neue Vorlagen Terminal,
  Comic, Glas, Retro-Pixel, Sonnenuntergang. Behoben: Trennlinien älterer Tipps und die Spray-Beschriftung waren fest
  gold bzw. cyan (auf hellen Designs kaum lesbar), Statuspunkte waren Kreise statt Rauten, Größenänderung ließ die
  Blase an alter Stelle, die Vorschau der Einstellungen zeigte „Abgeschrägt“ mit runden Ecken. „Zurücksetzen“ ändert
  nur Größen und Aussehen, „Positionen zurücksetzen“ nur die Plätze.
- **Auswertung sichtbar im Companion:** Den Fortschritt der Stats-Auswertung im Browser (`stats-progress-v1`) zeigt die
  Figur jetzt selbst in der Sprechblase und im Overlay-Feld (Phase, Matches, Prozent, fertig/Fehler). Gerechnet und
  hochgeladen wird weiter nur auf tecmon.online (Nutzerentscheid 04.12.2026).
- **„Meine Stats“ öffnet automatisch, wenn alles bereit ist** (`autoOpen` in `stats-backlog.json`, standardmäßig an):
  Nach dem Schließen von CS2 und sobald Steam die Match-Liste geliefert hat, öffnet TecMon die Auswertungsseite direkt
  statt erst zu fragen. Abschaltbar unter Spiele → CS2 → Stats; dann kommt wieder die Frage „Stats hochladen?“.
  Automatisch geöffnet wird nur mit frisch gelieferter Liste, wenn CS2 nicht schon wieder läuft und die Funktion
  während der Steam-Abfrage oder der letzten Prozessprüfung nicht abgeschaltet wurde; nach einem Steam-Fehler kommt die
  Frage, ein Fehler der letzten Prozessabfrage zählt als „CS2 läuft“. Entfernen des CS2-Pakets bricht eine laufende
  Abfrage ab, ohne dass danach etwas geöffnet oder gespeichert wird. Speichern von `stats-backlog.json` läuft nacheinander. Startet
  kein Browser (auch der Explorer-Rückfall scheitert), meldet TecMon nicht „geöffnet“, sondern stellt die Frage.
- **Chat-Overlay und Chat-Fenster getrennt gestalten** (Nutzerwunsch 04.12.2026): Beide haben jetzt eigene Gestaltung
  (`look` bzw. neu `windowLook` in `chat-translate.json`) und eigene Positionen (`chatPos` bzw. neu `chatWindowPos` in
  `desktop.json`). Neben Breite, Zeilen, Schrift, Hintergrund und Anzeigedauer gibt es freie Farben für Schrift, Namen,
  Rahmen und Hintergrund, fünf Formen (abgeschnittene Ecken, eckig, abgerundet, HUD, Pixel), Rahmen und Schriftschatten
  zum Abschalten sowie sieben Vorlagen mit Live-Vorschau. Die sechs Schnellfarben bleiben. Ältere Einstellungen
  übernimmt das Chat-Fenster einmal vom Overlay. Warnungen in der Kopfzeile bleiben gold.

## 0.65.1 · Updater ohne Hänger, „Auswertung“ öffnet den Browser (04.12.2026, gemergt mit PR #167 `9625a21`)

Stand: gemergt mit PR #167 (`9625a21`), Windows-/Ubuntu-CI grün. Der Merge startet den Release-Build; Veröffentlichung
und Installation separat prüfen. Keine neue Bridge-Capability.

- **Updater hing oder ließ den Companion verschwinden:** Der Update-Prozess wartet jetzt nicht nur auf den Dienst,
  sondern auch auf die Figur (`TecMon Companion.exe`), bevor er die erste Datei schreibt; hängt sie, wird sie nach
  30 s geschlossen und nach weiteren 10 s beendet. Früher konnte das Schreiben nach 60 s abbrechen und neue `.mjs`-Dateien
  neben der alten EXE hinterlassen. Schlägt ein Update fehl, startet die bisherige Version wieder (vorher war der
  Companion danach einfach weg). Scheitert ein Schreiben mittendrin (etwa voller Datenträger), schreibt der Updater alle
  schon ersetzten Dateien zurück, bevor er die bisherige Version startet. Figuren anderer Installationen mit unlesbarem
  Pfad schließt er nie. Die neue Logik steckt in der Update-EXE und gilt schon für das Update auf 0.65.1.
- **Download:** Statt 120 s für den ganzen Download bricht nur ein stehender Download ab (45 s ohne Daten, höchstens
  15 min). Bei langsamer Leitung lud das automatische Update vorher jede Minute erneut und scheiterte.
- **Figur während des Update-Downloads:** Das Menü bleibt offen, Tray und Status zeigen „Update wird geladen …“ statt
  „Aufnahme läuft …“ (`updates.appBusy` in `/api/state`).
- **Kein automatisches Update mitten im CS2-Match** auch ohne Hersteller-Updater („Nur Stats und Tipps“). Ein Fehler der
  Prozessabfrage verschiebt das Update, und nach dem Download wird direkt vor der Übergabe erneut geprüft. Die Figur
  wartet beim Knopf „Update installieren“ so lange wie der Download höchstens dauern darf.
- **„Stats hochladen?“ und „Jetzt auswerten“ öffnen den Browser zuverlässig:** Bisher startete der Companion
  `explorer.exe <Adresse>` mit verstecktem Fenster; Windows reicht das an den Browser weiter, der dann unsichtbar oder gar
  nicht startete. Jetzt direkt über ShellExecute (`url.dll,FileProtocolHandler`) mit sichtbarem Fenster, Explorer nur als
  Rückfall, Fehler im Protokoll. Gilt auch für Highlight-Video nach dem Match und den Chat-Übersetzer-Start.
  „Jetzt auswerten“ öffnet „Meine Stats“ auch, wenn der Companion gerade keine offenen Matches kennt.
- README und Anleitung aufgeräumt: nur noch Funktionen; alle Versionsabschnitte stehen hier.

## 0.65.0 · Skins, Augen und persönliche Darstellung (04.12.2026, gemergt mit PR #166 `d4ce3c1`)

Windows-/Ubuntu-CI vollständig grün, einschließlich nativer Studio-, Augen-, Galerie- und Update-Tests. Der Merge startet
den Release-Build; Veröffentlichung und Installation separat prüfen. Capability-Tabelle unverändert.

Texturen aus der jeweils stärksten sichtbaren Ansicht backen, Modellteile abgleichen und Lücken nur innerhalb
desselben Teils auffüllen. Ohr-UVs vom LED ausschließen. Kaiju mit vorderen Kieferzähnen und editierbaren LED-Zähnen;
Knochenkrone neu gebacken. Koi-Garten, Polarlicht, Zuckerrausch und Korallenriff ergänzen die Galerie auf 32 Pakete.
Sechs neue Skin-IDs angehängt, bestehende Dateien unverändert. Modellpaket aktualisiert, einmaliges Nachladen.
Eigene Bemalung/Augen werden nicht automatisch ersetzt; neue Gestaltung erst nach Auswahl und Speichern aktiv.

Zehn Augen-Downloads mit Vorschau, Auswahl als bearbeitbarer Entwurf und Entfernen ergänzt. Feste URLs und SHA-256;
Entfernen erhält bereits gewählte Augen. Unabhängige Größen für Figur, Sprechblase und Chat; drei Sprechblasenformen,
drei eigene Farben, Leuchten und vier Farbvorlagen. Einstellungen werden auch bei gleichzeitigen Änderungen erhalten.
Native Tests prüfen Augen-Auswahl, Rückgängig, Speichern, Entfernen, Größen und Darstellung; keine neue Capability.
Review-Korrekturen: Galerie nach Tabwechsel bei laufendem Augen-Download aktualisieren, passende Download-Wartezeit
und atomare Herkunftsdaten vor dem Paketkatalog. Windows-/Ubuntu-CI grün; Release-Veröffentlichung separat prüfen.

## Neu in 0.64.2 · Callouts für Office, Italy und Arms Race (02.12.2026)

Stand: [#164](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/164) ist am 02.12.2026 auf `main` gemergt (`9e14aae`),
Windows- und Ubuntu-Prüfungen grün. Der Merge startet den Release-Build; Veröffentlichung und Installation separat prüfen.
Keine neue Bridge-Capability; nur lokale Kartendaten.

- **Neue Karten mit Callouts:** Office und Italy (Geiselkarten) sowie die Arms-Race-Karten Baggage, Shoots und
  Shoots Night. Rundentipps und Todespunkt-Übersicht nennen dort jetzt Ortsnamen wie „Main Hall“ oder „Wine Cellar“.
- **Korrektur:** In 0.62.1 hieß es, diese Karten hätten keine Ortsnamen. Sie haben welche; die Positionen stehen in
  diesen Karten nur als Text statt als Zahlenliste und wurden beim ersten Auslesen übersehen.
- Anker nach demselben Verfahren wie die Korrektur aus 0.64.1 (transformierte PHYS-Hüllen der Ortsbereiche), mit einem
  eigenen KV3-/PHYS-Leser berechnet. Probe: Er liefert für Cache exakt die Anker von `main`. Die neuen fünf Karten sind
  noch nicht auf Radarbildern visuell geprüft. Auf Baggage liegen Upper Catwalk und Upper Conveyor über Mid Carousel.
- Weiter ohne Callouts: Eldorado, `rush_001` und Pool Day (keine Ortsbereiche in der Karte), Debris und Poseidon (keine
  Radar-Overview). Keine Spielarchive oder Radarbilder im Repo.


## Neu in 0.64.1 · Callout-Korrekturen auf main übernommen (01.12.2026)

Stand: [#163](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/163) ist am 01.12.2026 auf `main` gemergt (`95d2c80`).
Windows- und Ubuntu-Prüfungen vollständig grün, einschließlich nativer Studio-, Galerie- und Update-Tests.
#159 war nur in den früheren Skin-Branch gemergt; diese Übernahme schließt die Lücke auf dem aktuellen 0.64.0-Stand.
Der Merge startet den Release-Build; Veröffentlichung und Installation sind separat zu prüfen. Keine neue Bridge-Capability.

Website-Stand 01.12.2026: Website [#231](https://github.com/KOALAaufPILLEN/tecmon/pull/231) ist gemergt (`38a0892`):
Singapur-Bracket mit allen Stage-II-Ergebnissen der Runden 1–3. Keine Companion-Änderung, keine neue Capability.

- Nuke, Overpass, Train, Vertigo, Anubis und Cache verwenden die transformierten PHYS-Hüllenschwerpunkte
  statt der frei platzierbaren Entity-Ursprünge. Overpass A und Cache B lagen zuvor über 150 Radarpixel daneben.
- Cache: Cubby, A Stairs, CT Lane und Connector wieder enthalten. Vertigo-T-Spawn auf der unteren Etage.
- Herkunft je Anker und reproduzierbare Entwicklungswerkzeuge in [docs/map-callouts.md](docs/map-callouts.md).
  Alle sechs Radarvergleiche visuell geprüft. Keine Spielarchive oder Radarbilder im Repo.
- Die neueren Studio-/Materialkorrekturen von 0.64.0 bleiben Bestandteil dieses Standes.

## Neu in 0.64.0 · Malstudio nach dem Modell-Nachladen, Skin-Farben, sechs neue Materialien (01.12.2026)

Stand: gemergt in `main` mit PR #160 (`aaa8eca`, 01.12.2026). Der Merge startet die Release-Pipeline für v0.64.0;
ein Merge ist kein Nachweis, dass das Release-Paket schon veröffentlicht oder installiert ist. Keine neue Bridge-Capability,
keine neuen Dateien im Update (Vorschaukugeln werden im Programm gezeichnet).

- **Malstudio öffnet wieder zuverlässig, wenn das 3D-Modell fehlt:** Seit 0.62 lädt der Companion das Modell (ca. 10 MB)
  bei Bedarf nach; mit 0.63 hat es sich geändert, also lädt jede aktualisierte Installation es einmal neu. Die Figur
  wartete dabei nur 8 Sekunden auf den lokalen Dienst, das Studio meldete dann „Lokaler Dienst antwortet nicht“.
  Jetzt bis zu 200 Sekunden (der Dienst selbst bricht nach 180 Sekunden ab).
- **Kein stiller Abbruch mehr:** Lief der Download schon (High process), passierte beim Klick auf „Bemalen“ nichts.
  Figur und Studio warten jetzt auf denselben Ladevorgang; das Studio öffnet danach von selbst.
- **Sechs neue Materialien** (Nummern 8–13, nur angehängt): Holo (schillert je nach Blickwinkel), Neon (leuchtet in der
  eigenen Farbe, Kanten glühen), Gold, Satin, Lack (satte Farbe unter Klarlack) und Perlmutt. Für das ganze Modell und
  je Teil wählbar. Visier und Gesicht bleiben beim Modell-Material dunkel und lesbar. Reine Darstellung.
- **Materialien als Kacheln mit Vorschaukugel** statt Ausklappmenü, im Reiter „Modell-Effekte“ und unter „Hülle bemalen
  → Oberfläche“. Gewählte Kachel gold, Erklärung als Tooltip und darunter. „Modell-Effekte“ beginnt mit dem Material,
  dann „Fertige Looks“ (neu: Holo-Folie, Gold, Candy-Lack, Perlmutt; Neon nutzt das neue Material), dann Licht und
  Farbe; Rauheit, Metallanteil und Kantenlicht unter „Feinabstimmung“.
- **Skins sehen im Studio und auf dem Desktop gleich aus:** Die drei Lichter der 3D-Figur waren durch einen
  Initialisierungsfehler immer aus; die Figur bekam nur schwaches Umgebungslicht, Skins wirkten auf dem Desktop deutlich
  dunkler und grauer als im Malstudio. Jetzt beleuchten die Lichter die Farben (Glanz bleibt wie bisher), und die
  2D-Ansichten und die UV-Abwicklung zeigen dieselben Endfarben: Helligkeit, Kontrast, Sättigung und Leuchtstärke wirken
  dort mit. Nur Schatten und Glanz gibt es weiterhin allein im 3D-Bild.
- **Pinker Punkt rechts unten am Visier entfernt:** Ein winziges Teil des 3D-Modells unter dem Visier holte seine Farbe
  aus der Lampen-Textur. Solche Splitter übernehmen jetzt beim Laden die Farbe der Fläche darunter.
- **Grenzen:** Ältere Companions lehnen Design-Dateien oder Bemalungen mit den neuen Modell-Materialien ab (je Teil
  fallen sie auf „Original“ zurück). Glanz der neuen Materialien sieht man nur in 3D, nicht in den 2D-Malansichten.
  Das Original-Gold wirkt etwas heller als bisher, weil die Lichter jetzt ankommen.
- Geprüft: 292 Node-Tests, nativer Studio-Selbsttest unter Mono/Xvfb (jetzt auch: Lichter an, Splitter repariert,
  Helligkeit wirkt in 2D). Die 26 Galerie-Vorschaubilder sind neu, aus echten Windows-Renderbildern der CI (Schritt
  „Render skin gallery natively“) und von Hand auf Ohren, Hintergrund und Visier geprüft.

## Neu in 0.63.0 · Skin-Vorschau, erneuerte Klassiker und Ansichten (30.11.2026)

Stand: [#158](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/158) ist gemergt (`5e96541`), Release v0.63.0 am 01.12.2026 veröffentlicht. Keine neue Bridge-Capability.

- **Gleicher Skin nach dem Laden:** Beim parallelen Start kann das Modell vor den Pakettexturen fertig sein.
  Das abschließende Anwenden setzt deshalb auch die inzwischen verfügbaren Atlanten. Native Tests simulieren
  diese Reihenfolge und vergleichen Desktop-/Studio-Neuladen mit der Vorschau.
- **15 alte Skins erneuert**, einschließlich Kaiju: Die bestehenden Laufzeit-Slots nutzen die detaillierten,
  bereits geprüften Sechs-Seiten-Texturen. Originalbilder, historisches Baking, Mesh und Kennungen bleiben erhalten.
  Materialien/Effekte der Klassiker und entsprechenden Pakete kommen aus demselben Profil.
  Eigene gespeicherte Materialien/Effekte bleiben bestehen; neue Vorgaben gelten nach erneuter Auswahl.
- **26 Galeriebilder erneuert:** Native Renderbilder mit den tatsächlich gespeicherten Material- und Helligkeitswerten.
  Ein Test bindet die Bilder an Renderer, Modell und Paket-Hashes, damit sie nach Änderungen nicht unbemerkt veralten.
- **Ansichten:** 3D-Modell → 2D-Seitenansichten → UV-Abwicklung → 3D-Striche. Start in 3D, nach Skin-Auswahl
  dieselbe Kamera wie in der Galerie. 2D zeigt unbeleuchtete Malfarben; Materialglanz und Helligkeit in 3D prüfen.
  Auswahl bleibt ein Entwurf bis Speichern.
- **Tiger:** Schnurrhaar-Vorlage unabhängig von vorherigen Strichen und bereits vor der Vorschau mit derselben
  Koordinatengenauigkeit wie beim Speichern.
- Lokal geprüft: 291 Node-Tests (289 bestanden, zwei übersprungen), nativer Studio-Test einschließlich
  Materialmenü/Undo/Redo/Speichern und Desktop-Lebensdauer, alle 26 Design-Rundwege und pixelgleiche gespeicherte
  Profile, 15 Klassiker/Paket-Vergleiche, sechs Prüfbögen visuell. Update-Test separat protokolliert.

## Neu in 0.62.1 · Callouts für Nuke, Overpass, Train, Vertigo, Anubis, Cache und Ancient Night (30.11.2026)

Stand: [#156](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/156) ist gemergt (`5d4727c`), GitHub-Prüfungen unter Windows und
Ubuntu grün. Der Release-Build startet automatisch; ein Merge ist noch kein installiertes Update. Keine neue Bridge-Capability.

- **Callouts direkt aus den Kartendateien:** Für Nuke, Overpass, Train, Vertigo, Anubis und Cache hat der Companion jetzt
  Callouts, Bombenplätze und Spawns. Ausgelesen am 30.11.2026 aus der installierten CS2-Version vom 23.11.2026: die
  Ortsbereiche der Karte (`env_cs_place`, dieselben Namen wie in Demos), die Spawn-Punkte und die Radar-Werte der Overview.
  Ein Callout liegt am Mittelpunkt seines Bereichs. Ancient Night nutzt die Callouts von Ancient (gleiche Ortsbereiche).
- Damit funktionieren auf diesen Karten die Todeszonen aus „Meine Stats“, die Radarkarte zur Halbzeit (wenn das Radarbild
  lokal vorliegt) und das Callout-Quiz.
- **Untere Ebene:** Auf Nuke und Vertigo liegen einige Spots auf der unteren Ebene (eigenes Radarbild). Sie werden auf der
  Karte nicht gezeigt und zählen nicht für Todeszonen, weil Todespunkte keine Höhe haben.
- **Keine erfundenen Schwerpunkte:** Für die neuen Karten gibt es keine „wichtigsten Spots“ je Seite; die Karte zeigt nur
  die Callouts.
- **Nicht möglich:** Dust II, Mirage, Inferno, Ancient und Cobblestone behalten ihre bisherigen Callouts. Debris, Poseidon
  und Eldorado haben Ortsnamen, aber keine Radar-Werte in den Spieldateien; Eldorado, rush_001, cs_office, cs_italy und die
  Arms-Race-Karten haben keine Ortsbereiche. Bei Cache fehlen Cubby, A Stairs, CT Lane und Connector, weil ihre Bereiche
  denselben Ursprung haben und die Lage damit nicht belegt ist.
- Geprüft: neue Tests in `test/map-spots.test.mjs`, alle Node-Tests.

## Neu in 0.62.0 · Schlanke Update-Datei, 3D-Modell nur bei Bedarf (30.11.2026)

Stand: [#154](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/154) ist gemergt (`3cc9838`). GitHub-Prüfungen unter
Windows und Ubuntu grün, einschließlich des nativen Update-Tests, der die Übernahme des Modells aus einer alten EXE prüft.
Release-Build startet automatisch; Veröffentlichung, tatsächliche Update-Größe und Installation auf einem echten PC separat
prüfen. Keine neue Bridge-Capability.

- **Update-EXE von 20,7 MB auf voraussichtlich rund 7 MB:** Die alte Datei lag nur noch 260 KB unter der 20-MB-Grenze
  älterer Companions; die nächste Änderung hätte den Release-Build gebrochen.
- **3D-Modell als eigenes Paket (`figure-model/desktop-bot-model.zip`, 9,2 MB):** Das Setup legt es bei. Beim Update
  übernimmt der Updater es aus der bisherigen Companion-EXE, ohne Download. Fehlt es trotzdem, lädt der Companion es nur,
  wenn „High process“ gewählt ist, eine Bemalung aktiv ist oder das Malstudio geöffnet wird, vom festen Release-Asset
  `TecMon-Figure-Model.zip` mit fester Größe und SHA-256 (`figure-model.json`). Bis dahin zeigt die Figur das Sprite-Sheet;
  „Low process“ lädt nie etwas nach. `GET /api/figure-model` zeigt den Zustand.
- **Keine doppelten Bilder mehr:** `desktop-bot.png`, `desktop-bot-3d.png` und `splash-logo.png` stecken nur noch als
  Ressourcen in der EXE, nicht zusätzlich als Dateien im Update (4,3 MB weniger).
- Schon vorher nur bei Bedarf geladen: Video-Werkzeuge (HLAE/FFmpeg), Übersetzungsmodelle, Skin-Pakete und Branding.
- **Versionsverlauf ausgelagert:** Ältere „Neu in“-Abschnitte stehen jetzt in [CHANGELOG.md](CHANGELOG.md).
- Website [#232](https://github.com/KOALAaufPILLEN/tecmon/pull/232) (gemergt, `b194137`) entfernt die alte Companion-Kopie
  aus dem Website-Repo.
- Geprüft hier: 286 Node-Tests, C#-5-Build mit Mono, Laden/Ablehnen/Übernahme des Modells mit einem Mono-Probelauf,
  auch die Übernahme aus der echten 0.61.0-EXE. Windows-Update-Test (`test-companion-update.ps1`) in der CI grün.
  Release 0.62.0 ist erschienen (Update-EXE 7,2 MB, Asset `TecMon-Figure-Model.zip` 9,2 MB). Offen: Update auf einem echten PC.

## Neu in 0.61.0 · Mehr Spielraum im Malstudio und Startfix (30.11.2026)

Stand: [#153](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/153) ist gemergt (`22de3bf`).
GitHub-Prüfungen unter Windows und Ubuntu erfolgreich, einschließlich erweitertem nativem Studiotest
und Update-Test. Release-Build startet automatisch; Veröffentlichung und Installation separat prüfen.
280 Node-Tests bestanden, 2 umgebungsbedingt übersprungen; Versionsprüfung, C#5-Build, vollständiger nativer
Studiotest mit Endcode 0 und isolierter Update-Test erfolgreich. 2D-Pinsel/Bild lokal ca. 1–2 ms, UV ca. 2,8 ms;
Update weiterhin unter 20 MB. Beide GitHub-Testläufe für den gemergten Stand sind grün.

- Acht anpassbare Modell-Effektmischungen: Matt, Chrom, Neon, Keramik, Comic, Pastell, Dunkel und
  Keine Effekte. Dazu ein Zufallsmix aus den vorhandenen Reglern. Undo/Redo erhält genau denselben Mix;
  die Vorlagen ändern weder Bemalung noch Augen, Teilgestaltung oder Strichgeometrie.
- Sechs 3D-Strich-Vorlagen (Neon, Plasma, Regenbogen, Feuer, Eis, Schweben). Farbe, zweite Farbe,
  Stärke, Tempo, Form und Breite lassen sich ausdrücklich auf den letzten oder auf alle vorhandenen
  Striche anwenden. Undo/Redo und Design-Export bleiben erhalten. Vorschau pausieren/fortsetzen
  betrifft nur das Studio; der gespeicherte Entwurf wird dadurch nicht geändert.
- Pinsel für Hülle und Augen bis 48; 3D-Striche bleiben auf die gültigen Breiten 1–12 begrenzt.
- Alle 16 Muster erscheinen jetzt auch in den sechs 2D-Ansichten und der UV-Abwicklung. Atlas, Einfärbung
  und triplanare Musterfarben verwenden denselben Farbpfad wie 3D. Geometrie und Grundfarben bleiben
  gecacht; ein Pinselzug berechnet keine Muster oder Beleuchtung neu. Materialglanz und Licht in 3D prüfen.
- Lokale Oberflächen wie Matt und Chrom bestimmen jetzt auch ihre Rauheit bei der Beleuchtung.
  Nach einem Materialwechsel wird dieser Cache erneuert. Globale Material-/Rauheitsregler haben Vorrang.
- Nativer Test: alle Muster, Mustergröße und Cache-Rücksetzen; lokale Materialien, acht Effektvorlagen,
  sechs Strichvorlagen, vorhandene Striche, eingefrorene Vorschau, Undo/Redo und Speicher-Rundwege.

Die Desktopfigur wurde vom Startfenster mit `ShowDialog()` geöffnet. Das seit 0.60.0 gewünschte
Ausblenden beim Öffnen des Malstudios beendete dadurch den modalen Dialog; der Startcode entsorgte
anschließend Figur, Tray und Studio. Die Figur wird jetzt nichtmodal angezeigt. Der Startcode wartet
ausdrücklich auf `FormClosed`, sodass Verbergen und Wiederanzeigen das Programm weiterlaufen lassen.

Der native Studiotest prüft jetzt auch den echten Starthelfer zusammen mit `OpenPaintStudio()`:
Studio öffnen, erneut aufrufen, schließen und erneut öffnen; die Figur bleibt erhalten, wird im Studio
ausgeblendet und danach wieder sichtbar. Erst tatsächliches Schließen der Figur beendet ihre Lebensdauer.
Die bisherigen Tests prüften die Pause separat und hatten diesen modalen Startablauf nicht abgedeckt.
Bemalungen, Einstellungen und Speicherformat bleiben unverändert; keine neue Bridge-Capability.

## Neu in 0.60.0 · Direkt in sechs 2D-Ansichten malen (29.11.2026)

Stand: [#152](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/152) ist gemergt (`27e7487`).
GitHub-Prüfungen unter Windows und Ubuntu grün, einschließlich nativem Malstudio und isoliertem Update-Test.
Release-Build startet automatisch; Veröffentlichung und Installation sind separat zu prüfen.
Validierung: 280 Node-Tests bestanden, 2 umgebungsbedingt übersprungen; C#5-Build, nativer Malstudio-
und Desktop-Interaction-Test sowie isolierter Update-Test erfolgreich. Update bleibt unter dem 20-MB-Limit.

- **Hülle bemalen → 2D-Ansichten** startet mit Vorn. Links, Hinten, Rechts, Oben und Unten sind direkt
  auswählbar. Der Pinsel trifft die sichtbare Oberfläche und schreibt in dieselbe Textur wie die UV-Abwicklung;
  beim Wechsel zum Modell bleiben die Striche an ihrem Ort. Teilwahl, Radierer, Deckkraft, Undo/Redo und
  bestehende Bemalungen bleiben erhalten. **Flach (UV)** und die frei drehbare 3D-Ansicht bleiben verfügbar.
- Während das Malstudio geöffnet ist, pausiert die Desktopfigur einschließlich Bewegung, Rendering und
  eigener Sprechblasen. Beim Schließen kehrt sie in ihren vorherigen Sichtbarkeitszustand zurück.
  Lokaler Dienst, Aufträge und Spiel-Overlays bleiben aktiv. Nur **Speichern** übernimmt den Entwurf.
- Die 2D-Zuordnung zum Modell wird einmal berechnet; beim Malen werden nur die Textur und deren Bild
  aktualisiert. Im lokalen Windows-Test: 1,3–1,9 ms pro Pinsel-/Bildaktualisierung, UV ca. 2,8 ms.
  Das sind Messwerte dieses PCs, keine allgemeine Bildratenzusage. Materialglanz und Modell-Effekte bleiben
  in der 3D-Vorschau sichtbar; die 2D-Ansichten zeigen Oberflächenfarben ohne neue Beleuchtungsberechnung.
- Absturz unter **Modell-Effekte → Material** behoben: Das Auswahlmenü wurde während `Closed` entsorgt,
  bevor WinForms mit seinem Fenster fertig war (`ObjectDisposedException: ContextMenuStrip`). Es bleibt
  jetzt bis zum Schließen des Studios bestehen. Alle acht Materialien wiederholt über das native Menü geprüft,
  einschließlich Schließen, Wiederöffnen, Undo/Redo und Speichern.
- Originales TecMon-Logo im Studiokopf, eigenes Fenstersymbol sowie lila/goldene Kopfkante ergänzt.
  `PaintStudioSelfTest.cs` ist Teil der Windows-CI; es prüft alle Ansichten, Speicher-Rundweg und Materialmenü.
  Der Desktop-Interaction-Test prüft die Figurpause und das Wiederherstellen vorheriger Sichtbarkeit.

## Neu in 0.59.0 · 26 Skins als nachladbare Pakete (29.11.2026)

Stand: über [#151](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/151) gemergt (d24b628), GitHub-Prüfungen unter Windows und Ubuntu grün. Release-Auslieferung und Installation separat prüfen.

Fortsetzung am 29.11.2026: Alle 26 Bildquellen sind vorhanden und die Pakete vollständig neu gebacken.
`npm test`: 280 bestanden, 2 umgebungsbedingt übersprungen, keine Fehler (282 insgesamt).
Windows/.NET-C#5-Kompilierung, nativer Malstudio-Selbsttest und isolierter Update-Test erfolgreich.
Der Render-Cache wird auch bei wiederhergestellter Bemalung und ausgetauschten Pakettexturen erneuert;
der Selbsttest vergleicht gecachte Pinsel-/Reset-Bilder mit vollständigen Neuberechnungen.
Der Bemal-Bogen-Rundweg erreicht 93,93 % direkte Abdeckung, mittlere Farbabweichung 2,04/255.
Der Paketaufbau lehnt fehlende Quellen ab und ersetzt den Katalog erst nach vollständigem Aufbau atomar.
Native Galerieknöpfe (Download, Auswahl, Undo/Redo, Speichern und Entfernen) erfolgreich geprüft.
Alle 26 Skins vorn, seitlich, hinten und flach gesichtet; Einzelbefunde mit Paket-/Bild-Hashes und
Prüfbögen stehen in [`review.json`](scripts/figure-3d/skin-packs-v2/review.json).
PNG-Transparenz für alle vier nativen Modellwinkel automatisch geprüft. Die Galerie beginnt direkt
mit den Skin-Karten; „Original wiederherstellen“ bleibt rechts erreichbar.
Zwei lokale ZIP-Sammlungen sind unter `output/skin-packs-v2/TecMon-Klassiker-v2.zip` (15) und
`TecMon-Entdecker-v2.zip` (11 einschließlich Knochenkrone) vorbereitet. Release-Auslieferung und Installation separat prüfen.

- Die bisherigen 15 Themen werden anhand des neuen sechsseitigen Bemal-Bogens neu erstellt. Dazu kommen
  Tiefsee, Wüstenrelikt, Kobaltporzellan, Kupferwerk, Neonwelle, Reaktorkern, Smaragdkäfer, Gewitter, Nachtgold und Opaltraum.
  Auf weiteren Nutzerwunsch kommt **Knochenkrone** hinzu: aufgesprühte silberne Schädelmaske, Knochen-Schablonen,
  dunkle Krieger-Akzente und rote/lila Sprühfarbe auf der vorhandenen Modellhülle.
- Im vorhandenen Malstudio unter **Designs**: native Modellvorschau ansehen, **Download**, anschließend
  **Auswählen** und bei Bedarf weiter bemalen. Erst **Speichern** übernimmt den Entwurf für die Figur.
  **Entfernen** deinstalliert das jeweilige Paket. Eigene Pinselstriche, Augen, globale Effekte und andere
  Materialien bleiben erhalten; Verweise auf den entfernten Atlas werden aus der gespeicherten Gestaltung entfernt.
- Heruntergeladen werden ausschließlich feste 1024²-JPEG-Atlanten mit kataloggebundener SHA-256 und Größenprüfung.
  Die 26 neuen Kennungen werden angehängt; alte Bemalungen und die bisherigen Atlanten bleiben kompatibel.
  Neue Atlanten liegen außerhalb des Modell-/Updatepakets. Kleine native Vorschauen sind mit der Anwendung verfügbar.
- Die unveränderten Imagegen-Bögen und vollständigen Prompts stehen in `scripts/figure-3d/skin-packs-v2/`.
  Große PNG-Quellen liegen dort verlustfrei als kleine Archivteile; `restore_skin_sources.py` stellt die Originale
  mit SHA-256-Prüfung wieder her. Der Paketbau führt diesen Schritt automatisch aus und erhält vorhandene Originale.
  `build_skin_packs.py` überträgt sie per Tiefenpuffer auf die echten Modellteile. Eine Hintergrundmaske an der
  Silhouette verhindert dunkle Hintergrundreste an Ohrkanten; fehlende Randfarben stammen nur aus demselben Teil.
  Schwarze Gestaltung im Inneren bleibt erhalten. Visier, echte Leuchtflächen und Modellgitter bleiben geschützt.
- Erzeugen: `python scripts/figure-3d/build_skin_packs.py --cache-model`, anschließend
  `TecMon Companion.exe --figure-pack-preview <Prüfordner> <assets/figure-skins-v2>` und
  `python scripts/figure-3d/finalize_skin_packs.py`. Die Galerie-Vorschauen entstehen ausschließlich aus dem
  nativen Renderer, nicht aus den KI-Bögen. Front, Seite, Rückseite, flache Ansicht, Ohren und Transparenz prüfen.
  Prüfstand in `scripts/figure-3d/skin-packs-v2/review.json`; automatische Ergebnisse ersetzen keine Sichtprüfung.
- Downloadquelle nach Veröffentlichung: feste Dateien unter `assets/figure-skins-v2/` im Companion-Repository.
  Die Dateien stehen seit Merge #151 auf main; die Anwendung benötigt Companion 0.59.0.
  Die vorbereiteten ZIP-Sammlungen sind zum Weitergeben/Sichern; ein ZIP-Import ins Malstudio wird nicht behauptet.

## Neu in 0.58.1 · Designs passen auf das 3D-Modell (29.11.2026)

Stand: über [#149](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/149) gemergt (`d1dc645`), CI unter Windows und Ubuntu grün. Release-Auslieferung und Installation sind separat zu prüfen.

- **Ursache:** Die 15 Design-Atlanten aus 0.58.0 wurden 1:1 aus den Bildgenerator-Vorlagen gepackt. Ein 2D-Bildgenerator
  kennt die 3D-Nachbarschaft der UV-Inseln nicht: Inseln sind um einige Pixel verrutscht (bis etwa 90 px), kleine
  Teile fehlen (3–6 % der Fläche schwarz), zwischen den Inseln liegt Schwarz, und Muster enden an jeder Naht.
  Auf dem Modell gab das schwarze Ränder, falsche Farben auf falschen Teilen und abreißende Muster.
- **Lösung:** `scripts/figure-3d/fit_designs.py` backt jeden Atlas auf die echte UV-Abwicklung: Jeder Texel kennt
  3D-Position, Normale und Teil (gleiche Regeln wie `Classify()`). Aus dem KI-Bild kommen nur die Farben je Teil,
  das Muster läuft triplanar in 3D über die Nähte, Fugen und Kanten stammen aus der Originaltextur. Ränder werden
  12 px aufgefüllt. Die PNG-Vorlagen und `prompts.json` bleiben unverändert als Farbquelle und Herkunftsnachweis.
- **Vorlage zum Selbstgestalten:** `python scripts/figure-3d/uv_template.py <Ordner>` erzeugt aus dem Modellgitter
  eine Malvorlage (1024², Original mit Umrissen), eine beschriftete Übersicht (2048², Teil-ID und Name auf jedem
  Stück), eine Kennfarben-Karte und eine Legende mit Lage am Körper. Die Nummern sind die Teil-IDs des Malstudios.
- **Bemal-Bogen:** `python scripts/figure-3d/paint_sheet.py export <Ordner>` zeigt die Figur in sechs Ansichten
  (vorn, links, hinten, rechts, oben, unten) ohne Licht, jedes Teil am Stück und beschriftet. `paint_sheet.py import
  <bild> <atlas>` überträgt einen bemalten Bogen exakt auf die Textur (je Texel die Ansicht mit dem geradesten Blick,
  Verdecktes per Tiefenpuffer ausgeschlossen). Rundweg mit der Originaltextur: 94 % direkt gesehen, mittlere
  Abweichung 2/255. Eigene Bögen im Companion laden geht noch nicht.
- **Gesicht und Rahmen getrennt:** Gesperrt ist nur noch der Visier-Umriss aus dem Grundgesicht (`LearnVisor()`).
  Bisher sperrte das ganze Gesichts-Rechteck der Textur auch Teile von Stirnrahmen und Kinnschutz; die Grenze lief
  dort als gerade Linie quer durch den Rahmen.
- **Glanz ist kein Licht:** Goldgelbe Stellen im Leuchtbild (etwa vorn auf der Finne) sind eingebackene Reflexionen
  und zählen jetzt zur Fläche darunter, nicht mehr zu „16 Gesichtslicht“. Bekommt eine Fläche ein Design, Muster,
  Farbe oder Bemalung, verschwindet dieser alte Glanz; ohne Gestaltung sieht die Figur aus wie bisher.
- **Ring, Kamm und Ohren am Stück:** Der goldene Ring hinten um das Gehäuselicht ist jetzt durchgehend
  „19 Zierleisten hinten“ (vorher mittendrin „4 Kamm“ und ein dunkler Fleck als Rückenschale). Der Kamm zählt vorn
  bis zu seiner Unterkante als Kamm (vorher unten Stirnrahmen), und Ansatz sowie dunkle Innenfläche beider Ohren gehören zum Ohr.
  Eingeteilt wird dort nach Lage im Modell, damit abgenutztes oder dunkles Gold im richtigen Teil bleibt.
- **Kaiju:** Die Zähne sitzen jetzt rund um die Maulöffnung (Stirnrahmen und Kinnschutz), Spitzen zeigen in die Öffnung.
- Muster leicht weichgezeichnet und Leerfläche einfarbig, damit das Update unter 20 MB bleibt (Atlanten zusammen
  5,76 MB statt 5,63 MB). Geprüft im Renderer unter Linux (Mono/xvfb, vorn/Seite/hinten/UV); echtes Windows offen.

## Neu in 0.58.0 · Imagegen-UV-Designs und aufklappbare Teilgruppen (28.11.2026)

Stand: [#147](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/147) ist gemergt (`1ca9752`),
GitHub-Prüfungen unter Windows und Ubuntu einschließlich nativem Update-Test erfolgreich.
Release-Build, Update-Auslieferung und installierte Version sind separat zu prüfen.
Unter echtem Windows kompiliert; native Modell-/Malstudio- und Overlay-Selbsttests erfolgreich. `npm test`: 276 bestanden,
2 umgebungsbedingt übersprungen, keine Fehler. Release-Build und Installation sind separat zu prüfen.
Der isolierte native Update-Test erhält Nutzerdaten und bestehende Einstellungen; kompakte JPEG-Laufzeitkopien
der unveränderten PNG-Quellen halten das Update innerhalb des 20-MB-Limits älterer Companions.

- **Overlay-Taste frei wählen (29.11.):** unter Overlays → Fadenkreuz → Bildschirm, Position & Taste eine
  einzelne Taste oder Taste mit Strg/Alt/Umschalt/Windows auswählen. Strg+Alt bleibt ebenfalls möglich;
  vorhandene F9/F10/F11-Profile behalten diese Kombination. Windows-Tastenkonflikte werden angezeigt.
  Ein Druck pausiert, der nächste gibt die Anzeige frei; Abfragen des lokalen Dienstes setzen die Pause nicht zurück.
- **Optionale CS2-Sniper-Automatik:** zeigt das eingeschaltete Overlay nur bei eigener aktiver AWP, SSG 08,
  SCAR-20 oder G3SG1. Nur authentifizierte offizielle GSI, Abgleich mit der eigenen SteamID; kein Zuschauer,
  keine Gegnerdaten, keine Zoom-Erkennung. Waffenwechsel, Tod, Menü und ausbleibende Daten blenden aus.
  Auch ohne Rundentipps bleibt die eigene GSI-Konfiguration dafür erhalten. Automatik ist standardmäßig aus;
  sie umgeht weder die Overlay-Zustimmung noch eine Hotkey-Pause. Im Automatikmodus nur über CS2 im Vordergrund.
- **Vollbild-Grenze:** Figur, Sprechblasen und Fadenkreuz bleiben separate Windows-Fenster. Randloses Vollbild
  ist der unterstützte Weg; echtes exklusives Vollbild kann diese Fenster verdecken. Keine Hooks oder Injektion,
  keine Zusicherung für Anti-Cheat-/Turnierregeln. Ein echter Spiel-/Mehrmonitor-Test bleibt zusätzlich erforderlich.

![Die 15 neuen Designs plus Original im echten 3D-Renderer](docs/figure-designs-0.58.0.png)

- **Alle 15 Designs neu mit dem internen Imagegen:** eigene vollständige 1024²-UV-Atlanten anhand der
  flachen Originalvorlage. Die Inseln für Ohren, Rahmen, Platten und Ringe werden dadurch gezielt gestaltet.
  Die fertigen Designs verwenden diese Atlanten; die bisherigen 16 Muster bleiben zusätzlich zum freien Malen.
- **Kaiju bleibt ein Monster:** ausdrücklich gewählte erste Variante mit Zähnen, grünen Schuppen, Originalaugen
  und Metallohren. Die Gesichtsteile und Hülle sind matt, die Ohrpanzer metallisch. Keine zahnlose Ersatzvariante.
- **Erst Bereich wählen:** Gesicht, Ohren und Gehäuse sind als Buttons auswählbar; das separate Plus öffnet die
  Unterteile. Zum Beispiel Stirnrahmen/Kinnschutz, linkes/rechtes Ohr oder Rückenschale und Leuchtflächen.
  Ganze Gruppe wählen oder darin nur ein Teil bearbeiten. Der Zustand bleibt beim Wechsel des Malwegs erhalten.
- **Einzelne Materialien:** Oberflächen, Farbe, Muster und Pinsel beachten dieselben Teilgrenzen. Alte Sammelstile
  werden beim Laden auf die einzelnen Flächen verteilt, damit Rücksetzen oder Ändern eines Ohres die anderen
  Bereiche nicht mitändert. Die Augen behalten ihren eigenen Editor und ihre Ausdrücke.
- **Modell-Effekte für die ganze Figur:** eigener Reiter mit Helligkeit, Kontrast, Sättigung, Leuchtstärke und
  Materialauswahl: Original, Metall, Matt, Glanz, Chrom, Comic, Kunststoff und Keramik. Unter „Mehr Material
  und Licht“ zusätzlich Rauheit, Metallanteil und violettes Kantenlicht. „Original“ erhält die Materialien der
  einzelnen Teile. Effekte gehören zum Design, bleiben nach Neustart erhalten und unterstützen Rückgängig/
  Wiederholen. Zurücksetzen entfernt nur die globalen Effekte. Kein neuer Animationsprozess.
- **Flach und 3D:** die flache Ansicht zeigt das gewählte Design und dieselben Masken wie der 3D-Pinsel.
  Front, Seite, Rückseite und UV-Ansicht aller Designs im nativen Selbsttest geprüft; auch Gruppenisolation,
  ältere Ohrmaterialien, Design-Dateien und Speicher-Roundtrip geprüft.
- **Lokal und nachbearbeitbar:** Quellen und vollständige Prompts in `scripts/figure-3d/designs/`; Dateien und
  Kennungen sind fest vorgegeben. `figure-paint.json` bleibt Version 1, optionales Teilfeld `uv` ergänzt den
  Atlas. Alte Bemalungen laden weiter; neue Teil-IDs benötigen Companion 0.58. Kein Nachladen aus dem Netz.
  PNGs werden nach Bedarf decodiert, nicht pro Frame. Das Modellgitter bleibt unverändert.

Nach Änderungen an den UV-Bildern: `python scripts/figure-3d/pack_designs.py` (Pillow). Der Befehl prüft Größe,
Hashes und Modellgitter; ein kompletter Modell-Neubau mit `model.py` nimmt die Atlanten ebenfalls mit auf.
Ein Design wählen ist weiterhin nur ein Entwurf. Erst **Speichern** übernimmt es für die Companion-Figur.

## Neu in 0.57.0 · Malstudio: Teile, Muster, fertige Designs und Design-Dateien (28.11.2026)

Stand: [#144](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/144) ist gemergt (`47cbe9d`), Companion-Checks unter Windows und Ubuntu erfolgreich. Release-Build, Update-Auslieferung und Installation sind separat zu prüfen.
Nur unter Linux/Mono gebaut und mit dem Selbsttest (`--figure-paint-selftest`) geprüft, **nicht auf echtem Windows**.

- **Jedes Teil einzeln:** Die Hülle ist in Teile zerlegt: Gold, Platten (die schwarzen), Ohren, Kamm, Seitenringe,
  Leuchten, Fugen und Visierglas. Der Pinsel färbt mit gewähltem Teil nur dort, mit sauberer Kante; vorher blieben
  manche Flächen unbemalbar, weil nur „metallische“ Stellen zählten. Unter dem Mauszeiger steht, welches Teil dort liegt.
- **Gestaltung je Teil:** einfärben (Kanten und Glanz bleiben), Oberfläche (Original, Metall, Matt, Glanz, Chrom, Comic),
  16 Muster mit Größe und Leuchtstärke (Carbon, Waben, Cyber, Kaiju, Lava, Drache, Schatten, Anime, Sakura, Manga,
  Tarnung, Galaxie, Holo, Eis, Tiger, Gebürstet). Die Muster sind eigene, mit einem Bildgenerator erzeugte nahtlose
  Texturen im Modellpaket der Figur; kein Nachladen.
- **Pinsel:** Deckkraft, Pipette (I), Teil-Auswahl auch im flachen Malweg.
- **3D-Striche:** 11 Effekte (neu Pulsieren, Lauflicht, Feuer, Flackern, Verlauf, Schweben), dazu Stärke, Tempo,
  Form (gleich, spitz, Tropfen) und eine zweite Farbe. Strg+Klick überträgt die Einstellungen auf einen vorhandenen Strich.
- **Eigene Augen sitzen richtig:** Das Raster liegt jetzt auf dem Bereich der Original-Augen statt auf dem ganzen Visier
  und hat dessen Seitenverhältnis; vorher wirkten gemalte Augen verschoben. Neue Vorlagen: Anime, Cyber, Schlitz, Böse,
  Kristall, Flamme, Schatten.
- **Reiter „Designs“:** 15 fertige Designs mit passenden Augen (Cyberpunk, Kaiju, Schattenjäger, Anime, Sakura, Manga,
  Vulkan, Drache, Frost, Galaxie, Holo, Tiger mit Schnurrhaaren, Carbon Racer, Tarnung, Waben-Mech) plus „Original“.
  Ein Klick übernimmt sie als Entwurf; erst „Speichern“ gilt für die Figur.
- **Teilen:** „Als Datei speichern …“ schreibt eine `.tecmon-design`-Datei (JSON, höchstens 2 MB, nur Zahlen, Base64
  und feste Muster-Kennungen), „Design-Datei laden …“ prüft sie und zeigt sie als Entwurf. So lassen sich Designs
  weitergeben oder später auf tecmon.online anbieten.
- `figure-paint.json` bleibt Version 1 und wird nur ergänzt (`pp`, `parts`, Strichfelder `fs`, `sp`, `tp`, `c2`);
  ältere Bemalungen laden unverändert.
- Die fertigen Designs liegen zusätzlich als Dateien mit Vorschaubild im Website-Repo unter `public/companion/designs/`
  (noch nicht auf einer Seite verlinkt, werden noch überarbeitet).

## Neu in 0.56.0 · Malstudio neu, eigene Augen, 3D-Striche und Augen zur Maus (28.11.2026)

Stand: [#142](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/142) ist gemergt (`7e895f8`).
Die Funktionen sind nur unter Linux/Mono gebaut und mit dem Modell-Selbsttest geprüft, **nicht auf echtem Windows**.

Das **Malstudio** (TecMon → TecMon gestalten, Schnellmenü „Bemalen“) ist neu aufgebaut:

- **Zwei Reiter:** „Hülle bemalen“ und „Augen entwerfen“.
- **Drei Malwege für die Hülle:** „Auf dem Modell“ (3D, Drehen und Neigen per Regler oder rechter Maustaste),
  „Flach (Vorlage)“ (die ausgebreitete Hülle, hell = bemalbar) und **„3D-Striche“**: freie Linien, die als
  Röhren im Raum an TecMon hängen, etwa Schnurrhaare oder Antennen. Sie drehen sich mit der Figur und werden
  korrekt verdeckt. Radierer entfernt einen ganzen Strich.
  Striche haften an der Figur und können einen **Effekt** bekommen: Leuchten, Wackeln (schwingt wie Schnurrhaare),
  Regenbogen oder Funkeln. Der Effekt gilt für neue Striche, Strg+Klick ändert einen vorhandenen. Effekte laufen nur
  in der vollen 3D-Darstellung mit Animation, im Sparmodus und beim Spielen stehen sie still.
- **Eigene Augen:** 48×32-LED-Raster mit Spiegeln, Vorlagen (Rund, Herz, Stern, Pixel, Katze) und Live-Vorschau.
  Sie ersetzen das Grundgesicht, Seitenblicke, Fokus und Blinzeln (staucht die Augen). Gefühle wie Lachen,
  Reden oder Schlafen behalten ihr LED-Gesicht. „Original“ holt die normalen Augen zurück.
- **Farbwahl:** Farbfeld mit Farbtonleiste, Hex-Eingabe, TecMon-Palette und „Zuletzt benutzt“.
- Schärfere Vorschau (dreifache Auflösung), Pinselkreis, weiche Pinselkanten, „Ganz einfärben“,
  Rückgängig und Wiederholen je Strich (30 Schritte), Strg+Z/Strg+Y/Strg+S, E für Radierer, Mausrad für die Pinselgröße,
  mitwachsendes Fenster.
- **Behobene Fehler:** Neben der Pinselgröße stand „Drehen“. Rückgängig speicherte auch Klicks ohne Wirkung.
  Die Vorschau war nur 200×130 Pixel groß. Maximieren zerlegte das Layout. Nach einem Neustart der Figur
  konnte das Studio ungefragt aufgehen.

Alles bleibt lokal in `figure-paint.json`: Bemalung 256×256 RGBA wie bisher, optional `face` (48×32 RGBA) und
`strokes` (höchstens 64 Striche, 256 Punkte je Strich, 4.096 Punkte insgesamt, nur Zahlen im Bereich ±3, optional `fx` 0–4).
Ältere Companions lesen die Bemalung weiter und ignorieren die neuen Felder.

**Augen folgen der Maus:** Zusätzlich zur Kopfdrehung rutschen Augen und Mund im Visier zum Mauszeiger; der
goldene Rahmen bleibt stehen. Der Mausblick ist jetzt standardmäßig an. Bestehende Einstellungen bekommen
das einmal (`lookDefaults`), danach gilt, was man selbst schaltet. Es gelten weiter dieselben Grenzen:
Spiel, Flug, Sprechen, Schlaf und Aufnahme haben Vorrang, und es gibt keinen Maus-Hook.

**Energie-Snack:** Neue Interaktion „Snack“ (Schnellmenü, Figurmenü, Companion-Seite). Sie lädt 25 Energie auf,
auch wenn TecMon müde ist. Ab 90 Energie meldet TecMon „satt“. Sprüche gibt es für alle vier Persönlichkeiten.

Vergleich mit NekoGPT (Steam-Seite): Übernommen wurden nur Ideen wie Futter-System, Anpassen des Modells und
Linien am Modell, keine Inhalte oder Assets. KI-Chat, Stimme und Bildschirm-Sehen sind bewusst nicht eingebaut,
weil sie Cloud-Dienste oder ein Mitlesen des Bildschirms bräuchten. Dafür ist eine eigene Nutzerentscheidung nötig.

Keine neue Bridge-Capability; `/api/figure-paint` nimmt jetzt bis zu 700 KB an.

## Neu in 0.55.0 · Malstudio, Mausblick und Arbeitsstatus (28.11.2026)

Stand: [#140](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/140) ist gemergt (`3939084`), Companion-Checks erfolgreich. Begleitende Website [#219](https://github.com/KOALAaufPILLEN/tecmon/pull/219) ebenfalls gemergt (`853e0554`). Release-Build und Installation sind separat zu prüfen.

Unter **TecMon → TecMon gestalten** öffnet „TecMon bemalen“ ein eigenes Windows-Malstudio:
Modell drehen, auf die sichtbare Metallhülle malen, Farbe/Pinselgröße wählen, radieren,
bis zu 20 Schritte rückgängig machen und zurücksetzen. Erst **Speichern** übernimmt
den Entwurf. Die lokale UV-Bemalung in `figure-paint.json` bleibt nach Neustarts und
Updates erhalten; Visier und Gesicht bleiben frei. Auch die sparsame Darstellung
zeigt sie mit begrenzt zwischengespeicherten Modellansichten. Keine Cloud-Übertragung.
Das Schnellmenü bietet unter TecMon zusätzlich „Bemalen“.

**Mausblick** ist separat schaltbar und standardmäßig aus: sanft begrenzte Drehung
und Neigung am Desktop. Spiel, Flugrichtung, Sprechen, Schlaf und Aufnahme haben
Vorrang; „Bewegt sich“ aus stoppt auch den Mausblick. Kein Maus-Hook, keine Eingaben
an Spiele und keine Bildschirmaufnahme dafür.

Eine feste untere **Statusleiste** bleibt auf allen Menüseiten sichtbar: offene Stats,
Steam-Abfrage, Browser-Auswertung, Demo-Download, Auto-Highlights, Video-Aufnahme,
Video-/Clip-Branding und Werkzeugwartung. Messbarer Parserfortschritt erscheint als
Prozentbalken, andere Schritte als unbestimmter Balken. Fehler und ausbleibende
Browser-Rückmeldungen bleiben sichtbar. „Match gefunden“ startet selbst keine Analyse;
die autorisierte Auswertung läuft weiterhin im offenen TecMon-Browser.

**Neue Bridge-Capability:** `stats-progress-v1`, mit installiertem CS2-Paket:
`POST /bridge/matches/progress` nimmt nur Laufkennung, feste Phase, Zähler und optional
Prozent an (1 KB Limit, Origin + Bridge-Token). Keine Demo, Pfade oder Zugangsdaten.
Nach 30 Sekunden ohne Heartbeat wird ein laufender Browser-Auftrag als pausiert
markiert; flüchtige Statusmeldungen verfallen nach 30 Minuten. „Speichern“ bedeutet
lokal speichern/Upload vormerken, keine behauptete Serverbestätigung. Ältere Webseiten
und Companions funktionieren ohne diese optionale Capability weiter.

Prüfung: Companion-Tests, nativer C#-Build und isolierter Modelltest für Bemalung,
Drehung, Gesicht, Reset und begrenzten Mausblick; Footer und Schalter im Browser.
Echte Steam-Auswertung, fertiges Highlight-Video und installierter Release noch
nicht Ende zu Ende geprüft. Zugehörige Website-Änderung ist separat erforderlich.

## Neu in 0.54.1 · Spielinternes CS2-Fadenkreuz an der richtigen Stelle (28.11.2026)

Stand: [#139](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/139) ist gemergt
(`1d98fa9`); alle Windows-/Linux-Checks grün. Release-Build für 0.54.1 läuft
separat; lokale Installation noch nicht bestätigt.

**Herstellerprüfung:** Das native Einstellungsfenster bleibt beim Prüfen/Installieren
externer Werkzeuge offen. `updates.toolsBusy` unterscheidet die Wartung von einer
Aufnahme; die gemeinsame Auftragssperre bleibt aktiv. Tray und Status nennen die
Werkzeugprüfung korrekt. Nativer Windows-Test bestätigt offenes Popup während
und nach der Prüfung sowie Ausblenden beim folgenden Aufnahmebeginn.

Aufklappbare Bereiche haben geometrisch zentrierte Plus-/Minus-Punkte im TecMon-Stil,
Hover und Tastaturfokus. „Für Fortgeschrittene“ erscheint nur, wenn im
gewählten Spiel tatsächlich eine sichtbare Karte darunter vorhanden ist.

Unter **Spiele → Counter-Strike 2 → CS2-Fadenkreuz** stehen Vorschau und die
Regler für Länge, Abstand, Dicke, Farbe, Punkt, T-Form und Umriss direkt oben.
Feinabstimmung und CFG-/Code-Import sind darunter eingeklappt. CFG-Datei laden
oder Befehle einfügen; nur unterstützte klassische Fadenkreuzwerte übernehmen,
andere Befehle ignorieren und nicht ausführbare Werte melden. Maximal 64 KB,
Rundungen auf Editor-Schrittweiten sichtbar. Neue CS2-Codeformate weiter nicht unterstützt.

CS2-Entwurf und gespeichertes CS2-Profil sind vom Windows-Overlay getrennt;
beim ersten Laden bisherige klassische Werte als Ausgangspunkt verwenden.
CFG herunterladen, Befehle kopieren oder bewusst als `tecmon_crosshair.cfg`
in den gefundenen CS2-Ordner schreiben; im Spiel selbst mit `exec tecmon_crosshair`
laden. Keine fremde CFG überschreiben und keine Spiel-Eingaben. Unter Overlays
führt bei CS2 ein direkter Link zum CS2-Bereich. Keine neue Bridge-Capability.

Validierung: 261 Node-Tests erfolgreich, zwei bestehende Symlink-Tests übersprungen;
Versionen konsistent. Im Browser echten CFG-Dateiimport und CS2-Regler geprüft;
API-Test schreibt die eigene CFG und bestätigt die Trennung zum Overlay-Profil.
Ein echter CS2-Durchlauf und vollständiger Installer-Test stehen noch aus.

![CS2-Regler zuerst](docs/screenshots/cs2-crosshair-config-0.54.1.png)

## Neu in 0.54.0 · Fadenkreuz-Studio und eigenes Menü-Popup (28. November 2026)

Stand: [#138](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/138) ist gemergt
(`a91a568`); alle Windows-/Linux-Checks erfolgreich. Automatischer Release-Build
für 0.54.0 separat; lokale Installation noch nicht bestätigt. Keine neue
Bridge-Capability, bestehende Capability-Tabelle unverändert.

- **Spiele zuerst:** Spiel wählen, dann höchstens fünf sichtbare Vorlagen. 22 statische
  Vorlagen für CS2, Valorant, Apex, Fortnite, Deadlock, Gears of War und Wardogs.
  Die übrigen sechs Plattform-Spiele bleiben mit einem Hinweis ohne Vorlage auswählbar.
  Spielauswahl filtert nur die Liste; Vorlage bewusst übernehmen und speichern.
- **Fadenkreuz-Studio:** „Selbst anpassen“ mit allen bisherigen Optionen und „Eigenes Design“
  für PNG-Import oder selbst gezeichnete Pixel. Stift, Radierer, Pipette, Farbe,
  Pixel-Deckkraft, Spiegelung in beiden Achsen, Rückgängig/Wiederholen, mittiges
  Anpassen des Rasters und PNG-Export. Vorschau, Gesamtdurchsichtigkeit, Größe,
  Drehung und Bildschirmversatz; eigene Bilder sind ausschließlich für das Overlay.
- **Lokal gespeichert:** PNGs bis 2 MB/512 × 512 werden im Browser auf höchstens
  64 × 64 Pixel vorbereitet. Der Companion speichert nur geprüfte RGBA-Pixel im
  Profil; native Anzeige ohne PNG-Decoder oder Dateipfade. Transparenz bleibt erhalten.
  Klassische Form und eigenes Design bleiben beim Umschalten verfügbar.
- **Menü als Popup:** eigenes verschiebbares Fenster ohne Sprechblasen-Spitze,
  unabhängig von der Figur. Maus und Tray bleiben; unter „Einstellungen → Menü &
  Sprechblasen“ lässt sich eine einzelne Taste oder Zusatztaste + Taste auswählen.
  Windows registriert nur diese Kombination, ohne Tastatur-Hook. Belegte oder
  reservierte Kombinationen werden sichtbar gemeldet. Erneut drücken, Esc oder × schließt.
- **TecMons eigene Sprechblase** bleibt neben der Figur. Wählbar: nur Figur,
  nur CS2-Bildschirm oder Figur plus Kopie auf dem anderen CS2-Bildschirm.
  Keine Kopie auf demselben Monitor. Sprüche/Tipps behalten ihre bisherige Dauer;
  der übersetzte Spielerchat behält seine eigenen Einstellungen.

Prüfung: 255 Node-Tests erfolgreich, zwei bestehende Symlink-Tests übersprungen;
Windows-C#-5-Build und eigene native Tests für Pixel/Alpha, Hotkey-Konflikte,
Popup, Sprechblasen und Fokuswechsel. Im Browser PNG importiert, gezeichnet,
gespeichert und exportiert; Export-RGBA identisch zum Import. Kein laufendes CS2
oder echter Zwei-Monitor-Spieldurchlauf getestet. Keine neue Bridge-Capability.
[Details und Bedienung](docs/companion-studio-0.54.md).

## Neu in 0.53.1 · Chat als ganze Nachricht übersetzen (27. November 2026)

Stand: [#137](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/137) ist gemergt
(`cb54cd5`); Windows- und Linux-Checks erfolgreich. Release-Veröffentlichung läuft
separat; lokale Installation noch nicht bestätigt. Keine neue Bridge-Capability,
die Capability-Tabelle bleibt unverändert.

- Gedehnte Wörter wie `heeeelp`, `pleeease`, `merhabaaaa` oder `даааавай` werden
  vor Spracherkennung und Übersetzung vorsichtig aufbereitet. Echte Doppelbuchstaben,
  mehrdeutige Wörter, Handles und Links bleiben dabei erhalten. Der Originalchat bleibt sichtbar.
- Das Modell erhält die **gesamte Chatnachricht** einschließlich ihrer Sätze in einem Aufruf.
  Bekannte englische Gaming-Wendungen werden davor im Satz verständlicher formuliert:
  `Don't push alone, wait for the team.` ergibt im echten Test
  „Nicht allein angreifen, auf das Team warten.“; `I was flashed` wird als Blendung verstanden.
  Dieselbe Vorbereitung gilt für eigene übersetzte Antworten.
- Bloß korrigierte Schreibweise gilt nicht als erfolgreiche Übersetzung. Smileys bleiben erhalten.
  Alles läuft weiter lokal mit denselben geprüften Modellen, ohne zusätzliche Downloads oder Cloud-Dienst.

247 Tests bestanden (darunter 22 Übersetzer-Tests), zwei bestehende Symlink-Tests
übersprungen; Versionsprüfung erfolgreich. Echte lokale Modelltests mit synthetischen Nachrichten;
Beispiele und verbleibende Qualitätsgrenzen stehen im
[Prüfbericht](docs/chat-translation-check-2026-11-27.md). Die Wendungen sind eine begrenzte
Hilfe für das vorhandene Modell, kein universelles Sprachverständnis.

## Neu in 0.53.0 · Ein Menü überall (27. November 2026)

Alle Menüs folgen jetzt einem Aufbau ([Konzept mit Vorher/Nachher](docs/companion-menu-konzept-0.53.html)):

- **Sechs Bereiche, feste Reihenfolge:** Start, Spiele, Videos, Overlays, TecMon, Einstellungen.
  Das gilt im Rechtsklick-Menü, am Tray-Symbol, im Linksklick-Fenster (klein und groß) und neu
  auch auf der Companion-Seite im Browser.
- **Neues Schnellmenü:** Rechtsklick auf Figur oder Tray zeigt je Bereich eine Zeile mit einer
  Direktaktion (CS2-Rundentipps, Clip-Puffer, Witz/Trick/Anstupsen, Bewegung). Ein Klick auf den
  Bereichsnamen öffnet ihn im Fenster. Die lange Windows-Liste „Alle Optionen“ entfällt.
- **Einfach/Erweitert sortiert nicht mehr um:** Zusätzliche Karten stehen unter „Für Fortgeschrittene“
  am Ende des Bereichs. Clip-Puffer, Fadenkreuz und Quiz sind jetzt auch in „Einfach“ sichtbar.
- **Feste Kartennamen** mit Zustand rechts („an“, „aus“, „Level 4“) statt wechselnder Überschriften.
- **Eckige Schalter** im TecMon-Stil statt runder Pillen, Status als Raute.
- **Fix Sprechblase:** Witze und Tipps werden nicht mehr vom Menü verdeckt. Findet die Blase keinen
  freien Platz, liegt sie über dem Menü (ohne Fokuswechsel) und verschwindet per Klick.
- Behoben nebenbei: „Highlights“ im Schnellmenü führte zu den Spiel-Paketen; das alte Menü zeigte
  Dota 2 als „geplant“.

Prüfung: 245 Node-Tests, C#-5-Build mit `mcs`, nativer Bewegungs-Selbsttest (inkl. Schnellmenü-Höhe)
unter Linux/Xvfb, Schnellmenü als Bild gerendert, Companion-Seite und Fenster im Browser geprüft.
Auf einem Windows-PC mit installiertem Update noch nicht geprüft. Keine neue Bridge-Capability.

## Gemergt in 0.52.0 · Das echte Companion-Cockpit

Der bisherige Entwurf ist jetzt im Linksklick-Fenster umgesetzt: TecMon;
Spiele & Tipps; Aufnahmen; Demos & Stats; Overlays & Chat; Clips & Galerie; System.
Spieleinstellungen und Paketverwaltung nach CS2, Dota 2, Wardogs; weitere Pakete
bleiben erreichbar. Dunkle/lila Auswahl mit Goldkontur aus dem Figurenmenü.
Vorhandene Karten, Eingaben und Bestätigungen bleiben unverändert verbunden;
Unterpunkte starten geschlossen, direkte Sprünge öffnen den passenden Bereich.
↔ im Fensterkopf wechselt zwischen kompakter Ansicht und großem Cockpit, begrenzt
auf den Monitor. [#134](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/134)
ist gemergt (`1f5fbd0`); Windows-/Linux-Checks und 241 Node-Tests erfolgreich.
Der automatische Release läuft separat; fertige Veröffentlichung und lokale
Installation sind hier noch nicht bestätigt.

**Bewegungskorrektur 0.51.1:** [#133](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/133)
ist gemergt (`941913c`), Windows-/Linux-Checks erfolgreich; Release und lokale
Installation separat prüfen.

## Gemergt in 0.51.1 · Ruhiger Flug und zuverlässiges Loslassen

- Blickrichtung folgt der tatsächlichen Flugrichtung, auch bei langsamem Flug;
  keine wechselnde Richtung durch gerundete 0-/1-Pixel-Schritte.
- Ruhigere Schwebeanimation, keine Neigung aus Pixelsprüngen oder beim Andocken.
  Drehung nähert sich ohne Federüberschwingen dem Ziel.
- Mausfang endet auch bei verlorenem Capture oder außerhalb losgelassener Taste.
  Nach dem Verschieben 1,25 Sekunden freie Andockphase trotz Maus über der Figur.
- Änderungen und native Regressionstests in #133 gemergt; lokale Installation nicht nachgewiesen.

**Merge-Stand, 26. November 2026:** Companion 0.51.0 ist mit
[#132](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/132) gemergt
(`4916a5d`), Windows- und Linux-Checks erfolgreich. Der Release-Workflow läuft
separat; ein fertiges Update oder die Installation auf dem Nutzer-PC ist damit
noch nicht nachgewiesen. Prognose-Webseite
[#211](https://github.com/KOALAaufPILLEN/tecmon/pull/211) ist gemergt und produktiv.

## Neu in 0.51.0 · Metallfigur, Bewegungsmodi und sichtbare Sprechblasen

- Stillstand, Chillig und Hyperaktiv ersetzen „Umherfliegen“. Randflug hält die
  Spielmitte frei, automatische Drehungen/Schwenks/Nicken nur in ruhigen Situationen.
- Metallmaterial mit klareren Reflexen im vorhandenen 3D-Renderer und in allen
  96 vorgerenderten sparsamen Ansichten; LEDs und Originalfigur bleiben erhalten.
- Beim erkannten Spielstart optional vorübergehend sparsam (20 Animationstakte/s),
  kurze Verwandlung mit Drehung/Funken und zweiteiligem Spruch im sicheren Moment.
  Gewählte Darstellung bleibt gespeichert und kehrt nach Spielende zurück.
- Sprechblasen weichen Einstellungen/Schnellmenü aus; Kategorien und Unterkarten
  starten zugeklappt. Häufige Figurenaktionen direkt im kürzeren Schnellmenü; alle
  bisherigen Funktionen weiterhin über vollständiges Menü/Fenster erreichbar.
- Interaktiver Menüentwurf mit zwei Anordnungen, sieben Bereichen und abgeglichenem
  Funktionsinventar. Der große Menüumbau ist ein Entwurf, keine installierte Oberfläche.
  „Spiele & Tipps“ ist nach CS2, Dota 2 und Wardogs sortiert, mit Paketverwaltung
  beim jeweiligen Spiel. Kompaktes Menü neben der Figur, großes Cockpit als Erweiterung.
  Ausgewählte Menüpunkte übernehmen die dunklen/lila TecMon-Menüknöpfe mit Goldkontur;
  geöffnete Unterpunkte bekommen einen passenden lila/goldenen Kopf.

Details, Grenzen und Tests: [Figur und Menü](docs/companion-motion-and-menu.md).


**Merge-Stand, 25. November 2026:** [#129](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/129)
ist gemergt (Code `2323691`, Merge `718783a`): Companion 0.50.2 mit automatischen
Hersteller-Updates für vorhandene HLAE-/FFmpeg-Werkzeuge. Die Einrichtung aus 0.50.0
und „Jetzt auswerten“ aus 0.50.1 bleiben erhalten. 236 Node-Tests bestanden, zwei
übersprungen, Windows- und Linux-CI grün. Der Installer-Release-Build läuft separat;
Veröffentlichung und Installation sind damit noch nicht bestätigt. Keine neue Bridge-Capability.
Website [#199](https://github.com/KOALAaufPILLEN/tecmon/pull/199) (aktuelle Major-Prognose)
und [#201](https://github.com/KOALAaufPILLEN/tecmon/pull/201) (sichtbarer Importstart) sind gemergt.
Arcade #31 bleibt ausdrücklich ausgeschlossen. Vollständige CS2-Aufnahme mit dem neuen Updater noch nicht geprüft.

## Neu in 0.50.2 · Automatische Updates externer Werkzeuge

Integration mit Einrichtung 0.50.0: Die Auswahl „Nur Stats und Tipps“ bleibt erhalten.
Fehlende Video-Werkzeuge werden nicht automatisch nachinstalliert. Erst nach der
gewählten Nachinstallation werden sie in Hersteller-Updates einbezogen. Während
der Nachinstallation starten weder Aufnahmen noch parallele Werkzeug-Updates.
Version 0.50.2 enthält beide Funktionen; Veröffentlichung und Installation separat prüfen.

Unter **Updates & Info → Externe Komponenten** sind Versionen, offene Updates,
Fehler und der letzte Prüflauf sichtbar. HLAE und FFmpeg werden 30 Sekunden nach
dem Start, alle sechs Stunden und vor einer Aufnahme/Kamera-Sitzung beim Hersteller
geprüft. Standardmäßig an, abschaltbar; ein Knopf prüft und aktualisiert sofort.
Fehlgeschlagene oder zurückgestellte Updates werden nach fünf Minuten erneut geprüft.
Downloads sind auf 30 Mbit/s begrenzt.

Nur stabile Original-Releases aus den beiden festgelegten Repositories, mit exaktem
Dateinamen, Größenlimit und GitHub-Asset-SHA-256. FFmpeg wird vor dem Austausch mit
Video-/Audio-Encodern getestet. Solange CS2/HLAE/FFmpeg, der Clip-Puffer oder eine
Verarbeitung laufen, wird nur geprüft. Die Installation wartet. Alte Tools bleiben
bei Fehlern erhalten; unterbrochene Ordnerwechsel werden beim nächsten inaktiven Lauf
wiederhergestellt. Der Companion beendet dafür kein Spiel.

Node.js, Aufnahme-Plugin, Rewriter, Übersetzer und dessen kompatible Sprachmodelle
bleiben an das automatische Companion-Release gebunden. Fehlende Modelle/Downloader
werden weiterhin bei Bedarf mit festen Prüfsummen geladen. Visual C++ wird durch
Windows beziehungsweise das Setup verwaltet, Steam/CS2 und das Browser-Add-on durch
ihre eigenen Updatewege. Die Übersicht nennt diese Grenzen ausdrücklich. Keine
neue Bridge-Capability.

Geprüft: 228 Node-Tests bestanden, zwei Integrationstests übersprungen. Echte
Herstellerabfrage sowie isolierter Download, SHA-256, Installation und Encoder-Test
von FFmpeg 9.1 auf F: erfolgreich. Browser-Übersicht, Schalter mit Neuladen und manuelle Hintergrundprüfung geprüft.
Keine vollständige CS2-Aufnahme mit diesem Updater geprüft. Der Release-Publisher wiederholt vorübergehende Fehler begrenzt;
der erste Veröffentlichungsversuch von 0.49.2 scheiterte nach erfolgreichem Build
beim GitHub-Release-Anlegen mit HTTP 500. Merge und Veröffentlichung getrennt prüfen.


## Neu in 0.50.1 · „Jetzt auswerten“ für offene Matches

Die Companion-Seite und das Figurmenü (Games → CS2) nannten offene Matches, boten aber keinen Weg
dorthin. Neu ist der Knopf **„Jetzt auswerten“** (`POST /api/backlog/open`, nur lokale Oberfläche):
Er öffnet wie „Ja“ auf die Frage „Stats hochladen?“ tecmon.online mit `?companion-stats=1`, wo der
Browser bis zu 10 offene Matches lädt, auswertet und nur die Zahlen hochlädt. Die Demos bleiben nur im
Arbeitsspeicher des Browsers und werden nirgends gespeichert, also auch nicht nachträglich gelöscht.
Keine neue Bridge-Capability; passt zur Website-Änderung, die Fortschritt und Ergebnis direkt in
„Noch nicht ausgewertet“ zeigt. Stand 25.11.2026: mit #127 gemergt, mit echtem Windows-Companion noch nicht geprüft.
## Neu in 0.50.0 · Einfacher für Einsteiger (Nutzerwunsch 25.11.2026, PR offen)

- **Setup mit Fragen statt Pfad-Formular.** Der Installer fragt Schritt für Schritt:
  1. Welche Spiele (CS2, Dota 2, Wardogs)?
  2. Nur mit CS2: **Videos und Stats (mit Demo-Manager)** oder **Nur Stats und Tipps (reine Auswertung)**.
     „Nur Stats und Tipps“ lädt kein HLAE und kein FFmpeg (FFmpeg nur, wenn Wardogs gewählt ist, weil das Scoreboard-Foto es braucht).
  3. Ansicht **Einfach** (empfohlen) oder **Erweitert**.
  4. Zusammenfassung, Lizenzen; Speicherorte nur nach „Speicherorte ändern …“.
  Die Antworten gehen als `games`, `videoTools` und `ui` an `install-backend.mjs`. Spiel-Pakete setzt das Setup nur bei der
  ersten Einrichtung; ältere Setups ohne diese Felder verhalten sich wie bisher (alles laden, Ansicht unverändert).
- **Einstellungen-Karte** (`#figur`, im Fenster unter „Einstellungen“): Ansicht Einfach/Erweitert, Rundgang starten,
  Video-Aufnahme nachinstallieren und die Figur-Schalter. „Einstellungen öffnen“ im Figurmenü führte vorher ins Leere.
- **Ansicht „Einfach“:** nur das Nötigste mit kurzen Erklärungen. Ausgeblendet sind Skin-Tausch, Configs, Clip-Puffer,
  Fadenkreuz-Overlay, Quiz, Tipp-Optionen und der Bereich „Erweitert“; das Schnellmenü (Rechtsklick) zeigt weniger Kacheln
  und Schalter, „Alle Optionen …“ bleibt. Umschalten in den Einstellungen oder im Schnellmenü unter „Ansicht“.
  Gespeichert als `ui` in `desktop.json`; ältere Installationen ohne Feld bleiben bei „Erweitert“.
- **Rundgang beim ersten Start:** Nach dem Setup öffnet die Figur das Fenster, TecMon erklärt in einer Sprechblase über
  dunklem Overlay Schritt für Schritt Verbindung, Aufnahme, Highlights, Rundentipps, Chat-Übersetzer, Videos und
  Einstellungen (nur vorhandene Karten). Beenden mit Esc oder „Beenden“; erneut über „Rundgang starten“ oder das Figurmenü.
  Gespeichert als `tutorial` in `desktop.json` (Stand `TUTORIAL_VERSION` = 1).
- **Video-Aufnahme nachinstallieren:** `POST /api/video-tools/install` lädt HLAE und FFmpeg wie das Setup aus dem Manifest
  (SHA256 geprüft), Status in `/api/state` unter `videoTools`. Fehlen die Tools, meldet eine Aufnahme das mit Hinweis
  auf die Einstellungen. Keine neue Bridge-Capability; die Webseite braucht keine Änderung.

Geprüft: 225 Node-Tests, C#-5-Build mit `mcs`, Setup-Seiten als Vorschau (`--setup-preview <Ordner>`) und die
Companion-Seite (Fenster und Browser) mit Playwright. Auf einem echten Windows-PC (Installation, WebView2-Fenster,
Schnellmenü) noch nicht geprüft.

## Neu in 0.49.2 · HLAE für CS2 1.42.0.1

HLAE 2.193.2 mit AfxHookSource2 0.42.2 behebt die veraltete Aufnahme-Komponente
bei CS2 1.42.0.1 (Fehler `addresses.cpp:177`). Das geprüfte Publisher-Archiv
ist mit fester SHA-256 im Manifest hinterlegt. Bestehende Installationen ziehen
die Version vor dem nächsten HLAE-Start nach. CS2 vorher selbst schließen.
Keine neue Bridge-Capability; die Webseite benötigt keine Codeänderung.

Quelle: [advancedfx v2.193.2](https://github.com/advancedfx/advancedfx/releases/tag/v2.193.2).
Geprüft: 217 Node-Tests erfolgreich, zwei Integrationstests übersprungen. Auf dem
Windows-PC wurde HLAE bei geschlossenem CS2 aktualisiert und anhand der
Publisher-Prüfsumme sowie der installierten Dateien geprüft; alte Version gesichert.
Ein vollständiger Aufnahmedurchlauf mit dieser Version ist noch nicht geprüft.

## 0.49.1 · Fadenkreuz-Optionen (gemergt mit [#123](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/123), 24. November 2026)

T-Form ist direkt in der Formauswahl verfügbar. Das T-Häkchen schaltet auch einen
zuvor gewählten Kreis auf T um; Formauswahl und Häkchen bleiben synchron. Bei einer
Punktvorlage stellt die Wahl von Kreuz/T eine sichtbare Armlänge wieder her. Nur
passende Regler sind aktiv: Länge/Abstand beim Kreuz, Radius beim Kreis, Punktgröße
mit eingeschaltetem Punkt, Umrissdicke mit Umriss. Umrissdicke 0 zeichnet auch nativ
keinen Rand mehr. Änderungen wie bisher speichern; Overlay bleibt standardmäßig aus.

Geprüft: 217 Node-Tests erfolgreich, zwei Integrationstests übersprungen; vier neue
Tests der echten Browser-Handler. Browser: Kreis → T, Speichern und Neuladen;
echter WinForms-Test: T-Arme, Null-Umriss, Fokus, Durchklicken, Filter und Hotkeys.
Gemergt und als [v0.49.1](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/tag/v0.49.1)
veröffentlicht: Release-Bau erfolgreich, Setup- und Update-EXE am 24.11.2026 vorhanden.
Bestehende Installationen müssen das Update installieren; die lokale Browser-Testseite
allein aktualisiert keinen installierten Launcher.

Das lokale Windows-Programm zu [TecMon](https://tecmon.online). Der Companion läuft auf deinem PC, macht aus deinen CS2-Demos fertige Highlight-Videos in echter Spielgrafik und begleitet dich als kleine TecMon-Figur auf dem Desktop: mit Rundentipps, Clip-Puffer, Fadenkreuz, Configs und Minispielen.

Alles Schwere passiert lokal: Demo laden, in CS2 aufnehmen, Branding, MP4. Die Webseite steuert nur und lädt das fertige Video auf Wunsch hoch.

**Download:** [tecmon.online/companion](https://tecmon.online/companion) · [neuestes GitHub-Release](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest)

**Stand dieser Übersicht:** 30. November 2026: Companion 0.61.0 aus [#153](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/153) ist gemergt (`22de3bf`), Windows-/Ubuntu-Prüfungen grün: Startfix beim Öffnen des Malstudios, acht Modell-Effektmischungen, Zufallsmix, sechs Strich-Vorlagen, größere Pinsel, Vorschau-Pause und passende Muster in 2D/UV/3D. Keine neue Bridge-Capability; Release-Auslieferung und Installation separat prüfen. Bisheriger Website-Stand vom 28. November 2026: Website [#227](https://github.com/KOALAaufPILLEN/tecmon/pull/227) ist gemergt (Merge `7e5fa5a`): TecMon-Badges an Stats-Profilen (Admin, Staff, Verified, Alpha/Beta Tester, Banned), vergeben nur vom Betreiber über die per Steam verknüpfte ID; keine Companion-Änderung, keine neue Capability. Davor: Companion 0.55.0 aus [#140](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/140) und Website [#219](https://github.com/KOALAaufPILLEN/tecmon/pull/219) sind gemergt. Neue optionale Capability `stats-progress-v1`; alle bisherigen Capabilities bleiben erhalten. Malstudio und Mausblick betreffen nur die lokale Windows-Figur. Veröffentlichung und Installation getrennt prüfen.

**Bisheriger Verlauf, 25. November 2026:** Version 0.50.1 ist mit [#127](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/127) gemergt: Knopf „Jetzt auswerten“ für offene Matches, passend zu Website [#200](https://github.com/KOALAaufPILLEN/tecmon/pull/200) (gemergt); keine neue Capability, Release-Build startet mit dem Merge. Davor: Version 0.50.0 ist mit [#128](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/128) gemergt (Code `e6df87f`, Merge `64fed27`): Setup-Fragen im Installer, Ansicht Einfach/Erweitert, Rundgang, Video-Aufnahme nachinstallierbar. Keine neue Bridge-Capability, keine Website-Änderung; Release-Build startet mit dem Merge, Veröffentlichung unter Releases prüfen. Echte Installation unter Windows noch nicht geprüft. Davor: Version 0.49.2 ist mit [#126](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/126) gemergt: HLAE 2.193.2 für CS2 1.42.0.1, keine neue Capability. Veröffentlichung nach Merge separat prüfen. Davor: 23. November 2026: Version 0.49.0 ist mit [#121](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/121) gemergt (Code `b657a77`, Merge `f777692`): universelles Fadenkreuz-Overlay, siehe unten. Windows- und Ubuntu-Checks grün; Veröffentlichung wird separat durch den Release-Workflow geprüft. Davor: 0.48.6 mit [#118](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/118): Übersetzer-Worker startet bei neuen Sprachen neu, höchstens vier Modelle im Speicher, Zeitlimit und Neustart nach Speicherfehlern. Davor: Version 0.48.5 ist mit [#117](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/117) gemergt (Merge `2e15d53`, 23.11.2026): In CS2 alles standardmäßig an außer Fadenkreuz-Overlay, Tipps auf dem CS2-Bildschirm; mit laufendem CS2 noch nicht geprüft. Davor: Version 0.48.4 ist mit [#115](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/115) gemergt (Merge `fb16f7f4`, 23.11.2026, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): Chat-Übersetzer behält Smileys, unverändert zurückgegebene Texte (Dialekt) gelten nicht als übersetzt; mit der Engine auf einem Windows-PC geprüft, keine neue Capability. Davor: Version 0.48.3 ist mit [#113](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/113) gemergt (Merge `e050dc2b`, 23.11.2026, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): HLAE 2.193.1 für CS2 1.42 behebt „AfxHookSource2: Problem in …ViewModel.cpp:75“ beim Aufnehmen und „Kamera im Spiel setzen“, bestehende Installationen ziehen HLAE vor dem nächsten CS2-Start mit HLAE nach; mit echtem CS2 unter Windows noch nicht geprüft. Davor: Version 0.48.2 ist mit [#112](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/112) gemergt (Merge `d6140fdd`, 23.11.2026, Release-Build startet automatisch): Die Einrichtung bricht nicht mehr ab, wenn Windows die Ausführung von PowerShell-Skripts sperrt (Entpacken und Wardogs-Texterkennung per `-EncodedCommand` statt `.ps1`-Datei); auf einem PC mit gesperrter Skriptausführung noch nicht geprüft. Beide ohne neue Capability und ohne Website-Änderung. Davor: Version 0.48.1 ist mit [#110](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/110) gemergt (Merge `56ed0e0c`, 23.11.2026, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): Chat-Übersetzer erkennt Englisch von türkischer Tastatur und türkischen Chat-Slang, schreibt Satzanfänge vor dem Übersetzen groß (keine doppelten Ausgaben mehr); mit der echten Engine auf einem Windows-PC geprüft, im laufenden Match noch nicht. Keine neue Capability. Davor: Version 0.48.0 ist mit [#108](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/108) gemergt (Merge `64e11a62`, Release-Build startet automatisch; Veröffentlichung unter Releases prüfen): offene Matches erkennen und beim Schließen von CS2 „Stats hochladen?“ fragen, Capability `recent-matches-v1`, passend zu Website [#178](https://github.com/KOALAaufPILLEN/tecmon/pull/178) (gemergt). Mit echtem Steam-Konto unter Windows noch nicht geprüft. Davor gemergt: 0.47.0 (Chat-Übersetzer mit 56 Sprachen, Modelle werden beim ersten Auftauchen einer Sprache geladen und behalten; 0.46.9: Russisch mit Umschrift in Klammern wird erkannt, kyrillische Zeichen an Lesegrenzen bleiben heil; 0.46.8: Chat-Overlay und Chat-Fenster einstellbar; 0.46.7: Chat-Übersetzung hing unter Windows, behoben; 0.46.6: Chat-Übersetzungen auf Wunsch in TecMons Sprechblase oder einem frei verschiebbaren Chat-Fenster, eine Zeile je Nachricht; 0.46.5: Team-Chat mit Ortsangabe wird erkannt; 0.46.4: Chat-Übersetzer mit Türkisch und Polnisch, holt nach dem Neustart die letzten zwei Minuten nach; 0.46.3 mit verschiebbarem, durchsichtigem Chat-Overlay und Figur-Fix nach Updates ist gemergt), Dokumentation 22. November 2026. Release v0.46.0 ist veröffentlicht (22.11.2026 nach den Build-Fixes #95–#97: Entpacken ohne `Expand-Archive`, FFmpeg 8.1.2 aus festem gyan.dev-Release). Companion [#93](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/93) (Chat-Übersetzer für CS2, keine neue Bridge-Capability) ist gemergt. Website [#164](https://github.com/KOALAaufPILLEN/tecmon/pull/164) (Lineup-Karten mit Stellplatz-Zoom und Radar überall) ist gemergt und braucht keine Companion-Änderung. Website [#162](https://github.com/KOALAaufPILLEN/tecmon/pull/162) (Deep-Stats-Grafiken: Trefferzonen-Körper, Waffenbalken, Spray-Kurve, Lineup-Mini-Radar) ist gemergt und braucht keine Companion-Änderung; `insights-v1`/`-v2` bleiben unverändert. Website [#155](https://github.com/KOALAaufPILLEN/tecmon/pull/155) (Stats nach Gegner-Niveau und Major-Gegnerstärke) und [#154](https://github.com/KOALAaufPILLEN/tecmon/pull/154) (Leetify-Vergleich im eigenen Stil) sind gemergt und brauchen keine Companion-Änderung; `insights-v1`/`-v2` bleiben unverändert, Ränge gehen nicht an den Companion. Website #159 (Teamlogos und Teamfarben in den Major-Stats) ist gemergt und braucht keine Companion-Änderung. Website #156 (Lineup- und Kill-Karte, Lineup-Videos) ist gemergt und braucht keine Companion-Änderung. Companion [#83](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/83) ist gemergt: Wardogs-Scoreboard-Foto mit lokaler Windows-Texterkennung sowie Clip-Puffer-Fixes und Strg+Alt+T. Die Wardogs-Erkennung wurde noch nicht mit Windows-OCR auf einem echten PC geprüft; die Webseite nutzt `scoreboard-v1` noch nicht. Website #138–#143 (Major-Stats, Ordnerimport, Cookie-/Casino-Einwilligung, Rechtstexte und eigene CS2-Stats), #144 (Hotkey-Texte) und #145 (Importzähler) sind gemergt. Diese Website-Änderungen benötigen kein neues Companion-Release; Capabilities und `insights-v1`/`-v2` bleiben gleich. Version 0.44.1 ist mit #78 gemergt und veröffentlicht. Der Release-Status von 0.45.0 ist unter Releases zu prüfen. Website [#146](https://github.com/KOALAaufPILLEN/tecmon/pull/146) (Browser-Add-on 0.3.0), [#147](https://github.com/KOALAaufPILLEN/tecmon/pull/147) (Stats-Adresse und Steam-Profil) und [#150](https://github.com/KOALAaufPILLEN/tecmon/pull/150) (fortsetzbare Zahlen-Uploads, Pro-Import-Abgleich, Steam-ID plus 16-Byte-Matchcode-Hash) sind gemergt; Website-Code `2b1de4e2`. Der gemeinsame Website-Stand besteht 625 Website- und 35 Legacy-Companion-Tests, Typecheck und Produktions-Build. Keine neue Companion-Version oder Capability nötig; Pro-Demos und eigene Valve-Demos werden im Browser ausgewertet, die Demo-Dateien bleiben lokal. Companion-Dokumentation #84/#85 ist gemergt. Arcade-PR #31 der Webseite bleibt ausdrücklich offen. Ein Merge belegt kein Produktions-Deployment; echte angemeldete Produktions-Uploads sind nicht geprüft.

## Neu in 0.49.0 · Universelles Fadenkreuz-Overlay (gemergt mit #121)

Unter **Werkzeuge → Fadenkreuz-Overlay**, zusätzlich im Figur-/Tray-Menü und Schnellzugriff.
Kein CS2-Paket, keine CS2-Installation und keine GSI nötig. Das Overlay bleibt standardmäßig
**aus**; der erweiterte Hinweis (Version 2) muss auch nach früherer Zustimmung erneut bestätigt werden.

- **Aussehen:** fünf Vorlagen, Kreuz/T-Form, Kreis, optionaler Mittelpunkt, Farbe,
  Deckkraft, Länge, Abstand, Dicke, schwarzer Umriss, Kreisradius, Punktgröße,
  Skalierung 0,5–4 und Drehung 0–180°. Alles statisch; kein Recoil-/Bewegungs-Tracking.
- **Position:** Mitte des aktiven Client-Fensters, Hauptbildschirm oder Monitor 1–8
  (`Screen.AllScreens`-Reihenfolge), X/Y-Versatz ±2000 px. Optional nur bei einem
  bestimmten Vordergrund-Programm (Exe-Name ohne Pfad). Fehlender Monitor blendet aus.
- **Bedienung:** speichern, dann einschalten. Strg+Alt+F9, F10 oder F11 blendet vorübergehend
  aus/ein; alternativ keine Taste registrieren. Tastenkonflikte und fehlende Verbindung zur
  nativen Figur werden angezeigt. Standard in den Editor laden und anschließend speichern.
- **Erhalten:** `crosshair.json` und `crosshair-overlay.json` über Neustarts und beim Entfernen
  des CS2-Pakets. Globales Speichern verändert keine Spiel-Dateien. CS2-Code-Import, Befehle
  kopieren und ausdrücklicher CS2-cfg-Export bleiben im optionalen CS2-Abschnitt; Kreis,
  Drehung und Bildschirmversatz sind reine Overlay-Einstellungen.
- **Windows:** eigenes, transparentes, durchklickbares und nicht aktivierendes Fenster.
  Kein Hook, keine Injektion, kein Lesen von Spielspeicher und keine simulierten Eingaben.
  Fenster/randloses Vollbild nutzen; exklusives Vollbild funktioniert nicht zuverlässig.
  Keine Freigabe/Garantie für VAC, FACEIT, andere Anti-Cheats oder einzelne Spiele.
- **Geprüft:** Node/API-Tests, Speicherung/Neustart, Einwilligungsmigration, ohne CS2-Paket,
  Paketentfernung ohne Verlust globaler Einstellungen; nativer C#-Build und Windows-Test
  von Alpha, Fokus, Durchklicken, Zentrierung, Versatz, Formen, App-/Monitor-Filter,
  Hotkey-Konflikt und Pause/Fortsetzen. Browser-Editor ohne CS2-Paket einschließlich
  Speichern und Neuladen geprüft. Nicht in jedem Spiel, mit mehreren physischen Monitoren
  oder mit FACEIT geprüft. Keine neue Bridge-Capability; Webseite unverändert.

- [Was der Companion kann](#was-der-companion-kann)
- [So fängst du an](#so-fängst-du-an)
- [Sicherheit und Daten](#sicherheit-und-daten)
- [Windows herunterladen](#windows-herunterladen)
- [Für Entwickler](#für-entwickler)
- [TecMon-Stil](#tecmon-stil)
- [Lizenzen und Herkunft](#lizenzen-und-herkunft)
- [Versionsverlauf](#versionsverlauf)

## Neu in 0.48.6 · 23. November 2026 (gemergt mit #118, Merge `752e30c4`)

Chat-Übersetzer stürzt nicht mehr mit „Failed to allocate memory“ ab:

- Kommt eine neue Sprache dazu, startet TecMon den Übersetzer-Worker frisch, statt alle Modelle im selben Worker neu zu laden. Vorher wuchs der Speicher mit jeder Sprache, bis die Übersetzung abbrach.
- Höchstens vier Sprachmodelle bleiben gleichzeitig geladen, die zuletzt benutzten. Die Dateien bleiben im Cache, nur der Arbeitsspeicher wird frei.
- Hängt oder stürzt eine Übersetzung ab, startet der Worker beim nächsten Satz neu (Zeitlimit 60 Sekunden). Die eine Zeile bleibt als Fehler stehen, der Chat läuft weiter.
- Auf einem Windows-PC mit der echten Engine geprüft: sieben Sprachen im Wechsel, zweimal hintereinander, Speicher stabil bei rund 550 MB, alle Zeilen übersetzt. Im laufenden Match noch nicht geprüft.

## Neu in 0.48.5 · 23. November 2026 (gemergt mit #117)

In CS2 ist jetzt alles von Anfang an eingeschaltet, nur das Fadenkreuz-Overlay nicht:

- Rundentipps mit allen Funktionen, auch die Bomben-Anzeige (Timer, Defuse-Check). Spielst du FACEIT oder Turniere, schalte die Bomben-Anzeige unter „Rundentipps“ aus; dort verbieten die Regeln solche Hilfen.
- Highlight-Video nach dem Match, Chat-Übersetzer mit Chat in TecMons Sprechblase und „Stats hochladen?“ beim Schließen von CS2.
- Bestehende Installationen bekommen diese Standards nach dem Update einmal. Was du danach selbst ausschaltest, bleibt aus. Einzeln abgeschaltete Tipp-Arten bleiben ebenfalls aus. Hast du den Chat schon im Overlay oder Fenster, kommt keine zweite Anzeige in der Sprechblase dazu.
- Chat-Overlay, Chat-Fenster und Skin-Tausch brauchen weiter deinen bestätigten Hinweis. Der Clip-Puffer gehört nicht zum CS2-Paket und bleibt aus, weil er dauerhaft den Bildschirm aufnimmt.
- Rundentipps erscheinen jetzt auf dem Bildschirm, auf dem CS2 läuft. Steht die Figur auf einem anderen Monitor, kommt die Sprechblase unten rechts auf dem CS2-Bildschirm.
- Grenze: Auf einem Windows-PC mit laufendem CS2 noch nicht geprüft.

## Neu in 0.48.4 · 23. November 2026 (gemergt mit #115)

Chat-Übersetzer, nach den Chatzeilen eines weiteren Matches nachgebessert und auf dem PC mit der Engine geprüft:

- Smileys wie „:D“, „xD“, „<3“ oder Emoji am Anfang und Ende bleiben erhalten. Vorher ließ das Modell sie weg („… in deiner Sprache:“ statt „… in deiner Sprache :D“).
- Gibt das Modell einen Text unverändert zurück, etwa bei Dialekt wie „gristdi oide wuaschthaud“, steht er nicht mehr als „übersetzt“ da. TecMon zeigt dann einfach das Original.
- Mehr deutsche Chatwörter („gegen“, „ficken“, „servus“ …). Sie gelten jetzt als Deutsch und werden nicht übersetzt.
- Grenzen: CS2-Rufe wie „1 low“, „molotov“ und lateinisch geschriebenes Russisch („pidarazi“) bleiben bewusst unübersetzt.

## Neu in 0.48.3 · 23. November 2026 (gemergt mit #113)

Fehlerbehebung für Aufnahmen und „Kamera im Spiel setzen“:

- **„Error - AfxHookSource2: Problem in …\\ViewModel.cpp:75“ behoben:** Das CS2-Update 1.42.0.0 vom 20.11.2026 passt nicht mehr zu HLAE 2.193.0 (AfxHookSource2 0.42.0). Der Companion liefert jetzt HLAE 2.193.1 (AfxHookSource2 0.42.1, „Adjusted to CS2 update (1.42.0.0)“) mit fester SHA-256 aus.
- **HLAE wird bei bestehenden Installationen nachgezogen:** Bisher lud der Companion HLAE nur bei der Ersteinrichtung; ein Companion-Update ließ die alte Version liegen. Jetzt prüft er vor dem ersten CS2-Start mit HLAE die installierte Version (`changelog.xml`) gegen `dependency-manifest.json` und ersetzt nur eine ältere oder unbekannte Version, vom Originalanbieter, mit SHA-256-Prüfung; eine neuere bleibt. Schlägt der Download fehl, bleibt die alte HLAE unverändert, das Protokoll nennt den Fehler und die Aufnahme versucht es trotzdem.
- Grenzen: HLAE läuft weiterhin nur bei der Offline-Demo-Wiedergabe (Aufnahme, Kamera setzen), nie im Live-Match. Nach künftigen CS2-Updates kann AfxHookSource2 wieder brechen, bis advancedfx eine angepasste Version veröffentlicht und sie hier eingetragen ist. Mit echtem CS2 unter Windows noch nicht geprüft.

## Neu in 0.48.2 · 23. November 2026 (gemergt mit #112)

Fehlerkorrektur für die Einrichtung:

- Auf PCs, auf denen die Ausführung von PowerShell-Skripts gesperrt ist (Execution Policy „Restricted“, „AllSigned“ oder per Gruppenrichtlinie), brach die TecMon Einrichtung beim Entpacken von HLAE und FFmpeg mit „unpack-tools.ps1 kann nicht geladen werden … UnauthorizedAccess“ ab. Als Administrator starten half nicht.
- Der Companion startet PowerShell jetzt nie mehr mit einer Skriptdatei (`-File`), sondern übergibt das Skript als `-EncodedCommand` (`powershell.mjs`). Die Sperre gilt nur für Skriptdateien. Pfade gehen über Umgebungsvariablen bzw. das Arbeitsverzeichnis, nie in den Skripttext. Das gilt auch für die Wardogs-Texterkennung.
- `unpack-tools.ps1` wird nicht mehr aufgerufen und bleibt nur für ältere Update-Programme im Paket.
- Grenzen: Auf einem Windows-PC mit gesperrter Skriptausführung noch nicht geprüft; geprüft mit Unit-Tests. Keine neue Capability.

## Neu in 0.48.1 · 23. November 2026 (gemergt mit #110)

Chat-Übersetzer, nach echten Chatzeilen aus einem Match nachgebessert und auf dem PC mit der Engine geprüft:

- Englisch von einer türkischen Tastatur („fuck your aımbot“, „why cheatıng“) gilt jetzt als Englisch und wird richtig übersetzt (vorher Türkisch, Ergebnis „a-mbot“).
- Türkischer Chat-Slang wird erkannt: „naber“, „anani sikeyim“, „amk“, „kanka“ und Ähnliches blieben vorher unübersetzt. Abkürzungen wie „naber“, „slm“, „tşk“ schreibt TecMon vor dem Übersetzen aus („naber“ → „Was ist los?“).
- Klein geschriebene Fragen wie „nasılsın?“ ergaben doppelte Ausgaben („Wie bist du? Wie ist“). Satzanfänge werden vor dem Übersetzen groß geschrieben; auch ein zweiter Satz nach „?“ wird jetzt übersetzt.
- Callouts mit Endung („B ye“) werden als „B'ye“ gelesen („Gehen wir zu B“ statt „essen B“).
- Grenzen: Die Qualität hängt an den Firefox-Modellen. Umgangssprache klingt manchmal steif („Wie bist du?“, „Ficken Sie“).

## Neu in 0.48.0 · 22. November 2026 (gemergt mit #108)

- **Noch nicht ausgewertete Matches:** Der Companion fragt über dein angemeldetes Steam die letzten Matches deines Kontos ab (boiler-writter ohne Match-Angaben, nur Match-Infos, keine Demo) und merkt sich Match-ID, Zeit, Valve-Link und den daraus gebildeten Sharecode in `stats-backlog.json`. Die Webseite zeigt diese Liste unter „Meine Stats“ → „Noch nicht ausgewertet“, lädt die Demos selbst (Browser-Add-on oder `demo-fetch-v1`), wertet sie im Browser aus und lädt nur die Zahlen hoch. Danach meldet sie die Matches als erledigt.
- **„Stats hochladen?“ beim Schließen von CS2:** Schließt du CS2 und sind Matches offen, fragt die Figur in einem eigenen TecMon-Fenster, das CS2 keinen Fokus nimmt. Bei „Ja“ öffnet sich die zuletzt verbundene TecMon-Seite mit `?companion-stats=1` und wertet bis zu 10 Matches am Stück aus. Erkannt wird das Schließen nur über die Windows-Prozessliste (`tasklist`, höchstens alle 20 Sekunden), ohne GSI und ohne Zugriff auf den Spielprozess. Standardmäßig an, abschaltbar auf der Companion-Seite, im Schnellmenü und unter „Games → CS2“.
- **Bridge (`recent-matches-v1`):** `GET /bridge/matches` (nur Match-Infos, keine Pfade), `POST /bridge/matches/refresh` (neu bei Steam nachsehen, nur ohne laufendes CS2, höchstens alle 30 Sekunden auf Knopfdruck, sonst alle 5 Minuten) und `POST /bridge/matches/done` (bis 50 Match-IDs). Nur mit installiertem Companion und CS2-Paket; beim Entfernen des Pakets wird `stats-backlog.json` gelöscht.
- **Grenzen:** Steam liefert nur die letzten Matches, Valve löscht Demos nach einigen Wochen; ältere Matches werden nicht angeboten. Der Sharecode wird aus Match-ID, Reservierungs-ID und TV-Port der Match-Infos gebildet und nur gesetzt, wenn alle drei vorhanden sind. Mit einem echten Steam-Konto unter Windows ist der Ablauf noch nicht geprüft.

## Neu in 0.47.0 · 22. November 2026

- **Chat-Übersetzer mit 56 Sprachen:** Neben Deutsch, Englisch, Spanisch, Französisch, Italienisch, Portugiesisch, Russisch, Ukrainisch, Bulgarisch, Tschechisch, Estnisch, Türkisch und Polnisch jetzt auch Afrikaans, Albanisch, Arabisch, Aserbaidschanisch, Baskisch, Belarussisch, Bengalisch, Bosnisch, Chinesisch (vereinfacht), Dänisch, Finnisch, Galicisch, Griechisch, Gujarati, Hebräisch, Hindi, Indonesisch, Isländisch, Japanisch, Kannada, Katalanisch, Koreanisch, Kroatisch, Lettisch, Litauisch, Malaiisch, Malayalam, Marathi, Niederländisch, Norwegisch, Persisch, Rumänisch, Schwedisch, Serbisch, Slowakisch, Slowenisch, Tagalog, Tamil, Telugu, Thailändisch, Uigurisch, Ungarisch, Urdu und Vietnamesisch. Grundlage sind alle Firefox-Übersetzungsmodelle des Release-Kanals (Stand 22.11.2026), jede Datei mit fester SHA-256 und Größe.
- **Laden bei Bedarf:** Ein Modell wird erst geladen, wenn die Sprache im Chat auftaucht oder du in sie antwortest, und danach im Cache behalten. Japanisch, Koreanisch und Chinesisch sind mit rund 60 MB je Richtung die größten.
- **Spracherkennung:** Andere Schriften (Arabisch, Hebräisch, Griechisch, Thai, Koreanisch, Japanisch, Chinesisch, indische Schriften, Kyrillisch) erkennt TecMon an den Zeichen, lateinische Sprachen an typischen Wörtern und Buchstaben. Bosnisch wird nicht automatisch erkannt (zu nah an Kroatisch und Serbisch), lässt sich aber als Antwort- und eigene Sprache wählen. Die Sprachliste auf der Companion-Seite ist alphabetisch.
- **Grenzen:** Die Erkennung kurzer Nachrichten bleibt eine Schätzung; Unklares bleibt im Original. Übersetzt wird zwischen zwei Nicht-Englisch-Sprachen über Englisch.

## Neu in 0.46.9 · 22. November 2026

- **Russisch wird übersetzt, auch mit Umschrift:** „Ты хороший игрок. (Ty khoroshiy igrok)“ galt wegen der lateinischen Umschrift als Polnisch und kam nicht richtig an. Überwiegt Kyrillisch deutlich (mindestens 6 kyrillische Buchstaben und mindestens halb so viele wie lateinische), gilt die Nachricht jetzt als kyrillische Sprache.
- **Kyrillisch und Emojis bleiben heil:** Fiel ein mehrbytiges Zeichen genau zwischen zwei Lesevorgänge der console.log, wurde es zerstört. Der Companion hält angefangene Zeichen jetzt bis zum nächsten Lesen zurück.

## Neu in 0.46.8 · 22. November 2026

- **Chat-Overlay und Chat-Fenster einstellbar.** Auf der Companion-Seite unter dem Chat-Overlay: Breite (15–70 % des Bildschirms), Zeilen (1–15), Schriftgröße (10–32 px bei 1080p, wächst mit der Auflösung), Schriftfarbe (Weiß, Gold, Lila, Grün, Cyan, Rot), Hintergrund (0–100 %) und nach wie vielen Sekunden eine Nachricht verschwindet (5–600). Gilt für Overlay und Chat-Fenster. Nur geprüfte Zahlen und feste Farben, gespeichert in `chat-translate.json`.

## Neu in 0.46.7 · 22. November 2026

- **Übersetzung hing bei „wird übersetzt …“.** Bergamot 0.4.9 sucht seine `.wasm` unter Windows unter einem kaputten Pfad (`C:\C:\…`), der Übersetzer startete deshalb nie. Der Companion ersetzt nach der Prüfsummen-Prüfung genau diese eine Zeile im Worker (`fileURLToPath`) und lädt die Engine einmal neu. Auf einem echten Windows-PC mit dem Englisch→Deutsch-Modell geprüft.

## Neu in 0.46.6 · 22. November 2026

- **Chat in der Sprechblase.** Statt oder zusätzlich zum Overlay zeigt TecMon neue übersetzte Chatnachrichten in einer eigenen Sprechblase neben der Figur, eine Zeile je Nachricht: „Name [CT]: Nachricht“ (Team T/CT, „Alle“ im Allchat, † für Tote), höchstens vier Zeilen. Die Blase verschwindet nach ein paar Sekunden und nimmt CS2 nie den Fokus. Unabhängig von den Rundentipps und ihrer Ruhephase; steht gerade ein Tipp, rückt der Chat darüber. Schalter auf der Companion-Seite und im Figurmenü unter CS2, standardmäßig aus.
- **Eigenes Chat-Fenster.** Beim eingeschalteten Chat-Overlay gibt es die Wahl „Als eigenes Chat-Fenster“: ein TecMon-Fenster mit den letzten 8 Nachrichten der letzten 5 Minuten, das man jederzeit mit der Maus irgendwohin zieht, auch auf einen zweiten Bildschirm. Es steht nur, solange CS2 läuft, fängt in seiner Fläche die Maus, aber nie den Fokus. Die Position bleibt gespeichert.
- **Overlay einzeilig.** Auch das Overlay zeigt jetzt „Name [CT]: Nachricht“ in einer Zeile, Name und Team in Gold.

## Neu in 0.46.5 · 22. November 2026

- **Team-Chat wird übersetzt.** CS2 schreibt im Team-Chat den Ort mit „﹫“ (U+FE6B) statt „@“ hinter den Namen, etwa `[T] Name﹫T Start: text`. Diese Zeilen fielen bisher durch, darum blieb die Liste trotz Chat leer. Jetzt erkennt der Companion „﹫“, „@“ und „＠“; geprüft an einer echten `console.log` vom 22.11.2026.

## Neu in 0.46.4 · 22. November 2026

- **Chat-Übersetzer kann Türkisch und Polnisch:** Die Modelle stammen aus den Firefox-Übersetzungen (Release-Kanal), mit fester Prüfsumme wie alle anderen. Vorab mit der eingebauten Engine geprüft: „3 kişi ile mi oynayacağız“ wird zu „We're gonna play with 3 people“, „Dobra robota, idziemy na B“ zu „Good job, we're going to B“. Die Spracherkennung kennt jetzt türkische und polnische Wörter und Buchstaben (ı, ş, ğ, ł, ą …). Das polnische Modell ist mit rund 37 MB größer als die anderen.
- **Großbuchstaben:** Rufe wie „AFERİN SANA“ werden vor dem Übersetzen klein geschrieben, sonst ließen die Modelle sie unverändert.
- **Fix: Chat kam nie an.** CS2 schreibt die console.log mit Windows-Zeilenenden (`\r\n`). Das übrig gebliebene `\r` ließ die Chat-Erkennung jede Zeile verwerfen, deshalb blieb „Noch keine Chatnachrichten“ stehen, obwohl CS2 schrieb. Gefunden mit der echten console.log, jetzt mit Test abgedeckt.
- **Nach einem Neustart:** Der Companion holt die Chatzeilen der letzten zwei Minuten aus der console.log nach. Bisher war die Liste nach einem Update oder Neustart leer, bis jemand neu schrieb.
- Am echten CS2-Chat geprüft: Das Zeilenformat (`11/22 19:35:48  [ALL] Name‎ [DEAD]: Text`) wird richtig gelesen. Die Übersetzung im laufenden Spiel ist auf dem PC noch nicht bestätigt.

## Neu in 0.46.3 · 22. November 2026

- **Figur nach dem Update wieder da:** Nach einem Update startete der Updater den Companion im eigenen Prozess, und dem Updater fehlen seit 0.46.2 die Figur-Grafiken; TecMon blieb dann unsichtbar, bis man den Companion neu startete. Ab dem Update auf 0.46.3 startet der Updater die installierte App als eigenes Programm. Das Update auf 0.46.3 selbst läuft noch mit dem alten Updater: danach den Companion einmal über das Tray-Symbol beenden und neu starten.
- **Chat-Overlay durchsichtig und unten:** Nachrichten und Kopfzeile haben nur noch einen Hauch Hintergrund, die Schrift einen dunklen Schatten. Standardplatz ist ganz unten mittig am CS2-Bildschirm, zwischen Lebens- und Munitionsanzeige.
- **Chat-Overlay verschiebbar, auch auf einen zweiten Bildschirm:** „Overlay verschieben“ auf der Companion-Seite oder im Figurmenü (Games → CS2) zeigt das Overlay mit einer Beispielzeile; mit der Maus ziehen, Rechtsklick oder Doppelklick speichert. Die Position steht in `desktop.json` (`chatPos`) und bleibt über Neustarts und Updates; „Unten mittig zurücksetzen“ stellt den Standard wieder her. Sichtbar bleibt es weiter nur, solange CS2 im Vollbild-Fenstermodus vorn liegt; auf einem echten PC noch nicht geprüft.

## Neu in 0.46.2 · 22. November 2026

- **Update-Fix:** Die Update-EXE von 0.46.1 war 21,3 MB groß; installierte Companions laden höchstens 20 MB und meldeten „Ungültiges Update-Paket“. Der äußere Updater enthält jetzt keine Figur-Grafiken mehr (die stecken in der App im Paket), der Release-Build bricht ab, sobald die Update-EXE über 20 MB liegt. Neue Companions erlauben bis 40 MB.
- Wer schon „Ungültiges Update-Paket“ gesehen hat: Mit 0.46.2 klappt das normale Update wieder. Inhaltlich gleich wie 0.46.1.

## Neu in 0.46.1 · 22. November 2026

- **Chat-Overlay sichtbarer:** Solange das Overlay an ist, steht links unten über dem CS2-Chat dauerhaft eine schmale Kopfzeile „TECMON CHAT · übersetzt automatisch → DE“. Fehlt das Chat-Log (CS2 ohne `-condebug` gestartet) oder lädt gerade ein Sprachmodell, steht das dort in Gold. Neue Nachrichten erscheinen darüber, schon übersetzt, und bleiben 30 statt 20 Sekunden stehen.
- **Klarer, warum nichts zu sehen ist:** Die Karte sagt, wenn das Overlay aus ist oder CS2 im echten Vollbild bzw. im Fenster läuft (dort kann kein Overlay erscheinen). Beim Einschalten des Übersetzers öffnet sich gleich der Overlay-Hinweis zum Bestätigen.
- Die Sprache jeder Nachricht erkennt TecMon wie bisher selbst und übersetzt automatisch; die Karte sagt das jetzt ausdrücklich.
- **Noch nicht geprüft:** Lage und Größe der Kopfzeile auf einem echten Windows-PC mit CS2.

## Neu in 0.46.0 · 22. November 2026 (gemergt mit #93)

### CS2: Chat-Übersetzer, offline und kostenlos

- **Chat lesen:** Mit der Steam-Startoption `-condebug` (Steam → Rechtsklick auf CS2 → Eigenschaften → Startoptionen; in der CS2-Konsole ist es kein Befehl, auch `con_logfile` gibt es in CS2 nicht) schreibt CS2 seine Konsole in `game/csgo/console.log`. Der Companion liest nur diese Datei mit, erkennt Chatzeilen (alle, Team, tot, Ort) und übersetzt sie in deine Sprache. Kein Eingriff ins Spiel, keine simulierten Tasten.
- **Ein Klick statt Steam-Einstellung:** „CS2 mit Chat-Übersetzer starten“ öffnet `steam://run/730//+cl_input_enable_raw_keyboard true -condebug/` (URL-kodiert, Standard `CHAT_LAUNCH_OPTIONS`; eigene Startoptionen nur durch `cleanLaunchOptions()`: `-name`, `+name`, einfache Werte, `-condebug` immer dabei); Steam fragt einmal nach, die Steam-Einstellungen bleiben unverändert.
- **Lokal statt Cloud:** Übersetzt wird mit Bergamot, der freien Übersetzung aus Firefox, direkt auf deinem PC. Es kostet nichts und keine Nachricht verlässt den PC. Beim ersten Mal lädt der Companion die Engine (npm-Paket, feste Prüfsumme) und je Sprachrichtung ein Modell (rund 13 MB Download, 22 MB entpackt, feste SHA-256). Sprachen: Deutsch, Englisch, Spanisch, Französisch, Italienisch, Portugiesisch, Russisch, Ukrainisch, Bulgarisch, Tschechisch, Estnisch (andere Paare über Englisch). Polnisch, Türkisch, Chinesisch und weitere fehlen noch und bleiben im Original. Die Qualität liegt unter großen Cloud-Diensten.
- **Antworten:** In TecMon auf Deutsch schreiben, Zielsprache wählen (Standard: Sprache der letzten fremden Nachricht). Der Text landet in der Zwischenablage und in einer eigenen cfg; nach einmal `exec tecmon_chat_keys` schickt CS2 ihn auf Tastendruck (Standard F7 alle, F8 Team) per `say`/`say_team` ab.
- **Overlay über dem Chat:** Optional als durchklickbares TecMon-Fenster links unten über dem CS2-Chat, nur im Vollbild-Fenstermodus, nach bestätigtem Hinweis (wie das Fadenkreuz-Overlay).
- Geprüft: Parser, Spracherkennung, cfg-Bereinigung, Prüfsummen und Ablauf per Test; echte Übersetzung Russisch/Englisch → Deutsch und Deutsch → Englisch mit der echten Engine unter Node. **Noch nicht geprüft:** echte CS2-`console.log` (das genaue Zeilenformat stammt aus Beschreibungen, nicht aus einer eigenen Datei), Overlay und `say` mit Umlauten/Kyrillisch auf einem Windows-PC.

### Release-Build repariert

- Der Windows-Release-Build schlug seit dem 21.11.2026 im Installationstest fehl, deshalb gab es keine Releases für 0.45.0 und 0.46.0 (letztes veröffentlichtes Release: 0.44.1). Ursache: `unpack-tools.ps1` nutzte `Expand-Archive`; aus PowerShell 7 gestartet lädt Windows PowerShell dann das falsche Archiv-Modul („Cannot find an overload for ExtractToDirectory“). Jetzt entpackt das Skript direkt mit `System.IO.Compression.ZipFile`. Das betraf auch die Erstinstallation von HLAE/FFmpeg auf PCs, auf denen der Companion aus PowerShell 7 heraus gestartet wurde.
- FFmpeg kommt jetzt aus einem festen Release-Tag (gyan.dev 8.1.2 full_build über den GitHub-Spiegel GyanD/codexffmpeg, feste SHA-256; FFmpeg 9 kennt das genutzte `-filter_complex_script` nicht mehr). Der bisherige FFmpeg-Builds-Autobuild war gelöscht (404); Autobuilds verschwinden nach einigen Wochen, feste Release-Tags bleiben.

## Website: Lineup- und Kill-Karte · 21. November 2026

Website [#156](https://github.com/KOALAaufPILLEN/tecmon/pull/156) ist gemergt: Lineup-Karte (weißer Punkt am Abwurf, weißer Strich zur Landestelle, auch Decoys), Zeus-, Messer- und Waffen-Kills auf der Karte und Lineup-Szenen im Demo-Manager. Die Granaten-Kamera kann nach der Landung auf der Smoke bleiben, bis sie verschwindet. Für den Companion ist das ein normaler `path`-Kameraschnitt (`camera-script-v1`, höchstens 8 Punkte): keine neue Version, keine neue Capability. Mit einer echten CS2-Aufnahme ist die neue Kameraeinstellung noch nicht geprüft; ohne `camera-script-v1` nimmt der Companion wie bisher die Egoansicht.

## Website: Browser-Add-on 0.3.0 · 20. November 2026

[Website-PR #146](https://github.com/KOALAaufPILLEN/tecmon/pull/146) ist gemergt. Das Browser-Add-on (im Website-Repo, kein Companion-Release) übernimmt drei Wege ohne Companion: „In TecMon analysieren“ neben jedem Replay-Link auf der eigenen Steam-CS2-Spieldatenseite (Übergabe nur an den vom Add-on geöffneten TecMon-Tab, einmal, 2 Minuten), Sharecode per Rechtsklick und ein Popup mit Schnellzugriff. Neue Rechte nur `contextMenus` und in Chromium `storage`. Am Companion ändert sich nichts: Rundentipps/GSI, Overlay, Aufnahme, Clip-Puffer, Skin-/Agenten-Tausch und cfg-Dateien bleiben hier. Ein echter Lauf auf steamcommunity.com sowie Firefox-Signatur und Safari-Build stehen aus.

## Website: Major- und Team-Stats · 19. November 2026

[Website-PR #138](https://github.com/KOALAaufPILLEN/tecmon/pull/138) ist gemergt. Unter CS2 führt eine eigene Einstiegsseite mit sechs Major- und 57 Teamlogos zu den jeweiligen Stats. Die Ansichten nutzen Team-/Majorfarben und einen Sternenhintergrund, zum Beispiel Singapur Rot-Weiß, FURIA Schwarz-Weiß und 9z Silber-Lila.

Gezeigt werden Begegnungen, historische Besetzungen sowie Team- und Spieler-Deep-Stats. Spieler-Overall zählt die erfassten Majors auch bei Teamwechseln. Ausschließlich Stats: keine Demo-Downloads, Replays oder Videos in diesem Bereich. Demos werden lokal ausgewertet; der geschützte Betreiber-Upload speichert die numerischen Ergebnisse aller Spieler beider Teams in Cloudflare D1. Ein echter Upload zu D1 ist weiterhin separat zu prüfen. Für den Companion ändern sich weder Version noch Capabilities; ein neues Companion-Release ist dafür nicht erforderlich.

## Neu in 0.45.0 · 20. November 2026

### Wardogs: Scoreboard-Foto mit lokaler Texterkennung

Wardogs hat keine offizielle Schnittstelle, keine Game State Integration und keine Replays. Das Wardogs-Paket (unter „Games“ installieren) liest deshalb nur ein Bildschirmfoto aus:

- **Strg+Alt+S** drücken und **Tab** halten. TecMon macht 4 Sekunden lang Bildschirmfotos (FFmpeg `ddagrab`, wie beim Clip-Puffer) und nimmt das Foto, auf dem das Scoreboard zu sehen ist. Die Reihenfolge ist egal.
- Die **Texterkennung von Windows** (Windows.Media.Ocr über Windows PowerShell) liest das Foto lokal aus. Es wird nichts heruntergeladen und nichts ins Internet geschickt. Die Fotos werden direkt danach gelöscht.
- Gespeichert werden nur die Werte der **eigenen Zeile**, erkannt am Ingame-Namen: in der Wardogs-„PUNKTELISTE“ verdientes Geld, Tötungen, Assists, Todesfälle und Wiederbelebungen, dazu der Kontostand oben rechts. Ist der Name nicht lesbar, findet TecMon die eigene Zeile über die RELAY-Kennung (nur wenn genau eine Zeile passt). Fehlt eine Geld-Spalte (andere Spiele), gilt ein „$…“ aus dem HUD. Die Werte liegen in `wardogs/scoreboard-stats.json` (höchstens 500 Fotos).
- Die Companion-Seite zeigt die letzten Fotos mit der Differenz zum vorigen Foto. Für Match-Stats also zu Rundenbeginn und am Ende ein Foto machen.
- Standardmäßig aus. Der Hotkey wird nur angemeldet, solange die Funktion an ist. Entfernen des Pakets löscht Einstellungen und Werte.
- Bridge `scoreboard-v1`: `GET /bridge/scoreboard` gibt der Webseite nur Zeit, Werte und Erkennungs-Sicherheit, keine Bilder.
- Abgestimmt auf echte Wardogs-Screenshots (20. November 2026): deutsche und abgeschnittene Spaltenköpfe, zweizeilige Kopfzeile, „$“, das die Texterkennung als „8“ oder „s“ liest. Geprüft mit nachgebautem Layout und einer Texterkennung unter Linux, noch nicht mit der Windows-Texterkennung auf einem echten PC.
- Grenzen: Die Texterkennung kann einzelne Ziffern falsch lesen, besonders kleine Nullen. Was nicht lesbar ist, fehlt im Ergebnis und wird nicht als 0 gespeichert.

### Clip-Puffer


- **Neuer Hotkey Strg+Alt+T** (T wie TecMon) statt Strg+Alt+C zum Speichern eines Clips.
- **Lesbare Fehler in der Figur.** Rechtsklick-Menü und Strg+Alt+T zeigten bei einem Fehler nur „(400) Ungültige Anforderung“. Jetzt erscheint der Grund aus dem lokalen Dienst, etwa „Der Clip-Puffer ist aus“ oder die FFmpeg-Meldung. Das gilt für alle Aktionen der Figur.
- **Neustart nach Absturz.** Steigt FFmpeg mitten im Spiel aus (zum Beispiel wenn ein Spiel Auflösung oder Vollbildmodus wechselt), startet der Puffer nach 3 Sekunden selbst neu, höchstens 5-mal in 10 Minuten. Strg+Alt+T sagt in der Zwischenzeit, dass der Puffer gerade neu startet.
- **Kaputte Tonquelle.** Lässt sich die gewählte Tonquelle (etwa ein deaktivierter „Stereomix“) nicht öffnen, nimmt der Puffer ohne Ton auf und meldet das, statt gar nicht zu starten.
- **Schalter bleibt ehrlich.** Startet die Aufnahme beim Einschalten nicht, bleibt der Clip-Puffer aus, statt dauerhaft „startet …“ zu zeigen.

## Neu in 0.44.1 · 19. November 2026

- **Demo-Download über die Webseite repariert:** In `createCompanion()` überschrieb die interne Sharecode-Funktion `fetchDemo` den gleichnamigen HTTP-Zugriff der Browser-Bridge. Trotz Verbindung und funktionierendem Valve-Link erschien dadurch „Valves Replay-Server ist nicht erreichbar“. Die interne Funktion heißt jetzt `fetchJobDemo`; die Bridge verwendet wieder den HTTP-Zugriff. Kein Server-Proxy und keine geänderten Valve-URL-Freigaben.
- Der Regressionstest koppelt einen Browser, lädt eine gepackte Testdemo über `/bridge/demo-fetch`, prüft die unveränderten Bytes und stellt sicher, dass kein Sharecode-Auftrag gestartet wird. Der gemeldete echte Valve-Link wurde außerdem über eine frisch gekoppelte, isolierte Companion-Bridge mit HTTP 200 und BZh9-Signatur geprüft und danach clientseitig abgebrochen; ein vollständiger echter Match-Download ist dadurch noch nicht bestätigt.
- **Für bestehende Installationen:** Companion aktualisieren. Erneutes Koppeln allein repariert die fehlerhafte ältere Version nicht.
- **Website, eigener Änderungsstand:** YouTube-Uploads setzen keinen Discord-Webhook voraus; auch ein fehlerhafter optionaler Discord-Versand lässt das fertige YouTube-Ergebnis bestehen. Der Demo-Assistent bietet eine direkt erreichbare lokale Dateiauswahl ohne Add-on/Companion sowie Verbindungsbedienung bei Steam und Sharecodes. Die Webseite muss dafür ebenfalls den neuen Stand erhalten.

## Änderungen vom 18. November 2026

**Bereits auf `main`:**

- [#68](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/68): README auf 0.42.1 gebracht; TecMon-Stil und Pflege beider READMEs als Arbeitsregel festgehalten.
- 0.42.2: [#70](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/70) bringt die Companion-Seite in den TecMon-Stil mit neuer 3D-Figur; [#73](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/73) korrigiert alte Waffenmodelle und Handschuhe weiterer Agenten.
- 0.43.0, [#74](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/74): GSI-Live-Anzeigen, Bomben-Auswertung, kürzere Tipp-Verfallszeiten, GSI-Heartbeat und Cobblestone-Unterstützung. Die Bomben-Anzeige ist standardmäßig ausgeschaltet.
- 0.43.1, [#76](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/76): Cobblestone mit 19 Radar-Callouts, Bombenplätzen und Spawns.
- 0.44.0, [#75](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/75): flüssige GLB-Figur, gespeicherte Figur-Einstellungen, Windows-Autostart und kompaktes Linksklick-Menü; Änderungen aus 0.43.0 und 0.43.1 übernommen.
- Webseite: [#119](https://github.com/KOALAaufPILLEN/tecmon/pull/119) schaltet den Demo-Dateitransfer über Vercel ab; #126/#129 aktualisieren Companion-Dokumentation und Design, #127/#128 CS2-Kartenpools und Cobblestone mit Voxel-Karte, Radar und Taktikboard. [#130](https://github.com/KOALAaufPILLEN/tecmon/pull/130) erhält Companion-Downloadfehler und startet den Worker erst nach dem Download; [#131](https://github.com/KOALAaufPILLEN/tecmon/pull/131) zeigt kopierbare Valve-Links und vermeidet leere Download-Tabs.

**Mit Website-[#132](https://github.com/KOALAaufPILLEN/tecmon/pull/132):** Browser-Erweiterung 0.2.0, lokale Demo-Downloads, Browser-Logos und Testpakete unter `/companion#browser-erweiterung` sowie das Freigeben eigener Steam-Bot-Sitzungen nach Metadatenabfragen. Companion-[#77](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/77) dokumentiert diese Website-Änderungen und die neuen Regeln; es ist kein neues Companion-Programmrelease.

**Eigener Steam-Verlauf und Countdown, ebenfalls Website-#132:** Add-on 0.2.0 liest den eigenen angemeldeten Steam-Browser-Verlauf mit SteamID-Prüfung und direkten Demo-Links. Bei vorübergehenden Bot-Fehlern wird nach einem sichtbaren 10-Sekunden-Countdown erneut versucht, höchstens dreimal und mit Abbruch. Hinweis: „Wartezeit umgehen? Nutze das Browser-Add-on.“. Keine globale Warteschlange und keine Wiederholung dauerhafter Zugangsdatenfehler. Ein echter Download aus einer angemeldeten Steam-Sitzung ist noch zu prüfen; kontrollierte Browser-Tests bestätigen diesen Produktionsfall nicht.

Ein Merge bestätigt kein Produktions-Deployment. Firefox-Testpakete benötigen für dauerhafte Installation eine Mozilla-Signatur; Safari benötigt einen eigenen Apple-Build. Die CS2-Aufnahme bleibt lokal im Companion.

## Neu in 0.44.0

- **Flüssige 3D-Figur:** TecMon auf dem Desktop wird jetzt live aus dem 3D-Modell (GLB) gezeichnet
  und dreht sich stufenlos statt in 5°-Schritten; Gesichter und Ausdrücke bleiben gleich.
  Unter **Figur & Start** wählst du die Darstellung: **3D-Modell · High process** (Standard)
  oder **Bilder · Low process** (die bisherigen Bilder, am sparsamsten).
- **Einstellungen bleiben gespeichert:** Umherfliegen, Animation, Im Vordergrund und die
  Darstellung gelten nach einem Neustart und nach Updates weiter (`desktop.json`).
- **Mit Windows starten:** schaltbar im Fenster, im Schnellmenü und unter „Figur“ im
  vollständigen Menü. Trägt nur den Companion in deinen Benutzer-Autostart ein.
- **Linksklick-Fenster kompakter:** statt fünf Reitern eine sortierte Liste zugeklappter
  Kategorien (Status & Videos, Figur & Start, CS2, Dota 2, Clips, TecMon, Spiel-Pakete).
  Immer nur eine ist offen, rechts im Kopf steht ein kurzer Stand wie „Verbunden“ oder „Puffer aus“.

## Neu in 0.43.1

- **Cobblestone auf dem Radar:** 19 Callouts, beide Bombenplätze und Spawns für die
  Radar-Tipps zum Halbzeitstart und die Auswertung deiner Todesorte. Die Positionen stammen
  aus den Ortsangaben der Karte selbst (CS2-Update vom 17.11.2026), nicht geschätzt.

## Neu in 0.43.0

Zum CS2-Update vom 17. November 2026 („The Cobbled Road to Singapore“):

- **Live-Anzeigen aus der offiziellen GSI**, je Phase und nie dauerhaft. Der Wert ändert sich
  in derselben schmalen Sprechblase, es kommt keine neue Blase dazu, und echte Tipps haben Vorrang:
  - *Kaufzeit:* Geld, Ausrüstungswert, Rüstung/Helm, Kit (CT) und Restzeit. Verschwindet, sobald
    die Runde läuft.
  - *Nach dem Plant:* Bomben-Timer, Defuse-Check mit oder ohne Kit und die neue
    Bomben-Vorschau `health_c4_preview` („Nach der Explosion hättest du hier noch 25 von 80 HP“).
  - *Nach einem eigenen Kill:* 5 Sekunden lang Kills, Kopfschüsse und Schaden der Runde.
  - *Magazin fast leer:* kurzer Hinweis mit Restmunition.
  - *Rundenende:* Bilanz mit Kills, Schaden, vollen Flashes, Sekunden im Feuer und in Smoke.
  Jede Anzeige lässt sich unter Rundentipps einzeln abschalten. Die Bomben-Anzeige ist
  **standardmäßig aus**; beim Einschalten weist TecMon darauf hin, dass FACEIT und viele
  Turniere Bomben-Timer verbieten.
- **Keine verspäteten Kauftipps mehr:** Ein Tipp aus der Kaufzeit, der erst nach Rundenstart bei
  der Figur ankäme, verfällt. Die Figur wartet höchstens 1,2 s statt 2,5 s, bis sie einen Tipp zeigt.
- **Bomben-Auswertung:** Stirbst du an der Explosion, kommt nach der Runde ein kurzer Tipp
  (als T Abstand halten, als CT rechtzeitig raus und die Waffe retten).
- CS2 schickt die GSI-Daten jetzt spätestens alle 2 Sekunden (`heartbeat` 2.0 statt 10.0).
- **Cobblestone (`de_cbble`):** Map-Tipps für T und CT, Routen-Vorschläge für die neuen
  Callouts, im Video-Branding heißt die Karte „COBBLESTONE“ statt „CBBLE“. Radarbild und
  Callout-Punkte folgen, sobald das Radarbild lokal exportiert ist.

## Neu in 0.42.2

- Alte Skins wie Howl, Dragon Lore oder Medusa zeigen wieder das alte Waffenmodell. Bisher
  bekam die Waffe nur die Mesh-Maske, nicht die Bodygroup, die CS2 dafür liest.
- Getauschte Handschuhe bei Agenten, deren Handschuhe der Companion schätzen muss: Er nimmt jetzt
  den Platz eines bekannten Agenten derselben Reihe (etwa SEAL/ST6), statt immer den letzten.

## Neu in 0.42.1

- Messertausch: Der Rewriter lässt CS2 das Modell aus Item-Definition und Unterklasse bestimmen. Das direkte Überschreiben von `m_hModel`, das beim Demo-Sprung einen CS2-Absturz auslösen konnte, entfällt.
- Getauschte Waffen tragen bei der Demo-Aufnahme das Namensschild „www.TecMon.Online“.
- Fehler der Windows-Prozessabfrage brechen mit einer eigenen Meldung ab, statt ein Aufnahmeende vorzutäuschen. Bei Aufnahmefehlern bleibt der ursprüngliche Fehler erhalten; `recording-diagnostics.txt` im lokalen Auftragsordner sichert ihn zusammen mit dem Plugin-Protokoll. Ein CS2-Fehlerbericht wird ohne unbestätigte Schuldzuweisung an HLAE oder das Plugin gemeldet.


## Ältere Versionen


### Neu in 0.44.0: Flüssige 3D-Figur, gespeicherte Einstellungen, Autostart

- Die Desktopfigur wird live aus dem 3D-Modell gezeichnet (eigener kleiner Software-Renderer
  in `TecMon.cs`, kein 3D-Framework, keine GPU-Treiber nötig). Das Modell entsteht aus
  `base.glb` mit `scripts/figure-3d/model.py`: Visier geglättet, auf etwa 28.000 Dreiecke
  vereinfacht, Texturen und LED-Gesichter in `windows/desktop-bot-model.zip` (Ressource `TecMonModel`).
  Neu gezeichnet wird nur, wenn sich Winkel oder Gesicht ändern; Schweben und Neigen laufen wie bisher.
- „Bilder · Low process“ nutzt die bisherigen 72 Drehbilder. Fehlt das Modell oder lädt es nicht,
  bleibt die Figur automatisch bei den Bildern.
- Figur-Einstellungen liegen in `desktop.json` (`GET /api/state` → `desktop`,
  `POST /api/desktop/settings`) und gelten nach Neustart und Update weiter.
- „Mit Windows starten“ setzt nur den Eintrag `TecMon Companion` unter
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`; Deinstallieren entfernt ihn.
- Linksklick-Fenster: Kategorien statt Reiter, Stand im Kopf, eine Kategorie offen.

### Neu in 0.43.0: CS2-Update mit Cobblestone und Live-Anzeigen

Siehe [Neu in 0.43.0](#neu-in-0430) oben.

### Neu in 0.42.2: Companion-Seite im TecMon-Stil

- Die lokale Seite unter `http://127.0.0.1:31977` sieht jetzt aus wie tecmon.online
  statt im türkisen Holo-Look: dunkler Sternenhimmel mit lila Glow, Karten und Knöpfe
  mit abgeschnittenen Ecken, lila Rahmen, Gold für die aktive Wahl und den Fokus,
  Reiter im erweiterten Modus als goldenes Parallelogramm. Funktionen bleiben gleich.
- Oben auf der Seite steht jetzt die neue 3D-Figur statt des alten Fliegers.
- Das Linksklick-Fenster der Figur bekommt denselben Sternenhimmel.
- Die Stilregeln stehen in `docs/tecmon-style.md` (Repo `tecmon`) und in der `AGENTS.md`.

### Neu in 0.42.0: Pro Looks und Intense Looks

Sechs Pro Looks und acht zusätzliche kräftige **Intense Looks** für Szenen und Branding (insgesamt 50 Filter). Die bisherigen Looks bleiben erhalten. Echte Filter-Testbilder, Originalvergleich und Auswahl je Szene auf der Webseite; die 14 neuen Kennungen nur mit `video-filter-v2`.

### Neu in 0.41.2: Kein CS2-Absturz mehr mit getauschten Skins

- Getauschte Waffen, Messer und Handschuhe bekamen eine Item-ID, die CS2 als
  „Faux-ID“ deutet und daraus eine unsinnige Waffe und Lackierung liest. Das konnte
  CS2 während der Aufnahme abstürzen lassen und die Handschuhe unsichtbar machen.
  Die IDs tragen jetzt eine eigene Markierung, die CS2 nicht so liest.

### Neu in 0.41.1: Killfeed zeigt das getauschte Messer

- Bei Messer-Kills eines Spielers mit getauschtem Messer zeigt der Killfeed jetzt das
  Symbol des neuen Messers, passend zur Seite (T oder CT). Andere Kills und Spieler ohne
  Messer-Wunsch bleiben unverändert.

### Neu in 0.41.0: Eigener Skin-Tausch

- Waffen-Skins, Messer und Handschuhe tauscht jetzt der eigene TecMon-Demo-Rewriter,
  der dem Companion schon beiliegt, zusammen mit Agenten und Hühnern in einem
  Durchgang. Es wird kein fremdes Programm mehr nachgeladen; das Einschalten braucht
  kein Internet.
- Messer und Handschuhe gelten je Seite. Auf der Seite ohne Wunsch bleiben die echten
  Handschuhe, auch nach dem Seitenwechsel. Ein eigenes Messer aus der Demo wird nur auf
  der gewählten Seite ersetzt.
- Alte Skins bekommen weiter das alte Waffenmodell, Sticker der getauschten Waffen
  verschwinden wie bisher (außer mit „Original-Sticker behalten“).

### Neu in 0.40.0: Ohne CS Demo Manager und ohne Datenbank

- Der CS-Demo-Manager-Rückfall ist entfernt. Download und Aufnahme laufen nur noch über die
  eigene TecMon-Engine, die sich in den letzten Versionen bewährt hat.
- Das Setup enthält weder CS Demo Manager noch PostgreSQL und fragt kein Passwort mehr ab.
  Es ist dadurch deutlich kleiner.
- Aufträge ohne Spieler-Slots (sehr alte Auswertungen) bekommen eine klare Meldung:
  Demo auf tecmon.online neu auswerten und erneut senden.
- Der Schalter „Eigene TecMon-Engine verwenden“, „CS Demo Manager öffnen“ und die
  Datenbank-Karte sind aus der Companion-Seite verschwunden.
- Radarbilder für die Rundentipps kopiert der Companion einmalig aus einer älteren
  Installation in seinen eigenen Ordner, damit sie erhalten bleiben.
- Bestehende Installationen behalten die alten Ordner `tools\csdm` und `tools\postgresql`
  sowie die alte Datenbank auf der Festplatte; der Companion startet sie nicht mehr. Wer Platz
  sparen will, kann sie nach dem Update löschen.

### Neu in 0.39.0: Handschuhe bei allen Agenten, Sticker auf Wunsch behalten

- Bei Agenten, deren Handschuh-Einstellung der Companion noch nicht kannte,
  wurde bei zweiteiligen Modellen (z. B. SAS, FBI, SEAL) die falsche Bodygroup
  geraten. Dann blieben die Standard-Handschuhe sichtbar statt der getauschten.
  Jetzt nimmt er wie bei allen bekannten Agenten die letzte Bodygroup.
- Neue Option je Spieler: „Original-Sticker behalten“ (`keepStickers`,
  Capability `skin-stickers-v1`). Ohne sie entfernt der Companion wie bisher
  die Sticker der echten Waffe.

### Neu in 0.38.0: Skins wie im Original, ohne fremde Sticker

- Viele ältere Skins (z. B. Dragon Lore, Howl, Gungnir) sind für das alte
  Waffenmodell gemacht. Die Webseite schickt dafür je Skin `legacy` mit
  (Capability `skin-legacy-v1`), und der Skin-Tausch stellt das passende Modell
  ein. Vorher lag die Textur auf dem neuen Modell und sah verzerrt aus.
- Hatte die echte Waffe Sticker, blieben sie nach dem Tausch drauf. Der eigene
  Rewriter entfernt jetzt die Sticker an allen Waffen mit getauschtem Skin
  (`clear_stickers`); andere Waffen bleiben unverändert.
- Prüfhilfe: `tecmon-demo-rewriter stickers <demo>` listet Waffen mit Stickern je Spieler.

### Neu in 0.37.0: Messer und Handschuhe je Seite

Im Skin-Tausch kann jeder Spieler jetzt als T und als CT ein anderes Messer und
andere Handschuhe bekommen, wie im echten Spiel. Die Webseite schickt dafür je
Eintrag `side` (`"t"` oder `"ct"`, Capability `skin-side-v1`); ohne Seite gilt
die Wahl wie bisher für beide Seiten.

### Neu in 0.36.2: Großer Stack für den Demo-Rewriter

Windows gibt einem Programm im Hauptthread nur 1 MB Stack. Bei großen Demos
endete der Agenten-Tausch deshalb mit „has overflowed its stack“. Der Rewriter
arbeitet jetzt in einem eigenen Thread mit 256 MB Stack.

### Neu in 0.36.1: Agenten-Tausch nach Skin-Tausch

- Scheitert der Agenten-Tausch auf der Skin-Kopie, versucht der Companion die
  umgekehrte Reihenfolge: erst Agenten in der unveränderten Demo (Handschuh-
  Bodygroups schon passend für die getauschten Handschuhe), dann die Skins.
- Das Protokoll zeigt jetzt die echte Fehlerzeile des Rewriters statt
  „keine Antwort“.

### Neu in 0.36.0: Hühner-Rassen und Zeus-Skins

- Huhn-Modus mit den Rassen aus CS2s Haustier-Update: Catalana (13 Farben),
  Polish (12), Silkie (9) und Küken (Capability `chicken-breed-v1`, je Szene
  `chickenLook` mit `breed` und `coat`). Die Farbe ist die Nummer der
  Materialgruppe des Modells; Farbnamen gibt es von Valve nicht. Modellpfade
  stehen nur im Rewriter. Hüte und Accessoires der Haustiere sind nicht dabei.
- Skin-Tausch kennt jetzt auch den Zeus x27.

### Neu in 0.35.0: Huhn-Modus (Experiment)

- Auf der Webseite lässt sich ein Spieler für das ganze Video in ein Huhn
  verwandeln, in Größe 0,5 bis 3 (Capability `chicken-v1`, je Szene
  `chicken`). Der eigene Demo-Rewriter setzt dafür das Huhn-Modell
  (`models/chicken/chicken.vmdl`) und die Größe in eine Kopie der Demo; die
  Original-Demo bleibt unverändert. Zusammen mit „Intro als eigene Szene davor“
  ergibt das ein Huhn-Intro.
- Experiment: Ob Animationen und Kamera mit dem Huhn sauber aussehen, ist noch
  nicht auf echten PCs geprüft.

### Neu in 0.34.0: Demos von Valve über den Companion laden

- Valve liefert Demos nur über http, eine https-Seite darf sie nicht direkt
  laden. Bisher reichte tecmon.online jede Demo über den eigenen Server durch.
  Ist der Companion verbunden, holt jetzt dieser PC die Demo bei Valve und gibt
  sie an den Browser weiter (Capability `demo-fetch-v1`,
  `GET /bridge/demo-fetch?url=`). Erlaubt sind nur Links auf Valves
  Replay-Server, höchstens zwei Downloads gleichzeitig; gespeichert wird nichts.

### Neu in 0.33.2: Linksklick-Fenster mit abgeschnittenen Ecken

- Enthält die Änderung aus 0.32.8 (siehe unten), die noch nicht veröffentlicht
  war: Das Linksklick-Fenster der Figur hat jetzt den TecMon-Stil mit
  abgeschnittenen Ecken.

### Neu in 0.33.1: Update mit Demo-Rewriter repariert

- Die Update-Datei für 0.33.0 brach mit „Unzulässiger Update-Pfad.“ ab, weil
  sie `tecmon-demo-rewriter.exe` nicht einspielen durfte. Die Datei ist jetzt
  erlaubt.
- Die Update-Datei prüft jetzt alle Pfade, bevor sie etwas schreibt; ein
  abgelehnter Eintrag hinterlässt kein halbes Update mehr.

### Neu in 0.33.0: Agenten-Tausch und reparierte Handschuhe

- Neuer eigener TecMon-Demo-Rewriter (`tecmon-demo-rewriter.exe`, Quellcode in
  `native/tecmon-demo-rewriter`). Er liegt dem Companion bei, nichts wird
  nachgeladen.
- Auf der Webseite lässt sich je Spieler ein Agent für T und CT wählen
  (Capability `agent-swap-v1`). Aufgenommen wird aus einer Kopie der Demo, die
  danach gelöscht wird.
- Handschuhe aus dem Skin-Tausch änderten bei manchen Agenten Kopf oder
  Variante, weil feste Bodygroups gesetzt wurden. Der Rewriter stellt die
  Bodygroups jetzt so ein, wie CS2 sie für das jeweilige Modell selbst setzt.
  Die Werte lernt er aus der Original-Demo und merkt sie sich in
  `agent-looks.json`; für noch unbekannte Agenten schätzt er und sagt das im
  Protokoll.

### Neu in 0.32.8: Linksklick-Fenster mit abgeschnittenen Ecken

- Das Fenster, das ein Linksklick auf die Figur oder das Tray-Symbol öffnet,
  hat jetzt denselben TecMon-Stil wie der Setup-Assistent auf tecmon.online:
  Karten, Knöpfe, Reiter, Felder und Listen mit abgeschnittenen Ecken, lila
  Kanten und goldenen Akzenten. Der aktive Reiter ist ein goldenes
  Parallelogramm, die Knöpfe × und − oben im Fenster haben ebenfalls
  abgeschnittene Ecken. Funktionen ändern sich nicht.

### Neu in 0.32.7: Echte cs2.exe wird geprüft

- Der Companion startet und benutzt nur noch eine echte `cs2.exe` von Valve.
  Geprüft wird beim Start, bei der Einrichtung und direkt vor jedem Start von
  CS2 für eine Aufnahme: Verknüpfungen (Symlinks, Junctions) werden bis zur
  echten Datei aufgelöst, Hardlinks abgelehnt, die Datei muss im CS2-Ordner
  einer Steam-Bibliothek neben `appmanifest_730.acf` liegen und eine gültige
  digitale Signatur von Valve tragen. Eine umbenannte andere exe wird so nicht
  mehr gestartet.
- Eine feste Prüfsumme gibt es bewusst nicht, weil sich die `cs2.exe` mit
  jedem CS2-Update ändert. Wird eine Datei abgelehnt, steht der Grund im
  Companion-Fenster bei „CS2“.

### Neu in 0.32.6: Spiele-Reiter aufgeräumt

- Im Companion-Fenster (Linksklick auf die Figur) zeigt der Reiter „Spiele“
  jetzt je Spiel einen aufklappbaren Punkt. Unter „CS2“ liegen sortiert:
  Highlights nach dem Match, Skin-Tausch für Videos, Rundentipps, Fadenkreuz &
  Overlay, Configs und Quiz. Darunter folgt „Dota 2“. Was auf- oder zugeklappt
  ist, merkt sich das Fenster.
- In den Configs sind die Gruppen (Pro, Komfort & Binds, Sound, HUD & Radar,
  Training) Dropdowns mit Anzeige, wie viele davon aktiv sind; die Einträge
  sind alphabetisch sortiert.

### Neu in 0.32.6: Skin-Tausch-Auftrag je Seite

- Messer und Handschuhe gehen jetzt je Seite an den Demo-Rewriter (T: 59/5028, CT: 42/5029).
  Vorher wurden Messer mit „ANY“ übergangen.
- Ein eigenes Messer aus der Demo wird nicht mehr als Quelle mitgeschickt. Der Rewriter lehnte
  das ab und der ganze Skin-Tausch (auch Waffen wie die Scout) schlug fehl; er ersetzt ohnehin
  jedes Messer des Spielers.

### Neu in 0.32.5: Messer-Tausch korrigiert

- Hat der Spieler in der Demo schon ein besonderes Messer und bekommt dasselbe
  Messer mit neuer Lackierung, wird es jetzt auch wirklich getauscht.

### Neu in 0.32.4: Augenbrauen und Augenfarben

- Die Augen der Figur haben Brauen, eine feine Kontur, einen hellen Kern und
  zwei Glanzpunkte.
- Jeder Ausdruck hat seine Farbe: fertig golden, böse rot, traurig blau, beim
  Arbeiten cyan, verliebt pink, schwindelig grün, verwirrt orange, müde lila.

### Neu in 0.32.3: Animierte Augen

- Während ein Video entsteht, dreht sich neben den Augen ein Lade-Ring, die Punkte
  laufen mit und der Blick wandert leicht (4 Einzelbilder, wie ein GIF).
- Im Leerlauf schaut die Figur ab und zu ruhig nach links und rechts.

### Neu in 0.32.2: Neue Augen für die Figur

- Die Figur hat ruhige, leuchtende Roboter-Augen statt der bisherigen
  Holo-Gesichter: abgerundete Visier-Augen mit leicht gesenktem Lid, kleiner Mund.
  Beim Video-Erstellen schaut sie konzentriert mit Lade-Ring, fertig mit Sternenaugen.

### Neu in 0.32.1: Figur sagt, was sie gerade am Video macht

- Während ein Video entsteht, zeigt die Figur eine Sprechblase mit dem aktuellen
  Schritt, etwa „Aktuell arbeite ich am Video-Branding, das dauert kurz …“
  (Download, Vorbereitung, Aufnahme, Branding, fertig). Die Blase bleibt stehen,
  bis der nächste Schritt kommt; ein Klick blendet sie aus. Sie nimmt CS2 nie
  den Fokus.

### Neu in 0.32.0: Messer und Handschuhe im Skin-Tausch (Versuch)

- Mit eingeschaltetem Skin-Tausch meldet der Companion `skin-swap-v2`: Auf
  tecmon.online lassen sich je Szene auch ein Messer (Modell und Skin) und
  Handschuhe wählen. Der Rewriter ersetzt dafür die Standard-Messer und
  -Handschuhe beider Seiten in der Demo-Kopie; ein eigenes Messer aus der Demo
  wird mit ersetzt. Für Messer liest er die Modelle aus der installierten CS2
  (`game/csgo`). Versuchsfunktion: bitte im fertigen Video prüfen.
- Agenten-Skins kann der Rewriter nicht tauschen.

### Neu in 0.31.1: Skin-Tausch von der Webseite einschalten

- Der Skin-Tausch lässt sich jetzt auch direkt auf tecmon.online im Demo-Manager
  einschalten (Capability `skin-swap-setup-v1`, `GET/POST /bridge/skins`). Den
  Hinweis bestätigst du dort genauso wie auf der Companion-Seite.

### Neu in 0.31.0: Skin-Tausch für Videos (Zusatz-Addon)

- **Skin-Tausch** (Companion-Seite → Spiele → „Skin-Tausch für Videos“): zeigt in
  einer Video-Szene einen anderen Waffenskin. Auf tecmon.online trägst du im
  Demo-Manager je Szene Waffe, Skin-ID, Abnutzung und Muster ein. Vor der Aufnahme
  schreibt der Companion eine Kopie der Demo um und nimmt daraus auf; die
  Original-Demo bleibt unverändert, nichts läuft im Spiel oder im Live-Match.
- Standardmäßig aus, Einschalten nach bestätigtem Hinweis. Getauschte Waffen tragen
  das Namensschild „www.TecMon.Online“, damit niemand den Skin für echten Besitz hält.
- Den Tausch machte bis 0.40 ein externer Demo-Rewriter, den der Companion beim
  Einschalten geprüft nachlud. Seit 0.41.0 macht ihn der eigene TecMon-Demo-Rewriter.

### Neu in 0.30.0: CFG-Sammlung und Fadenkreuz-Overlay

- **CFG-Sammlung** (Companion-Seite → Spiele → „Fertige CS2-Configs“): fertige
  cfgs zum Speichern mit einem Klick, z. B. Pro-Viewmodel, NiKos Einstellungen,
  alle stumm per Taste, Gegner stumm per Taste, Chat ausblenden, Springen aufs
  Mausrad, Messer in der linken Hand, ohne Musik, Netzwerk-Anzeige, Radar und
  Granaten-Training für den eigenen Server. Tasten für Binds wählst du aus einer
  Liste. Jede cfg ist eine eigene Datei `tecmon_cfg_<name>.cfg`; in CS2 lädst du
  sie einmal mit `exec tecmon_cfg_<name>`. Deine Sensitivity bleibt unverändert.
- **Fadenkreuz-Overlay** (Karte „Dein CS2-Fadenkreuz“): zeigt dein Fadenkreuz als
  eigenes, durchklickbares TecMon-Fenster in der Bildschirmmitte. Standardmäßig aus;
  vor dem Einschalten bestätigst du einen Hinweis (eigenes Risiko, keine Haftung für
  Sperren). Es erscheint nur, wenn CS2 im Vollbild-Fenstermodus vorn liegt, und
  greift nicht in CS2 ein.

### Neu in 0.29.0: Deathcam mit Namen

- **Deathcam-Schriftzug:** Bei einer Deathcam-Aufnahme steht oben mittig
  „DEATHCAM: Name“ des Spielers, der stirbt. Die Webseite schickt vorher immer
  ein kurzes Intro von vorn auf den Sterbenden, danach folgt die Sicht des
  Killers. Der Name kommt nur als gesperrte Textdatei ins Video
  (Capability `deathcam-label-v1`).

### Neu in 0.28.0: Neues Schnellmenü und Fenster mit Reitern

- **Rechtsklick auf die Figur** öffnet ein eigenes TecMon-Schnellmenü statt
  verschachtelter Windows-Menüs: Kacheln für Einstellungen, Highlights, Clip
  speichern, Letzte Videos, Minispiele und TecMon.online, Schalter für
  Highlight-Video nach dem Match, Rundentipps, Clip-Puffer und Figur, dazu die
  Persönlichkeit. Alles Weitere unter „Alle Optionen …“. Esc schließt.
- **Linksklick-Fenster** mit Reitern (Start, Spiele, Clips, TecMon, Pakete)
  statt einer langen Liste. Sprünge aus dem Menü öffnen den passenden Reiter.

#### Mehr Persönlichkeit

- Neue Sprüche je Modus, eigene Sprüche zu Waffen in den Spray-Tipps und zu
  Quiz und Preisfrage (direkt unter dem Ergebnis). Gleiche Sprüche kommen nicht
  direkt hintereinander.
- **HUAN-Modus ab 18:** derber Trashtalk über dein eigenes Spiel, ohne
  Beleidigungen von Menschen. Vor dem Einschalten fragt TecMon einmal nach.
- Ab und zu ein Spruch, wenn du gerade nicht spielst. Läuft CS2 oder Dota 2 im
  Vordergrund oder eine Aufnahme, bleibt TecMon still.
- Neue Spray-Hinweise für P90, SSG 08 und Negev, Kartentipps für Anubis und
  Vertigo.
- Im Menü „Alle Optionen …“ bleiben Untermenüs bei Schaltern offen, „Companion
  beenden“ ist rot markiert.

#### Update-Knopf mit Rückmeldung

- Nach „Ja“ beim Update zeigt die Figur „Update wird geladen …“ und danach das
  Ergebnis oder den Fehler, statt still zu bleiben.
- Jeder Update-Schritt und jeder Fehler steht im Protokoll
  (`%LOCALAPPDATA%\TecMon\Logs\companion.log`). Die Statusabfrage der Datenbank
  hat ein Zeitlimit, damit das Update nicht hängen bleibt.
- Update und Beenden funktionieren auch, wenn PostgreSQL oder CS Demo Manager
  vom PC entfernt wurden. Die eigene TecMon-Engine braucht beides nicht.

### Neu in 0.27.0: Frage schon im Hauptmenü, Menü mit Buttons

- **Highlight-Frage direkt nach dem Match:** Ist „Nach dem Match Highlight-Video
  anbieten“ an, fragt TecMon jetzt schon, sobald du nach einem fertigen Match
  wieder im CS2-Hauptmenü bist. Die Frage ist ein eigenes TecMon-Fenster unten
  rechts mit „Ja, Video erstellen“ und „Nein“ und nimmt CS2 keinen Fokus. Nach
  „Ja“ lädt der Companion die Demo, sobald du CS2 schließt.
- **Prüfanzeige:** Die Companion-Seite zeigt unter „Nach dem Match“, wann zuletzt
  Daten von CS2 kamen und welches Match erkannt wurde. Kommt nichts an, CS2 nach
  dem Einschalten einmal neu starten.
- **Figurmenü und Companion-Seite im TecMon-Stil:** Menüeinträge sehen aus wie
  Buttons und geben beim Klick sichtbar nach, Hover nur mit Maus, Esc schließt
  Rückfragen.

### Neu in 0.26.1: Kein „401 Nicht autorisiert“ nach Updates

- Startet der lokale Dienst neu, etwa nach einem automatischen Update, holt sich
  die Figur den neuen Sitzungsschlüssel selbst und wiederholt die Aktion. Die
  Companion-Seite im Fenster lädt sich dabei einmal neu.

### Neu in 0.26.0: Highlight-Video nach dem Match

- **Noch nicht ausgewertete Matches** (Capability `recent-matches-v1`, seit 0.48.0):
  letzte eigene Matches über Steam für „Meine Stats“ auf tecmon.online; beim Schließen
  von CS2 fragt TecMon „Stats hochladen?“ (abschaltbar).
- **Automatisches Highlight-Video** (Capability `auto-highlights-v1`, standardmäßig
  aus): Rechtsklick auf die Figur → Games → CS2 → „Nach dem Match Highlight-Video
  anbieten“ oder auf der Companion-Seite einschalten. Nach einem fertig gespielten
  Premier-, Wettkampf- oder Wingman-Match prüft der Companion, sobald eine Minute
  lang keine Spieldaten mehr kommen, ob `cs2.exe` noch läuft (danach jede Minute).
  Ist CS2 zu, fragt die Figur: „Neues Highlight-Video erstellen?“
- Bei „Ja“ holt der Companion die Demo deines letzten Matches über dein Steam,
  **ohne Sharecode**, und öffnet die TecMon-Seite. Sie wählt deine besten Szenen,
  startet die Aufnahme mit deinem zuletzt benutzten Stil und lädt das fertige Video
  zu YouTube hoch und postet es in Discord, wenn beides im Browser eingerichtet ist.
- Genutzt werden nur Map, Modus, Matchphase und die eigene SteamID aus der
  offiziellen CS2-Schnittstelle. Die Funktion legt dieselbe GSI-Datei an wie die
  Rundentipps und entfernt sie beim Ausschalten wieder, wenn die Tipps aus sind.

### Neu in 0.25.0: Animiertes Overlay, Filter und bessere Bildqualität

- **Animiertes Gameplay-Overlay (HUD v2):** Der Rahmen oben liegt eng an den
  Spielerbildern und umfasst jetzt auch die Waffenzeile. Kräftigere Farben und
  dickere Linien mit Leuchten; die Farben wechseln langsam zwischen Cyan und Lila,
  sonst bewegt sich nichts. Kommt aus dem Video-Paket `TecMon-Motion-v4.json`
  (feste Prüfsummen); ohne Paket bleibt das bisherige Overlay.
- **Kill-Anzeige im Video** (Capability `kill-badge-v1`): links neben dem TecMon-Logo
  erscheint bei jedem Kill des Szenen-Spielers ein Tab in derselben Form wie das Logo:
  „1K · KILL“, „2K · DOUBLE KILL“ bis „ACE · ALL 5 ENEMIES“ (englisch), mit „HEADSHOT“. Die Webseite schickt nur Ticks und Zahlen, die Wörter stehen fest im Companion.
- **36 voreingestellte Filter** (Capability `video-filter-v1`): je Szene ein
  Filter nur auf das Gameplay, das Overlay bleibt unverändert. Optional ein eigener
  Filter für Intro, Titelbild, Spielerwechsel und Outro. Die Webseite schickt nur
  die Kennung, die Filterketten stehen fest im Companion.
- **Bessere Bildqualität:** Aufnahme mit CRF 16, Zwischenschritte mit CRF 16
  (`fast`), Endmontage mit CRF 17 (`medium`). Alle Videos tragen ihren Farbraum
  (BT.601-Matrix), damit YouTube die Farben nicht blasser umrechnet.

### Neu in 0.24.0: Esport-Titelbild und Esport-Spielerwechsel

- **Animiertes Esport-Titelbild:** Nach dem TecMon-Intro schlagen Seitenpaneele
  und ein goldenes Banner ein, das Logo fällt oben hinein. In der Mitte des
  Banners stehen Titel bzw. Spielername, darüber die Map, darunter die Spieler.
  Dahinter läuft das Sternennetz der Webseite. Danach wischt das Bild als
  schräger Streifen nach links weg, dunkellila und goldene Streifen folgen und
  geben das Gameplay frei (3,8 s, darunter steht das erste Bild der ersten Szene).
- **Neuer Spielerwechsel ohne Figur:** Drei schräge Paneele (Gold, Dunkellila, Navy)
  wischen über das Bild, in der Mitte erscheint der nächste Spieler, dann wischen
  sie wieder heraus (2,8 s). Gilt für beide Video-Stile. Beide Clips sind
  programmiert, vor Greenscreen gerendert und werden ohne grüne Ränder freigestellt.
- **Neues Video-Paket `TecMon-Motion-v2.json`** mit neuen festen Prüfsummen; das
  alte v1-Paket wird aus dem Branding-Ordner gelöscht.

### Neu in 0.23.0: Animiertes Intro, Spielerwechsel und Outro

- **Neues TecMon-Intro im Highlight-Video:** TecMon schwebt ins neblige
  Neon-Raster, scannt mit lila Strahl, das goldene Logo baut sich auf und er
  zwinkert (6,5 s). Danach die Titelkarte mit Spielern und Map (2,5 s, ab 0.24.0 Esport-Titelbild).
- **Zwei Video-Stile zur Auswahl:** „Neon-Raster“ (A) und „Hologramm“ (B, TecMon
  fliegt durch einen Lichttunnel und projiziert das Logo als Hologramm). Die
  Webseite wählt per `branding.style` (`"a"`/`"b"`) im Auftrag, sobald der
  Companion `video-style-v1` meldet; ohne Angabe gilt A.
- **Neuer Spielerwechsel im Teamvideo:** vor Greenscreen erzeugt und über das
  Gameplay gelegt. A: Lichtspur mit Partikeln, B: TecMon fliegt auf die Kamera
  zu. Darin erscheint der Name des nächsten Spielers.
- **Animiertes Outro:** TecMon winkt und fliegt davon, das Logo bleibt stehen,
  darunter Website und Kanal, dann Abblende.
- **Weiche Übergänge statt harter Schnitte:** Intro, Titelkarte, Szenen,
  Spielerwechsel und Outro werden ineinander überblendet (0,3–0,5 s, Bild und
  Ton). Dafür wird das fertige Video einmal neu kodiert. Ohne Video-Paket bleibt
  die bisherige Montage.
- **Geprüft wie das übrige Branding:** Alle Videos kommen als eigenes Paket
  `TecMon-Motion-v1.json` (rund 11,5 MB, heute v3) von einer festen Release-Adresse und haben
  feste SHA256-Prüfsummen. Weicht etwas ab, bricht der Auftrag ab. Ist das Paket
  offline nicht erreichbar, nutzt der Companion das bisherige statische Intro.

### Neu in 0.22.1: Neue Augen für TecMon

- **Neue Gesichter statt LED-Punkten:** Kräftig leuchtende lila Augen und
  Münder für alle 20 Ausdrücke, etwa Herzaugen, Spiralaugen, Sonnenbrille,
  Tränen und rosa Wangen. Dazu kommen Zeichen neben dem Kopf: Zz beim
  Schlafen, Ausrufezeichen beim Staunen, ein Fragezeichen bei Verwirrung,
  Herzen und Funkeln.

### Neu in 0.22.0: Dota-2-Paket

- **Dota 2 ist jetzt ein installierbares Paket** unter „Games“. Es bringt
  Dota-2-Tipps über die offizielle Game State Integration von Valve und gehört
  zur neuen Dota-2-Replay-Seite auf TecMon (Stats und jeder Item-Kauf mit Zeit).
- **Nur eigene Werte:** Die cfg fordert nur `provider`, `map`, `player`, `hero`
  und `items` an. Keine Gebäude, keine Minimap, kein Roshan, keine Kuriere, keine
  Draft- oder Gegnerdaten. Nachrichten mit Daten beider Teams (Zuschauer, Replay)
  werden verworfen.
- **Nur in Pausen:** vor dem Horn, in Spielpausen, nach deinem Tod und am
  Matchende. Solange du lebst und das Spiel läuft, ist TecMon still. Höchstens
  drei Tipps je Pause. Inhalte: Last-Hit-Tempo, Gold für Buyback ab Minute 25,
  beim Tod noch bereite aktive Items, nicht ausgegebenes Gold, Match-Bilanz.
  Jede Tippart lässt sich einzeln abschalten.
- **Standardmäßig aus**, mit eigenem Token. Die cfg landet in
  `dota 2 beta\game\dota\cfg\gamestate_integration` und wird beim Ausschalten
  oder Entfernen des Pakets gelöscht. Dota 2 braucht dafür in Steam die
  Startoption `-gamestateintegration`.

### Neu in 0.21.0: Clip-Puffer für alle Spiele

- **Die letzten Sekunden als Clip:** Im Fenster unter „Clips“ oder per
  Rechtsklick „Clips → Clip-Puffer eingeschaltet“ nimmt TecMon den Bildschirm
  laufend auf und behält nur die letzten 10 bis 120 Sekunden.
  **Strg+Alt+C** speichert sie als Clip. Das funktioniert in jedem Spiel.
- **Kein Eingriff ins Spiel:** FFmpeg liest nur das Windows-Bild (Desktop
  Duplication, wie OBS). Kein Hook, keine Injektion, kein Mitlesen der
  Tastatur: Strg+Alt+C ist eine einzelne registrierte Taste. Die Rückmeldung
  kommt als Windows-Hinweis und nimmt dem Spiel nicht den Fokus.
- **Standardmäßig aus:** Der Zwischenspeicher wird beim Ausschalten, beim
  Beenden und beim nächsten Start gelöscht. Gespeicherte Clips liegen im
  Datenordner unter `Clips`.
- **Grafikkarte zuerst:** Die Aufnahme versucht NVENC, AMF und Quick Sync und
  nimmt erst danach den Prozessor (x264).
- **Ton optional:** Für Spielton braucht Windows ein Aufnahmegerät wie
  „Stereomix“. Ohne Gerät sind Clips stumm.
- **TecMon-Branding:** „Branding erstellen“ setzt ein kleines Logo an den
  rechten Rand, zeigt Titel und Spiel in den ersten drei Sekunden und hängt
  den Abspann an. Wie beim Highlight-Branding nur mit geprüften Assets.
- **Hochladen auf der Webseite:** Fertige Clips mit Branding holt TecMon.online
  über die Browser-Verbindung (Capability `clips-v1`) und lädt sie zu YouTube
  hoch. Rohclips ohne Branding gibt der Companion nicht heraus.

### Neu in 0.20.0: Spiel-Pakete

- **Du entscheidest, welche Spiele TecMon nutzt:** Unter „Games“ steht jedes
  Spiel als Paket mit „Installieren“ oder „Entfernen“. CS2 ist installiert,
  Valorant, Dota 2 und Wardogs sind als geplant gelistet.
- **Entfernen löscht die Daten des Pakets:** Beim Entfernen von CS2 werden die
  Rundentipps ausgeschaltet und `gamestate_integration_tecmon.cfg`,
  `tecmon_crosshair.cfg`, `crosshair.json` und die übertragenen
  Webseiten-Daten (`insights.json`) gelöscht. Danach legt TecMon für CS2 keine
  Dateien mehr an, und Rundentipps, Fadenkreuz und CS2-Quiz verschwinden aus
  Menüs und Fenster. Wieder installieren geht jederzeit.
- **Aufnahme bleibt:** Die Highlight-Aufnahme für die Webseite gehört zum
  Companion und ist vom Paket nicht betroffen.
- **Rechtsklick:** „Games“ zeigt CS2 oder „CS2 installieren“, die geplanten
  Spiele und „Spiel-Pakete verwalten“.
- **Deadlock** steht als geplantes Paket in der Liste. Deadlock hat keine
  offizielle Schnittstelle für Live-Daten, deshalb gibt es im Companion noch
  keine Rundentipps. Die Replay-Auswertung (Scoreboard, Item-Käufe mit Minute,
  Todeskarte, Laufwege, Stats je Held und Item) läuft schon jetzt auf der
  Webseite im Browser; die Karte im Fenster weist darauf hin.

### Neu in 0.19.1: Spiele mit TecMon und Games-Menü

- **Spiele mit TecMon:** Das Menü heißt jetzt so. Vier neue Spiele kommen
  dazu: Ziele treffen (10 Ziele auf Zeit), Muster merken und Zahl raten.
  Bestwerte werden gemerkt.
- **Games → CS2:** Neues Rechtsklick-Menü für die CS2-Integrationen:
  Highlights aufnehmen, Rundentipps, Fadenkreuz einstellen, Callout-Quiz,
  das neue Waffenpreis-Quiz, letzte Videos und den Videos-Ordner. Alles, was zu
  CS2 gehört, steht nur noch dort. Weitere Spiele sind geplant. Im
  Linksklick-Fenster stehen diese Karten gesammelt unter „Games · CS2“.

### Neu in 0.19.0: Persönlichkeit, TecMon-Werte, Interaktionen und Spiele

- **Vier Persönlichkeiten:** Super nett, Normal, Nerdy und HUAN-Modus
  (frech und gemein). Umschaltbar im Rechtsklick-Menü unter „Persönlichkeit“
  und in der Karte „Dein TecMon“. Der Modus färbt auch die CS2-Rundentipps:
  Inhalt und Zeitpunkte bleiben gleich, nur der Ton ändert sich. Der
  HUAN-Modus stichelt nur über das eigene Spiel, nie über Personen.
- **TecMon-Werte:** Level und Erfahrung, Laune, Energie und Freundschaft.
  Energie und Laune sinken langsam mit der Zeit; Schlafen lädt Energie auf.
  Gespeichert lokal in `pet.json`.
- **Mit TecMon spielen:** Anstupsen, Witz, Kompliment, Trick (er dreht sich
  einmal im Kreis), Schlafen schicken und Aufwecken. Er antwortet in der
  Sprechblase mit passendem LED-Gesicht.
- **Spiele:** Reaktionstest, Schere-Stein-Papier und ein Callout-Quiz zu den
  CS2-Karten. Gewinnen gibt Erfahrung und gute Laune; Bestwerte werden gemerkt.
- **Menüs:** Rechtsklick hat die neuen Untermenüs „TecMon“, „Spiele“ und
  „Persönlichkeit“. Ein Spiel oder „Werte anzeigen“ öffnet das
  Linksklick-Fenster direkt an der richtigen Stelle.

### Neu in 0.18.3: Fadenkreuz-Editor, Linksklick-Fenster wie die Sprechblase, Figur bei Aufnahme sichtbar

- **Drehung ohne Schleier:** Die Überblendung zwischen zwei Blickwinkeln ist
  entfernt, weil sie einen Schleier nachzog. TecMon dreht sich jetzt schneller
  und springt sauber zwischen den 72 Blickwinkeln.
- **Fadenkreuz-Editor:** Neue Karte „Fadenkreuz“ mit Vorschau, Vorlagen,
  Länge, Abstand, Dicke, Umriss, Farbe, Punkt und T-Form. Ein vorhandener
  CS2-Fadenkreuz-Code (CSGO-…) lässt sich übernehmen. „In CS2 speichern“
  schreibt `tecmon_crosshair.cfg` in den CS2-cfg-Ordner; in CS2 einmal
  `exec tecmon_crosshair` in die Konsole tippen. Es ändert nur das CS2-eigene
  Fadenkreuz, es gibt kein Overlay über dem Spiel.
- **Linksklick-Fenster:** Gleiche Form wie die Rundentipp-Sprechblase
  (abgeschrägte Ecken, goldener Rahmen) mit dem umlaufenden lila Lichtstreifen.
  Es gleitet beim Öffnen kurz aus der Figur heraus, die Spitze zeigt immer
  auf TecMon, und wer das Fenster am Kopf verschiebt, nimmt die Figur mit.
- **Bei Aufnahme sichtbar:** Während einer Aufnahme oder eines Downloads bleibt TecMon auf dem Desktop
  sichtbar und schwebt mit dem „Arbeitet“-Gesicht. Hinter CS2 tritt er nur,
  solange das CS2-Fenster vorn liegt. Er läuft dabei mit etwa 20 Bildern pro
  Sekunde und fliegt nicht umher, damit die Aufnahme genug Rechenzeit hat.

### Neu in 0.18.2: Hellere Figur, 20 LED-Gesichter, flüssigere Drehung, Menü im TecMon-Stil

- **Heller:** Die 3D-Figur ist mit Umgebungslicht neu gerendert, auf einer
  mittleren Helligkeit: Gold und Metall sind gut erkennbar, ohne zu überstrahlen.
- **20 LED-Gesichter:** Hohe, runde LED-Augen, Blinzeln, Freude, Sprechen,
  dazu Zwinkern, Staunen, Herzaugen, Sternaugen, Lachen, Kuss, Zunge, Sonnenbrille,
  verwirrt, traurig, wütend, schwindelig und Schlafen. Beide Augen sitzen jetzt
  exakt auf gleicher Höhe (das Gesicht lag im Modell leicht schräg). Das alte,
  ins Modell eingeformte Lächeln und ein Leuchtpunkt am Kinn sind entfernt.
- **Ausdrücke im Alltag:** Ab und zu ein Zwinkern oder Herzaugen, wenn TecMon
  nichts zu tun hat; nach drei Minuten ohne Aktivität schläft er ein. Vor einem
  Tipp staunt er kurz, nach einem Tipp zum eigenen Tod schaut er mitfühlend,
  nach Lob mit Sternaugen.
- **Flüssigere Drehung:** Doppelt so viele Blickwinkel (alle 5°) und weiches
  Überblenden dazwischen. Die Einzelbilder werden beim Start einmal
  ausgeschnitten und das Fensterbild wiederverwendet; das spart Rechenzeit.
- **Menü:** Das Rechtsklick-Menü der Figur (und das Tray-Menü) hat den Look der
  Rundentipp-Sprechblase: dunkle Fläche, goldener Rahmen, lila Auswahl.
- **Linksklick-Fenster aufgeräumt:** Gleicher Stil wie Sprechblase und Menü.
  Kompakter Kopf, kürzere Karten; „Companion beenden“ und Hinweise stehen im
  Rechtsklick-Menü bzw. unter „Erweitert“.

### Neu in 0.18.1: Aufnahme nach dem CS2-Update repariert

Seit dem CS2-Update vom 11.11.2026 stürzte CS2 bei jeder Aufnahme etwa 14
Sekunden nach dem Start ab. Der Absturzbericht zeigt die Ursache im
CS2-Aufnahme-Plugin (Build vom 3.11.). Der Companion nutzt jetzt den
offiziellen Upstream-Build `3ba51c9d`, der nach dem Update neu gebaut wurde,
wieder mit fester SHA-256-Prüfsumme. Stürzt CS2 während einer Aufnahme ab,
nennt das Aufnahme-Protokoll das jetzt direkt mit dem Namen des
Absturzberichts statt nur „keine Rohaufnahme“.

### Neu in 0.18.0: 3D-TecMon mit LED-Gesicht

- **Neue 3D-Figur:** Der TecMon auf dem Desktop ist jetzt das 3D-Modell. Es
  wurde vorab in 36 Drehwinkeln gerendert, die Figur dreht sich darum rundum
  ohne 3D-Grafik im Companion. Fehlt das Bild, erscheint die bisherige Figur.
- **LED-Gesicht:** Das gemalte Gesicht ist durch eine LED-Punktmatrix ersetzt
  (normal, blinzeln, lächeln, sprechen, Aufnahme).
- **Flüssiger:** etwa 60 Bilder pro Sekunde, Bewegung nach Zeit statt pro
  Takt, weiches Schweben, Wiegen und gedämpftes Drehen.
- **In der Runde:** Läuft die Runde und du lebst (Rundentipps an), dreht sich
  die Figur zum Spiel und kehrt dir den Rücken zu. Kommt ein Tipp, dreht sie
  sich zu dir um, die Sprechblase erscheint und der LED-Mund spricht.
- **Freigestellte Sprechblase:** Die Sprechblase ist jetzt ein Fenster mit
  echter Transparenz je Pixel. Der dunkle Rand um Rahmen und Spitze ist weg,
  der lila Schein läuft weich aus. Sie nimmt CS2 weiterhin nie den Fokus.

### Neu in 0.17.3: Update aus dem Companion heraus funktioniert

Beim Update über den Knopf oder automatisch schloss sich der Companion, ohne
zu aktualisieren, und musste von Hand neu gestartet werden. Ursache: Der
Updater wurde als Kindprozess des lokalen Dienstes gestartet, und Windows
beendete ihn zusammen mit dem Dienst, auf dessen Ende er gerade wartete. Der
Updater läuft jetzt losgelöst, ersetzt die Programmdateien und startet den
Companion danach wieder.

Wichtig: Der Fehler steckt in den installierten Versionen bis 0.17.2. Auf
0.17.3 darum einmal mit der Update-EXE von der Release-Seite aktualisieren
(Doppelklick). Ab 0.17.3 klappen Updates aus dem Companion heraus.

### Neu in 0.17.2: Fehlerbehebung Video-Übernahme

Mit der eigenen TecMon-Engine kam die fertige MP4 nicht auf die Webseite
(„The "path" argument must be of type string“). Das Video wurde aufgenommen,
aber die Webseite konnte es nicht abholen. Jetzt klappt die Übernahme mit
beiden Engines. Bereits aufgenommene Videos liegen weiter im Datenordner unter
`Jobs` und erscheinen im Companion unter den letzten Videos.

### Neu in 0.17.1: Automatische Updates

- Der Companion sucht zwei Minuten nach dem Start und danach alle sechs Stunden nach einem neuen stabilen Release. Ein gefundenes Update wird mit denselben Prüfungen wie beim Klick (Manifest, Größe, SHA-256) selbst installiert, danach startet der Companion neu.
- Nie während eines Downloads, einer Aufnahme oder „Kamera im Spiel setzen“; dann beim nächsten Durchgang.
- Abschaltbar unter „Erweitert → Updates & Info“ (gespeichert in `updates.json`). Ausgeschaltet bleibt es beim Hinweis mit Klick.
- Von 0.17.0 auf 0.17.1 muss das Update noch einmal per Klick installiert werden, ab dann geht es automatisch.

### Neu in 0.17.0: Eigene TecMon-Engine (Vorschau)

- **Download ohne CS Demo Manager:** Sharecodes löst der Companion jetzt selbst über dein angemeldetes Steam auf (boiler-writter, MIT, beim ersten Download vom npm-Paket geladen und gegen die feste SHA-512-Prüfsumme geprüft). Die Demo kommt direkt von Valve und wird lokal entpackt.
- **Aufnahme ohne CS Demo Manager und ohne Datenbank:** Der Companion schreibt den Aufnahmeplan für das offizielle CS2-Plugin selbst, hängt das SHA-256-geprüfte Plugin nur für die Aufnahme ein, startet CS2 über HLAE und führt die Szenen mit FFmpeg zusammen. PostgreSQL startet dafür nicht.
- Die Befehlsfolge entspricht CS Demo Manager 3.20.1 (MIT). Spieler-Slots, Tickrate und Kamerapunkte kommen aus dem Auftrag der Webseite; dafür muss die Webseite den Slot mitschicken.
- **Rückfall:** Aufträge ohne Spieler-Slots (ältere Webseite) laufen automatisch weiter über CS Demo Manager. Schlägt der eigene Download fehl, übernimmt CS Demo Manager. Unter „Erweitert → Setup“ lässt sich die eigene Engine ganz abschalten.
- Läuft CS2 schon, bricht die Aufnahme ab, statt das Spiel zu beenden. Nach der Aufnahme wird nur die eigene Zeile aus `gameinfo.gi` entfernt, nicht eine alte Sicherung zurückgespielt.
- CS Demo Manager und PostgreSQL bleiben in diesem Release installiert. Sie werden erst entfernt, wenn die eigene Engine auf echten PCs geprüft ist.
- **Kamerafahrten und Verfolger-Kamera:** Ein TecMon-Skript für HLAE (`mirv_script_load`, ab HLAE 2.190) setzt die Kamera in jedem Bild. Eine Szene kann weich über bis zu 8 Punkte fahren oder dem Spieler mit Abstand, Höhe und optionalem Kreisen folgen. Der Plan im Skript besteht nur aus geprüften Zahlen des Auftrags. Über CS Demo Manager wird daraus ein fester Punkt bzw. die Egoansicht.
- **Spieler-Intro von vorn:** Die Verfolger-Kamera kann mit einem Startwinkel beginnen, etwa 180° für eine Kamera vor dem Gesicht des Spielers. Die Webseite nutzt das für ein kurzes Intro je Spieler (Capability `camera-angle-v1`). Das Modell und die Skins kommen in CS2 aus der Demo und lassen sich dort nicht tauschen.
- **Kamera im Spiel setzen:** Die Webseite kann CS2 mit der Demo am gewählten Zeitpunkt öffnen lassen. Mit der HLAE-Freikamera fliegen (WASD, R/F hoch/runter, Pfeiltasten schauen) und mit F8 Punkte merken. Nach dem Schließen von CS2 gehen die Punkte an die Webseite. Läuft mit eigenem CS2-Konfigurationsordner, deine Tastenbelegung bleibt unverändert; eine vorhandene `console.log` wird nur gelesen.
- Schon geladene Valve-Demos desselben Matches nutzt der Companion wieder, statt sie erneut zu laden.

### Neu in 0.16.1: Sprechblase im TecMon-Gold-Stil

- Die Sprechblase hat jetzt einen goldenen Rahmen mit abgeschrägten Ecken und einer Spitze zur Figur, eine dunkle Fläche, oben „TecMon“ in Gold mit Schließen-Kreuz und darunter die Tipp-Art mit farbigem Punkt.
- Ein lila Lichtstreifen läuft etwa alle drei Sekunden einmal um den Rahmen, solange die Sprechblase sichtbar ist. Außen liegt ein leichter lila Schein.
- Gestapelte Tipps derselben Runde stehen darunter, kleiner und mit eigener Überschrift.

### Neu in 0.16.0: Tipps aus deinen Demo-Stats und große Sprechblase

- **Mehr aus deinen Matches:** Ist der Companion verbunden, schickt „Meine Stats“ auf der Webseite jetzt zusätzlich deine eigenen Werte pro Map als Summen mit (Capability `insights-v2`): Eröffnungsduelle, getradete Tode, K/D je Seite, Zeit ohne Mitspieler in der Nähe, Bombe verloren und Solo-Plants, Schüsse aus der Bewegung, Kopftreffer, Granaten pro Runde, ungenutzte Granaten beim Tod, Team-, Gegner- und Selbst-Flashes, Flash-Assists, Teamschaden, Schaden pro Runde, Clutches, Runden mit 3+ Kills, Kills nach gewonnenen oder verlorenen Runden sowie Trefferquote und Headshots deiner 8 meistgenutzten Waffen. Daten anderer Spieler gehen nicht mit. Alles bleibt lokal in `insights.json`.
- **Über 20 neue Tipps:** Zu Beginn jeder Seite passt der erste Tipp zur Hälfte, die gerade beginnt (zum Beispiel „Als T liegt deine K/D bei 0,57, als CT bei 1,14 …“, „Mit der Bombe bist du in 8 von 20 Runden gestorben, ohne zu planten …“ oder als CT „Mit der M4A1-S triffst du 30 %, mit der M4A4 nur 18 %. Kauf dir lieber die M4A1-S.“). Danach kommen Gewohnheiten wie verlorene Eröffnungsduelle, wenig getradete Tode, Laufschüsse, niedrige Kopftrefferquote, AWP-Treffer, ungenutzte Granaten, Team- und Selbst-Flashes, Teamschaden und Tilt nach verlorenen Runden. Stärken werden gelobt: Clutches, Entry, Flash-Assists, hoher Schaden, Multi-Kills, Headshot-Quote einer Waffe. Etwa jede vierte Runde kann in der Kaufzeit eine weitere Erinnerung dazukommen. Jeder Tipp kommt höchstens einmal pro Match und erst bei genug Daten (zum Beispiel mindestens 10 Eröffnungsduelle oder 300 Schüsse). Hat eine Map zu wenige Matches, zählen alle Maps zusammen.
- **Spray-Tipp mit deiner Trefferquote:** Beim Waffenkauf steht unter dem Spray-Muster jetzt auch, wie oft du mit dieser Waffe triffst und wie viele deiner Kills damit Headshots sind.
- **Große Sprechblase:** Tipps derselben Runde sammeln sich in einer breiteren Sprechblase (bis zu 4, der neueste oben, ältere etwas gedimmt) statt sich gegenseitig zu ersetzen. Abschaltbar unter „Mehrere Tipps zusammen in einer großen Sprechblase“.
- Abschaltbar wie bisher über „Tipps aus deinen TecMon-Matches“. Ältere Webseiten schicken weiter `insights-v1`, das funktioniert unverändert.

### Neu in 0.15.0: Rundentipps mit Bildern

- **Spray-Muster beim Waffenkauf:** Kaufst du ein Gewehr oder eine SMG, zeigt die Sprechblase das Einschlagmuster der Waffe (Schuss 1, 10, 20, 30 markiert) und beschreibt, in welche Richtung du die Maus ziehen musst. Die Muster stammen aus dem Recoil Lab der Webseite (`spray-patterns.mjs`).
- **Map-Übersicht zu Beginn jeder Halbzeit:** Für Mirage, Dust II, Inferno und Ancient gibt es eine Radarkarte mit Bombenplätzen, Spawns und den bekanntesten Callouts. Die für deine Seite wichtigsten Spots sind gold markiert. Das Radarbild liest der Companion lokal aus der mitinstallierten CS-Demo-Manager-Version. Ohne dieses Bild erscheint nur der Text.
- **Neue Tipps:** früher Tod in den ersten 20 Sekunden, Lob für Runden mit 3 oder mehr Kills, genauere Spray-Beschreibungen.
- **Ruhig, sobald die Runde läuft:** Alle Hinweise kommen jetzt in der Kaufzeit, höchstens drei pro Kaufzeit. Der Kauf-Check erscheint 5 Sekunden vor Ende der Kaufzeit (dafür fordert die cfg zusätzlich `phase_countdowns` an; ausgewertet wird nur der Kaufzeit-Countdown, nie der Bomben-Countdown). Beginnt die Runde, werden offene Tipps verworfen und die Sprechblase blendet sich aus, solange du lebst.
- **Optionen:** Im Companion unter „Rundentipps → Optionen“ und per Rechtsklick auf die Figur („CS2-Rundentipps“) lässt sich jede Funktion einzeln abschalten: Wirtschaft, Kauf-Check, Map-Übersicht, Spray-Muster, Deine Matches, Team & Spielstand, Nach dem Tod, Gewohnheiten, Motivation, Zusammenfassung.
- **Deine Matches von der Webseite:** Öffnest du auf der Webseite „Meine Stats“, während der Companion verbunden ist, schickt die Seite eine kleine Zusammenfassung deiner analysierten Matches an den Companion (pro Map: Matches, Siege, Runden je Seite, Todespositionen). Gespeichert wird sie nur lokal in `insights.json`. Der Companion sagt dir dann zum Beispiel: „In deinen letzten 7 Matches auf Dust II bist du als T 9× bei Long A gestorben. Probier mal eine andere Route, zum Beispiel Short.“ und markiert die Stelle auf der Karte. Löschen geht im Companion mit „Webseiten-Daten löschen“.
- **Team & Spielstand:** Hinweise bei Siegesserien beider Teams (mit verbleibenden Timeouts) und bei wiederholten Rundenenden, zum Beispiel mehrfach durch Zeitablauf als T verloren.

### Neu in 0.14.0: CS2-Rundentipps

Der Companion kann während deiner eigenen CS2-Matches Tipps geben. Er nutzt dafür die offizielle [Game State Integration](https://developer.valvesoftware.com/wiki/Counter-Strike:_Global_Offensive_Game_State_Integration) von Valve: CS2 schickt die Daten selbst an `127.0.0.1:31977/gsi`. Es gibt keinen Speicherzugriff, keine Injektion und keine Eingaben an das Spiel. Die Funktion ist standardmäßig aus und wird im Companion oder per Rechtsklick auf die Figur („CS2-Rundentipps“) eingeschaltet. Dabei legt der Companion `gamestate_integration_tecmon.cfg` im CS2-Ordner `game\csgo\cfg` an, mit einem eigenen zufälligen Token. Beim Ausschalten wird die Datei wieder entfernt. Läuft CS2 gerade, muss das Spiel einmal neu gestartet werden.

Angefordert werden nur die eigenen Spielerdaten (Geld, HP, Rüstung, Waffen, Match-Stats, Map, Runde). Daten über Gegner, Bombenzähler oder Zuschauerblöcke werden nicht angefordert. Während einer Demo-Aufnahme werden die Daten ignoriert. Tipps erscheinen in einer kleinen Sprechblase neben der Figur, die CS2 nie den Fokus nimmt: in der Kaufzeit (Wirtschaft, Pistolenrunde, letzte Runde der Halbzeit, Verlängerung, Matchball, Spray-Hinweis zur gekauften Waffe, Map-Tipps), kurz nach der Kaufzeit als Kauf-Check (Helm, Rüstung, Defuse-Kit, Geld übrig), nach dem eigenen Tod (ungeworfene Granaten, Peek mit wenig HP, AWP ohne Kill) sowie zur Halbzeit und am Matchende mit Zusammenfassung. Über das Match werden außerdem Gewohnheiten erkannt: frühes Nachladen, häufiges Geblendetwerden, Feuerschaden und Runden ohne Kill in Folge.

Sichtbar über dem Spiel ist die Sprechblase nur im Anzeigemodus „Vollbild im Fenster“. Bei FACEIT oder in Turnieren können eigene Regeln für Zusatzprogramme gelten.

### Neu in 0.11.0

Eigenes Cyberpunk-Video-Design: transparente Neon-Konturen am unveränderten CS2-Radar, eine dauerhaft sichtbare schräge Spieleranzeige, Logo und Randakzente in Cyan, Violett und TecMon-Gold. Bei einem Wechsel der Steam-ID fährt ein 1,1 Sekunden langer animierter Stinger mit dem nächsten Spielernamen über das Bild. Mehrere Szenen desselben Spielers bleiben direkt verbunden; keine Szene wird gekürzt. Die neue Grafik wird als festes Branding-v3-Paket geladen, SHA256-geprüft und während des Renderns gesperrt. Die Quellen der eigenen Vektorgrafiken liegen unter tools/cs2-companion/branding/source.

### Neu in 0.10.0

Vollständiger Windows-Installer und getrenntes Programm-Update im Release. Der FFmpeg-Download verwendet einen festen Upstream-Release mit SHA256 anstelle des täglich ersetzten latest-Links. GitHub prüft eine komplette isolierte Neuinstallation vor dem Upload.

### Neu in 0.9.0

Vollständige Browser-Aufnahme mit Sharecode oder direkt übergebener Originaldemo: keine manuelle Pfad-/JSON-Übergabe nötig. Validierte, besitzergebundene Loopback-Übertragung in begrenzten Stücken. Download/Übertragung, Aufnahme, Branding und fertige MP4 werden auf der Webseite gesteuert. Details in der Anleitung.

### Neu in 0.8.1

Native Holo-Sprechblase statt Windows-Rahmen: Spitze zur Figur, eigener ziehbarer Kopfbereich mit Einklappen-/Schließen-Buttons, Cyan-Scanlinien und passende Scrollbar sowie Eingaben.

### Neu in 0.8.0

Native transparente Windows-Desktopfigur mit dem TecMon-Webseiten-Bot: schweben, ziehen und per Klick ein Verbindungs-/Einstellungsfenster ein- oder ausklappen. Infobereich-Menü für Bewegung, Animation, Vordergrund und Beenden. Während lokaler Aufträge wird die Figur ausgeblendet. Das Fenster verwendet die vorhandene lokale Oberfläche in WebView2; Aufnahme und Dateien bleiben lokal. Details und Voraussetzungen stehen in der Anleitung.

### Neu in 0.7.0

Kompakte Standardansicht für die Browser-Steuerung. „Erweitert“ zeigt das bisherige vollständige lokale Studio. Download, Aufnahme und MP4-Übernahme können nach einmaliger Verbindung auf TecMon bedient werden; der Companion bleibt im Hintergrund geöffnet.

### Neu in 0.6.1

Originales TecMon-Logo, natives Startfenster mit animiertem Ladebalken, PostgreSQL erst bei Nutzung und verbesserte Update-Übergabe mit Wiederverbindung. Siehe die Anleitung für Details.

### Neu in 0.6: Video-Branding

Intro, Spielernamen und Wasserzeichen werden lokal mit FFmpeg ergänzt; Freitext und optionales Outro kommen aus dem Website-Auftrag. Das separat geladene Branding-Paket wird gegen feste SHA256-Werte geprüft. Der native Helfer prüft und sperrt die Eingabedateien während des Renderns gegen Schreiben und Ersetzen. Details, Grenzen und Schriftlizenzen stehen in der [Companion-Anleitung](tools/cs2-companion/README.md). Der öffentliche Build enthält zusätzlich einen Windows-Test der tatsächlichen Dateisperren.

### Neu in 0.5

Sharecode-Feld im Website-Auftrag, direkte Verbindung zwischen TecMon und dem lokalen Companion, Download oder Download + CS2-Aufnahme von der Webseite, Rückgabe der MP4 und offizieller Plugin-Fix für neuere CS2-Versionen. [Verbindungsablauf und genaue Grenzen](tools/cs2-companion/README.md).

### Neu in 0.4

Sharecodes oder Match-Dateien lokal herunterladen; mehrere Spielerperspektiven in einem gemeinsamen Highlight-Auftrag; TecMon-Icon in EXE/Installer/Oberfläche; sicherer Umgang mit einer zurückgebliebenen privaten Datenbank beim Update. Die neue Team-Auswahl erfordert den entsprechenden Website-Stand. Siehe Anleitung unter tools/cs2-companion/README.md.

Für bestehende Installationen gibt es im Release eine kleine Update-EXE. Sie aktualisiert nur Companion-Dateien; Datenbank und große Tools bleiben erhalten. Ab 0.4 ist die Updateprüfung direkt im Companion verfügbar.

## Archiv: Capability-Stand aus dem README (bis 04.12.2026)

Stand 04.12.2026 · 0.65.0 (gemergt, PR #166 `d4ce3c1`): keine neue Capability durch Skins, Augen-Downloads, Sprechblasen oder Größenregler. Davor 02.12.2026 · 0.64.2 (gemergt, PR #164 `9e14aae`): Capability-Tabelle unverändert. Callouts für Office, Italy und Arms Race sind lokale Kartendaten. Davor 0.64.1 (gemergt, PR #163 `95d2c80`): Callout-Korrekturen. Neue Materialien, Skin-Farben
(Lichter, 2D-Ansichten, pinker Visier-Punkt) und das reparierte Modell-Nachladen betreffen nur die lokale Figur.

## Hinweis aus dem README: Demo-Downloads auf der Webseite (Stand Add-on 0.2.0, bis 04.12.2026)

Website-PR [#131](https://github.com/KOALAaufPILLEN/tecmon/pull/131) macht direkte Valve-Links im Match-Verlauf und Einrichtungsassistenten sichtbar und kopierbar. Ein leerer Download-Tab gilt nicht als Nachweis, dass Valve keinen Link liefert. Demo-Bytes werden weiterhin nicht über TecMon/Vercel geleitet.

Eine zusätzliche Browser-Erweiterung für lokale Downloads ohne Companion wird im Website-Repository entwickelt (`tools/demo-browser-extension/`), mit Browser-Bildern, Paketen und Anleitung auf `/companion#browser-erweiterung`. Sie ist eine eigenständige Website-Änderung und hier nicht als bereits veröffentlichte Companion-Funktion ausgewiesen. Chromium- und Firefox-Testpakete sind getrennt; Firefox benötigt für dauerhafte Installation noch die Mozilla-Signatur, Safari einen Apple-Build. Aufnahmen in echter CS2-Grafik bleiben Aufgabe des Companion.

Steam-Fehler bei der serverseitigen Ermittlung eines neuen Valve-Links betreffen den eingerichteten Bot-Account, nicht zwangsläufig ein lokal laufendes CS2. Normale Sharecode-Abfragen brauchen weiterhin diesen Bot. Der direkte Steam-Verlauf in Add-on 0.2.0 bietet eine Alternative mit den auf Steam sichtbaren Demo-Links; dabei wird die im Browser angemeldete Steam-Sitzung verwendet, nicht der Nutzer als serverseitiger Bot angemeldet. Ein fehlender oder abgelaufener Valve-Link wird dadurch nicht wiederhergestellt.

## Archiv: frühere Anleitung (`tools/cs2-companion/README.md`, Stand 0.65.0, verschoben am 04.12.2026)

**Stand 0.65.0, 4. Dezember 2026:** [PR #166](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/166)
ist auf main gemergt (`d4ce3c1`), Windows-/Ubuntu-CI vollständig grün. Release-Build durch Merge gestartet;
Veröffentlichung und Installation separat prüfen. 32 Skin-Pakete einschließlich
überarbeitetem Kaiju und Knochenkrone sowie Koi-Garten, Polarlicht, Zuckerrausch und Korallenriff. Die Texturübertragung
berücksichtigt Sichtbarkeit und Modellteile; LED-Zähne bleiben vorn. Neue Skins auswählen und speichern, eigene Entwürfe
bleiben beim Start erhalten. Das Modell lädt einmal neu. Im Malstudio unter „Augen-Designs“ zehn Designs herunterladen,
auswählen, bearbeiten und speichern. Entfernen des Downloads erhält ausgewählte Augen.
Unter Einstellungen → Figur, Ansicht und Autostart: Figur, Sprechblase und Chat unabhängig skalieren; Sprechblasenform,
Farben und Leuchten anpassen oder eine der vier Farbvorlagen wählen. Keine neue Bridge-Capability.

**Stand 0.64.1, 1. Dezember 2026:** [#163](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/163) auf main gemergt (`95d2c80`), Windows-/Ubuntu-Prüfungen grün. Callout-Positionen für Nuke, Overpass, Train, Vertigo, Anubis und Cache aus der tatsächlichen Bereichsgeometrie korrigiert; vier Cache-Callouts wieder enthalten, Vertigo-T-Spawn auf der unteren Etage. Studio-/Materialkorrekturen aus 0.64.0 bleiben enthalten. Keine neue Bridge-Capability. Release-Veröffentlichung und Installation separat prüfen.

**Stand 0.59.0, 29. November 2026:** [#151](https://github.com/KOALAaufPILLEN/tecmon-companion/pull/151) gemergt, Windows-/Ubuntu-Prüfungen grün. Im Malstudio stehen 26 nachladbare Skin-Pakete bereit: Vorschau, Download, Auswahl als Entwurf und Entfernen; erst Speichern übernimmt den Entwurf. Eigene Bemalung, Augen, Striche und andere Materialien bleiben beim Entfernen erhalten. Neue Atlanten sind separat vom Updatepaket verfügbar. Keine neue Bridge-Capability. Release-Auslieferung und Installation separat prüfen.

**Stand 0.50.2 (historisch):** Hersteller-Updater ist mit Companion #129 gemergt. Installer-Veröffentlichung und tatsächliche Installation separat prüfen. Keine neue Bridge-Capability.

Integration mit Einrichtung 0.50.0: Die Auswahl „Nur Stats und Tipps“ bleibt erhalten.
Fehlende Video-Werkzeuge werden nicht automatisch nachinstalliert. Erst nach der
gewählten Nachinstallation werden sie in Hersteller-Updates einbezogen. Während
der Nachinstallation starten weder Aufnahmen noch parallele Werkzeug-Updates.
Version 0.50.2 enthält beide Funktionen; Veröffentlichung und Installation separat prüfen.



### Automatische Werkzeug-Updates ab 0.50.2

Unter **Erweitert → Updates & Info → Externe Komponenten** stehen installierte
und neueste Version, letzter Prüflauf und offene Fehler. HLAE und FFmpeg werden
beim Start, alle sechs Stunden und vor Aufnahme/Kamera geprüft. Stabile
Hersteller-Releases mit SHA-256, maximal 30 Mbit/s, FFmpeg-Encoder-Test vor dem
Austausch. Die Installation wartet auf laufende Spiele, Clip-Puffer und Aufträge.
Keine Prozesse werden beendet; bei Fehlern bleiben die bisherigen Tools erhalten.
Die Automatik ist dort abschaltbar, manuelles Prüfen/Aktualisieren bleibt möglich.

Weitere Komponenten werden über das Companion-Update oder ihre eigene Verwaltung
aktualisiert. Die Übersicht zeigt den jeweiligen Weg. Das Browser-Add-on wird
durch den Browser aktualisiert; das Companion-Update ersetzt keine installierte
Add-on-Kopie. Keine neue Bridge-Capability.

Diese Anleitung beschreibt Einrichtung, Browser-Verbindung, Aufnahme und Video-Branding. Seit 0.40 laufen Download und Aufnahme nur noch über die eigene TecMon-Engine: ohne CS Demo Manager, ohne PostgreSQL und ohne Passwort im Setup. Ältere Abschnitte weiter unten beschreiben teils den früheren CS-Demo-Manager-Weg und bleiben als Versionsverlauf stehen.

### Cyberpunk-Overlay und Spielerwechsel ab 0.11

Das dauerhafte Video-Design verwendet transparente Neon-Konturen in Cyan/Violett, TecMon-Gold, eine schräge Spieleranzeige mit Map und Szenennummer sowie dezente Randakzente. Die originale CS2-Minimap wird nicht verschoben oder ausgeschnitten; der Rahmen ist für den Standard-Radar der 16:9-Aufnahme ausgelegt. Abweichende persönliche HUD-Skalierungen können die Ausrichtung verändern.

Bei einem Wechsel der Steam-ID zwischen Szenen wird automatisch ein 1,1 Sekunden langer animierter Stinger eingefügt. Er zeigt Logo und nächsten Spielernamen, schaltet die eingefrorenen Spielbilder unter einer vollständig deckenden Grafik um und gibt die nächste Szene frei. Die eigentlichen Szenen werden nicht gekürzt. Aufeinanderfolgende Szenen desselben Spielers bekommen keinen Stinger. Der Übergang hat eine stille Tonspur; die Spieltonspuren der Szenen bleiben erhalten.

Das Branding-v3-Paket (ab 0.13: Rahmen oben in der Mitte um Spielstand und Spielerbilder, deutlichere Ränder links und rechts, kräftigere Spielerkarte) wird einmal von einer festen Release-URL geladen. Paket, PNGs, Logo und Schrift haben feste SHA256-Werte. Der native Renderer prüft und sperrt die Grafiken, Filter, Textdateien und Quellvideos gegen Schreiben/Ersetzen bis FFmpeg fertig ist. Eigene SVG-Quellen und Build-Skript sind öffentlich. Deaktiviertes Video-Branding überspringt auch das HUD und die Stinger. Intro und Outro bleiben unabhängig wählbar.

### X-Ray und feste Freecam-Punkte (Companion mit `camera-points-v1`)

Auf der Webseite läuft die CS2-Aufnahme jetzt in vier Schritten: Szenen, Kamera, Aufnahme, Video & YouTube.

- **X-Ray** ist standardmäßig an. Der Auftrag trägt `xray` (fehlt es, gilt `true`), der Companion setzt daraus `showXRay` je Sequenz.
- **Kamerapunkte:** In der 3D-Flugkamera „Kamerapunkt setzen“ oder einen Punkt auf Kopfhöhe des gewählten Spielers anlegen. Je Szene wählt man Egoansicht oder einen Punkt, optional nur für die ersten Sekunden, danach Ego. Im Auftrag stehen dafür je Sequenz bis zu 12 `cuts` (`{tick, kind:"free", x, y, z, pitch, yaw}` oder `{tick, kind:"player"}`), ausschließlich als Zahlen.
- Die eigene Engine springt in der Aufnahme direkt zu den Punkten (Aktionsdatei für das CS2-Plugin); eine Datenbank ist dafür nicht nötig.
- Fließende Kamerafahrten und die Verfolger-Kamera übernimmt das TecMon-Skript in HLAE (siehe Hauptdokumentation).

### Video-Branding ab 0.6

Die Webseite exportiert die Optionen für Intro (3 Sekunden), Spielernamen, Wasserzeichen, Freitext und optionales Outro (2 Sekunden). Ein Spieler erhält „Spielername · HIGHLIGHTS“, mehrere Spieler „TEAM-HIGHLIGHTS“. Dekorative Zeichen werden für die Videoschrift bereinigt; originale Namen und Steam-IDs bleiben im Auftrag erhalten. Barlow Condensed unterstützt vor allem lateinische Namen; andere Schriftsysteme können Ersatzglyphen zeigen.

Der installierte Windows-Companion lädt beim ersten Branding-Auftrag das feste `TecMon-Branding-v1.json` aus Release v0.6.1. Es enthält TecMon-Logo, Barlow Condensed Bold und OFL-Lizenz. Paket- und Einzeldatei-SHA256 stehen fest im Code. Geänderte Downloads oder Cache-Dateien werden abgelehnt. URLs und angebliche Soll-Prüfsummen aus Aufträgen werden nicht verwendet. Das Paket liegt zusätzlich unter `branding/` als öffentliche Testfixture; `scripts/build-branding-pack.mjs` dokumentiert Quellen, Revisionen und Prüfsummen.

Ein zufälliger privater Arbeitsordner enthält die benötigten Visuals und Texte. Der native Helfer öffnet vor FFmpeg die Eingabedateien mit `FileShare.Read`, prüft SHA256 über die geöffneten Handles und hält sie während des Renderns offen. Windows blockiert dadurch Schreiben, Löschen und Ersetzen. Steuerparameter kommen über die Standardeingabe aus dem Companion. Texte werden wörtlich als UTF-8 mit `drawtext expansion=none` verwendet. Temporäre Arbeitsdateien werden anschließend entfernt. Rohaufnahmen bleiben lokal erhalten; als Ergebnis wird ausschließlich die erfolgreich gebrandete MP4 angeboten.

Diese Schutzkette verhindert beschädigte Downloads und Dateiaustausch während des Renderns. Sie ist kein Schutz vor jemandem, der den Companion-Code, dessen feste Prüfsummen oder den laufenden Prozess mit ausreichenden Rechten verändern kann.

Die Webseite verlangt für aktiviertes Branding Companion 0.6+. Bei JSON-Import ebenfalls zuerst aktualisieren. Ältere Aufträge erhalten in 0.6 standardmäßig Branding mit Intro; alternativ ist Branding ausdrücklich abschaltbar. Der Quellmodus benötigt für Branding den nativen Windows-Helfer.

Validierung: 25 Companion-Tests einschließlich verändertem Paket/Cache, Titelbildung, Dateireihenfolge, wörtlichen Texten, Cleanup und Abbruch vor CS2 bei Integritätsfehler. Ein Windows-Test blockiert echte Schreib- und Löschversuche und verhindert den Encoderstart nach einer Dateiveränderung. Echte FFmpeg-Tests mit vorher aufgenommenen CS2-Szenen erzeugten Single- und Team-Videos einschließlich Namenswechsel, Intro und optionalem Outro, auch in einem Umlautpfad.

Für eine bestehende Installation die kleine **TecMon-Companion-Update.exe** aus dem GitHub-Release verwenden oder im Companion „Auf Updates prüfen“ wählen. Neue Installationen verwenden **TecMon-Companion-Setup.exe** aus demselben Release. Steam und CS2 müssen installiert sein.

### Einrichten

1. Setup starten. Programmordner, Datenordner und optional den Demo-Ordner wählen. Alle Laufwerke sind über die normale Windows-Dateiauswahl erreichbar, soweit das Windows-Konto darauf zugreifen darf.
2. Den automatisch gefundenen CS2-Pfad prüfen oder `cs2.exe` auswählen.
3. Lizenzhinweise lesen und „Installieren & einrichten“ wählen. Bei fehlender Microsoft-Laufzeit öffnet sich deren offizieller Installer mit gegebenenfalls erforderlicher Adminfreigabe.
4. Das Setup lädt HLAE und FFmpeg mit Prüfsumme, legt den privaten Datenordner und einen eigenen HLAE-Config-Ordner an und hinterlegt alle Tool-Pfade automatisch. Eine Datenbank oder ein Passwort braucht es nicht.
5. Danach „TecMon Companion starten“ oder die Desktop-/Startmenü-Verknüpfung verwenden. Das Studio öffnet sich als eigenes Edge-App-Fenster; alternativ wird der Standardbrowser verwendet.

Einstellungen liegen unter `<Datenordner>/TecMon-Private`, mit Windows-Zugriff ausschließlich für dein Konto. Ältere Installationen (bis 0.39) behalten ihre frühere Datenbank und CS-Demo-Manager-Dateien auf der Festplatte; der Companion startet sie nicht mehr.


### Highlights aufnehmen

#### Neu in 0.5: Webseite direkt verbinden und CS2-Plugin reparieren

1. Companion starten, auf **https://tecmon.online** „Companion verbinden“ anklicken. Falls der Browser fragt, lokalen Zugriff erlauben.
2. Den Zahlencode vergleichen und im Companion unter „Webseite verbinden“ diese Webseite freigeben. Die Verbindung gilt nur für genau diese TecMon-Adresse und diesen Browser und lässt sich im Companion widerrufen.
3. Danach den Companion im Hintergrund laufen lassen. Im Steam-Bereich der Webseite Demos direkt herunterladen. Bei Highlights den Sharecode des passenden Matches eintragen, Spieler/Szenen wählen und „Demo herunterladen & in CS2 aufnehmen“ starten.
4. Steam muss angemeldet und CS2 vor dem Start geschlossen sein. Download, Entpacken, CS2-Aufnahme und Konvertierung laufen auf dem PC. Die fertige MP4 erscheint auf der geöffneten Webseite und bleibt im lokalen Auftragsordner. Ein Seitenwechsel unterbricht nur die Statusanzeige, nicht den lokalen Auftrag; das Ergebnis ist dann im Companion zugänglich.

Die JSON-Übergabe bleibt möglich. Der sichtbare Sharecode wird mit exportiert. Keine Steam-API-Schlüssel, Passwörter oder YouTube-Tokens gehören in diese Datei.

**Aufnahmefix:** Das unveränderte CSDM-3.20.1-Plugin kann unter neueren CS2-Versionen die komplette Demo abspielen, ohne Sprünge oder Aufnahme. Vor einer Aufnahme aktualisiert die verwaltete Installation ausschließlich das bekannte Original-Plugin auf den offiziellen Upstream-Build `3ba51c9d9a09d1c73cfda2d4cd2cebf0b974168b` (passend zum CS2-Update vom 11.11.2026, enthält Fix #1483). Ein früher von TecMon eingesetzter Build wird dabei ebenfalls ersetzt. URL und SHA-256 sind in `recording-engine.mjs` festgelegt; ein unbekanntes Plugin wird nicht überschrieben. Das bisherige Plugin bleibt als `.3.20.1-backup` erhalten. Dafür ist beim ersten Mal Internet nötig. Die kleine Update-EXE enthält weiterhin keine großen Tool-Pakete.

Ein echter kurzer Test auf CS2 1.41.9.6 mit dem korrigierten Plugin erzeugte am 08.11.2026 eine 2-Sekunden-MP4 (720p, H.264/AAC) mit der ausgewählten Spieleransicht. Das ist kein Nachweis für jede Map, Demo oder längere Team-Aufnahme.

#### Sharecodes und Team-Videos

Im Steam-Match-Bereich der Webseite „Für Companion exportieren“ wählen: Die Datei enthält ausschließlich bis zu zehn Sharecodes, keine API-Schlüssel oder Steam-Anmeldecodes. Im Companion über „Auftrag / Matches öffnen“ importieren, Steam lokal anmelden und den Download bestätigen. Alternativ Sharecodes direkt einfügen. CS2 vorher schließen. Seit 0.40 lädt die eigene Engine (boiler-writter mit fester Prüfsumme, `valve-download.mjs`) und entpackt lokal in einen eigenen Download-Ordner. Abgelaufene Valve-Demos werden als Fehler angezeigt. Download und Aufnahme laufen nacheinander; kein Spiele- oder Demo-Upload auf den Webserver.

Bei aus Steam geladenen Replays enthält der Aufnahmeauftrag auch den bekannten Sharecode. Der Companion kann die heruntergeladene Demo dann diesem Auftrag zuordnen. Bei manuell geladenen Dateien die passende Originaldemo selbst auswählen; ein Sharecode lässt sich nicht aus jeder Demo rekonstruieren.

In den Highlights mehrere Spieler, „Alle Spieler“ oder „Team des gewählten Spielers“ auswählen. Die Teamzuordnung richtet sich nach der ersten Runde, nicht nach wechselnden T-/CT-Seiten zur Halbzeit. Ein gemeinsames Zeitbudget (z. B. bis zu fünf Minuten) begrenzt die Summe aller Szenen. Die Auswahl berücksichtigt Spieler reihum, vermeidet überlappende Szenen derselben Perspektive und sortiert anschließend chronologisch. Jede Szene bleibt eine Egoansicht; verschiedene Spieler erscheinen nacheinander in einer gemeinsamen MP4, kein Splitscreen. Der Export bleibt mit Aufträgen der Version 1 kompatibel.

Beim Update zuerst den laufenden Companion über „Companion beenden“. Nur bei älteren Installationen (bis 0.39) beendet das Setup einen noch laufenden, in `installation.json` genannten privaten PostgreSQL-Cluster vor dem Entpacken; dessen Daten bleiben erhalten, gestartet wird er nicht mehr.

Im TecMon-Replay unter „In CS2 aufnehmen“ den Auftrag als `.tecmon.json` exportieren. Im Companion öffnen, Originaldemo mit „Demo wählen“ auswählen, CS2-Partie beenden und Aufnahme bestätigen. Danach die MP4 im Replay auswählen und mit Spielername/Freitext und Steam-Link veröffentlichen. Demos und Aufnahme bleiben lokal; der Companion erhält keine YouTube-Secrets.

Übertragen werden Spieler-Egoansichten (oder feste Freecam-Punkte, siehe oben) bei normalem Tempo und Spielton ohne Voicechat. Browser-Kameras, automatische Killcam, Zeitlupe, Musik und Web-Overlays werden nicht übertragen. Originaldemo und Tickbereiche müssen zusammengehören. Maximal 40 Szenen / 20 Minuten pro Auftrag. HLAE ausschließlich für Demos verwenden, nicht mit Matchmaking verbinden; nach CS2-Updates kann eine neue HLAE-Version erforderlich sein.

### Entwickler

Für den vollständigen Installer `scripts/build-companion-installer.ps1` verwenden. Der Build prüft `windows/dependency-manifest.json`, extrahiert unveränderte Originalpakete und kompiliert Launcher/Setup mit dem vorhandenen Windows-.NET-Framework-Compiler. Seit 0.40 gehören weder CS Demo Manager noch PostgreSQL zum Build; der TecMon-Demo-Rewriter wird mit `cargo build --locked` gebaut. Die Binärpakete sind separat; keine Laufzeit-Binaries gehören ins Git-Repository.

Tests: `node --test "tools/cs2-companion/test/*.test.mjs"`. Der reale Einrichtungstest verwendet einen eigenen Test-Datenordner. Automatisierte Tests ersetzen keinen echten CS2-Aufnahmetest.

Paketversionen und Lizenzhinweise: `windows/THIRD-PARTY-NOTICES.txt`, `windows/dependency-manifest.json`.

GitHub-Release: Das Kernpaket enthält Companion und Node.js. HLAE und FFmpeg werden bei fehlender Installation direkt von ihren Originalanbietern heruntergeladen und anhand des Manifests geprüft. Dafür ist beim ersten Setup Internet nötig. Bereits installierte Videotools werden weiterverwendet. Ein vollständiger lokaler Offline-Build ist weiterhin möglich.

### Aktualisieren ohne Neuinstallation

Für eine bestehende Installation (ab 0.3.1) die kleine TecMon-Companion-Update.exe aus dem neuesten GitHub-Release verwenden. Vorher den Companion schließen. Die Update-EXE erkennt den installierten Programmordner über den Deinstallationseintrag; alternativ den eigenen TecMon-Programmordner auswählen. Es werden nur eigene Programmdateien aktualisiert; unveränderte Dateien werden per SHA256 übersprungen. Runtime, Tools, Zugangsdaten, Demos und Videos (bei älteren Installationen auch deren Datenbank) werden nicht ersetzt.

Ab 0.4: Im Companion Auf Updates prüfen und anschließend Update installieren wählen. Das Paket wird ausschließlich aus stabilen Releases des offiziellen Repositories bezogen. Größe und SHA256 werden vor dem Start geprüft. Nach dem Beenden des lokalen Servers übernimmt ein separater Update-Prozess und startet den Companion wieder. Änderungen an großen Drittanbieter-Tools können weiterhin einen gesonderten Tool-/Installer-Schritt erfordern.


### Lokale Browser-Verbindung und Sicherheit

Der HTTP-Dienst bindet nur an `127.0.0.1:31977`. CORS ist auf `https://tecmon.online`, `https://app.tecmon.app` und `https://tecmon-app.vercel.app` begrenzt; Preview-Domains sind nicht pauschal freigegeben. Jede Verbindung braucht einen fünf Minuten gültigen Code und die ausdrückliche Freigabe im lokalen, sitzungsgeschützten Companion. Es gibt maximal 16 gespeicherte Verbindungen. Der Browser speichert sein zufälliges Zugriffstoken ausschließlich lokal; Companion speichert dessen SHA-256 und die genaue Website-Adresse unter `bridge-devices.json` im privaten Profil. Diese Datei gehört niemals ins Repository.

Freigegebene Webseiten dürfen nur Sharecodes herunterladen, validierte Szenen mit diesen Demos aufnehmen, ihren Auftragsstatus und ihre fertigen Videos abrufen. Sie dürfen keine lokalen Dateipfade, Programme, Spielbefehle, Datenbankoptionen oder Updates vorgeben. Es läuft höchstens ein Download-/Aufnahmeauftrag gleichzeitig. Andere verbundene Browser können fremde Aufträge nicht abrufen. „Verbindung vergessen“ entfernt nur das Token im Browser; „Verbindung widerrufen“ im Companion sperrt es dauerhaft.

Chrome/Edge können eine Berechtigung für lokalen/Loopback-Zugriff verlangen. Bei Ablehnung oder nicht unterstütztem Browser bleibt die JSON-/MP4-Dateiübergabe nutzbar. Das Companion-Fenster darf minimiert sein; „Companion beenden“ stoppt den Dienst.


### Neu in 0.6.1

Das originale TecMon-Logo erscheint im Windows-Icon und beim Start mit animiertem Ladebalken. Der lokale Dienst startet ohne PostgreSQL. Die private Datenbank startet erst für Download, Aufnahme, den ausdrücklichen Datenbanktest oder das Öffnen des CS Demo Managers. Die CSDM-Oberfläche wird nur auf Wunsch geöffnet.

Beim Update wird zuerst die Bestätigung an die Oberfläche übertragen, dann der lokale Dienst beendet. Der Updater wartet auf die Freigabe des Dienstes statt auf eine möglicherweise weiter belegte Prozess-ID. Die Oberfläche verbindet sich nach dem Neustart neu. Bei Problemen die kleine Update-EXE aus dem offiziellen Release verwenden; das Ergebnis steht im Programmordner unter `update-result.json`.


### Standardansicht und erweiterter Modus (0.7.0)

Der Companion öffnet standardmäßig eine kompakte Ansicht: Update-Hinweis, TecMon öffnen, Browser-Verbindung (Freigaben direkt in derselben Karte), lokaler Auftragsstatus und die drei neuesten Videos mit „Abspielen“ und „Im Ordner zeigen“. Beim Start prüft der Companion einmal still auf ein neues stabiles Release; installiert wird nur nach Klick. „Erweitert“ blendet das Aufnahme-Studio in Tabs ein: Setup, Demos, Aufträge sowie Updates & Info. „Companion beenden“ steht unten und fragt einmal nach. Eingaben und laufende Aufträge bleiben beim Umschalten erhalten.

Rechtsklick auf die Desktopfigur oder das Tray-Symbol: Statuszeile (verbunden, Verbindung bestätigen, Aufnahme läuft), Einstellungen öffnen, TecMon öffnen, Videos-Ordner öffnen, Nach Updates suchen bzw. Update installieren, Untermenü „Figur“ (Umherfliegen, Animation, Im Vordergrund, ausblenden), „Mehr“ (Studio im Browser, WebView2-Download nur wenn die Runtime fehlt) und Companion beenden.

Im TecMon-Browser einmal „Companion verbinden“ wählen, die Zahlencodes vergleichen und die Anfrage im Companion freigeben. Bereits eingerichtete Verbindungen bleiben über Neustarts erhalten. Danach kann das Fenster minimiert bleiben: Match-Demos herunterladen, mehrere Spieler auswählen, Download + Aufnahme starten und die MP4 übernehmen funktioniert auf der Website. Steam muss lokal angemeldet und CS2 / CS Demo Manager vor dem Start geschlossen sein. Der Companion-Dienst muss weiterlaufen. Manueller Dateiimport und Sonderfälle bleiben unter „Erweitert“ verfügbar.

Verbindungsanfragen erscheinen automatisch auch in der Standardansicht. Nach dem Verbinden verschwindet der Einrichtungsbereich; Verbindungen lassen sich unter „Erweitert“ verwalten und widerrufen. Die Anzeige „Browser-Verbindung eingerichtet“ bedeutet eine gespeicherte Freigabe, nicht, dass gerade ein Browserfenster geöffnet ist.


### Windows-Desktopfigur (0.8.0)

Die native EXE öffnet jetzt den schwebenden Bot von der TecMon-Webseite statt eines separaten Edge-App-Fensters. Der Bot hat einen transparenten Hintergrund und wechselt seine Gesichtsausdrücke. Er fliegt langsam innerhalb des Arbeitsbereichs seines Monitors; mit gedrückter linker Maustaste lässt er sich auch auf andere Monitore ziehen. Ein kurzer Klick öffnet oder schließt das daneben positionierte Verbindungs-/Einstellungsfenster. Die Aufnahme-Tools starten weiterhin erst bei Bedarf.

Rechtsklick: Umherfliegen, Animation und Vordergrundanzeige ein-/ausschalten, Figur ausblenden, Browser-Studio öffnen oder Companion beenden. Das Infobereich-Symbol holt eine ausgeblendete Figur zurück. Die EXE erneut öffnen bringt die vorhandene Figur und ihr Fenster zurück; es wird keine zweite Desktopfigur gestartet. Während Download/Aufnahme blendet sich die Figur mitsamt Fenster aus und erscheint nach Abschluss wieder. Das verhindert, dass sie mit aufgenommen wird.

Das Einstellungsfenster verwendet Microsoft WebView2 für die vorhandene lokale Oberfläche, einschließlich „Erweitert“. Der SDK ist im geprüften kleinen Update enthalten; die Evergreen Runtime muss auf Windows vorhanden sein. Wenn sie fehlt, bleibt die Figur verfügbar und zeigt einen Hinweis mit Browser-Alternative und offiziellem Microsoft-Download im Rechtsklick-Menü. Es wird kein Runtime-Installer stillschweigend ausgeführt.

WebView2 ist auf die lokale Companion-Adresse beschränkt. Externe zugelassene HTTPS-Links öffnen den Standardbrowser; andere Navigation und Berechtigungsanfragen werden abgelehnt. Es gibt keine WebView-Hostobjekte, kein Chat-LLM, keine Bildschirmaufzeichnung oder globalen Maus-/Tastatur-Hooks. Verschieben wird nur während eines Ziehens der Figur verarbeitet.

Während einer Aufnahme oder eines Downloads bleibt die Figur sichtbar, liegt aber hinter CS2 und bewegt sich nicht; das Tray-Symbol zeigt „Aufnahme läuft“. Die Figur beendet sich nur, wenn der lokale Dienst nicht mehr erreichbar ist, nicht schon, wenn er während der Aufnahme langsam antwortet. „Companion beenden“ wartet auf den Abschluss aktiver Aufträge. Das Schließen des Einstellungsfensters klappt es nur ein. Ein gestoppter lokaler Dienst beendet die Desktopfigur ebenfalls; Updates warten beim Ersetzen noch verwendeter Programmdateien kurz auf dieses Ende.

### Holo-Sprechblase (0.8.1)

Das native Desktop-Menü hat eine echte abgerundete Sprechblasenform mit Spitze zur Figur. Der Holo-Look übernimmt Cyan-Kanten, dunkles blaues Glas und Scanlinien vom TecMon-Waffen-Hologramm. Eigene Fensterbuttons ersetzen die Windows-Titelleiste: Minus und X klappen nur die Sprechblase ein, der Bot läuft weiter. Der Kopfbereich lässt sich ziehen. Die Scrollbar, Eingaben, Buttons und der erweiterte Modus verwenden denselben Holo-Stil. Beim Öffnen auf der anderen Seite des Bots wird die Spitze gespiegelt.

### Automatischer Browser-Ablauf (0.9.0)

Nach einmaliger Verbindung: Im Replay Spieler und Szenen wählen, die lokale Aufnahme bestätigen und „In CS2 aufnehmen“ drücken. Ein vorhandener Sharecode lädt die Originaldemo lokal von Valve. Ohne Sharecode übergibt die Webseite ihre bereits geladene, entpackte Demo direkt über Loopback an den Companion (maximal 2 GB, Stücke bis 4 MiB). Keine JSON-Datei und keine lokale Pfadauswahl nötig. Aufnahme, Branding und MP4-Übernahme in die Webseite folgen automatisch. Ein unterbrochener Statusabruf wird wiederholt; das letzte Ergebnis lässt sich im selben Browser-Tab nach Neuladen und erneutem Laden desselben Matches abrufen, solange der Companion-Dienst nicht beendet wurde.

Demo-Übertragungen brauchen die vorhandene Browser-Freigabe und sind an deren Besitzer gebunden. Fremde lokale Pfade oder Programme können nicht vorgegeben werden. Stücke werden auf Größe, Offset, Gesamtlänge und CS2-Dateikopf geprüft. Höchstens vier ausstehende Übertragungen; veraltete Staging-Ordner werden nach 30 Minuten beim nächsten Start einer Übertragung aufgeräumt. Abgebrochene Übertragungen können vom Besitzer verworfen werden. Aufnahmen erfordern weiterhin die ausdrückliche Bestätigung im Browser.

Fertige Videos werden erst nach einem weiteren ausdrücklichen Klick auf YouTube veröffentlicht. Die Webseite bietet Öffentlich (Standard), Nicht gelistet und Privat sowie optionalen Discord-Versand an. Diese Einstellungen ändern keine YouTube-Secrets im Companion; der erhält weiterhin keine Kanal-Zugangsdaten.
