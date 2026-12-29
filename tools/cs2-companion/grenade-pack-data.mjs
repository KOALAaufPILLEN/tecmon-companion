/**
 * Granaten-Pakete: die Standard-Smokes je Karte (Nutzerwunsch 29.12.2026).
 *
 * `n` ist die Nummer im Wurf-Atlas (`lineup-atlas-data.mjs`); Standpunkt, Blick, Wurfart und Bilder kommen von dort. Hier
 * steht nur, was ein Mensch wissen muss: `title` (was die Smoke macht), `stand` (wo man steht) und `aim` (wohin das
 * Fadenkreuz gehört). Jede Zeile ist an Ziel- und Wurfbild geprüft; die Texte sind eigene Worte. Reihenfolge = Reihenfolge
 * in der Kaufzeit, Würfe direkt ab Spawn zuerst. Nur Einträge mit sichtbarer Smoke auf dem Zielbild aufnehmen.
 */
const s = (n, title, stand, aim) => ({ n, title, stand, aim });

export const GRENADE_PACKS = {
  de_dust2: {
    t: [
      s(86, "Xbox-Smoke", "T-Spawn, dicht an der Hauswand", "Oberkante der Brücke über Mid, unter der Lampe"),
      s(6, "Mid Doors", "T-Spawn, geduckt unter der Lampe Richtung Mid", "Oberkante des Lampenschirms"),
      s(24, "Long-Ecke", "T-Spawn, links an der Wand", "Über das kleine Dachhaus, rechts neben der Lampe"),
      s(103, "B Doors ab Spawn", "T-Spawn, Richtung Tunnel", "Linke Dachkante des hellen Hauses, über dem Fenster"),
      s(32, "B Doors aus dem Tunnel", "Upper Tunnels, am Ausgang zu B", "Spalt zwischen Holzdach und Felskante"),
      s(3, "CT-Spawn ab Xbox", "Mid, geduckt an der Xbox", "Obere linke Ecke der grünen Plane"),
      s(18, "CT-Weg bei A ab Long", "Long Doors, an der blauen Tür", "Kabel an der Hauswand, knapp über dem kleinen Kasten"),
      s(72, "CT-Weg bei A ab Short", "Short, auf der Treppe", "Rechte Hauskante über der Mauer"),
    ],
    ct: [
      s(5, "Long Doors ab CT", "CT, unterhalb von A", "Dachkante links neben dem Balkonhaus"),
      s(14, "Long-Ecke", "CT, unterhalb von A", "Linke Hauskante, unter dem grünen Schild"),
      s(23, "Short-Treppe", "A-Ramp, an der Mauer", "Spalt zwischen Haus und Container 14"),
      s(46, "Tunnel vor B", "Bombenplatz B, hinten", "Obere rechte Ecke der hohen Holzkiste"),
    ],
  },
  de_mirage: {
    t: [
      s(2, "Window", "T-Spawn, vorn", "Rechtes Ende des Balkons am roten Haus"),
      s(6, "Connector", "T-Spawn, vorn", "Balkon am roten Haus, rechts neben der Balkontür"),
      s(14, "Top Mid", "T-Spawn, vorn", "Himmel über dem roten Haus, zwischen den Antennen"),
      s(15, "Window ab Top Mid", "Top Mid, geduckt hinter den Kisten", "Oberes Rohr, dicht links an der Kiste"),
      s(17, "Short bei B", "Back Alley", "Vordere Ecke des Wellblechdachs"),
      s(18, "Jungle und Stairs", "Weg zum Palace", "Über die Mauer, links neben dem Mast"),
      s(35, "Stairs", "Weg zum Palace", "Rechte Kante des Holzgerüsts"),
      s(47, "CT-Weg bei A", "Weg zum Palace", "Lücke rechts neben dem Gerüst, über der Mauer"),
    ],
    ct: [
      s(13, "Apartments", "B, am Truck", "Untere rechte Ecke des offenen Fensters"),
      s(20, "Mid vor Connector", "A, Eingang zu Connector", "Oberkante des hellen Durchgangs"),
      s(37, "A-Ramp", "CT-Weg bei A", "Linke obere Ecke der Kisten"),
      s(38, "Palace-Ausgang", "Bombenplatz A", "Rechtes Ende des Holzdachs"),
    ],
  },
  de_inferno: {
    t: [
      s(7, "Banana", "Lower Mid", "Hausecke links neben dem Garagentor"),
      s(17, "Top Mid ab Spawn", "T-Spawn, vor dem Torbogen", "Durch den Bogen auf die Wand links neben der Tür"),
      s(8, "CT-Weg bei B", "Banana, an der roten Tür", "Dachkante links neben dem roten Pfosten"),
      s(25, "Coffins", "Banana, unter dem Ziegeldach", "Himmel über der Dachkante, rechts neben dem Kran"),
      s(60, "Arch", "Mid, unter der Laterne", "Obere linke Ecke der Laterne"),
      s(28, "Library", "Mid, unter der Laterne", "Links unter der Laterne, neben dem Fallrohr"),
      s(49, "Pit", "Mid, an der Wand", "Himmel über dem Steinhaus, mittig in der Lücke"),
    ],
    ct: [
      s(1, "Banana ab CT-Spawn", "CT-Spawn", "Linker Rand des Fensters im roten Haus"),
      s(5, "Banana ab B", "Bombenplatz B, vorn", "Untere Hausecke, wo die Straße beginnt"),
      s(36, "Mid ab Arch", "Arch", "Rechte untere Ecke der Steinmauer"),
      s(42, "Apartments", "Balcony", "Rechte Kante der offenen Tür"),
    ],
  },
  de_ancient: {
    t: [
      s(7, "Top Mid ab Spawn", "T-Spawn, vorn", "Luft links neben der untersten Dachlatte"),
      s(10, "Side Entrance", "T-Spawn, vorn", "Spitze des Vordachs"),
      s(14, "Mid links", "T-Spawn, an der Mooswand", "Rechte Kante der Mooswand, vor dem Baum"),
      s(35, "Tür zum House", "Mid", "Oberkante der Mauer, am rechten Farn"),
      s(49, "CT-Weg bei B", "Ruins", "Verzierte Wand rechts neben dem Tor"),
      s(22, "Alley bei B", "Vor B, unter dem Holzdach", "Linke Spitze der Ruinenmauer"),
      s(58, "CT-Weg bei A", "Vor A Main, an der Mauer", "Kante der hellen Wand, neben dem Turm"),
    ],
    ct: [
      s(6, "Weg vor A Main ab Spawn", "CT-Spawn", "Rechtes Ende des Dachs"),
      s(26, "Ruins ab Spawn", "CT-Spawn", "Pflanze auf der hellen Mauer"),
      s(63, "Mid ab House", "House, vor der Tür", "Heller Durchgang, rechts neben dem linken Türflügel"),
      s(24, "Side Entrance", "Side Entrance, an der Ecke", "Linke Kante der Tür am Ende"),
      s(65, "A Main", "Bombenplatz A, hinter den Kisten", "Rechte obere Ecke der großen Kiste"),
    ],
  },
  de_anubis: {
    t: [
      s(37, "Bridge ab Spawn", "T-Spawn", "Zwischen die beiden Fenster des hellen Hauses"),
      s(5, "Connector", "Straße vor Mid", "Linke obere Ecke des langen Hauses"),
      s(8, "Heaven bei A", "Canal, am Wasser", "Helle Wand, unter dem linken Balkonende"),
      s(20, "Main bei A", "Canal", "Linke Seite des Torbogens"),
      s(39, "Tür zu Mid", "Ruins", "Linke obere Ecke des hinteren Hauses"),
      s(27, "Pfeiler auf B", "Ruins", "Linke Kante des hohen Turms"),
      s(74, "Bricks bei B", "Vor B, unter den Felsen", "Steinbalken über den mittleren Säulen"),
    ],
    ct: [
      s(3, "Bridge ab CT", "CT Side Upper", "Oberkante der bewachsenen Säule"),
      s(53, "T-Treppe", "CT Side Upper", "Himmel knapp über der bewachsenen Säule"),
      s(24, "Bridge ab Mid", "Mid", "Linke obere Ecke der Kisten"),
      s(7, "Canal ab B", "B, am Durchgang", "Boden der hellen Türöffnung"),
      s(25, "Canal ab Main", "Main bei A", "Rechte Seite des dunklen Torbogens"),
    ],
  },
  de_cache: {
    t: [
      s(2, "Connector ab Spawn", "T-Spawn, am blauen Wagen", "Schrift über dem grünen Tor"),
      s(72, "Mid", "T-Hof, vor dem Garagentor", "Mitte der offenen Garage, unter dem Dach"),
      s(1, "Catwalk bei A", "Vor A Main, am Blechrahmen", "Himmel direkt rechts neben dem Rahmen"),
      s(60, "Truck bei A", "Vor A Main", "Spitze des Lichtmasts"),
      s(17, "CT-Weg bei A", "Long A", "Dachkante links neben dem Vorsprung"),
      s(5, "Garagentor bei B", "Sun Room", "Oberkante der grünen Tür hinten"),
      s(9, "Eingang zu B", "B Halls", "Querbalken in der Mitte der Halle"),
    ],
    ct: [
      s(6, "Garage in Mid", "Connector, am grünen Tor", "Linkes Ende des Geländers, über der Mauer"),
      s(12, "B Main", "Bombenplatz B, auf der Kiste", "Rechte untere Ecke der hellen Wand"),
      s(14, "A Main", "A, am Truck", "Haus in der Ferne, links neben der Betonwand"),
    ],
  },
  de_nuke: {
    t: [
      s(8, "Lücke am roten Container", "T-Spawn, am roten Container", "Untere Kante der grauen Wand, neben dem Mast"),
      s(3, "Outside: erste Wand", "Outside, hinter dem hellblauen Container", "Linke obere Ecke des großen Tanks"),
      s(4, "Outside: zweite Wand", "Outside, hinter dem hellblauen Container", "Oberkante des Tanks, etwas rechts der Ecke"),
      s(10, "Outside: Gasse links", "Outside, hinter dem hellblauen Container", "Himmel über der linken Tankkante"),
      s(30, "Mini bei A", "Lobby", "Rechte Kante der blauen Tür"),
    ],
    ct: [
      s(14, "Squeaky ab Heaven", "Heaven", "Links über den weißen Fässern, auf die blaue Kiste hinten"),
      s(19, "Squeaky ab A", "Bombenplatz A", "Linke obere Ecke der vorderen blauen Kiste"),
      s(13, "Control ab Ramp", "Ramp, unten", "Helle Tür am Ende der Halle"),
      s(20, "Outside", "Outside, CT-Seite", "Kante rechts neben dem grauen Container"),
    ],
  },
};

/** Karten ohne eigene Bilder: im Companion sichtbar als „noch keine Bilder“, nie mit erfundenen Würfen füllen. */
export const GRENADE_PACKS_MISSING = ["cs_office", "de_overpass", "de_train", "de_vertigo"];
