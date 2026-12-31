# TecMon-Demo-Rewriter

Kleines Rust-Programm des TecMon Companion (MIT). Es schreibt in einem
Durchgang eine **Kopie** einer CS2-Demo, in der gewählte Spieler ein anderes
Agentenmodell, andere Waffen-Skins, Messer und Handschuhe tragen, und stellt die
Bodygroups der Handschuhe passend zum Modell ein. Die Original-Demo bleibt
unverändert. Nichts davon läuft im Spiel.

## Aufrufe

```
tecmon-demo-rewriter rewrite <auftrag.json>   # Agenten, Skins, Messer, Handschuhe umschreiben
tecmon-demo-rewriter learn <demo.dem>         # Bodygroups je Modell aus einer Demo lesen
tecmon-demo-rewriter looks <demo.dem>         # Aussehen je Spieler (Prüfung)
tecmon-demo-rewriter compare <a.dem> <b.dem>  # alle Felder außer Modellfeldern vergleichen
tecmon-demo-rewriter events <demo.dem>        # Ereignisse mit Waffenangaben (Killfeed, Prüfung)
tecmon-demo-rewriter hash <modellpfad>        # Ressourcen-ID eines Modells
tecmon-demo-rewriter econ <demo.dem> <id64>   # Skin-Felder der Waffen und Handschuhe eines Spielers (Prüfung)
tecmon-demo-rewriter stickers <demo.dem>      # Sticker je Waffe (Prüfung)
tecmon-demo-rewriter attributes <demo.dem>    # alle Attribute je Waffe (Prüfung)
```

Auftrag (`agent-swap.mjs` im Companion erzeugt ihn):

```json
{
  "input": "match.dem",
  "output": "match.tecmon-swap.dem",
  "learn": "match.dem",
  "looks_cache": "agent-looks.json",
  "scenes": [{ "steamid": "7656119…", "start": 1400, "end": 2040 }],
  "players": [{
    "steamid": "7656119…",
    "t": "agents/models/…/….vmdl",
    "clear_stickers": [7],
    "skins": [
      { "kind": "weapon", "def": 7, "paint_kit": 180, "seed": 3, "wear": 0.15, "legacy": 0, "stickers": [12730, 0, 1, 0, 8601] },
      { "kind": "knife", "def": 507, "side": "t", "paint_kit": 38, "seed": 1, "wear": 0.01 },
      { "kind": "glove", "def": 5030, "side": "ct", "paint_kit": 10037, "seed": 1, "wear": 0.1 }
    ]
  }]
}
```

## So funktioniert es

- `m_hModel` eines Spieler-Pawns ist die Ressourcen-ID des Modells:
  MurmurHash64B des kleingeschriebenen Pfads mit Startwert `0xEDABCDEF`.
- Bodygroups (`m_nBodyGroupChoices`) und `m_MeshGroupMask` legen fest, ob die
  Standard-Handschuhe des Agenten sichtbar sind. Welcher Platz das ist, hängt
  vom Modell ab. Der Rewriter lernt es aus der Original-Demo (wie CS2 selbst es
  gesetzt hat), merkt es sich in `looks_cache` und schätzt nur, wenn ein Modell
  noch nie mit und ohne Handschuhe gesehen wurde (`guessed` in der Antwort).
  Bei bekannten Varianten bleiben Handschuhe und Entschärfungskit getrennt.
  FBI B und FBI F verwenden unterschiedliche Reihenfolgen. Für unbekannte Modelle
  verwendet der Rewriter als letzte Möglichkeit die Modellfamilie.
- Die optionalen `scenes` stammen nur aus dem geprüften lokalen Aufnahmeplan.
  Im Bereich ab `start` bis vor `end` ermittelt der erste Durchgang die aktive
  Waffe über den Handle samt Seriennummer. Die erste passende Nutzung gewinnt.
  Das Aussehen bleibt ab der Erzeugung stabil, auch bei einer späteren Übergabe.
  Ist für eine Schusswaffe kein Träger zugeordnet, gilt weiter der ursprüngliche Besitzer.
