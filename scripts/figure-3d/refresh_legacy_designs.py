"""Refresh the fifteen existing runtime slots from reviewed six-view atlases.

Original artwork and the historical 0.58.1 bake remain unchanged. Mesh, patterns,
base textures and IDs stay byte-for-byte identical. Also used by pack_designs.py.
"""
from pathlib import Path
import hashlib
import json
import zipfile

ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / 'tools/cs2-companion/windows/desktop-bot-model.zip'
ASSETS = ROOT / 'assets/figure-skins-v2'
RECORD = Path(__file__).with_name('legacy-refresh.json')
IDS = ['cyber', 'kaiju', 'shadow', 'anime', 'sakura', 'tone', 'lava',
       'dragon', 'ice', 'galaxy', 'holo', 'tiger', 'carbon', 'camo', 'hex']


def sha(data):
    return hashlib.sha256(data).hexdigest()


def main():
    catalog = json.loads((ASSETS / 'catalog.json').read_text(encoding='utf-8'))
    packages = {item['id']: item for item in catalog}
    replacements = {}
    with zipfile.ZipFile(MODEL) as archive:
        entries = [(info, archive.read(info)) for info in archive.infolist()]
    previous = json.loads(RECORD.read_text(encoding='utf-8')) if RECORD.exists() else None
    records = []
    for name in IDS:
        # A revision keeps its published predecessor available for older clients.
        # Exactly one catalog entry declares each classic's current profile.
        original = next(x for x in packages.values() if x['id'] == name + '-v2')
        legacy = original.get('legacy', 'Kaiju' if name == 'kaiju' else None)
        candidates = [x for x in packages.values() if legacy and x.get('legacy') == legacy]
        if len(candidates) != 1:
            raise ValueError('Klassiker braucht genau ein aktuelles Paket: ' + name)
        item = candidates[0]
        data = (ASSETS / (item['id'] + '.jpg')).read_bytes()
        if len(data) != item['size'] or sha(data) != item['sha256']:
            raise ValueError('Ungeprüfter Paketinhalt: ' + name)
        entry = 'design-' + name + '.jpg'
        old = next(data for info, data in entries if info.filename == entry)
        origin = next((r['previousSha256'] for r in previous['items'] if r['id'] == name), sha(old)) if previous else sha(old)
        replacements[entry] = data
        records.append({'id': name, 'package': item['id'], 'previousSha256': origin, 'sha256': sha(data)})
    temp = MODEL.with_suffix('.refresh.tmp')
    try:
        with zipfile.ZipFile(temp, 'w') as archive:
            for info, data in entries:
                archive.writestr(info, replacements.get(info.filename, data))
        with zipfile.ZipFile(temp) as archive:
            if archive.testzip() is not None:
                raise ValueError('Defektes Modellpaket')
            for info, data in entries:
                if info.filename not in replacements and archive.read(info.filename) != data:
                    raise ValueError('Unbeabsichtigte Änderung: ' + info.filename)
        temp.replace(MODEL)
    finally:
        temp.unlink(missing_ok=True)
    RECORD.write_text(json.dumps({'date': '2026-12-01',
        'reason': 'Nutzerwunsch: alte schwache Skins einschließlich Kaiju überarbeiten; vorhandene geprüfte Sechs-Seiten-Kunst ersetzt nur die Laufzeitkopien.',
        'originals': 'designs/ und designs-fit/ unverändert; keine Geometrie- oder ID-Änderung.',
        'items': records}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    metadata = ROOT / 'tools/cs2-companion/figure-model.json'
    spec = json.loads(metadata.read_text(encoding='utf-8'))
    spec.update(sha256=sha(MODEL.read_bytes()), size=MODEL.stat().st_size)
    metadata.write_text(json.dumps(spec, indent=2) + '\n', encoding='utf-8')
    print('15 Klassiker erneuert; übrige Modelldaten unverändert; Modell-Hash aktualisiert.')


if __name__ == '__main__':
    main()
