from pathlib import Path
import json,hashlib
from PIL import Image,ImageDraw,ImageFont
import argparse
parser=argparse.ArgumentParser(description='Build pinned eye downloads from native --figure-eye-preview output.');parser.add_argument('--work',type=Path,required=True);args=parser.parse_args()
root=Path(__file__).resolve().parents[2];work=args.work.resolve();assets=root/'assets/figure-eyes-v1';public=root/'tools/cs2-companion/public/figure-eyes'
assets.mkdir(exist_ok=True);public.mkdir(exist_ok=True)
specs=json.loads((work/'names.json').read_text(encoding='utf-8-sig'));catalog=[]
canvas=Image.new('RGB',(1000,((len(specs)+3)//4)*210),(13,14,24));draw=ImageDraw.Draw(canvas);font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf' if Path('C:/Windows/Fonts/segoeui.ttf').exists() else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
for i,(id,name,template,color) in enumerate(specs):
 data=(work/f'{id}.json').read_bytes();target=assets/f'{id}.json'
 if target.exists() and target.read_bytes()!=data: raise ValueError('Published eye package cannot change: '+id)
 if not target.exists(): target.write_bytes(data)
 image=Image.open(work/f'{id}.png').convert('RGBA').resize((240,160),Image.Resampling.NEAREST);bg=Image.new('RGBA',image.size,(13,14,24,255));bg.alpha_composite(image);bg.convert('RGB').save(public/f'{id}.png')
 canvas.paste(bg.convert('RGB'),((i%4)*250,(i//4)*210+30));draw.text(((i%4)*250+8,(i//4)*210+3),name,font=font,fill='#e8c573')
 catalog.append(dict(id=id,name=name,size=len(data),sha256=hashlib.sha256(data).hexdigest()))
(public/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
canvas.save(work/'augen-designs.png');print(len(catalog),'Augen-Pakete und Vorschauen gebaut.')
