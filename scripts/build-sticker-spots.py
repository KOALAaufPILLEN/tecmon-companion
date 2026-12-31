#!/usr/bin/env python3
"""Fünfte Stickerstelle je CS2-Waffe berechnen (native/tecmon-demo-rewriter/src/sticker_spots.rs).

Die meisten Waffenmodelle haben nur vier eigene Stickerstellen. Eine fehlende Stelle zeichnet CS2 auf
Stelle 0, der fünfte Sticker läge also genau auf dem ersten. Hat eine Waffe eine freie fünfte Stelle,
gilt sie. Sonst liegt der fünfte Sticker auf dem freien Punkt der von CS2 erlaubten Fläche, der am
besten passt, geschrieben als Stelle plus Versatz.

Eingabe: Ordner mit den DATA-Blöcken der Modelle (weapon_*.txt, Source2Viewer-CLI -b DATA) und
hashes.sum (sha256sum der weapon_*.vmdl_c), dazu die CS2-Version aus steam.inf. Nur Zahlen und Hashes
kommen ins Repo, nie Spieldateien.

  python3 scripts/build-sticker-spots.py <ordner> <CS2-Version>
"""
import hashlib
import pathlib
import re
import sys

WEAPONS = {
    1: "pist_deagle", 2: "pist_elite", 3: "pist_fiveseven", 4: "pist_glock18", 7: "rif_ak47", 8: "rif_aug",
    9: "snip_awp", 10: "rif_famas", 11: "snip_g3sg1", 13: "rif_galilar", 14: "mach_m249", 16: "rif_m4a4",
    17: "smg_mac10", 19: "smg_p90", 23: "smg_mp5sd", 24: "smg_ump45", 25: "shot_xm1014", 26: "smg_bizon",
    27: "shot_mag7", 28: "mach_negev", 29: "shot_sawedoff", 30: "pist_tec9", 31: "pist_taser",
    32: "pist_hkp2000", 33: "smg_mp7", 34: "smg_mp9", 35: "shot_nova", 36: "pist_p250", 38: "snip_scar20",
    39: "rif_sg556", 40: "snip_ssg08", 60: "rif_m4a1_silencer", 61: "pist_usp_silencer", 63: "pist_cz75a",
    64: "pist_revolver",
}
# Ab diesem Abstand (in Stickerbreiten) gilt eine Stelle als frei.
FREE = 0.8
# So viel Abstand reicht dem berechneten Platz. Die eigenen Stellen liegen teils noch enger, der Rand
# der Sticker ist durchsichtig.
ROOM = 0.85
NUMBER = r"-?\d+(?:\.\d+)?(?:e-?\d+)?"


def block(text, start):
    """Eckige Klammer ab `start` bis zu ihrem Ende."""
    depth = 0
    for at in range(start, len(text)):
        depth += {"[": 1, "]": -1}.get(text[at], 0)
        if depth == 0:
            return text[start:at + 1]
    raise ValueError("Klammer nicht geschlossen")


def read_spots(text):
    markup = block(text, text.index("[", text.index("StickerMarkup = ")))
    meshes = {}
    for entry in re.split(r"(?=\bIndex = )", markup)[1:]:
        value = lambda pattern: re.search(pattern, entry)[1]
        x, y = (float(v) for v in value(r"\bOffset = \[(.*?)\]").split(","))
        triangles = []
        for vertices in re.findall(r"Vertices = \s*\[(.*?)\]", entry, re.S):
            flat = [float(v) for v in re.findall(NUMBER, vertices)]
            points = list(zip(flat[::2], flat[1::2]))
            triangles += [points[k:k + 3] for k in range(0, len(points) - 2, 3)]
        spot = {"x": x, "y": y, "size": 1 / float(value(r"\bScale = (\S+)")), "area": triangles}
        meshes.setdefault(value(r'\bMesh = "(.*?)"'), {})[int(value(r"\bIndex = (\d+)"))] = spot
    return meshes


