"""Bemal-Bogen: die Figur als sechs flache Ansichten statt zerschnittener UV-Abwicklung (seit 0.58.1).

Die UV-Abwicklung zerlegt die Hülle in über hundert verstreute Stücke; ein Teil wie der Kinnschutz liegt dort an
mehreren Stellen. Auf dem Bemal-Bogen sieht man die Figur wie auf einer Charakter-Vorlage von vorn, hinten, links,
rechts, oben und unten (ohne Licht, nur die Oberflächenfarben). Jedes Teil ist am Stück und dort, wo es hingehört.

  python paint_sheet.py export <Ordner>         Bogen leer und beschriftet, plus Legende
  python paint_sheet.py import <bild> <atlas>   bemalten Bogen exakt auf die 1024er-Textur übertragen
  python paint_sheet.py from-atlas <atlas> <bild>  vorhandene Textur als Bogen ausgeben
  python paint_sheet.py check                   Rundweg mit der Originaltextur (Abdeckung und Abweichung)

Beim Import wird jeder Texel aus der Ansicht genommen, die ihn am geradesten sieht und in der er nicht verdeckt
ist (Tiefenpuffer). Visier/Gesicht und echte Lichter bleiben unverändert. Auch ein Bild mit anderer Größe (etwa aus
ChatGPT) wird auf das Bogenformat gebracht; kleine Verschiebungen wirken nur an den Rändern der Teile.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import cv2

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fit_designs as fit  # noqa: E402
from uv_template import NAMES, COLORS, FONT  # noqa: E402

VW = 1000               # Breite je Ansicht in Pixeln; die Höhe VH folgt aus der Figur (kein leerer Rand)
VH = 760
HEAD = 56               # Titelzeile über jeder Ansicht
COLS, ROWS = 3, 2
SHEET = (COLS * VW, ROWS * (VH + HEAD))
# Name, Blickrichtung (Kamera schaut entlang forward), Bild-oben-Richtung
VIEWS = [
    ('VORN', (0, 0, -1), (0, 1, 0)),
    ('LINKS', (1, 0, 0), (0, 1, 0)),
    ('HINTEN', (0, 0, 1), (0, 1, 0)),
    ('RECHTS', (-1, 0, 0), (0, 1, 0)),
    ('OBEN', (0, -1, 0), (0, 0, -1)),
    ('UNTEN', (0, 1, 0), (0, 0, 1)),
]
GLOW = {6, 16, 17, 18, 20}


def frames(pos):
    lo, hi = pos.min(0), pos.max(0)
    centre = (lo + hi) / 2
    out = []
    for name, fwd, up in VIEWS:
        f = np.array(fwd, np.float64); u = np.array(up, np.float64); r = np.cross(f, u)
        out.append((name, f, u, r))
    q = pos - centre
    wide = max(np.ptp(q @ r) for _, _, _, r in out); tall = max(np.ptp(q @ u) for _, _, u, _ in out)
    scale = min(0.94 * VW / wide, 0.94 * VH / tall)
    return centre, scale, out


def project(p, centre, scale, f, u, r):
    """3D -> (x, y, Tiefe) im Ansichtsbild; Tiefe wächst von der Kamera weg."""
    q = p - centre
    return VW / 2 + (q @ r) * scale, VH / 2 - (q @ u) * scale, q @ f


def render(pos, uv, idx, centre, scale, frame):
    """Je Ansichtspixel: UV-Koordinate der vordersten Fläche (oder -1) und Tiefe."""
    _, f, u, r = frame
    x, y, z = project(pos.astype(np.float64), centre, scale, f, u, r)
    depth = np.full((VH, VW), np.inf); U = np.full((VH, VW, 2), -1.0)
    for a, b, c in idx:
        ax, ay, bx, by, cx, cy = x[a], y[a], x[b], y[b], x[c], y[c]
        area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(area) < 1e-9:
            continue
        x0 = max(0, int(np.floor(min(ax, bx, cx)))); x1 = min(VW - 1, int(np.ceil(max(ax, bx, cx))))
        y0 = max(0, int(np.floor(min(ay, by, cy)))); y1 = min(VH - 1, int(np.ceil(max(ay, by, cy))))
        if x1 < x0 or y1 < y0:
            continue
        ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1]; px, py = xs + 0.5, ys + 0.5
        w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area
        w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area
        w2 = 1 - w0 - w1
        ok = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
        if not ok.any():
            continue
        ys, xs, w0, w1, w2 = ys[ok], xs[ok], w0[ok], w1[ok], w2[ok]
        d = w0 * z[a] + w1 * z[b] + w2 * z[c]
        front = d < depth[ys, xs]
        if not front.any():
            continue
        ys, xs, w0, w1, w2, d = ys[front], xs[front], w0[front], w1[front], w2[front], d[front]
        depth[ys, xs] = d
        U[ys, xs] = w0[:, None] * uv[a] + w1[:, None] * uv[b] + w2[:, None] * uv[c]
    return U, depth


def model():
    pos, nrm, uv, idx, diffuse, emissive, box = fit.load_model()
    part, P, N = fit.rasterize(pos, nrm, uv, idx, diffuse, emissive, box)
    centre, scale, views = frames(pos)
    rendered = [render(pos, uv, idx, centre, scale, fr) for fr in views]
    return dict(pos=pos, uv=uv, idx=idx, diffuse=diffuse, part=part, P=P, N=N, centre=centre, scale=scale,
                views=views, rendered=rendered)


def origin(i):
    return (i % COLS) * VW, (i // COLS) * (VH + HEAD) + HEAD


def sample_atlas(img, U):
    S = img.shape[0]
    xs = np.clip((U[..., 0] * S).astype(int), 0, S - 1); ys = np.clip((U[..., 1] * S).astype(int), 0, S - 1)
    return img[ys, xs]


def sheet_from_atlas(m, atlas):
    """Bogen ohne Linien und Beschriftung aus einer Textur (zum Prüfen und um ein Design als Bogen weiterzugeben)."""
    out = np.zeros((SHEET[1], SHEET[0], 3), np.uint8); out[:] = (12, 10, 20)
    for i, (U, depth) in enumerate(m['rendered']):
        ox, oy = origin(i); hit = U[..., 0] >= 0
        out[oy:oy + VH, ox:ox + VW][hit] = sample_atlas(atlas, U)[hit]
    return out


def export(m, dest):
    dest = Path(dest); dest.mkdir(parents=True, exist_ok=True)
    plain = np.zeros((SHEET[1], SHEET[0], 3), np.uint8); plain[:] = (12, 10, 20)
    tinted = plain.copy()
    cmap = np.zeros((1024, 1024, 3), np.uint8)
    for k, c in COLORS.items():
        cmap[m['part'] == k] = c
    labels = []
    for i, (fr, (U, depth)) in enumerate(zip(m['views'], m['rendered'])):
        ox, oy = origin(i)
        hit = U[..., 0] >= 0
        col = sample_atlas(m['diffuse'], U); prt = sample_atlas(m['part'], U); tint = sample_atlas(cmap, U)
        face = hit & (prt == 0)
        col = col.copy(); col[face] = (col[face] * 0.35 + np.array([70, 70, 80]) * 0.65).astype(np.uint8)
        # Umrisse zwischen Teilen und am Rand der Figur
        prt_b = np.where(hit, prt, -1)
        edge = np.zeros(hit.shape, bool)
        for dy, dx in ((0, 1), (1, 0)):
            edge |= np.roll(prt_b, (dy, dx), (0, 1)) != prt_b
        edge &= hit | np.roll(hit, (0, 1), (0, 1)) | np.roll(hit, (1, 0), (0, 1))
        view = np.where(hit[..., None], col, plain[oy:oy + VH, ox:ox + VW]); view[edge] = (255, 255, 255)
        plain[oy:oy + VH, ox:ox + VW] = view
        tv = np.where(hit[..., None], (col * 0.45 + tint * 0.55).astype(np.uint8), tinted[oy:oy + VH, ox:ox + VW])
        tv[edge] = (255, 255, 255); tinted[oy:oy + VH, ox:ox + VW] = tv
        for k in sorted(NAMES):
            mask = (hit & (prt == k)).astype(np.uint8)
            if not mask.any():
                continue
            n, lab, st, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
            big = [j for j in range(1, n) if st[j, cv2.CC_STAT_AREA] >= 900]
            for j in sorted(big, key=lambda j: -st[j, cv2.CC_STAT_AREA])[:2]:
                dist = cv2.distanceTransform((lab == j).astype(np.uint8), cv2.DIST_L2, 3)
                yy, xx = np.unravel_index(np.argmax(dist), dist.shape)
                labels.append((ox + xx, oy + yy, k, st[j, cv2.CC_STAT_AREA]))
    for img, name, tagged in ((plain, 'bemal-bogen.png', False), (tinted, 'bemal-bogen-beschriftet.png', True)):
        pil = Image.fromarray(img); d = ImageDraw.Draw(pil)
        title = ImageFont.truetype(FONT, 34)
        for i, (name_, _, _, _) in enumerate(m['views']):
            ox, oy = origin(i)
            d.text((ox + 20, oy - HEAD + 10), name_, font=title, fill=(240, 200, 90))
        if tagged:
            for x, y, k, area in labels:
                text = '%d %s' % (k, NAMES[k].split(' (')[0]) if area > 6000 else str(k)
                if k == 0:
                    text = '0 Gesicht: nicht bemalen'
                fnt = ImageFont.truetype(FONT, 22 if area > 6000 else 18)
                w = d.textlength(text, font=fnt)
                d.rectangle([x - w / 2 - 4, y - 13, x + w / 2 + 4, y + 13], fill=(0, 0, 0))
                d.text((x - w / 2, y - 12), text, font=fnt, fill=(255, 230, 120))
        pil.save(dest / name, optimize=True)
    print('Bemal-Bogen gespeichert in', dest)


def to_atlas(m, sheet, surface_mask=None):
    """Bemalten Bogen auf die 1024er-Textur übertragen. Ergebnis: Atlas, Abdeckung (Anteil sichtbarer Texel)."""
    sheet = np.asarray(Image.fromarray(sheet).convert('RGB').resize(SHEET, Image.LANCZOS), np.float32)
    part, P, N = m['part'], m['P'], m['N']
    covered = part >= 0
    # Pick one actual visible view per texel. Averaging front/side/top photos ghosts
    # discrete artwork (teeth, eyes, koi) over adjacent panels instead of baking it.
    selected = np.zeros(P.shape, np.float32); best = np.zeros(part.shape, np.float32)
    n = N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-6)
    for i, (fr, (U, depth)) in enumerate(zip(m['views'], m['rendered'])):
        _, f, u, r = fr
        x, y, z = project(P.reshape(-1, 3).astype(np.float64), m['centre'], m['scale'], f, u, r)
        x = x.reshape(part.shape); y = y.reshape(part.shape); z = z.reshape(part.shape)
        xi = np.clip(x.astype(int), 0, VW - 1); yi = np.clip(y.astype(int), 0, VH - 1)
        tol = 2.5 / m['scale']
        # A nearby foreground ear/frame must not donate its paint to the shell.
        visible_part = sample_atlas(part, U)
        seen = covered & (U[yi, xi, 0] >= 0) & (visible_part[yi, xi] == part) & (np.abs(z - depth[yi, xi]) <= tol)
        facing = np.clip(-(n @ f.astype(np.float32)), 0, 1)
        w = np.where(seen, facing ** 4, 0).astype(np.float32)
        ox, oy = origin(i)
        mapx = (x + ox - 0.5).astype(np.float32); mapy = (y + oy - 0.5).astype(np.float32)
        if surface_mask is not None:
            # A generator can shift an ear outline slightly. Never import the blank sheet background
            # onto that ear; fill uncovered edge texels from the same real model part below instead.
            valid = cv2.remap(surface_mask.astype(np.float32), mapx, mapy, cv2.INTER_LINEAR,
                              borderMode=cv2.BORDER_CONSTANT) > 0.99
            w *= valid
        col = cv2.remap(sheet, mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        take = (w > best) & (w > 1e-3)
        selected[take] = col[take]; best[take] = w[take]
    seen = best > 1e-3
    out = m['diffuse'].astype(np.float32).copy()
    out[seen] = selected[seen]
    keep = covered & ((part == 0) | np.isin(part, list(GLOW)))
    out[keep] = m['diffuse'][keep]
    # Nicht sichtbare Texel (Spalten, Unterseiten von Kanten) aus der Nachbarschaft derselben Insel auffüllen
    known = seen | keep | ~covered
    cur = out.copy(); filled = known.copy()
    for _ in range(24):
        if filled.all():
            break
        acc2 = np.zeros_like(cur); cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            mm = np.roll(filled & covered, (dy, dx), (0, 1))
            mm &= np.roll(part, (dy, dx), (0, 1)) == part
            acc2 += np.roll(cur, (dy, dx), (0, 1)) * mm[..., None]; cnt += mm
        grow = ~filled & (cnt > 0)
        cur[grow] = acc2[grow] / cnt[grow][:, None]; filled |= grow
    for k in np.unique(part[covered & ~filled]):
        target = (part == k) & ~filled
        known_part = (part == k) & filled
        if not known_part.any():
            raise ValueError('Auf dem Bogen fehlt die Oberfläche für Teil %d' % k)
        _, nearest = cv2.distanceTransformWithLabels((~known_part).astype(np.uint8), cv2.DIST_L2, 5,
                                                    labelType=cv2.DIST_LABEL_PIXEL)
        yy, xx = np.nonzero(known_part)
        index = nearest[target] - 1
        cur[target] = cur[yy[index], xx[index]]
        filled[target] = True
    return np.clip(cur + 0.5, 0, 255).astype(np.uint8), float((seen | keep)[covered].mean())


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'check'
    m = model()
    if cmd == 'export':
        export(m, sys.argv[2] if len(sys.argv) > 2 else 'bemal-bogen')
    elif cmd == 'from-atlas':
        Image.fromarray(sheet_from_atlas(m, np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((1024, 1024))))).save(sys.argv[3])
    elif cmd == 'import':
        atlas, cover = to_atlas(m, np.asarray(Image.open(sys.argv[2]).convert('RGB')))
        Image.fromarray(atlas).save(sys.argv[3], optimize=True)
        print('Atlas gespeichert:', sys.argv[3], '- direkt gesehen: %.1f %%' % (cover * 100))
    else:
        atlas, cover = to_atlas(m, sheet_from_atlas(m, m['diffuse']))
        covered = (m['part'] > 0) & ~np.isin(m['part'], list(GLOW))
        err = np.abs(atlas.astype(int) - m['diffuse'].astype(int)).mean(-1)[covered]
        print('Abdeckung %.1f %%, mittlere Abweichung %.1f, Median %.1f' % (cover * 100, err.mean(), np.median(err)))


if __name__ == '__main__':
    main()
