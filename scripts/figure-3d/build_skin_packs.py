"""Bake the internally generated six-view sheets onto the real model and build pinned download assets.

python scripts/figure-3d/build_skin_packs.py [--cache-model]
Original Imagegen output stays untouched in skin-packs-v2/sources/. Only derived atlases are resized.
No generator UV island approximation, no changes to mesh, parts, visor or light apertures.
"""
from pathlib import Path
import hashlib
import json
import pickle
import sys
import cv2
import numpy as np
from PIL import Image
import paint_sheet as sheet
from restore_skin_sources import restore_sources

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ART = HERE / 'skin-packs-v2'
SOURCES = ART / 'sources'
OUT = ROOT / 'assets/figure-skins-v2'
PUBLIC = ROOT / 'tools/cs2-companion/public/figure-skins'
WORK = ROOT / 'output/skin-packs-v2'
CATALOG = json.loads((HERE / 'skin-pack-catalog.json').read_text(encoding='utf-8'))['skins']


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def padding(atlas, covered):
    cur = atlas.astype(np.float32)
    filled = covered.copy()
    for _ in range(12):
        acc = np.zeros_like(cur)
        cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            mask = np.roll(filled, (dy, dx), (0, 1))
            acc += np.roll(cur, (dy, dx), (0, 1)) * mask[..., None]
            cnt += mask
        grow = ~filled & (cnt > 0)
        cur[grow] = acc[grow] / cnt[grow][:, None]
        filled |= grow
    cur[~filled] = cur[covered].mean(0)
    return np.clip(cur + 0.5, 0, 255).astype(np.uint8)


def surface_mask(image, model):
    image = np.asarray(Image.fromarray(image).resize(sheet.SHEET), np.int16)
    # Only near-background pixels connected to the outer sheet border count as blank background.
    # Interior black graphics and visor pixels are not treated as background.
    blank = (np.max(np.abs(image - np.array([10, 8, 17])), axis=2) < 16).astype(np.uint8)
    _, labels, _, _ = cv2.connectedComponentsWithStats(blank, connectivity=8)
    edge_ids = np.unique(np.concatenate((labels[0], labels[-1], labels[:, 0], labels[:, -1])))
    edge_ids = edge_ids[edge_ids > 0]
    external = np.isin(labels, edge_ids)
    interior = np.zeros(blank.shape, bool)
    for i, (uv, _) in enumerate(model['rendered']):
        ox, oy = sheet.origin(i)
        distance = cv2.distanceTransform((uv[..., 0] >= 0).astype(np.uint8), cv2.DIST_L2, 3)
        interior[oy:oy + sheet.VH, ox:ox + sheet.VW] = distance > 12
    # A black Manga graphic may touch the outer contour. Do not mistake that interior artwork
    # for sheet background; this guard is intentionally limited to the silhouette fringe.
    return ~external | interior


def mouth_mask(image, model, mask):
    """Kaiju's ivory artwork belongs to the front jaw, never an ear or rear panel.

    Generated sheets can place a tooth a few pixels outside the real jaw outline.
    Reject that donor pixel instead of projecting it onto a neighbouring island.
    No replacement teeth are drawn; the original painted teeth remain the source.
    """
    rgb = np.asarray(Image.fromarray(image).resize(sheet.SHEET), np.int16)
    ivory = (rgb[..., 0] > 140) & (rgb[..., 1] > 110) & (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 1] > rgb[..., 2] * 1.1)
    jaw = np.zeros(mask.shape, bool)
    visor_donor = np.zeros(mask.shape, bool)
    for i, (uv, _) in enumerate(model['rendered']):
        ox, oy = sheet.origin(i)
        parts = sheet.sample_atlas(model['part'], uv)
        position = sheet.sample_atlas(model['P'], uv)
        jaw[oy:oy + sheet.VH, ox:ox + sheet.VW] = (uv[..., 0] >= 0) & np.isin(parts, [9, 10]) & (position[..., 2] > 0.25)
        # A generated side visor may extend beyond the template's face outline.
        # Its connected dark interior is not shell paint. Without this exclusion
        # it was imported as black holes behind the ear, even with correct UVs.
        view = rgb[oy:oy + sheet.VH, ox:ox + sheet.VW]
        dark = (view.max(axis=2) < 48).astype(np.uint8)
        _, labels = cv2.connectedComponents(dark, connectivity=8)
        seeds = (uv[..., 0] >= 0) & (parts == 0) & (dark > 0)
        ids = np.unique(labels[seeds]); ids = ids[ids > 0]
        visor_donor[oy:oy + sheet.VH, ox:ox + sheet.VW] = np.isin(labels, ids)
    return mask & (~ivory | jaw) & ~visor_donor