def inside(x, y, area):
    for (ax, ay), (bx, by), (cx, cy) in area:
        sides = [(bx - ax) * (y - ay) - (by - ay) * (x - ax), (cx - bx) * (y - by) - (cy - by) * (x - bx),
                 (ax - cx) * (y - cy) - (ay - cy) * (x - cx)]
        if all(s >= 0 for s in sides) or all(s <= 0 for s in sides):
            return True
    return False


def gap(x, y, spots, size):
    return min(max(abs(x - s["x"]), abs(y - s["y"])) for s in spots) / size


def fifth(spots):
    """(Stelle, Versatz x, Versatz y, Abstand zum nächsten Sticker in Stickerbreiten)."""
    first = [spots[n] for n in range(4)]
    size = max(s["size"] for s in first)
    for n in sorted(spots):
        if n > 3 and gap(spots[n]["x"], spots[n]["y"], first, size) >= FREE:
            return n, 0.0, 0.0, gap(spots[n]["x"], spots[n]["y"], first, size)
    area = first[0]["area"]
    xs, ys = [p[0] for t in area for p in t], [p[1] for t in area for p in t]
    middle = sum(s["x"] for s in first) / 4
    best = None
    steps = 70
    for i in range(steps + 1):
        for j in range(steps + 1):
            x = min(xs) + (max(xs) - min(xs)) * i / steps
            y = min(ys) + (max(ys) - min(ys)) * j / steps
            room = min(gap(x, y, first, size), ROOM)
            if room < 0.5 or not inside(x, y, area):
                continue
            grid = [(x + size * a / 5, y + size * b / 5) for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)]
            cover = sum(inside(u, v, area) for u, v in grid) / len(grid)
            # Erst frei liegen, dann möglichst ganz auf der Waffe, dann nah an der Waffenmitte: Der hintere
            # Schaft ist in der Egosicht nicht im Bild.
            score = 8 * room + 0.5 * cover - 0.1 * gap(x, y, first, size) - 0.15 * abs(x - middle) / size
            if best is None or score > best[0]:
                best = (score, x, y)
    _, x, y = best
    near = min(range(4), key=lambda n: (spots[n]["x"] - x) ** 2 + (spots[n]["y"] - y) ** 2)
    return near, round(x - spots[near]["x"], 3), round(y - spots[near]["y"], 3), gap(x, y, first, size)


def main(folder, version):
    folder = pathlib.Path(folder)
    if not re.fullmatch(r"[\d.]+", version):
        raise SystemExit("CS2-Version fehlt")
    hashes = (folder / "hashes.sum").read_bytes()
    rows = []
    for definition, name in WEAPONS.items():
        meshes = read_spots((folder / f"weapon_{name}.txt").read_text())
        new = fifth(meshes["body_hd"])
        old = fifth(meshes["body_legacy"]) if "body_legacy" in meshes else new
        print(f"{name:20} neu {new[0]} {new[1]:+.3f} {new[2]:+.3f} Abstand {new[3]:.2f}   "
              f"alt {old[0]} {old[1]:+.3f} {old[2]:+.3f} Abstand {old[3]:.2f}")
        rows.append(f"    ({definition}, ({new[0]}, {new[1]:.3f}, {new[2]:.3f}), "
                    f"({old[0]}, {old[1]:.3f}, {old[2]:.3f})), // {name}")
    out = pathlib.Path(__file__).parent.parent / "native/tecmon-demo-rewriter/src/sticker_spots.rs"
    out.write_text(f"""//! Fünfte Stickerstelle je Waffe. Erzeugt mit scripts/build-sticker-spots.py, nicht von Hand ändern.
//! Quelle: StickerMarkup der Waffenmodelle, CS2 {version},
//! SHA-256 der Modell-Prüfsummen {hashlib.sha256(hashes).hexdigest()}.

/// Stelle im Waffenmodell und Versatz x/y dazu.
pub type Spot = (u32, f32, f32);

/// Waffe (Item-Definition), Stelle am neuen und am alten Waffenmodell.
#[rustfmt::skip]
pub const FIFTH_SPOTS: [(u32, Spot, Spot); {len(rows)}] = [
{chr(10).join(rows)}
];
""")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
