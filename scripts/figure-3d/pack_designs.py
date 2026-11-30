"""Pack fixed, locally generated UV atlases without rebuilding or changing the mesh.

Run from any directory: python scripts/figure-3d/pack_designs.py
Art sources are the 1024x1024 PNGs in designs/. Generation prompts are kept alongside them.
Since 0.58.1 the runtime atlases come from designs-fit/ (fit_designs.py bakes them onto the real UV
layout). The generated PNGs stay the colour source and provenance; they are not packed 1:1 any more.
Since 0.63 the reviewed six-view copies replace those runtime slots; legacy-refresh.json
selects refresh_legacy_designs.py while the historical baking below stays preserved.
"""
from pathlib import Path
from PIL import Image
import hashlib
import json
import zipfile
import io

ROOT = Path(__file__).resolve().parents[2]
ART = Path(__file__).resolve().parent / 'designs'
FIT = Path(__file__).resolve().parent / 'designs-fit'
PACK = ROOT / 'tools/cs2-companion/windows/desktop-bot-model.zip'
IDS = ['cyber', 'kaiju', 'shadow', 'anime', 'sakura', 'tone', 'lava', 'dragon',
       'ice', 'galaxy', 'holo', 'tiger', 'carbon', 'camo', 'hex']


def main():
    # Current runtime classics use the reviewed six-view art. Keep the historical
    # baking code below reproducible without silently restoring it over the refresh.
    from refresh_legacy_designs import RECORD, main as refresh
    if RECORD.exists():
        refresh()
        return
    manifest = json.loads((ART / 'prompts.json').read_text(encoding='utf-8'))
    records = {item['id']: item for item in manifest['assets']}
    if set(records) != set(IDS):
        raise ValueError('Unvollständiger Design-Katalog')
    for name in IDS:
        file = ART / (name + '.png')
        with Image.open(file) as im:
            if im.size != (1024, 1024) or im.mode != 'RGB':
                raise ValueError('Ungültiger UV-Atlas: ' + name)
        if hashlib.sha256(file.read_bytes()).hexdigest() != records[name]['sha256']:
            raise ValueError('Geändertes Bild ohne aktualisierten Herkunftsnachweis: ' + name)
        fit = FIT / (name + '.png')
        if not fit.exists():
            raise ValueError('Atlas nicht auf die UV-Abwicklung gebacken (fit_designs.py fehlt): ' + name)
        with Image.open(fit) as im:
            if im.size != (1024, 1024) or im.mode != 'RGB':
                raise ValueError('Ungültiger gebackener Atlas: ' + name)
    with zipfile.ZipFile(PACK) as z:
        entries = [(item, z.read(item)) for item in z.infolist()
                   if item.filename not in {'design-' + name + ext for name in IDS for ext in ['.png', '.jpg']}]
        mesh = z.read('mesh.bin')
    temp = PACK.with_suffix('.designs.tmp')
    try:
        with zipfile.ZipFile(temp, 'w') as z:
            for info, data in entries:
                z.writestr(info, data)
            for name in IDS:
                info = zipfile.ZipInfo('design-' + name + '.jpg', (2026, 11, 28, 0, 0, 0))
                info.compress_type = zipfile.ZIP_STORED
                # Original PNG sources stay intact. High-quality 4:4:4 runtime copy keeps
                # the complete updater below the 20 MB limit of older Companions.
                data = io.BytesIO()
                with Image.open(FIT / (name + '.png')) as im:
                    im.save(data, format='JPEG', quality=90, subsampling=0, optimize=True)
                z.writestr(info, data.getvalue())
        with zipfile.ZipFile(temp) as z:
            if z.read('mesh.bin') != mesh:
                raise ValueError('Das Modellgitter wurde verändert')
            if z.testzip() is not None:
                raise ValueError('Defektes Modellpaket')
        temp.replace(PACK)
    finally:
        temp.unlink(missing_ok=True)
    print('15 UV-Atlanten gepackt; Modellgitter unverändert.')


if __name__ == '__main__':
    main()
