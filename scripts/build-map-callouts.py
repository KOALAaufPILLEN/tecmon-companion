"""Apply a local extract-map-callouts.py audit to the six PR #156 maps.

No arbitrary midpoint between separate brushes: choose a real convex-hull
centroid nearest their volume-weighted centre, on the intended radar floor.
Run with --audit <audit.json> --before <MAP_SPOTS JSON> [--output-root <repo>].
"""
import argparse
import collections
import json
from pathlib import Path
import re

FLOORS = {'de_nuke': -495, 'de_vertigo': 11700}
EXTRA = {'Cubby': 'Cubby', 'AStairs': 'A Stairs', 'CTLane': 'CT Lane', 'Connector': 'Connector'}


def key(text):
    return re.sub(r'[^a-z0-9]', '', text.lower())


def anchor(shapes):
    if not shapes:
        raise ValueError('No real hull for anchor')
    weight = sum(s['volume'] for s in shapes)
    if weight <= 0:
        raise ValueError('Invalid collision volume')
    average = [sum(s['center'][i]*s['volume'] for s in shapes)/weight for i in range(3)]
    # A centroid remains inside its convex brush. A mean of separate areas can
    # land in a wall, outside the level, or on another floor.
    return min(shapes, key=lambda s: sum((s['center'][i]-average[i])**2 for i in range(2)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--audit', type=Path, required=True)
    parser.add_argument('--before', type=Path, required=True)
    parser.add_argument('--output-root', type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    audit = json.loads(args.audit.read_text(encoding='utf-8'))
    before = json.loads(args.before.read_text(encoding='utf-8'))
    file = args.output_root/'tools/cs2-companion/map-spots.mjs'
    code = file.read_text(encoding='utf-8')
    target = args.output_root/'docs/map-callouts-review.json'
    previous_report = json.loads(target.read_text(encoding='utf-8')) if target.exists() else {'maps': {}}
    report = {'date': '2026-11-30', 'method': audit['method'],
              'anchor': 'Centroid of an actual convex hull nearest the volume-weighted centre on the displayed floor.',
              'scope': 'Valve place names, not an assertion that every name is the competitive community synonym.', 'maps': {}}
    for name, source in audit['maps'].items():
        metadata = before[name]
        groups = collections.defaultdict(list)
        for item in source['items']:
            if item['class'] == 'env_cs_place' and item['name'] not in ['BombsiteA','BombsiteB','TSpawn','CTSpawn']:
                groups[key(item['name'])].append(item)
            elif item['class'] == 'func_bomb_target':
                groups[item['name'].lower()].append(item)
        spots = metadata['spots'][:]
        if name == 'de_cache':
            present = {spot['label'] for spot in spots}
            spots += [{'label': label, 'kind': 'spot'} for raw, label in EXTRA.items() if label not in present]
        changes = []
        lines = []
        for spot in spots:
            label, kind = spot['label'], spot['kind']
            if kind == 'spawn':
                cls = 'info_player_terrorist' if label == 'T' else 'info_player_counterterrorist'
                points = [item['center'] for item in source['items'] if item['class'] == cls]
                world = [sum(p[i] for p in points)/len(points) for i in range(3)]
                lower = name in FLOORS and world[2] <= FLOORS[name]
                selected = None
            else:
                items = groups[key(label)]
                shapes = [dict(shape, entity=item['entity'], model=item['model'], modelSha256=item['modelSha256'], origin=item['origin']) for item in items for shape in item['hulls']]
                lower = spot.get('lower', False)
                if name in FLOORS:
                    floor_shapes = [s for s in shapes if (s['center'][2] <= FLOORS[name]) == lower]
                    if floor_shapes:
                        shapes = floor_shapes
                selected = anchor(shapes)
                world = selected['center']
            radar = metadata['radar']
            x = round((world[0]-radar['minX'])/radar['unitsPerPx'])
            y = round((radar['maxY']-world[1])/radar['unitsPerPx'])
            if not (0 <= x <= 1024 and 0 <= y <= 1024):
                raise ValueError('Anchor outside radar: '+name+' '+label)
            suffix = ', "'+kind+'"' if kind != 'spot' or lower else ''
            if lower:
                suffix += ', true'
            lines.append(f'      p({json.dumps(label)}, {x}, {y}{suffix}),')
            record = {'label': label, 'kind': kind, 'world': [round(v,5) for v in world], 'radar': [x,y], 'lower': lower}
            if 'x' in spot:
                record['previousRadar'] = [round(spot['x']*1024), round(spot['y']*1024)]
            historical = next((p for p in previous_report['maps'].get(name, {}).get('spots', []) if p['label'] == label), None)
            if historical:
                record.pop('previousRadar', None)
                if 'previousRadar' in historical:
                    record['previousRadar'] = historical['previousRadar']
            if selected:
                record.update({k:selected[k] for k in ['entity','model','modelSha256','origin','localCenter']})
            changes.append(record)
        pattern = r'(  '+re.escape(name)+r': \{.*?    spots: \[).*?(\n    \],)'
        code, count = re.subn(pattern, lambda m:m[1]+'\n'+'\n'.join(lines)+m[2], code, count=1, flags=re.S)
        if count != 1:
            raise ValueError('Map section missing: '+name)
        report['maps'][name] = {'entitiesSha256': source['entitiesSha256'], 'radar': metadata['radar'], 'spots': changes}
    file.write_text(code, encoding='utf-8')
    target.write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
    print('Six maps rebuilt from transformed collision geometry; four Cache locations restored.')


if __name__ == '__main__':
    main()
