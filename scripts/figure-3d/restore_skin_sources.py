"""Restore unchanged Imagegen PNGs from small, hash-checked repository objects.

python scripts/figure-3d/restore_skin_sources.py
Existing originals are verified, never overwritten. No network access or image conversion.
"""
from pathlib import Path
import hashlib
import json
import re
import uuid

ART = Path(__file__).resolve().parent / 'skin-packs-v2'


def restore_sources():
    archive = ART / 'source-archive'
    manifest = json.loads((archive / 'manifest.json').read_text(encoding='utf-8'))
    if manifest['version'] != 1:
        raise ValueError('Unbekanntes Quellenarchiv.')
    count = 0
    for item in manifest['images']:
        name = item['path']
        if not re.fullmatch(r'(reference|sources/[a-z]+-v[2-9][0-9]*)\.png', name):
            raise ValueError('Ungültiger Quellenname.')
        target = ART / name
        if target.exists():
            data = target.read_bytes()
        else:
            pieces = []
            for part in item['parts']:
                if not re.fullmatch(r'[a-z0-9-]+\.\d{3}\.part', part['file']):
                    raise ValueError('Ungültiger Archivteil.')
                block = (archive / part['file']).read_bytes()
                if hashlib.sha256(block).hexdigest() != part['sha256']:
                    raise ValueError('Archivteil beschädigt: ' + part['file'])
                pieces.append(block)
            data = b''.join(pieces)
        if len(data) != item['size'] or hashlib.sha256(data).hexdigest() != item['sha256']:
            raise ValueError('Originalquelle stimmt nicht mit dem Archiv überein: ' + name)
        if not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            temp = target.with_name(target.name + '.' + uuid.uuid4().hex + '.tmp')
            try:
                temp.write_bytes(data)
                temp.replace(target)
            finally:
                temp.unlink(missing_ok=True)
        count += 1
    return count


if __name__ == '__main__':
    print('%d unveränderte PNG-Quellen geprüft/wiederhergestellt.' % restore_sources())
