/**
 * Bilder zu Pro-Lineups (Nutzerwunsch 20.12.2026): Aufnahmen im eigenen CS2-Übungsserver mit Standpunkt und Blick aus
 * den Pro-Demos. Kopie von lib/callouts/lineup-shots.json der Webseite (erzeugt mit scripts/cs2-lineup-shots.mjs im
 * Repo tecmon); nur gemeinsam ändern, nie von Hand. Der Companion lädt die Bilder nur auf Wunsch von der festen Adresse
 * SHOT_BASE + file und prüft Größe und SHA-256 (lineup-practice.mjs).
 */
export const SHOT_WIDTH = 960;
export const SHOT_HEIGHT = 500;

export const LINEUP_SHOTS = [
 {
  "id": "inferno-01",
  "map": "de_inferno",
  "hint": "Fadenkreuz an die linke Kante des Torbogens, auf Höhe des Balkonbodens.",
  "pose": {
   "kind": "molotov",
   "side": "t",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    112,
    954,
    82
   ],
   "aim": [
    -14,
    85.8
   ],
   "to": [
    445,
    1977
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-01-a-v1.webp",
    "size": 49344,
    "sha256": "e158aefb45b97a362a884b82e2ea28a8ff285c377b28caf74e2eb71bc59c8058"
   },
   "b": {
    "file": "/callouts/lineups/inferno-01-b-v1.webp",
    "size": 52070,
    "sha256": "f6b126529df2292eff871d488c5c9b748ba422793133c922863dd607c2603c45"
   }
  }
 },
 {
  "id": "inferno-02",
  "map": "de_inferno",
  "hint": "Fadenkreuz an die rechte Hauskante neben dem Laternenarm.",
  "pose": {
   "kind": "he",
   "side": "ct",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    724,
    2193,
    136
   ],
   "aim": [
    -6.7,
    -126
   ],
   "to": [
    161,
    1112
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-02-a-v1.webp",
    "size": 82918,
    "sha256": "9f46f751b30f6eddc0867ca27239e117b22596a6bab8136c13978a831f723ae3"
   },
   "b": {
    "file": "/callouts/lineups/inferno-02-b-v1.webp",
    "size": 80874,
    "sha256": "f70c210aed37e94c6548916776b4c82e20087475ab01d5b8da4575f8b2fd002d"
   }
  }
 },
 {
  "id": "inferno-03",
  "map": "de_inferno",
  "hint": "Steil nach oben durch den Steinbogen, Fadenkreuz zwischen Wäscheleine und Hausdach.",
  "pose": {
   "kind": "smoke",
   "side": "t",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": false,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    -1370,
    145,
    -18
   ],
   "aim": [
    -46.1,
    40
   ],
   "to": [
    178,
    1744
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-03-a-v1.webp",
    "size": 45122,
    "sha256": "838a77bd496989b5b38a445682cfeafd914157262c62d88e896ec7951e94eb63"
   },
   "b": {
    "file": "/callouts/lineups/inferno-03-b-v1.webp",
    "size": 43390,
    "sha256": "6a4529ae730c5cf6bad0b05c5cfa0286f30e2159ab32877a038dd5f1c2bd90df"
   }
  }
 },
 {
  "id": "inferno-04",
  "map": "de_inferno",
  "hint": "Leicht nach unten, Fadenkreuz auf die Gebäudekante am Gehweg.",
  "pose": {
   "kind": "molotov",
   "side": "ct",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": false,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    1507,
    715,
    177
   ],
   "aim": [
    10.8,
    -151.3
   ],
   "to": [
    870,
    190
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-04-a-v1.webp",
    "size": 52280,
    "sha256": "4f3b5bfb3e6cf3c4bda1562e9035e9ccfc367296292fbd0a1d9a021b8ded2396"
   },
   "b": {
    "file": "/callouts/lineups/inferno-04-b-v1.webp",
    "size": 54466,
    "sha256": "35739729a138ac556963a933ca9a81ba76a58242883d09cbbc917a4fa6b14128"
   }
  }
 },
 {
  "id": "inferno-05",
  "map": "de_inferno",
  "hint": "Fadenkreuz an den Dachrand neben der Antenne.",
  "pose": {
   "kind": "flash",
   "side": "ct",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": false,
   "move": [],
   "walk": false,
   "from": [
    537,
    3094,
    213
   ],
   "aim": [
    -19.1,
    -86.4
   ],
   "to": [
    600,
    2105
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-05-a-v1.webp",
    "size": 55582,
    "sha256": "d1e6ce93359458141bd24cf2ff24319f2f74ca8f9518994db5c0aaa9f3bb8964"
   },
   "b": {
    "file": "/callouts/lineups/inferno-05-b-v1.webp",
    "size": 57638,
    "sha256": "8cc70e5a9822bd2619704892e53c38429d59d714cc4da3f5ae09a60b94f1199a"
   }
  }
 },
 {
  "id": "inferno-06",
  "map": "de_inferno",
  "hint": "Flach durch die Gasse, Fadenkreuz an ihr Ende.",
  "pose": {
   "kind": "molotov",
   "side": "t",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    -347,
    -146,
    68
   ],
   "aim": [
    1.7,
    6.8
   ],
   "to": [
    1176,
    -4
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-06-a-v1.webp",
    "size": 61326,
    "sha256": "270a899ad78013937b54ff74987d82f91c04d16371244fc8d4b1badb73e5060a"
   },
   "b": {
    "file": "/callouts/lineups/inferno-06-b-v1.webp",
    "size": 64934,
    "sha256": "438ffd27a8ef3afac0fcbd4d3701b879c5f3947e59185abe3a074e81637fecb1"
   }
  }
 },
 {
  "id": "inferno-07",
  "map": "de_inferno",
  "hint": "Fadenkreuz in den Torbogen unter dem Balkon.",
  "pose": {
   "kind": "he",
   "side": "t",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    98,
    1119,
    89
   ],
   "aim": [
    -15.6,
    68.1
   ],
   "to": [
    562,
    1964
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-07-a-v1.webp",
    "size": 39980,
    "sha256": "08155fdb452b3681ce0e7f480b4d618bbbff9def8426bc762b14118bb1c3cb6a"
   },
   "b": {
    "file": "/callouts/lineups/inferno-07-b-v1.webp",
    "size": 41042,
    "sha256": "7e18751438e6ada75098f467fe81f42d752d1c8e0c5fb27963221a6e15c70acf"
   }
  }
 },
 {
  "id": "inferno-08",
  "map": "de_inferno",
  "hint": "Fadenkreuz auf Fenster und Balkon über dem Garagentor.",
  "pose": {
   "kind": "smoke",
   "side": "t",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": false,
   "move": [],
   "walk": false,
   "from": [
    -881,
    570,
    14
   ],
   "aim": [
    -13.1,
    -1.3
   ],
   "to": [
    1441,
    522
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-08-a-v1.webp",
    "size": 63052,
    "sha256": "d9aa0b3c2dc2f64c600e5a48f62bef3d63028e5cfe47b5f876ffb24013517784"
   },
   "b": {
    "file": "/callouts/lineups/inferno-08-b-v1.webp",
    "size": 63470,
    "sha256": "048909f0da6ddce07ff308239723a86641b95e9b5f6a939dd6b85edf167a20c5"
   }
  }
 },
 {
  "id": "inferno-09",
  "map": "de_inferno",
  "hint": "Schräg nach oben, Fadenkreuz an die Dachrinne über dem Torbogen.",
  "pose": {
   "kind": "smoke",
   "side": "ct",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": false,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    2488,
    2086,
    178
   ],
   "aim": [
    -29,
    -140
   ],
   "to": [
    410,
    566
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-09-a-v2.webp",
    "size": 57802,
    "sha256": "738063395344e88e966665521c302d80ccb44bb83613802e2c9fa8ad87d835e1"
   },
   "b": {
    "file": "/callouts/lineups/inferno-09-b-v2.webp",
    "size": 53226,
    "sha256": "72f3a6ea631e2f9277aaca0c253e573db8dd5126e9a79eb2099472c89a09eb5c"
   }
  }
 },
 {
  "id": "inferno-10",
  "map": "de_inferno",
  "hint": "Fast waagerecht, Fadenkreuz an die Mauerkante.",
  "pose": {
   "kind": "he",
   "side": "ct",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    1584,
    1190,
    177
   ],
   "aim": [
    2.5,
    -115.4
   ],
   "to": [
    1143,
    606
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/inferno-10-a-v1.webp",
    "size": 70456,
    "sha256": "688d6b8d931b592891386d1a6adf90a34916ec32e6d2f988bd1ded2d41dcae3c"
   },
   "b": {
    "file": "/callouts/lineups/inferno-10-b-v1.webp",
    "size": 68480,
    "sha256": "f7a3a708ef41cb61e63349e3fa889c6d837a0fb73e493db46e391f85b8a1352d"
   }
  }
 },
 {
  "id": "ancient-01",
  "map": "de_ancient",
  "hint": "Durch die Türöffnung, Fadenkreuz an die rechte Türkante.",
  "pose": {
   "kind": "molotov",
   "side": "ct",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    -508,
    449,
    160
   ],
   "aim": [
    -7.3,
    -104.1
   ],
   "to": [
    -875,
    -648
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-01-a-v1.webp",
    "size": 59530,
    "sha256": "c17d86fce47dbb27bb89f6266b184fc9f3d34c36aa70341114c3053363dc4ebe"
   },
   "b": {
    "file": "/callouts/lineups/ancient-01-b-v1.webp",
    "size": 63808,
    "sha256": "329fc1d6ed35a8accf383d04a7dc5830ad6fc0c46de158f0b531a8146711f135"
   }
  }
 },
 {
  "id": "ancient-02",
  "map": "de_ancient",
  "hint": "Fadenkreuz auf die Oberkante der Mauer rechts vom Holztor.",
  "pose": {
   "kind": "molotov",
   "side": "ct",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    -510,
    210,
    163
   ],
   "aim": [
    -8.4,
    -115.9
   ],
   "to": [
    -1110,
    -855
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-02-a-v1.webp",
    "size": 68010,
    "sha256": "7d9f40133f0ff51e213779c6b12e8b3e050bfb7bb4c785b59065710fd8a80619"
   },
   "b": {
    "file": "/callouts/lineups/ancient-02-b-v1.webp",
    "size": 68576,
    "sha256": "4a95ac51275513a7be45a0688dbcb79a81e68af9cbd3d0dd45fb8ac637f7eace"
   }
  }
 },
 {
  "id": "ancient-03",
  "map": "de_ancient",
  "hint": "Fadenkreuz an die rechte Kante des blauen Containers.",
  "pose": {
   "kind": "he",
   "side": "ct",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    676,
    334,
    122
   ],
   "aim": [
    -12.2,
    -79.2
   ],
   "to": [
    715,
    -753
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-03-a-v1.webp",
    "size": 50732,
    "sha256": "19d904d18afcce5becfaf6d0cd6e2fed6ee63df8598a081210c109656ebc4738"
   }
  }
 },
 {
  "id": "ancient-04",
  "map": "de_ancient",
  "hint": "Fadenkreuz auf die Baumkrone über der linken Mauer.",
  "pose": {
   "kind": "molotov",
   "side": "ct",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    723,
    693,
    125
   ],
   "aim": [
    -19.4,
    -95
   ],
   "to": [
    581,
    -770
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-04-a-v1.webp",
    "size": 53636,
    "sha256": "0f4736cf87c94bbf86444f4234361ceda8a5c3f1f67974aef99416cba6183048"
   },
   "b": {
    "file": "/callouts/lineups/ancient-04-b-v1.webp",
    "size": 54722,
    "sha256": "787ed0623e63e9ae94ae65844b4d76bbad9f3ac204a5538f72f781edfe1bfb48"
   }
  }
 },
 {
  "id": "ancient-05",
  "map": "de_ancient",
  "hint": "Fadenkreuz direkt links neben die Pflanze auf der Mauerkrone.",
  "pose": {
   "kind": "molotov",
   "side": "t",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": false,
   "move": [],
   "walk": false,
   "from": [
    1058,
    -935,
    4
   ],
   "aim": [
    -30.7,
    110.5
   ],
   "to": [
    680,
    75
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-05-a-v1.webp",
    "size": 48722,
    "sha256": "f5a2caeb5b7dcf7ed66dfb2de92535bd8fbaa17fe9f505b4406d994eb6f21b5c"
   },
   "b": {
    "file": "/callouts/lineups/ancient-05-b-v1.webp",
    "size": 50600,
    "sha256": "0f2ba28ee10c22e5e2084a601c40c871858851d67a4388ab9c135bc18c23ea2d"
   }
  }
 },
 {
  "id": "ancient-06",
  "map": "de_ancient",
  "hint": "Fadenkreuz etwas über und links neben die Pflanze auf der Mauerkrone.",
  "pose": {
   "kind": "smoke",
   "side": "t",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": false,
   "move": [],
   "walk": false,
   "from": [
    1058,
    -935,
    4
   ],
   "aim": [
    -33.5,
    109.1
   ],
   "to": [
    666,
    416
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-06-a-v1.webp",
    "size": 50714,
    "sha256": "335c6e4906c85985f043b4f70ce2f4ca0bd66df7bf351e92811163705af14481"
   },
   "b": {
    "file": "/callouts/lineups/ancient-06-b-v1.webp",
    "size": 54420,
    "sha256": "aab73ced711bf35fb42fe09f5e00ab0cd420f104b52f35ca290338e950c9d600"
   }
  }
 },
 {
  "id": "ancient-07",
  "map": "de_ancient",
  "hint": "Fadenkreuz auf die Mauer links vom Holztor.",
  "pose": {
   "kind": "flash",
   "side": "t",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": false,
   "move": [],
   "walk": false,
   "from": [
    -736,
    -1913,
    -107
   ],
   "aim": [
    -24.8,
    89.3
   ],
   "to": [
    -724,
    -970
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-07-a-v2.webp",
    "size": 91976,
    "sha256": "e8d4049f29df2e9729571263716eb7a217815a1dd80daebfed31e5d13be7c3c7"
   },
   "b": {
    "file": "/callouts/lineups/ancient-07-b-v2.webp",
    "size": 97970,
    "sha256": "6f178f0056ea1ac691cd47a74728c58a4457851555cb646cc19dd8272eed5adb"
   }
  }
 },
 {
  "id": "ancient-08",
  "map": "de_ancient",
  "hint": "Fadenkreuz in den Spalt zwischen den Mauern.",
  "pose": {
   "kind": "smoke",
   "side": "t",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": false,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    -392,
    -2217,
    -118
   ],
   "aim": [
    -28.4,
    93.4
   ],
   "to": [
    -534,
    285
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-08-a-v1.webp",
    "size": 79900,
    "sha256": "e42912db5fddb1c9e051b6ff3772d9c3529d947f40ad12202b16cffcc6440a00"
   },
   "b": {
    "file": "/callouts/lineups/ancient-08-b-v1.webp",
    "size": 80036,
    "sha256": "3ddd699229bec602a32f89f610dcf76ed833e4fa9d89090920c7094ab4e6906e"
   }
  }
 },
 {
  "id": "ancient-09",
  "map": "de_ancient",
  "hint": "Fadenkreuz an die Ecke der Pergola über dem Mauerspalt.",
  "note": "Bild a ist leicht überblendet (Aufnahme kurz nach dem Spawn).",
  "pose": {
   "kind": "smoke",
   "side": "t",
   "click": "left",
   "jump": true,
   "duck": false,
   "moving": false,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    -328,
    -2282,
    -118
   ],
   "aim": [
    -31.5,
    94
   ],
   "to": [
    -507,
    232
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-09-a-v2.webp",
    "size": 71662,
    "sha256": "90add3bce43acdabfc864243bef1818281971c3f0fdf7abce39e2ef1aa24dc40"
   },
   "b": {
    "file": "/callouts/lineups/ancient-09-b-v2.webp",
    "size": 82288,
    "sha256": "b30f0219365c446b1b1746bbcbe1fcbba2570c3ac6fc919b9d4d896e3e46814b"
   }
  }
 },
 {
  "id": "ancient-10",
  "map": "de_ancient",
  "hint": "Fadenkreuz oben links in die Öffnung des großen Steintors.",
  "pose": {
   "kind": "molotov",
   "side": "t",
   "click": "left",
   "jump": false,
   "duck": false,
   "moving": true,
   "move": [
    "w"
   ],
   "walk": false,
   "from": [
    1008,
    -1156,
    1
   ],
   "aim": [
    -12.2,
    69.6
   ],
   "to": [
    1272,
    -106
   ]
  },
  "images": {
   "a": {
    "file": "/callouts/lineups/ancient-10-a-v1.webp",
    "size": 73804,
    "sha256": "9f6754bc3693f8c2303e10a6901bde23ded9582443eb938c8445fdfd5d99c695"
   },
   "b": {
    "file": "/callouts/lineups/ancient-10-b-v1.webp",
    "size": 75082,
    "sha256": "d37f55b2ac4458be3b1019252354ab2807f701f57f45444809cc84f71975c3f6"
   }
  }
 }
];
