"""Read callout anchors from an installed CS2 copy using Source2Viewer-CLI.

Developer tool only. No game files or radar art are shipped. Entity origin alone
is not a brush centre: transform the collision-hull centroids into world space.
Run: python scripts/extract-map-callouts.py --cli <Source2Viewer-CLI.exe>
     --game <game/csgo> --work <temporary-directory> --output <audit.json>
"""
import argparse
import concurrent.futures
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess

MAPS = ['de_nuke', 'de_overpass', 'de_train', 'de_vertigo', 'de_anubis', 'de_cache']


def transform(point, origin, angles, scales):
    pitch, yaw, roll = map(math.radians, angles)
    cp, sp, cy, sy, cr, sr = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw), math.cos(roll), math.sin(roll)
    x, y, z = [v*s for v, s in zip(point, scales)]
    return [origin[0]+cy*cp*x+(cy*sp*sr-sy*cr)*y+(cy*sp*cr+sy*sr)*z,
            origin[1]+sy*cp*x+(sy*sp*sr+cy*cr)*y+(sy*sp*cr-cy*sr)*z,
            origin[2]-sp*x+cp*sr*y+cp*cr*z]


def entities(text):
    result = []
    for block in re.split(r'^====\d+====\s*$', text, flags=re.M):
        item = {}
        for line in block.splitlines():
            pair = line.split(None, 1)
            if len(pair) != 2:
                continue
            key, raw = pair
            try:
                item[key] = json.loads(raw)
            except json.JSONDecodeError:
                if raw.startswith('resource_name:'):
                    item[key] = json.loads(raw[len('resource_name:'):])
        if item:
            result.append(item)
    return result


def hulls(text):
    # PHYS contains m_vCentroid, m_Bounds and volume for each convex hull.
    result = []
    vector = r'\[\s*([^\]]+)\]'
    pattern = r'm_vCentroid\s*=\s*'+vector+r'.*?m_vMinBounds\s*=\s*'+vector+r'.*?m_vMaxBounds\s*=\s*'+vector+r'.*?m_flVolume\s*=\s*([\d.eE+-]+)'
    for match in re.finditer(pattern, text, re.S):
        center, low, high = [[float(v) for v in group.split(',')] for group in match.groups()[:3]]
        result.append({'localCenter': center, 'localMin': low, 'localMax': high, 'volume': float(match[4])})
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cli', type=Path, required=True)
    parser.add_argument('--game', type=Path, required=True)
    parser.add_argument('--work', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    args.work.mkdir(parents=True, exist_ok=True)

    def run(*extra):
        return subprocess.check_output([str(args.cli), *map(str, extra)], stderr=subprocess.STDOUT).decode('utf-8-sig', errors='replace')

    audit = {'method': 'World-space PHYS convex-hull centroids, entity scale and Source pitch/yaw/roll; never entity origins alone.', 'maps': {}}
    for name in MAPS:
        folder = args.work / name
        vpk = args.game / 'maps' / (name+'.vpk')
        run('-i', vpk, '-f', f'maps/{name}/entities/', '-e', 'vents_c,vmdl_c', '-o', folder)
        source = folder / 'maps' / name / 'entities' / 'default_ents.vents_c'
        textfile = args.work / (name+'-entities.txt')
        run('-i', source, '-d', '-o', textfile)
        items = [e for e in entities(textfile.read_text(encoding='utf-8-sig'))
                 if e.get('classname') in ['env_cs_place', 'func_bomb_target', 'info_player_terrorist', 'info_player_counterterrorist']]

        def locate(item):
            record = {'class': item['classname'], 'origin': item['origin'], 'angles': item.get('angles', [0,0,0]),
                      'scales': item.get('scales', [1,1,1]), 'entity': item.get('hammeruniqueid')}
            if item['classname'].startswith('info_player_'):
                record['center'] = item['origin']
                return record
            record['name'] = item.get('place_name', 'A' if str(item.get('bomb_site_designation')) == '0' else 'B')
            model = item.get('model')
            if not model:
                raise ValueError('Missing brush model: '+str(record))
            modelpath = folder / (model+'_c')
            dump = modelpath.with_suffix('.phys.txt')
            if not dump.exists():
                dump.write_text(run('-i', modelpath, '-b', 'PHYS'), encoding='utf-8')
            shapes = hulls(dump.read_text(encoding='utf-8'))
            if not shapes:
                raise ValueError('No collision hull for '+model)
            for shape in shapes:
                shape['center'] = transform(shape['localCenter'], record['origin'], record['angles'], record['scales'])
            record.update(model=model, modelSha256=hashlib.sha256(modelpath.read_bytes()).hexdigest(), hulls=shapes)
            return record

        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            located = list(pool.map(locate, items))
        audit['maps'][name] = {'entitiesSha256': hashlib.sha256(source.read_bytes()).hexdigest(), 'items': located}
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(audit, indent=2)+'\n', encoding='utf-8')
        print(name+': '+str(len(located))+' checked entities', flush=True)


if __name__ == '__main__':
    main()