- Für Waffen des Spielers setzt der Rewriter (`src/skins.rs`) die Attribute 6 (Paintkit), 7 (Muster) und 8 (Abnutzung)
  in `m_NetworkedDynamicAttributes`, die Fallback-Werte, eine eigene markierte
  Item-ID (oberstes Byte `0x7E`; nie `0xF…`, das liest CS2 als Faux-ID mit
  Definition und Paintkit und stürzt bei Unsinn-Werten ab), Qualität und das Namensschild
  „www.TecMon.Online“. `legacy` stellt `m_MeshGroupMask` (2/1) und
  `m_nBodyGroupChoices.0000` (1/0) auf das alte oder neue Waffenmodell.
- Für ein sichtbares Messer müssen Definition, Waffenname als Subclass-Token
  und `m_hModel` zusammenpassen. Ein Modellwechsel ist auf neutrale `CKnife`
  ohne fremden Animationsgraphen beschränkt. Der Rewriter prüft die in
  `AnimAssetData` registrierten Skelette. Er schreibt keine Posen oder Stringtabellen.
  Fehlt das gewünschte Skelett, bleibt die Lackierung auf einem passenden Modell
  oder das Originalmesser erhalten. `knifeFallbacks` enthält Wunschdefinition,
  Ersatzdefinition (0 für Original) und beide Paintkits.
- `src/knife-finishes.json` gruppiert die 576 Paare aus Definition und Paintkit
  im TecMon-Skin-Katalog nach Lackierung. Doppler und Gamma Doppler werden zusätzlich
  nach Paintkit getrennt. Quelle ist [ByMykel/CSGO-API](https://github.com/ByMykel/CSGO-API)
  (MIT, Katalogstand 17.11.2026). Es werden keine Spielmodelle mitgeliefert.
- Killfeed: Bei Messer-Kills mit getauschtem Messer bekommt das Ereignis
  `player_death` den Namen des neuen Messers (`KILLFEED`), dessen Item-ID und
  Faux-ID; alle anderen Ereignisse bleiben, wie sie sind.
- Handschuhe: `m_EconGloves` des Pawns je Seite, dazu `m_nEconGlovesChanged`.
  Auf der Seite ohne Wunsch merkt sich der Rewriter die echten Handschuhe und
  stellt sie nach einem Seitenwechsel wieder her.
- Sticker der getauschten Waffen (`clear_stickers`): nur die Sticker-IDs
  (Attribute 113, 117, …) werden 0.
- Gewählte Sticker (`stickers`, nur Waffen, fünf Plätze, 0 = leer): Für Platz n
  (0 bis 4) stehen die ID in Attribut 113 + 4n, danach Abnutzung, Größe und
  Drehung, der Versatz in 278 + 2n und 279 + 2n, die Platznummer in 290 + n. Der
  Rewriter setzt Standardwerte ohne freie Platzierung. Die echten Sticker der Waffe
  verschwinden dabei immer.
- Fehlen Felder im Paket, weil sie dem Klassen-Baseline entsprechen, fügt der
  Rewriter sie ein und kodiert dafür die Feldliste des Pawns neu.

## Bibliothek

`vendor/source2-demo` ist [source2-demo](https://github.com/Rupas1k/source2-demo)
0.5.11 von Artem Rupasov (MIT OR Apache-2.0, Lizenztexte im Ordner).
TecMon-Änderungen sind mit „TecMon:“ markiert:

- `stream/field_path/encode.rs`: Kodierer für Feldpfad-Listen
- `stream/field_path/codec.rs`: Huffman-Code einer Feldpfad-Operation schreiben
- `parser/demo/writer/*`: `DemoRewriter::extra_entity_fields()` und das
  Neukodieren eines Entity-Feldblocks

Eigene Umsetzung; kein Code aus anderen Skin-Tauschern. Die Feldnamen und
Werte stammen aus dem Netzwerk-Schema von CS2 und aus echten Demos.

## Prüfen

```
cargo test --release
(cd vendor/source2-demo && cargo test --lib --no-default-features --features cs2)
tecmon-demo-rewriter compare original.dem umgeschrieben.dem
```
