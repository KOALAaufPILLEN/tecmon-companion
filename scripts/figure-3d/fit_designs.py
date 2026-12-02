"""Bake the design atlases onto the REAL UV layout of the figure (since 0.58.1).

Why: the 15 source images in designs/ were made by an image generator from the flat atlas. A 2D generator does not
know which UV island touches which in 3D. It shifts islands by a few pixels, drops the many small fragments, paints
black between islands and lets stripes end at every seam. On the model that shows as black edges, wrong colours on the
wrong part (for example grey pieces on the chin) and patterns that break at seams.

How: every texel of the real atlas knows its 3D position, normal and part (same rules as Classify() in TecMon.cs).
From each generated image only the colours per part are taken (light and dark tone). The texture comes from the matching
seamless pattern in patterns/, projected in 3D (triplanar), so it runs on across seams. Panel lines, bevels and
shading come from the original diffuse texture, so they sit exactly on the mesh. Outside the islands the colours are
padded outward so bilinear sampling never pulls in black. Kaiju gets its teeth drawn in 3D around the visor opening.

Run: python scripts/figure-3d/fit_designs.py   (numpy, Pillow, opencv-python-headless)
Output: designs-fit/<id>.png (1024x1024 RGB). pack_designs.py packs these as design-<id>.jpg.
"""
from pathlib import Path
import io, json, struct, sys, zipfile
import numpy as np
from PIL import Image
import cv2

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PACK = ROOT / 'tools/cs2-companion/windows/desktop-bot-model.zip'
SRC, OUT, PATTERNS = HERE / 'designs', HERE / 'designs-fit', HERE / 'patterns'
IDS = ['cyber', 'kaiju', 'shadow', 'anime', 'sakura', 'tone', 'lava', 'dragon',
       'ice', 'galaxy', 'holo', 'tiger', 'carbon', 'camo', 'hex']
S = 1024
GLOW = {6, 16, 17, 18, 20}  # Leuchtteile: Laufzeit nutzt dort das Original-Leuchten, nicht den Atlas
# Muster je Design: Kennung in patterns/, Größe wie PartStyle.Scale (0.35 * Größe), Anteil des Musters
STYLE = {
    'cyber': ('cyber', 2, 0.9), 'kaiju': ('kaiju', 2, 1.0), 'shadow': ('shadow', 2, 1.0), 'anime': ('anime', 2, 0.7),
    'sakura': ('sakura', 2, 0.8), 'tone': ('tone', 2.5, 0.9), 'lava': ('lava', 2, 1.0), 'dragon': ('dragon', 2, 1.0),
    'ice': ('ice', 1.5, 0.9), 'galaxy': ('galaxy', 1.5, 1.0), 'holo': ('holo', 1.5, 0.9), 'tiger': ('tiger', 2, 1.0),
    'carbon': ('carbon', 2.5, 1.0), 'camo': ('camo', 2, 1.0), 'hex': ('hex', 2, 0.9),
}
# Teile ohne Muster (Zierteile, Rahmen, Ringe): nur Farbe aus dem Bild plus Original-Kanten
PLAIN = {1, 4, 5, 7, 9, 10, 19}
# Teile, die Farben eines anderen Teils übernehmen (Kaiju: Rahmen um das Maul in Schuppengrün, Zähne darauf)
SAME_AS = {'kaiju': {9: 2, 10: 2}}
# Sättigung je Design (das Licht des Renderers entsättigt dunkle Grüntöne stark)
SATURATE = {'kaiju': 1.35}


