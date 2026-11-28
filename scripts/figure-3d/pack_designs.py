"""Pack fixed, locally generated UV atlases without rebuilding or changing the mesh.

Run from any directory: python scripts/figure-3d/pack_designs.py
Art sources are the 1024x1024 PNGs in designs/. Generation prompts are kept alongside them.
"""
from pathlib import Path
from PIL import Image
import hashlib
import json
import zipfile

ROOT = Path(__file__).resolve().parents[2]
ART = Path(__file__).resolve().parent / 'designs'
PACK = ROOT / 'tools/cs2-companion/windows/desktop-bot-model.zip'
IDS = ['cyber', 'kaiju', 'shadow', 'anime', 'sakura', 'tone', 'lava', 'dragon',
       'ice', 'galaxy', 'holo', 'tiger', 'carbon', 'camo', 'hex']


def main():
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
    with zipfile.ZipFile(PACK) as z:
        entries = [(item, z.read(item)) for item in z.infolist()
                   if item.filename not in {'design-' + name + '.png' for name in IDS}]
        mesh = z.read('mesh.bin')
    temp = PACK.with_suffix('.designs.tmp')
    try:
        with zipfile.ZipFile(temp, 'w') as z:
            for info, data in entries:
                z.writestr(info, data)
            for name in IDS:
                info = zipfile.ZipInfo('design-' + name + '.png', (2026, 11, 28, 0, 0, 0))
                info.compress_type = zipfile.ZIP_STORED
                z.writestr(info, (ART / (name + '.png')).read_bytes())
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