def main():
    restore_sources()
    # source "atlas": fertiger UV-Atlas (vom Nutzer geliefert); die veröffentlichten Bytes selbst sind die Quelle.
    missing = [spec['id'] for spec in CATALOG if spec.get('source') != 'atlas' and not (SOURCES / (spec['id'] + '.png')).exists()]
    if missing:
        raise ValueError('Bildquellen fehlen; bestehenden Katalog erhalten: ' + ', '.join(missing))
    for dest in (OUT, PUBLIC, WORK):
        dest.mkdir(parents=True, exist_ok=True)
    # Cache is local-only and invalidated by every relevant rule/model/script change.
    stamp = hashlib.sha256(b''.join(p.read_bytes() for p in (
        HERE / 'paint_sheet.py', HERE / 'fit_designs.py', HERE / 'uv_template.py',
        ROOT / 'tools/cs2-companion/windows/desktop-bot-model.zip'))).hexdigest()
    cache = WORK / ('model-' + stamp[:16] + '.pickle')
    if cache.exists():
        with cache.open('rb') as stream:
            model = pickle.load(stream)
    else:
        model = sheet.model()
        if '--cache-model' in sys.argv:
            with cache.open('wb') as stream:
                pickle.dump(model, stream, protocol=pickle.HIGHEST_PROTOCOL)
    # Published IDs are immutable: old companions pin their hashes and fetch the
    # same URL. Re-baking requires a new ID, even when reusing the original PNG.
    previous = {x['id']: x for x in json.loads((PUBLIC / 'catalog.json').read_text(encoding='utf-8'))}
    provenance = {item['id']: item for item in json.loads((ART / 'prompts.json').read_text(encoding='utf-8'))['assets']}
    result = []
    for spec in CATALOG:
        name = spec['id']
        if name in previous:
            package = OUT / (name + '.jpg')
            if sha(package) != previous[name]['sha256'] or package.stat().st_size != previous[name]['size']:
                raise ValueError('Veröffentlichtes Paket verändert: ' + name)
            result.append({k: v for k, v in spec.items() if k not in ('theme', 'source')} | {
                'size': package.stat().st_size, 'sha256': sha(package)})
            continue
        if spec.get('source') == 'atlas':
            raise ValueError('Atlas-Skin ohne veröffentlichtes Paket: ' + name)
        source = SOURCES / (name + '.png')
        source_pixels = np.asarray(Image.open(source).convert('RGB'))
        mask = surface_mask(source_pixels, model)
        if name.startswith('kaiju-'):
            mask = mouth_mask(source_pixels, model, mask)
        atlas, coverage = sheet.to_atlas(model, source_pixels, surface_mask=mask)
        # Kaiju's new painted teeth are projected onto the actual forehead/chin surfaces with the sheet.
        # Do not replace their organic detail with a second procedural tooth layer. Legacy 0.58.1 stays intact.
        atlas = padding(atlas, model['part'] >= 0)
        Image.fromarray(atlas).save(WORK / (name + '-atlas.png'), optimize=True)
        package = OUT / (name + '.jpg')
        Image.fromarray(atlas).save(package, quality=90, subsampling=0, optimize=True)
        # Initial previews are replaced with native renderer images by finalize_skin_packs.py.
        # Shipping is permitted only after renderer QA; this working thumbnail is explicitly marked.
        front = Image.open(source).convert('RGB')
        front = front.crop((0, 0, front.width // 3, front.height // 2))
        front.thumbnail((280, 180))
        front.save(PUBLIC / (name + '.jpg'), quality=85)
        result.append({k: v for k, v in spec.items() if k != 'theme'} | {
            'size': package.stat().st_size, 'sha256': sha(package)})
        record = SOURCES / (name + '.json')
        prompt_record = json.loads(record.read_text(encoding='utf-8-sig')) if record.exists() else {}
        provenance[name] = {'id': name, 'source': 'sources/' + name + '.png', 'sha256': sha(source),
                           'tool': 'internal-imagegen', 'theme': spec['theme'], 'coverage': coverage,
                           'prompt': prompt_record.get('prompt', ''), 'reference': 'reference.png', 'modelHash': stamp,
                           'referenceSha256': sha(ART / 'reference.png'),
                           'atlasSha256': sha(package), 'method': 'paint_sheet.to_atlas; depth-buffer + same-part visibility + dominant view; same-part fill; 12px padding',
                           'nativeReview': 'pending'}
        print('gebacken:', name, 'Abdeckung %.1f %%' % (coverage * 100), flush=True)
    publish(result, provenance)


def publish(result, provenance):
    # Provenance is durable before a catalog makes new IDs visible. Retry by ID,
    # including after a partially published catalog, without duplicate records.
    provenance_temp = ART / 'prompts.json.tmp'
    provenance_temp.write_text(json.dumps({'version': 2, 'assets': list(provenance.values())}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    provenance_temp.replace(ART / 'prompts.json')
    for folder in (PUBLIC, OUT):
        catalog_temp = folder / 'catalog.json.tmp'
        catalog_temp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        catalog_temp.replace(folder / 'catalog.json')



if __name__ == '__main__':
    main()