def load_model():
    with zipfile.ZipFile(PACK) as z:
        mesh = z.read('mesh.bin')
        diffuse = np.array(Image.open(io.BytesIO(z.read('diffuse.png'))).convert('RGB').resize((S, S), Image.LANCZOS))
        emissive = np.array(Image.open(io.BytesIO(z.read('emissive.png'))).convert('RGB').resize((S, S), Image.LANCZOS))
        box = json.loads(z.read('box.json'))['box']
        idle = np.array(Image.open(io.BytesIO(z.read('face-idle.png'))).convert('RGB')).astype(np.int32)
    if mesh[:4] != b'TMB1':
        raise ValueError('Unbekanntes Modellformat')
    nv, ni = struct.unpack('<II', mesh[4:12])
    v = np.frombuffer(mesh, np.float32, nv * 10, 12).reshape(nv, 10)
    idx = np.frombuffer(mesh, np.uint32, ni, 12 + nv * 40).reshape(-1, 3)
    # Visier-Umriss wie LearnVisor() in TecMon.cs: dunkel oder blaulastiges Leuchten im Grundgesicht
    w = idle.shape[1] // 2
    col, em = idle[:, :w], idle[:, w:]
    visor = (col.sum(2) < 170) | ((em.sum(2) > 90) & (em[..., 2] > em[..., 1]))
    return v[:, 0:3], v[:, 3:6], v[:, 6:8], idx, diffuse, emissive, (box, visor)


def classify(r, g, b, glow, x, y, z):
    """Gleiche Regeln wie Classify() in TecMon.cs (Teilnummern 0–20)."""
    ax = np.abs(x); rad = np.sqrt(x * x + (y - 0.63) ** 2 + z * z); lum = (r + g + b) / 3
    gold = (r > g + 12) & (g > b + 4) & (r > 48)
    out = np.where(z < -0.15, 13, 2)
    out = np.where(lum < 16, 7, out)
    # Seit 0.58.1: Ring hinten, Kamm vorn und Ohransatz nach Lage statt nur nach Farbe (dunkles Gold bleibt im Teil)
    warm = (r > g + 5) & (g >= b) & (r > b + 8) & (r > 24)
    disc = np.sqrt(x * x + (y - 0.61) ** 2)
    ring = (z < -0.3) & (disc > 0.125) & (disc < np.where(ax < 0.22, 0.37, 0.5))  # Kamm oberhalb bleibt Kamm
    side = (ax > 0.5) & (rad < 0.72) & (np.sqrt((y - 0.61) ** 2 + (z - 0.15) ** 2) < 0.19)
    out = np.where((lum < 34) & (z > 0.3) & (ax < 0.48) & (y > 0.3) & (y < 0.9), np.where((ax < 0.3) & (z > 0.55), 0, 8), out)
    out = np.where(gold, np.where((z > 0.25) & (ax < 0.5), np.where(y > 0.65, 9, 10), 19), out)
    out = np.where(gold & (ax < 0.22) & ((y > 1.05) | ((z < -0.45) & ~ring) | ((z > 0) & (y > 0.955))), 4, out)
    out = np.where(warm & ring, 19, out)
    out = np.where(side, 5, out)
    out = np.where(((ax > 0.45) & (rad > 0.7)) | (~side & (ax > 0.45) & (z < 0.2) & (rad > 0.655)), np.where(x < 0, 11, 12), out)
    out = np.where(glow > 60, np.where((ax > 0.45) & (rad > 0.7), np.where(x < 0, 17, 18), np.where((z > 0.3) & (ax < 0.45), 16, 20)), out)
    return out


