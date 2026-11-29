"""Beschriftete 2D-Vorlage der Figur (flache UV-Abwicklung) für eigene Designs, auch mit ChatGPT und Co.

Erzeugt aus dem echten Modellgitter (mesh.bin), also mit allen Teilen exakt an ihrer Stelle:
  uv-vorlage-beschriftet.png  2048², Originaltextur aufgehellt, Teile farbig umrandet, Nummern auf jedem Stück
  uv-teile-farbkarte.png      1024², jede Fläche in einer festen Kennfarbe (Teil-ID-Karte zum Nachschlagen)
  uv-malvorlage.png           1024², Originaltextur mit feinen Umrissen: Grundlage zum Bemalen
  uv-legende.png              Nummer -> Name, Lage am Körper, Kennfarbe
Die Nummern sind die Teil-IDs aus TecMon.cs (PartNames/Classify) bzw. PART_COUNT in figure-paint.mjs.

Run: python scripts/figure-3d/uv_template.py <Zielordner>
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import cv2

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fit_designs as fit  # noqa: E402  gleiche Rasterung und Teilregeln wie beim Backen

NAMES = {
    0: 'Visier / Gesicht (nicht bemalen)', 1: 'Gold', 2: 'Platten (Gehäuse)', 3: 'Ohren', 4: 'Kamm',
    5: 'Seitenringe', 6: 'Leuchten', 7: 'Fugen', 8: 'Visierglas', 9: 'Stirnrahmen', 10: 'Kinnschutz',
    11: 'Linkes Ohr', 12: 'Rechtes Ohr', 13: 'Rückenschale', 16: 'Gesichtslicht', 17: 'Ohrlicht links',
    18: 'Ohrlicht rechts', 19: 'Zierleisten hinten', 20: 'Gehäuselicht',
}
GLOW = {6, 16, 17, 18, 20}
COLORS = {
    0: (40, 40, 48), 1: (230, 190, 60), 2: (90, 140, 230), 3: (160, 120, 220), 4: (240, 120, 40), 5: (60, 200, 200),
    6: (255, 255, 140), 7: (25, 25, 30), 8: (20, 60, 90), 9: (230, 60, 90), 10: (250, 150, 180), 11: (120, 220, 90),
    12: (40, 160, 60), 13: (70, 80, 200), 16: (255, 240, 0), 17: (200, 255, 0), 18: (140, 255, 120), 19: (200, 120, 60),
    20: (255, 200, 0),
}
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


def where(p):
    """Lage eines Stücks am Körper aus der mittleren 3D-Position (Figur schaut nach +z)."""
    x, y, z = p
    out = []
    if z > 0.35: out.append('vorn')
    elif z < -0.35: out.append('hinten')
    if x < -0.3: out.append('links')
    elif x > 0.3: out.append('rechts')
    if y > 1.0: out.append('oben')
    elif y < 0.25: out.append('unten')
    return ', '.join(out) or 'Seite/Mitte'


def font(size):
    try:
        return ImageFont.truetype(FONT, size)
    except OSError:
        return ImageFont.load_default()


def main(dest):
    dest = Path(dest); dest.mkdir(parents=True, exist_ok=True)
    pos, nrm, uv, idx, diffuse, emissive, box = fit.load_model()
    part, P, N = fit.rasterize(pos, nrm, uv, idx, diffuse, emissive, box)
    S = part.shape[0]

    # Farbkarte
    cmap = np.zeros((S, S, 3), np.uint8)
    for k, c in COLORS.items():
        cmap[part == k] = c
    Image.fromarray(cmap).save(dest / 'uv-teile-farbkarte.png', optimize=True)

    # Umrisse: Grenzen zwischen Teilen und zum leeren Bereich
    pad = np.pad(part, 1, mode='edge')
    edge = np.zeros((S, S), bool)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        edge |= pad[1 + dy:S + 1 + dy, 1 + dx:S + 1 + dx] != part
    edge &= part >= 0

    # Malvorlage 1024: Original mit feinen hellen Umrissen, Leerfläche schwarz
    base = diffuse.copy(); base[part < 0] = 0
    paint = base.copy(); paint[edge] = (255, 255, 255)
    Image.fromarray(paint).save(dest / 'uv-malvorlage.png', optimize=True)

    # Beschriftete Vorlage 2048
    Z = 2
    big = cv2.resize(base, (S * Z, S * Z), interpolation=cv2.INTER_LINEAR).astype(np.float32)
    tint = cv2.resize(cmap, (S * Z, S * Z), interpolation=cv2.INTER_NEAREST).astype(np.float32)
    used = cv2.resize((part >= 0).astype(np.uint8), (S * Z, S * Z), interpolation=cv2.INTER_NEAREST).astype(bool)
    big[used] = big[used] * 0.45 + tint[used] * 0.55
    bigedge = cv2.resize(edge.astype(np.uint8), (S * Z, S * Z), interpolation=cv2.INTER_NEAREST)
    bigedge = cv2.dilate(bigedge, np.ones((2, 2), np.uint8)).astype(bool)
    big[bigedge] = 255
    img = Image.fromarray(big.clip(0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(img)

    rows = []  # (Nummer, Teil, Lage, Fläche)
    serial = 0
    for k in sorted(NAMES):
        mask = (part == k).astype(np.uint8)
        if not mask.any():
            continue
        n, lab, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
        comps = sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA])
        for i in comps:
            area = stats[i, cv2.CC_STAT_AREA]
            if area < 700:
                continue
            m = (lab == i).astype(np.uint8)
            dist = cv2.distanceTransform(m, cv2.DIST_L2, 3)
            yy, xx = np.unravel_index(np.argmax(dist), dist.shape)
            serial += 1
            tag = '%d' % k if area < 4000 else '%d %s' % (k, NAMES[k].split(' (')[0])
            size = 18 if area < 4000 else 22
            f = font(size)
            w = draw.textlength(tag, font=f)
            cx, cy = xx * Z - w / 2, yy * Z - size / 2
            draw.rectangle([cx - 3, cy - 2, cx + w + 3, cy + size + 3], fill=(0, 0, 0))
            draw.text((cx, cy), tag, font=f, fill=(255, 230, 120) if k not in GLOW else (255, 255, 255))
            rows.append((k, where(P[lab == i].mean(0)), area))
    img.save(dest / 'uv-vorlage-beschriftet.png', optimize=True)

    # Legende
    seen = {}
    for k, place, area in rows:
        seen.setdefault(k, set()).add(place)
    lines = sorted(seen)
    f, fs = font(22), font(16)
    leg = Image.new('RGB', (1100, 70 + 56 * len(lines)), (14, 10, 26))
    d = ImageDraw.Draw(leg)
    d.text((20, 18), 'TecMon-Figur: Teile der UV-Vorlage (Nummer = Teil-ID im Malstudio)', font=f, fill=(240, 200, 90))
    for r, k in enumerate(lines):
        y = 64 + 56 * r
        d.rectangle([20, y, 60, y + 40], fill=COLORS[k], outline=(255, 255, 255))
        extra = '  · leuchtet, Farbe kommt vom Licht' if k in GLOW else ''
        d.text((76, y), '%d  %s%s' % (k, NAMES[k], extra), font=f, fill=(255, 255, 255))
        d.text((76, y + 26), 'liegt: ' + '; '.join(sorted(seen[k]))[:110], font=fs, fill=(190, 180, 220))
    leg.save(dest / 'uv-legende.png', optimize=True)
    print('Vorlagen gespeichert in', dest, '-', serial, 'beschriftete Stücke')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'uv-vorlage')
