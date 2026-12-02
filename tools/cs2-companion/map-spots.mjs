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
  // dafür keine Grundlage liefert. Seit der Korrektur von PR #156: PHYS-Hüllenschwerpunkt mit
  // Entity-Transformation, niemals nur der frei platzierbare Entity-Ursprung. Herkunft und
  // ausgewählte Hülle je Anker: docs/map-callouts-review.json; Werkzeuge unter scripts/.
  // lower = Spot auf der unteren Ebene (eigenes Radarbild, das der
  // Companion nicht zeigt); diese Spots erscheinen nicht auf der Karte und zählen nicht für Todeszonen.
  // Overview pos_x -3453, pos_y 2887, scale 7; untere Ebene unter z = -495.
  de_nuke: {
    radar: { minX: -3453, maxY: 2887, unitsPerPx: 7 },
    name: "Nuke",
    spots: [
      p("A", 592, 515, "site"),
      p("B", 585, 575, "site", true),
      p("T", 311, 593, "spawn"),
      p("CT", 798, 458, "spawn"),
      p("Control", 517, 420),
      p("Admin", 654, 420),
      p("Ramp", 584, 347),
      p("Heaven", 656, 470),
      p("Trophy", 511, 480),
      p("Catwalk", 683, 474),
      p("Hell", 665, 473),
      p("Observation", 670, 486, "spot", true),
      p("Vending", 476, 484),
      p("Locker Room", 665, 511),
      p("Rafters", 585, 483),
      p("Crane", 538, 534),
      p("Lobby", 492, 543),
      p("Hut", 545, 551),
      p("Roof", 499, 541),
      p("Hut Roof", 552, 563),
      p("Squeaky", 492, 596),
      p("Decon", 523, 613, "spot", true),
      p("Outside", 543, 654),
      p("Vents", 589, 616, "spot", true),
      p("Silo", 505, 649),
      p("Tunnels", 656, 631, "spot", true),
      p("Mini", 589, 650),
      p("Garage", 753, 694),
      p("Secret", 689, 743),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -4831, pos_y 1781, scale 5.2.
  de_overpass: {
    radar: { minX: -4831, maxY: 1781, unitsPerPx: 5.2 },
    name: "Overpass",
    spots: [
      p("A", 508, 220, "site"),
      p("B", 717, 330, "site"),
      p("T", 675, 940, "spawn"),
      p("CT", 510, 189, "spawn"),
      p("Back of A", 554, 117),
      p("Lobby", 454, 106),
      p("Stairs", 585, 142),
      p("Storage Room", 459, 80),
      p("Snipers Nest", 555, 225),
      p("Under A", 556, 238),
      p("Restroom", 379, 462),
      p("Bridge", 687, 387),
      p("Construction", 726, 435),
      p("Water", 646, 484),
      p("Walkway", 585, 382),
      p("Pipe", 752, 525),
      p("Connector", 548, 549),
      p("Canal", 856, 479),
      p("Lower Park", 462, 465),
      p("Side Alley", 890, 727),
      p("Alley", 804, 678),
      p("Tunnels", 623, 719),
      p("T Stairs", 763, 769),
      p("Upper Park", 263, 521),
      p("Playground", 420, 827),
      p("Fountain", 452, 760),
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
      p("A", 661, 536, "site"),
      p("B", 556, 826, "site"),
      p("T", 109, 180, "spawn"),
      p("CT", 923, 837, "spawn"),
      p("Ivy", 811, 215),
      p("Dumpster", 455, 157),
      p("Alley", 601, 141),
      p("T Stairs", 336, 255),
      p("T Main", 379, 385),
      p("T Side Upper", 371, 451),
      p("Electrical Box", 523, 503),
      p("Tunnels", 873, 494),
      p("Long Dog", 364, 595),
      p("Connector", 675, 666),
      p("Back of B", 356, 789),
      p("Entrance", 922, 930),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -3168, pos_y 1762, scale 4; untere Ebene unter z = 11700.
  de_vertigo: {
    radar: { minX: -3168, maxY: 1762, unitsPerPx: 4 },
    name: "Vertigo",
    spots: [
      p("A", 723, 596, "site"),
      p("B", 225, 248, "site"),
      p("T", 443, 768, "spawn", true),
      p("CT", 547, 231, "spawn"),
      p("Back of B", 419, 230),
      p("B Platform", 422, 304),
      p("Back of A", 718, 402),
      p("Back Door", 618, 392),
      p("Top of Mid", 520, 388),
      p("Pit", 205, 462, "spot", true),
      p("Bridge", 586, 496, "spot", true),
      p("Mid", 328, 422),
      p("Elevator", 600, 496),
      p("Tunnels", 312, 484, "spot", true),
      p("T Corridor Up", 418, 506),
      p("Connector", 367, 536, "spot", true),
      p("Ladder Bottom", 460, 610, "spot", true),
      p("Ladder Top", 441, 615),
      p("Side", 550, 594),
      p("Scaffolding", 550, 627, "spot", true),
      p("Crane", 676, 709),
      p("A Ramp", 674, 756),
      p("A Platform", 632, 806),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -2796, pos_y 3328, scale 5.22.
  de_anubis: {
    radar: { minX: -2796, maxY: 3328, unitsPerPx: 5.22 },
    name: "Anubis",
    spots: [
      p("A", 751, 268, "site"),
      p("B", 338, 503, "site"),
      p("T", 484, 946, "spawn"),
      p("CT", 456, 212, "spawn"),
      p("Water", 503, 61),
      p("CT Side Upper", 438, 238),
      p("Snipers Nest", 301, 288),
      p("Tunnel", 598, 210),
      p("Heaven", 687, 262),
      p("Tunnel Stairs", 646, 268),
      p("Fountain", 862, 274),
      p("Palace Interior", 482, 414),
      p("Walkway", 701, 369),
      p("Lower Tunnel", 376, 340),
      p("Alley", 300, 391),
      p("Main", 856, 452),
      p("Bricks", 356, 426),
      p("Back of B", 404, 498),
      p("Middle", 579, 414),
      p("Canal", 726, 546),
      p("Connector", 402, 592),
      p("Outside Long", 197, 630),
      p("T Side Upper", 805, 602),
      p("Mid Doors", 580, 530),
      p("T Stairs", 692, 670),
      p("Bridge", 496, 690),
      p("Ruins", 364, 766),
      p("Street", 693, 745),
    ],
    T: [],
    CT: [],
  },
  // Overview pos_x -2000, pos_y 3250, scale 5.5. Cubby/A Stairs und CT Lane/Connector
  // teilen Entity-Ursprünge, besitzen aber verschiedene lokale Kollisionshüllen.
  de_cache: {
    radar: { minX: -2000, maxY: 3250, unitsPerPx: 5.5 },
    name: "Cache",
    spots: [
      p("A", 324, 272, "site"),
      p("B", 355, 831, "site"),
      p("T", 924, 580, "spawn"),
      p("CT", 86, 445, "spawn"),
      p("Quad", 312, 188),
      p("Corner", 363, 188),
      p("A Halls", 554, 188),
      p("Squeaky", 399, 206),
      p("A Boost", 432, 236),
      p("A Main", 489, 330),
      p("Fork Lift", 416, 340),
      p("Catwalk", 393, 352),
      p("Lockers", 531, 318),
      p("Long A", 580, 352),
      p("Toxic", 347, 366),
      p("Ladder", 346, 401),
      p("Electrical Box", 283, 391),
      p("T Truck", 731, 454),
      p("Truck", 215, 393),
      p("Highway", 329, 455),
      p("Middle", 461, 472),
      p("Outside A", 609, 456),
      p("Mid", 401, 541),
      p("T Yard", 731, 555),
      p("Boost", 505, 472),
      p("Red", 576, 536),
      p("Garage", 635, 560),
      p("Bus Stop", 95, 590),
      p("Sandbags", 365, 602),
      p("Mid Roof", 420, 602),
      p("Useless", 595, 647),
      p("Vents", 451, 635),
      p("Bear", 258, 640),
      p("Back Hall", 292, 645),
      p("Checkers", 377, 647),
      p("Rafters", 311, 703),
      p("Tree Room", 196, 728),
      p("Heaven", 266, 700),
      p("Playground", 415, 843),
      p("Outside B", 729, 747),
      p("B Main", 439, 741),
      p("B Halls", 552, 741),
      p("Headshot", 293, 824),
      p("Sun Room", 504, 843),
      p("Cubby", 462, 472),
      p("A Stairs", 506, 463),
      p("CT Lane", 198, 564),
      p("Connector", 266, 563),
    ],
    T: [],
    CT: [],
  },
  // Geiselkarten und Arms Race (ab 0.64.2): gleiches Verfahren wie oben (PHYS-Hüllen der Ortsbereiche);
  // die Entity-Ursprünge stehen dort als Text, darum fehlten die Karten in 0.62.1. Keine Bombenplätze.
  // Baggage: Upper Catwalk und Upper Conveyor liegen über Mid Carousel (gleiche Radarstelle).
  // Aus env_cs_place, Spawn-Entities und der Overview der Karte (CS2-Stand 23.11.2026,
  // pos_x -1838, pos_y 1858, scale 4.1).
  cs_office: {
    radar: { minX: -1838, maxY: 1858, unitsPerPx: 4.1 },
    name: "Office",
    spots: [
      p("T", 819, 309, "spawn"),
      p("CT", 184, 875, "spawn"),
      p("Side Yard", 156, 246),
      p("Side Hall", 604, 352),
      p("Side Alley", 253, 391),
      p("Office", 331, 402),
      p("Conference Room", 939, 491),
      p("Bathroom", 611, 502),
      p("Storage Room", 759, 503),
      p("Front Courtyard", 152, 555),
      p("Kitchen", 814, 575),
      p("Snipers Nest", 58, 577),
      p("Main Hall", 522, 578),
      p("Back Way", 647, 652),
      p("Stairwell", 419, 672),
      p("Garage", 244, 797),
      p("Back Courtyard", 710, 830),
    ],
    T: [],
    CT: [],
  },
  // Aus env_cs_place, Spawn-Entities und der Overview der Karte (CS2-Stand 23.11.2026,
  // pos_x -2647, pos_y 2592, scale 4.6).
  cs_italy: {
    radar: { minX: -2647, maxY: 2592, unitsPerPx: 4.6 },
    name: "Italy",
    spots: [
      p("T", 631, 108, "spawn"),
      p("CT", 432, 941, "spawn"),
      p("Upstairs", 746, 35),
      p("Downstairs", 743, 37),
      p("Stairs", 577, 57),
      p("Window", 731, 86),
      p("Front Door", 767, 112),
      p("Balcony", 784, 115),
      p("Wine Cellar", 476, 238),
      p("Connector", 639, 256),
      p("Middle", 603, 344),
      p("Long Hall", 747, 372),
      p("Apartment", 434, 473),
      p("Tunnel", 641, 539),
      p("Left Alley", 326, 562),
      p("Market", 707, 658),
      p("Right Alley", 513, 715),
    ],
    T: [],
    CT: [],
  },
  // Aus env_cs_place, Spawn-Entities und der Overview der Karte (CS2-Stand 23.11.2026,
  // pos_x -1316, pos_y 1288, scale 2.539062). Keine untere Ebene.
  ar_baggage: {
    radar: { minX: -1316, maxY: 1288, unitsPerPx: 2.53906 },
    name: "Baggage",
    spots: [
      p("T", 520, 73, "spawn"),
      p("CT", 520, 947, "spawn"),
      p("T Corridor Down", 777, 363),
      p("T Corridor Up", 277, 364),
      p("Upper Conveyor", 511, 492),
      p("Mid Carousel", 511, 504),
      p("Upper Catwalk", 511, 507),
      p("CT Corridor Down", 246, 649),
      p("CT Corridor Up", 746, 656),
    ],
    T: [],
    CT: [],
  },
  // Aus env_cs_place, Spawn-Entities und der Overview der Karte (CS2-Stand 23.11.2026,
  // pos_x -1368, pos_y 1952, scale 2.687500).
  ar_shoots: {
    radar: { minX: -1368, maxY: 1952, unitsPerPx: 2.6875 },
    name: "Shoots",
    spots: [
      p("T", 476, 154, "spawn"),
      p("CT", 543, 870, "spawn"),
      p("Hut", 813, 268),
      p("T Side Lower", 461, 403),
      p("T Side Upper", 442, 406),
      p("Mid", 509, 512),
      p("CT Side Upper", 576, 618),
      p("CT Side Lower", 557, 621),
      p("Ruins", 205, 756),
    ],
    T: [],
    CT: [],
  },
};

// Ancient Night ist dieselbe Karte wie Ancient (gleiche Ortsbereiche und Overview, geprüft 30.11.2026).
MAP_SPOTS.de_ancient_night = { ...MAP_SPOTS.de_ancient, name: "Ancient Night" };
// Shoots Night ist dieselbe Karte wie Shoots (gleiche Ortsbereiche und Overview, geprüft 02.12.2026).
MAP_SPOTS.ar_shoots_night = { ...MAP_SPOTS.ar_shoots, name: "Shoots Night" };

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