def rasterize(pos, nrm, uv, idx, diffuse, emissive, box):
    """Je Texel: Teil, 3D-Position und Normale. -1 = außerhalb aller Inseln. Erster Treffer gewinnt wie in Parts()."""
    part = np.full((S, S), -1, np.int16); P = np.zeros((S, S, 3), np.float32); N = np.zeros((S, S, 3), np.float32)
    e = emissive.astype(np.int32); d = diffuse.astype(np.int32)
    # Goldgelbe Stellen im Leuchtbild sind eingebackener Glanz (etwa vorn auf der Finne), keine LED (wie Parts())
    shine = (e[..., 0] > e[..., 2] + 25) & (e[..., 1] > e[..., 2] + 25)
    glow = np.where(shine, 0, e.sum(2))
    covered_shine = shine
    box, visor = box
    bx0, by0, bx1, by1 = box
    for a, b, c in idx:
        A, B, C = uv[a] * S, uv[b] * S, uv[c] * S
        area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
        if abs(area) < 1e-6:
            continue
        x0 = max(0, int(np.floor(min(A[0], B[0], C[0])))); x1 = min(S - 1, int(np.ceil(max(A[0], B[0], C[0]))))
        y0 = max(0, int(np.floor(min(A[1], B[1], C[1])))); y1 = min(S - 1, int(np.ceil(max(A[1], B[1], C[1]))))
        ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1]; px, py = xs + 0.5, ys + 0.5
        w0 = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area
        w1 = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area
        w2 = 1 - w0 - w1
        ok = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02) & (part[ys, xs] < 0)
        if not ok.any():
            continue
        ys, xs, w0, w1, w2 = ys[ok], xs[ok], w0[ok], w1[ok], w2[ok]
        p = w0[:, None] * pos[a] + w1[:, None] * pos[b] + w2[:, None] * pos[c]
        n = w0[:, None] * nrm[a] + w1[:, None] * nrm[b] + w2[:, None] * nrm[c]
        P[ys, xs] = p; N[ys, xs] = n
        k = classify(d[ys, xs, 0], d[ys, xs, 1], d[ys, xs, 2], glow[ys, xs], p[:, 0], p[:, 1], p[:, 2])
        inbox = (xs >= bx0) & (xs < bx1) & (ys >= by0) & (ys < by1)
        # Im Gesichtsfeld ist nur der Visier-Umriss gesperrt; Rahmen daneben wird normal eingeteilt (seit 0.58.1)
        vis = np.zeros(len(xs), bool)
        vis[inbox] = visor[ys[inbox] - by0, xs[inbox] - bx0]
        # The patch rectangle includes unrelated ear UVs; only the real front
        # surface may be protected as LED face (same as native FaceGeometry).
        front = (np.abs(p[:, 0]) < 0.48) & (p[:, 1] > 0.3) & (p[:, 1] < 0.9) & (p[:, 2] > 0.3)
        part[ys, xs] = np.where(vis & front, 0, k)
    # Wie Parts(): dunkle Schattenflecken mitten im Gold (7×7, mindestens 60 % Gold) zählen zum Gold
    known = (part > 0).astype(np.float32)
    k7 = np.ones((7, 7), np.float32)
    def count(m):
        return cv2.filter2D(m.astype(np.float32), -1, k7, borderType=cv2.BORDER_CONSTANT)
    allc = count(known); g9 = count(part == 9); g10 = count(part == 10); g19 = count((part == 19) | (part == 1))
    gold = g9 + g10 + g19
    fix = np.isin(part, (2, 7, 8)) & (allc > 0) & (gold * 10 >= allc * 6)
    pick = np.where((g9 >= g10) & (g9 >= g19), 9, np.where(g10 >= g19, 10, 19))
    part = np.where(fix, pick, part).astype(np.int16)
    # Ränder der Glanzstellen gehören zur Fläche drumherum (wie Parts()): Mehrheit der Nachbarn ohne Lichter
    S_ = part.shape[0]
    shine_part = np.zeros_like(part, bool); shine_part[covered_shine] = True
    near = cv2.dilate(shine_part.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    lamps = np.isin(part, list(GLOW)) & near
    if lamps.any():
        votes = np.stack([count(part == k) for k in range(21)])
        votes[[0] + sorted(GLOW)] = 0
        best = votes.argmax(0)
        ok = votes.max(0) > 0
        part = np.where(lamps & ok, best, part).astype(np.int16)
    return part, P, N


def load_pattern(name):
    a = np.asarray(Image.open(PATTERNS / (name + '.jpg')).convert('RGB'), np.float32) / 255
    # leicht weichzeichnen (kachelnd): JPEG-Rauschen des Musters fällt weg, die Laufzeitbilder bleiben klein
    h, w = a.shape[:2]
    big = np.tile(a, (3, 3, 1))
    return cv2.GaussianBlur(big, (0, 0), 0.9)[h:2 * h, w:2 * w]


def triplanar(pat, P, N, scale):
    s = 0.35 * scale; x, y, z = P[..., 0] * s, P[..., 1] * s, P[..., 2] * s
    w = np.abs(N) ** 4; w /= np.maximum(w.sum(-1, keepdims=True), 1e-6)
    h, wid = pat.shape[:2]
    def sample(u, v):  # bilinear und kachelnd: weich wie im Renderer, keine Treppenkanten
        fx, fy = u * wid - 0.5, v * h - 0.5
        x0, y0 = np.floor(fx).astype(np.int64), np.floor(fy).astype(np.int64)
        tx, ty = (fx - x0)[..., None], (fy - y0)[..., None]
        x0, y0 = np.mod(x0, wid), np.mod(y0, h); x1, y1 = np.mod(x0 + 1, wid), np.mod(y0 + 1, h)
        top = pat[y0, x0] * (1 - tx) + pat[y0, x1] * tx
        bottom = pat[y1, x0] * (1 - tx) + pat[y1, x1] * tx
        return top * (1 - ty) + bottom * ty
    return (sample(z, -y) * w[..., 0:1] + sample(x, z) * w[..., 1:2] + sample(x, -y) * w[..., 2:3])


def palette(gen, sel):
    """Heller und dunkler Ton eines Teils aus dem KI-Bild (Lücken und Nahtschwarz ausgelassen)."""
    px = gen[sel]; px = px[px.mean(1) > 22]
    if len(px) < 40:
        return None
    px = px[np.random.default_rng(1).permutation(len(px))[:6000]].astype(np.float32)
    _, labels, centers = cv2.kmeans(px, 2, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.ravel(), minlength=2)
    order = np.argsort(centers.mean(1))
    dark, light = centers[order[0]], centers[order[1]]
    dark = dark * 0.6 + light * 0.4  # Nahtschwarz des KI-Bilds zieht den dunklen Ton sonst zu weit herunter
    share = counts[order[1]] / counts.sum()
    return dark, light, share


def teeth(part, P, out):
    """Kaiju: Zähne rund um die Visieröffnung auf Stirnrahmen und Kinnschutz (Teile 9, 10).

    Gerechnet in der Vorderansicht (x, y) der echten 3D-Positionen: Für jede Richtung um die Öffnung gilt der innerste
    Rahmenpunkt als Lippe; von dort wachsen die Zähne in die Öffnung. So sitzen sie über alle UV-Inseln hinweg richtig.
    """
    frame = ((part == 9) | (part == 10)) & (P[..., 2] > 0.2)
    sel = np.argwhere(frame)
    pts = P[frame]
    cx, cy, ax, ay = 0.0, 0.66, 0.45, 0.36
    rho = np.sqrt((pts[:, 0] - cx) ** 2 / ax ** 2 + (pts[:, 1] - cy) ** 2 / ay ** 2)
    ang = np.arctan2((pts[:, 1] - cy) / ay, (pts[:, 0] - cx) / ax)
    bins = 96
    b = np.clip(((ang + np.pi) / (2 * np.pi) * bins).astype(int), 0, bins - 1)
    lip = np.full(bins, np.nan)
    for i in range(bins):
        r = rho[b == i]
        if len(r) > 20:
            lip[i] = np.percentile(r, 2)
    good = ~np.isnan(lip)
    lip = np.interp(np.arange(bins), np.arange(bins)[good], lip[good], period=bins)
    lip = np.convolve(np.r_[lip[-2:], lip, lip[:2]], np.ones(5) / 5, 'valid')
    depth = rho - lip[b]
    n = 20; f = np.mod((ang + np.pi) / (2 * np.pi) * n, 1.0)
    band = 0.3
    ys, xs = sel[:, 0], sel[:, 1]
    gum = depth < band
    out[ys[gum], xs[gum]] = out[ys[gum], xs[gum]] * 0.35 + np.array([40, 12, 10], np.float32) * 0.65  # dunkler Gaumen
    # Breite wächst nach außen: Spitze an der Lippe, die Zähne zeigen in die Öffnung
    on = gum & (np.abs(2 * f - 1) <= np.clip(depth, 0, None) / band * 0.95)
    shade = np.clip(0.75 + 0.3 * (1 - np.abs(2 * f - 1)) + 0.1 * depth / band, 0.6, 1.05)
    ivory = np.array([236, 226, 192], np.float32)
    out[ys[on], xs[on]] = ivory[None, :] * shade[on][:, None]


def bake(name, part, P, N, diffuse):
    gen = np.asarray(Image.open(SRC / (name + '.png')).convert('RGB'))
    covered = part >= 0
    # Original-Kanten und Schattierung als Faktor (bleibt exakt auf dem Modell)
    # Feines Rauschen der Originaltextur weglassen, Fugen und Kanten behalten (kleinere Laufzeitbilder)
    L = cv2.GaussianBlur(diffuse.astype(np.float32).mean(2), (0, 0), 1.3) + 1
    detail = np.clip(L / (cv2.GaussianBlur(L, (0, 0), 6) + 1e-3), 0.45, 1.4)
    out = diffuse.astype(np.float32).copy()
    pat_name, scale, amount = STYLE[name]
    pat = triplanar(load_pattern(pat_name), P, N, scale)
    pl = pat.mean(-1); lo, hi = np.percentile(pl[covered], [4, 96]); t = np.clip((pl - lo) / max(hi - lo, 1e-3), 0, 1)
    fallback = palette(gen, covered & (part > 0))
    # Inseln im KI-Bild sind um einige Pixel verrutscht: Farben nur aus dem Inneren der Teile nehmen
    for k in range(1, 21):
        sel = part == k
        if not sel.any() or k in GLOW:
            continue
        src = SAME_AS.get(name, {}).get(k, k)
        from_sel = part == src
        inner = cv2.erode(from_sel.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
        pal = palette(gen, inner if inner.sum() > 200 else from_sel) or fallback
        dark, light, share = pal
        sat = SATURATE.get(name, 1.0)
        dark = dark.mean() + (dark - dark.mean()) * sat; light = light.mean() + (light - light.mean()) * sat
        if k in PLAIN and src == k:
            base = (dark * (1 - share) + light * share)[None, :] * np.ones((sel.sum(), 1), np.float32)
        else:
            tt = t[sel][:, None] * amount + (1 - amount) * share
            grad = dark[None, :] * (1 - tt) + light[None, :] * tt
            # Farbige Muster (Galaxie, Holo, Lava …) behalten etwas Eigenfarbe
            own = pat[sel] * 255 * (dark + light)[None, :].mean() / max(pat[sel].mean() * 255, 1)
            base = grad * 0.75 + own * 0.25
        out[sel] = base * detail[sel][:, None]
    if name == 'kaiju':
        teeth(part, P, out)
    out[part == 0] = diffuse[part == 0]  # Gesicht unverändert
    for k in GLOW:
        out[part == k] = diffuse[part == k]
    out = np.clip(out, 0, 255).astype(np.uint8)
    # Rand auffüllen: Farben 12 px über die Inselgrenzen schieben, kein Schwarz beim Filtern

    pad = out.copy()
    filled = covered.copy(); cur = pad.astype(np.float32)
    for _ in range(12):
        acc = np.zeros_like(cur); cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            m = np.roll(filled, (dy, dx), (0, 1)); acc += np.roll(cur, (dy, dx), (0, 1)) * m[..., None]; cnt += m
        grow = (~filled) & (cnt > 0)
        cur[grow] = acc[grow] / cnt[grow][:, None]; filled |= grow
    # Ungenutzte Fläche einfarbig: kostet im JPEG fast nichts (Update-Grenze 20 MB älterer Companions)
    cur[~filled] = cur[covered].mean(0)
    return np.clip(cur + 0.5, 0, 255).astype(np.uint8)


def main():
    pos, nrm, uv, idx, diffuse, emissive, box = load_model()
    part, P, N = rasterize(pos, nrm, uv, idx, diffuse, emissive, box)
    OUT.mkdir(exist_ok=True)
    for name in (sys.argv[1:] or IDS):
        Image.fromarray(bake(name, part, P, N, diffuse)).save(OUT / (name + '.png'), optimize=True)
        print('gebacken:', name)


if __name__ == '__main__':
    main()
