/**
 * Bekannte Callouts auf den CS2-Radarbildern (1024 × 1024, Valve-Overview-Ausschnitt),
 * als Anteil von Breite und Höhe. Die Radarbilder selbst kopiert der Companion nur aus
 * einem schon vorhandenen lokalen Ordner (radars.mjs) und verteilt sie nicht.
 *
 * kind: site = Bombenplatz, spawn = Spawn, spot = Callout.
 * radar: Overview-Werte der Karte (linke obere Ecke in Spieleinheiten, Einheiten pro Pixel),
 * dieselben wie im Replay der Webseite, um Spielkoordinaten auf das Radar zu legen.
 * T/CT: Spots, die für die jeweilige Seite in den meisten Runden wichtig sind (leer, wenn es dafür
 * keine Grundlage gibt). lower: Spot auf der unteren Ebene einer Karte mit zweitem Radarbild.
 */
const p = (label, x, y, kind = "spot", lower = false) =>
  lower ? { label, x: x / 1024, y: y / 1024, kind, lower: true } : { label, x: x / 1024, y: y / 1024, kind };

export const MAP_SPOTS = {
  de_mirage: {
    radar: { minX: -3230, maxY: 1713, unitsPerPx: 5 },
    name: "Mirage",
    spots: [
      p("A", 555, 780, "site"),
      p("B", 232, 290, "site"),
      p("T", 900, 370, "spawn"),
      p("CT", 325, 710, "spawn"),
      p("Palace", 780, 775),
      p("A-Ramp", 790, 650),
      p("Jungle", 515, 650),
      p("Connector", 440, 565),
      p("Window", 470, 430),
      p("Top-Mid", 705, 470),
      p("Underpass", 445, 330),
      p("Short", 400, 500),
      p("Apartments", 500, 215),
      p("Market", 245, 440),
    ],
    T: ["Palace", "A-Ramp", "Top-Mid", "Apartments"],
    CT: ["Jungle", "Connector", "Window", "Market"],
  },
  de_dust2: {
    radar: { minX: -2476, maxY: 3239, unitsPerPx: 4.4 },
    name: "Dust II",
    spots: [
      p("A", 812, 172, "site"),
      p("B", 210, 130, "site"),
      p("T", 390, 915, "spawn"),
      p("CT", 595, 205, "spawn"),
      p("Long A", 880, 420),
      p("Long Doors", 710, 615),
      p("Pit", 945, 610),
      p("Outside Long", 690, 760),
      p("Short", 648, 360),
      p("Mid", 485, 520),
      p("Xbox", 492, 410),
      p("Mid Doors", 470, 340),
      p("Upper Tunnels", 160, 460),
      p("Lower Tunnels", 330, 395),
      p("B Doors", 262, 240),
    ],
    T: ["Long Doors", "Outside Long", "Mid", "Upper Tunnels"],
    CT: ["Long A", "Short", "Mid Doors", "B Doors"],
  },
  de_inferno: {
    radar: { minX: -2087, maxY: 3870, unitsPerPx: 4.9 },
    name: "Inferno",
    spots: [
      p("A", 830, 695, "site"),
      p("B", 497, 225, "site"),
      p("T", 100, 680, "spawn"),
      p("CT", 918, 360, "spawn"),
      p("Banana", 470, 470),
      p("Car", 580, 340),
      p("Mid", 655, 670),
      p("Apartments", 625, 880),
      p("Short", 715, 760),
      p("Pit", 905, 860),
      p("Library", 940, 730),
      p("Arch", 795, 500),
    ],
    T: ["Banana", "Apartments", "Mid", "Short"],
    CT: ["Car", "Arch", "Library", "Pit"],
  },
  de_ancient: {
    radar: { minX: -2953, maxY: 2164, unitsPerPx: 5 },
    name: "Ancient",
    spots: [
      p("A", 310, 265, "site"),
      p("B", 765, 420, "site"),
      p("T", 495, 885, "spawn"),
      p("CT", 518, 150, "spawn"),
      p("Mid", 490, 420),
      p("Donut", 310, 465),
      p("A Main", 220, 650),
      p("B Ramp", 810, 680),
      p("Cave", 650, 560),
    ],
    T: ["A Main", "Mid", "B Ramp"],
    CT: ["Donut", "Cave", "Mid"],
  },
  // Positionen aus den env_cs_place-/func_bomb_target-/Spawn-Entities der Karte (Update 17.11.2026),
  // umgerechnet mit der Overview (pos_x -3615, pos_y 2712, scale 4.724792). Der T-Spawn liegt
  // knapp außerhalb des gezeichneten Radars.
  de_cbble: {
    radar: { minX: -3615, maxY: 2712, unitsPerPx: 4.724792 },
    name: "Cobblestone",
    spots: [
      p("A", 193, 924, "site"),
      p("B", 803, 756, "site"),
      p("T", 606, 77, "spawn"),
      p("CT", 288, 897, "spawn"),
      p("Tower", 474, 41),
      p("Courtyard", 291, 232),
      p("Crypt", 559, 266),
      p("Side Hall", 447, 417),
      p("Stairs", 305, 478),
      p("Middle", 282, 531),
      p("Long A", 92, 569),
      p("A Ramp", 294, 696),
      p("Balcony", 381, 865),
      p("Connector", 494, 809),
      p("B Halls", 609, 493),
      p("B Main", 712, 610),
      p("B Platform", 891, 603),
      p("Drop", 594, 685),
      p("Back of B", 895, 869),
    ],
    T: ["Courtyard", "Long A", "B Halls", "Drop"],
    CT: ["A Ramp", "Connector", "Drop", "B Main"],
  },
  // Ab hier aus den Kartendateien von CS2 (Stand 23.11.2026) ausgelesen: Callouts = Mittelpunkte der
  // env_cs_place-Bereiche (dieselben Ortsnamen wie m_szLastPlaceName in Demos), Spawns = Mittel der
  // Spawn-Entities, Umrechnung mit der Overview der Karte. Keine T/CT-Schwerpunkte, weil die Karte
  // dafür keine Grundlage liefert. lower = Spot auf der unteren Ebene (eigenes Radarbild, das der
  // Companion nicht zeigt); diese Spots erscheinen nicht auf der Karte und zählen nicht für Todeszonen.
  // Overview pos_x -3453, pos_y 2887, scale 7; untere Ebene unter z = -495.
  de_nuke: {
    radar: { minX: -3453, maxY: 2887, unitsPerPx: 7 },
    name: "Nuke",
    spots: [
      p("A", 550, 561, "site"),
      p("B", 609, 462, "site", true),
      p("T", 311, 593, "spawn"),
      p("CT", 798, 458, "spawn"),
      p("Control", 518, 421),
      p("Admin", 643, 425),
      p("Ramp", 585, 437),
      p("Heaven", 670, 470),
      p("Trophy", 502, 471),
      p("Catwalk", 683, 471),
      p("Hell", 686, 473),
      p("Observation", 666, 484, "spot", true),
      p("Vending", 475, 493),
      p("Locker Room", 654, 512),
      p("Rafters", 634, 514),
      p("Crane", 584, 529),
      p("Lobby", 462, 530),
      p("Hut", 556, 530),
      p("Roof", 503, 531),
      p("Hut Roof", 559, 580),
      p("Squeaky", 516, 591),
      p("Decon", 520, 611, "spot", true),
      p("Outside", 549, 614),
      p("Vents", 568, 618, "spot", true),
      p("Silo", 515, 630),
      p("Tunnels", 642, 630, "spot", true),
      p("Mini", 604, 648),
      p("Garage", 693, 688),
      p("Secret", 698, 728),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -4831, pos_y 1781, scale 5.2.
  de_overpass: {
    radar: { minX: -4831, maxY: 1781, unitsPerPx: 5.2 },
    name: "Overpass",
    spots: [
      p("A", 347, 201, "site"),
      p("B", 787, 328, "site"),
      p("T", 674, 940, "spawn"),
      p("CT", 510, 189, "spawn"),
      p("Back of A", 583, 100),
      p("Lobby", 453, 121),
      p("Stairs", 585, 126),
      p("Storage Room", 470, 143),
      p("Snipers Nest", 595, 268),
      p("Under A", 506, 304),
      p("Restroom", 415, 371),
      p("Bridge", 665, 386),
      p("Construction", 751, 410),
      p("Water", 612, 431),
      p("Walkway", 568, 451),
      p("Pipe", 792, 525),
      p("Connector", 588, 556),
      p("Canal", 900, 624),
      p("Lower Park", 429, 669),
      p("Side Alley", 867, 720),
      p("Alley", 854, 751),
      p("Tunnels", 715, 754),
      p("T Stairs", 780, 782),
      p("Upper Park", 282, 785),
      p("Playground", 340, 799),
      p("Fountain", 556, 831),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -2308, pos_y 2078, scale 4.082077 (die Höhenangabe der Overview passt nicht zu den
  // Spielhöhen, darum ohne untere Ebene).
  de_train: {
    radar: { minX: -2308, maxY: 2078, unitsPerPx: 4.082077 },
    name: "Train",
    spots: [
      p("A", 585, 507, "site"),
      p("B", 676, 825, "site"),
      p("T", 109, 180, "spawn"),
      p("CT", 924, 837, "spawn"),
      p("Ivy", 777, 117),
      p("Dumpster", 434, 148),
      p("Alley", 589, 148),
      p("T Stairs", 336, 223),
      p("T Main", 393, 311),
      p("T Side Upper", 330, 495),
      p("Electrical Box", 504, 503),
      p("Tunnels", 979, 536),
      p("Long Dog", 433, 582),
      p("Connector", 652, 656),
      p("Back of B", 305, 789),
      p("Entrance", 985, 828),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -3168, pos_y 1762, scale 4; untere Ebene unter z = 11700.
  de_vertigo: {
    radar: { minX: -3168, maxY: 1762, unitsPerPx: 4 },
    name: "Vertigo",
    spots: [
      p("A", 696, 631, "site"),
      p("B", 226, 298, "site"),
      p("T", 443, 768, "spawn"),
      p("CT", 547, 231, "spawn"),
      p("Back of B", 417, 209),
      p("B Platform", 420, 297),
      p("Back of A", 673, 394),
      p("Back Door", 599, 403),
      p("Top of Mid", 564, 412),
      p("Pit", 161, 425, "spot", true),
      p("Bridge", 491, 460, "spot", true),
      p("Mid", 340, 496),
      p("Elevator", 518, 503),
      p("Tunnels", 310, 533, "spot", true),
      p("T Corridor Up", 309, 564),
      p("Connector", 361, 584, "spot", true),
      p("Ladder Bottom", 439, 588, "spot", true),
      p("Ladder Top", 402, 597),
      p("Side", 518, 648),
      p("Scaffolding", 544, 656, "spot", true),
      p("Crane", 680, 709),
      p("A Ramp", 627, 756),
      p("A Platform", 552, 806),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -2796, pos_y 3328, scale 5.22.
  de_anubis: {
    radar: { minX: -2796, maxY: 3328, unitsPerPx: 5.22 },
    name: "Anubis",
    spots: [
      p("A", 734, 307, "site"),
      p("B", 311, 531, "site"),
      p("T", 484, 946, "spawn"),
      p("CT", 456, 212, "spawn"),
      p("Water", 588, 95),
      p("CT Side Upper", 438, 182),
      p("Snipers Nest", 298, 216),
      p("Tunnel", 600, 242),
      p("Heaven", 721, 253),
      p("Tunnel Stairs", 629, 296),
      p("Fountain", 856, 307),
      p("Palace Interior", 439, 331),
      p("Walkway", 714, 333),
      p("Lower Tunnel", 398, 352),
      p("Alley", 346, 371),
      p("Main", 856, 410),
      p("Bricks", 356, 426),
      p("Back of B", 398, 472),
      p("Middle", 546, 481),
      p("Canal", 650, 598),
      p("Connector", 520, 601),
      p("Outside Long", 251, 602),
      p("T Side Upper", 805, 602),
      p("Mid Doors", 548, 628),
      p("T Stairs", 680, 656),
      p("Bridge", 499, 674),
      p("Ruins", 324, 743),
      p("Street", 666, 757),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -2000, pos_y 3250, scale 5.5. Cubby, A Stairs, CT Lane und Connector fehlen bewusst:
  // ihre Bereiche teilen sich in der Karte genau denselben Ursprung, die Lage wäre also nicht belegt.
  de_cache: {
    radar: { minX: -2000, maxY: 3250, unitsPerPx: 5.5 },
    name: "Cache",
    spots: [
      p("A", 364, 294, "site"),
      p("B", 352, 675, "site"),
      p("T", 924, 580, "spawn"),
      p("CT", 87, 445, "spawn"),
      p("Quad", 274, 188),
      p("Corner", 337, 188),
      p("A Halls", 612, 215),
      p("Squeaky", 410, 236),
      p("A Boost", 432, 236),
      p("A Main", 489, 330),
      p("Fork Lift", 372, 350),
      p("Catwalk", 372, 366),
      p("Lockers", 531, 368),
      p("Long A", 612, 370),
      p("Toxic", 347, 379),
      p("Ladder", 367, 386),
      p("Electrical Box", 272, 403),
      p("T Truck", 731, 412),
      p("Truck", 194, 455),
      p("Highway", 329, 455),
      p("Middle", 492, 472),
      p("Outside A", 609, 473),
      p("Mid", 407, 539),
      p("T Yard", 731, 555),
      p("Boost", 410, 560),
      p("Red", 595, 560),
      p("Garage", 629, 560),
      p("Bus Stop", 55, 577),
      p("Sandbags", 351, 602),
      p("Mid Roof", 420, 602),
      p("Useless", 595, 603),
      p("Vents", 443, 634),
      p("Bear", 258, 640),
      p("Back Hall", 292, 645),
      p("Checkers", 377, 651),
      p("Rafters", 311, 722),
      p("Tree Room", 196, 728),
      p("Heaven", 287, 728),
      p("Playground", 517, 728),
      p("Outside B", 737, 730),
      p("B Main", 339, 749),
      p("B Halls", 504, 749),
      p("Headshot", 291, 811),
      p("Sun Room", 504, 843),
    ],
    T: [],
    CT: [],
  },
};

// Ancient Night ist dieselbe Karte wie Ancient (gleiche Ortsbereiche und Overview, geprüft 30.11.2026).
MAP_SPOTS.de_ancient_night = { ...MAP_SPOTS.de_ancient, name: "Ancient Night" };

/** Spielkoordinaten (x, y) als Anteil des 1024er-Radars, oder null außerhalb. */
export function radarPoint(radar, x, y) {
  const px = (Number(x) - radar.minX) / radar.unitsPerPx / 1024;
  const py = (radar.maxY - Number(y)) / radar.unitsPerPx / 1024;
  return Number.isFinite(px) && Number.isFinite(py) && px >= 0 && px <= 1 && py >= 0 && py <= 1
    ? { x: Math.round(px * 1000) / 1000, y: Math.round(py * 1000) / 1000 }
    : null;
}

/**
 * Nächster Callout (keine Bombenplätze, Spawns und Spots der unteren Ebene) im Umkreis von etwa
 * 90 Radarpixeln. Todespunkte haben keine Höhe, darum zählen nur Spots der Hauptebene.
 */
export function nearestSpot(spots, point, radius = 0.09) {
  let best = null;
  let distance = radius;
  for (const spot of spots) {
    if (spot.kind !== "spot" || spot.lower) continue;
    const d = Math.hypot(spot.x - point.x, spot.y - point.y);
    if (d <= distance) {
      best = spot;
      distance = d;
    }
  }
  return best;
}
