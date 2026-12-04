"""Append new immutable sources; deduplicate identical PNGs used by bake revisions."""
from pathlib import Path
import hashlib
import json

ART = Path(__file__).resolve().parent / 'skin-packs-v2'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def main():
    folder = ART / 'source-archive'
    manifest_path = folder / 'manifest.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    existing = {x['path']: x for x in manifest['images']}
    by_hash = {x['sha256']: x for x in manifest['images']}
    catalog = json.loads((ART.parent / 'skin-pack-catalog.json').read_text(encoding='utf-8'))['skins']
    for spec in catalog:
        if spec.get('source') == 'atlas':
            continue  # fertiger UV-Atlas: Paketbytes in assets/figure-skins-v2 sind die unveränderte Quelle
        name = 'sources/' + spec['id'] + '.png'
        data = (ART / name).read_bytes()
        digest = sha(data)
        if name in existing:
            if digest != existing[name]['sha256'] or len(data) != existing[name]['size']:
                raise ValueError('Originalquelle verändert: ' + name)
            continue
        parts = []
        if digest in by_hash:
            parts = by_hash[digest]['parts']
        else:
            for index, start in enumerate(range(0, len(data), 256 * 1024)):
                block = data[start:start + 256 * 1024]
                filename = f'{spec["id"]}.{index:03d}.part'
                target = folder / filename
                if target.exists() and target.read_bytes() != block:
                    raise ValueError('Archivteil existiert mit anderem Inhalt: ' + filename)
                target.write_bytes(block)
                parts.append(dict(file=filename, sha256=sha(block)))
        item = dict(path=name, size=len(data), sha256=digest, parts=parts)
        manifest['images'].append(item)
        by_hash[digest] = item
    temp = manifest_path.with_suffix('.tmp')
    temp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    temp.replace(manifest_path)
    print(len(manifest['images']), 'unveränderte Bildquellen archiviert.')


if __name__ == '__main__':
    main()
