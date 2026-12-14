import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const root=process.argv[2];if(!root)throw Error('Provide the existing local face directory');
const manifest=JSON.parse(await readFile(path.join(root,'manifest.json'),'utf8'));
const item=manifest.items.find(x=>x.id==='classic');
const original=path.join(root,'01_classic_tecmon'),folder='01_classic_tecmon_v2',target=path.join(root,folder);await mkdir(target,{recursive:true});
const W=1536,H=1024,left=448,top=704,opening=64;
const upper=await readFile(path.join(original,'upper-jaw.png'));
const lower=await sharp(path.join(original,'lower-jaw.png')).resize(640,52).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const upperRaw=await sharp(upper).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const out=Buffer.alloc(W*H*4);
for(let x=0;x<640;x++){
 let bottom=-1,first=-1;
 for(let y=0;y<upperRaw.info.height;y++)if(upperRaw.data[(y*640+x)*4+3]>96)bottom=y;
 for(let y=0;y<52;y++)if(lower.data[(y*640+x)*4+3]>32){first=y;break;}
 if(bottom<0||first<0)continue;
 const gap=Math.round(opening*Math.sin(Math.PI*x/639)**1.4),start=top+bottom-10,end=start+gap;
 for(let y=start;y<end;y++){const p=(y*W+left+x)*4;out.set([25,5,45,255],p);}
 for(let y=0;y<52;y++){
  const yy=end+y-first;if(yy<0||yy>=H)continue;const s=(y*640+x)*4,d=(yy*W+left+x)*4;
  if(lower.data[s+3])out.set(lower.data.subarray(s,s+4),d);
 }
}
const blank=()=>sharp({create:{width:W,height:H,channels:4,background:{r:0,g:0,b:0,alpha:0}}});
const rest=await blank().composite([{input:upper,left,top}]).png().toBuffer();
const talk=await sharp(out,{raw:{width:W,height:H,channels:4}}).composite([{input:upper,left,top}]).png().toBuffer();
const eyes=await readFile(path.join(original,'eyes.png'));
const files={'eyes.png':eyes,'mouth-rest.png':rest,'mouth-talk.png':talk,'face-rest.png':await sharp(eyes).composite([{input:rest}]).png().toBuffer(),'face-talk.png':await sharp(eyes).composite([{input:talk}]).png().toBuffer(),'upper-jaw.png':upper,'lower-jaw.png':await readFile(path.join(original,'lower-jaw.png'))};
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const [file,bytes] of Object.entries(files)){await writeFile(path.join(target,file),bytes);if(!file.includes('jaw'))await sharp(bytes).resize(48,32).png().toFile(path.join(target,file.replace('.png','-48x32.png')));}
item.folder=folder;item.revision=2;item.animation={method:'Fixed upper smile, hidden lower lip at rest; reused lower-lip texture fitted column-wise to anchored corners, opening only at the centre.',opening,lowerLipHeight:52,interior:[25,5,45,255]};
item.files=Object.fromEntries(Object.entries(files).map(([name,b])=>[name,{size:b.length,sha256:hash(b)}]));
await writeFile(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
let html=await readFile(path.join(root,'index.html'),'utf8');html=html.replaceAll('01_classic_tecmon/','01_classic_tecmon_v2/');await writeFile(path.join(root,'index.html'),html);
console.log('Classic v2 rebuilt; original sources and all other faces preserved.');
import {composeFaceLayers} from '../tools/cs2-companion/figure-paint.mjs';
const layers={};for(const [key,file] of [['eyes','eyes'],['mouth','mouth-rest'],['talk','mouth-talk']])layers[key]=(await sharp(path.join(target,file+'-48x32.png')).ensureAlpha().raw().toBuffer()).toString('base64');
const face=composeFaceLayers(Buffer.from(layers.eyes,'base64'),Buffer.from(layers.mouth,'base64'));
const id='face-classic-v2',bytes=Buffer.from(JSON.stringify({format:'tecmon-face-layers',version:1,pixels:face.toString('base64'),faceLayers:layers})+'\n');
const asset=new URL('../assets/figure-eyes-v1/'+id+'.json',import.meta.url);let old;try{old=await readFile(asset);}catch(e){if(e.code!=='ENOENT')throw e;}if(old&&!old.equals(bytes))throw Error('Published revision cannot change');if(!old)await writeFile(asset,bytes);
const preview=await sharp({create:{width:480,height:160,channels:4,background:'#100c1b'}}).composite(await Promise.all(['mouth','talk'].map(async(key,i)=>({input:await sharp(composeFaceLayers(Buffer.from(layers.eyes,'base64'),Buffer.from(layers[key],'base64')),{raw:{width:48,height:32,channels:4}}).resize(240,160,{kernel:'nearest'}).png().toBuffer(),left:i*240,top:0})))).png().toBuffer();
await writeFile(new URL('../tools/cs2-companion/public/figure-eyes/'+id+'.png',import.meta.url),preview);
const provenance={id,sourceEyeSha256:item.sourceEyeSha256,sourceJawSha256:item.sourceJawSha256,upper:item.upper,lowerSourceSha256:hash(files['lower-jaw.png']),animation:item.animation,sha256:hash(bytes),size:bytes.length,eyePixelsUnchanged:layers.eyes===JSON.parse(await readFile(new URL('../assets/figure-eyes-v1/face-classic-v1.json',import.meta.url))).faceLayers.eyes};
await mkdir(new URL('./figure-3d/face-packs-v2/',import.meta.url),{recursive:true});await writeFile(new URL('./figure-3d/face-packs-v2/classic.json',import.meta.url),JSON.stringify(provenance,null,2)+'\n');
