"""Build gallery thumbnails and review sheets ONLY from the native renderer; package both collections.

Run after --figure-pack-preview <output/skin-packs-v2/renders> <assets/figure-skins-v2>.
This does not mark visual approval automatically. Record the actual per-skin review in review.json.
"""
from pathlib import Path
import hashlib
import json
import zipfile
import argparse
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / 'output/skin-packs-v2'
RENDERS = WORK / 'renders'
PUBLIC = ROOT / 'tools/cs2-companion/public/figure-skins'
ASSETS = ROOT / 'assets/figure-skins-v2'
ART = ROOT / 'scripts/figure-3d/skin-packs-v2'


def main():
    global WORK, RENDERS
    parser = argparse.ArgumentParser()
    parser.add_argument('--work', type=Path, default=WORK)
    args = parser.parse_args()
    WORK = args.work.resolve()
    RENDERS = WORK / 'renders'
    catalog = json.loads((PUBLIC / 'catalog.json').read_text(encoding='utf-8'))
    native = json.loads((RENDERS / 'result.json').read_text(encoding='utf-8'))
    if native.get('rendered') != len(catalog) or not native.get('roundtrip') or not native.get('galleryControls'):
        raise ValueError('Vollständige native Render- und Galerieprüfung fehlt.')
    if native.get('catalogSha256') != hashlib.sha256((PUBLIC / 'catalog.json').read_bytes()).hexdigest():
        raise ValueError('Native Prüfung gehört nicht zum aktuellen Paketkatalog.')
    model_hash = hashlib.sha256((ROOT / 'tools/cs2-companion/windows/desktop-bot-model.zip').read_bytes()).hexdigest()
    if native.get('modelSha256') != model_hash or not native.get('pixelParity') or native.get('classicParity') != 15:
        raise ValueError('Native Modell-/Pixelprüfung gehört nicht zu diesem Modell.')
    source = (ROOT / 'tools/cs2-companion/windows/TecMon.cs').read_text(encoding='utf-8-sig')
    renderer = source[source.index('sealed class FigureModel :'):source.index('\n/*\n * Fadenkreuz-Overlay:')]
    profiles = source[source.index('sealed class FigureEffects {'):source.index('\nsealed class FigurePaintStudio :')]
    faces = source[source.index('  public static byte[] Template('):source.index('  public static void ExportEyePacks(')]
    renderer_hash = hashlib.sha256((renderer + '\n' + profiles + '\n' + faces).encode('utf-8')).hexdigest()
    font_path = 'C:/Windows/Fonts/arial.ttf' if Path('C:/Windows/Fonts/arial.ttf').exists() else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
    font = ImageFont.truetype(font_path, 18)
    report = []
    for item in catalog:
        name = item['id']
        package = ASSETS / f'{name}.jpg'
        if package.stat().st_size != item['size'] or hashlib.sha256(package.read_bytes()).hexdigest() != item['sha256']:
            raise ValueError('Paket hat sich seit dem Katalogaufbau geändert: ' + name)
        for angle in (0, 35, 90, 180):
            image = Image.open(RENDERS / f'{name}-{angle}.png').convert('RGBA')
            alpha = image.getchannel('A')
            if image.getpixel((0, 0))[3] or alpha.getextrema() != (0, 255):
                raise ValueError('Modellvorschau braucht echte Transparenz: ' + name)
        front = Image.open(RENDERS / f'{name}-35.png').convert('RGBA')
        front.thumbnail((280, 182), Image.Resampling.LANCZOS)
        thumb = Image.new('RGBA', (280, 182), (13, 14, 24, 255))
        thumb.alpha_composite(front, ((280-front.width)//2, (182-front.height)//2))
        thumb.convert('RGB').save(PUBLIC / f'{name}.jpg', quality=88, subsampling=0)
        if not (RENDERS / f'{name}-uv.png').is_file() or not (RENDERS / f'{name}.tecmon-design').is_file():
            raise ValueError('UV-/Designprüfung fehlt: ' + name)
        report.append({'id': name, 'sha256': item['sha256'], 'transparent': True, 'angles': [0, 35, 90, 180], 'uv': True,
                       'nativeDesignRoundtrip': True, 'earsAndBackgroundVisualReview': 'pending'})
    for page in range((len(catalog)+4)//5):
        rows = catalog[page*5:(page+1)*5]
        contact = Image.new('RGB', (1600, len(rows)*300), (17, 15, 25))
        draw = ImageDraw.Draw(contact)
        for row, item in enumerate(rows):
            for col, angle in enumerate((0, 90, 180, 'uv')):
                image = Image.open(RENDERS / f"{item['id']}-{angle}.png").convert('RGBA')
                image.thumbnail((390, 268), Image.Resampling.LANCZOS)
                bg = Image.new('RGBA', image.size, (53, 43, 68, 255));bg.alpha_composite(image)
                contact.paste(bg.convert('RGB'), (col*400, row*300+27))
                draw.text((col*400+8, row*300+4), f"{item['name']} / {angle}", font=font, fill=(232,197,115))
        contact.save(WORK / f'pruefbogen-{page+1}.jpg', quality=94)
    (ASSETS / 'catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    (WORK / 'automated-qa.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    previews = {'modelSha256': model_hash, 'rendererSha256': renderer_hash,
                'camera': {'yaw': 35, 'pitch': 0}, 'pixelParity': True, 'classicParity': 15,
                'items': [{'id': item['id'], 'packageSha256': item['sha256'],
                           'previewSha256': hashlib.sha256((PUBLIC / (item['id'] + '.jpg')).read_bytes()).hexdigest()}
                          for item in catalog]}
    (PUBLIC / 'previews.json').write_text(json.dumps(previews, indent=2)+'\n', encoding='utf-8')
    for key, group in [('Klassiker', catalog[:15]), ('Entdecker', catalog[15:])]:
        if not group:
            continue
        with zipfile.ZipFile(WORK / f'TecMon-{key}-v2.zip', 'w', zipfile.ZIP_DEFLATED) as package:
            for item in group:
                name = item['id']
                package.write(ASSETS / f'{name}.jpg', f'atlanten/{name}.jpg')
                package.write(RENDERS / f'{name}.tecmon-design', f'designs/{name}.tecmon-design')
                package.write(PUBLIC / f'{name}.jpg', f'vorschau/{name}.jpg')
            package.writestr('katalog.json', json.dumps(group, ensure_ascii=False, indent=2))
            package.writestr('LIESMICH.txt', 'TecMon Companion-Skins v2\nIm Malstudio unter Designs die passenden Pakete herunterladen. Danach lassen sich die Designs auswählen, bearbeiten und speichern. Entfernen deinstalliert das jeweilige Paket.\nDieses ZIP ist eine Sammlung zum Weitergeben und Sichern; es wird nicht als ZIP ins Malstudio importiert. Die .tecmon-design-Dateien benötigen die zugehörigen installierten Pakete.\n')
    print(f'{len(catalog)} native Vorschauen und Prüfbögen erstellt. Sichtprüfung steht separat in review.json.')


if __name__ == '__main__':
    main()
