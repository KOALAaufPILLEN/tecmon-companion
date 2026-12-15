import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {composeFaceLayers,cleanFaceLayers} from '../tools/cs2-companion/figure-paint.mjs';

const directory=process.argv[2];if(!directory)throw Error('Usage: node scripts/package-companion-faces.mjs <built-face-directory>');
const manifest=JSON.parse(await readFile(path.join(directory,'manifest.json'),'utf8'));
if(manifest.items.length!==10)throw Error('Expected all ten completed faces.');
const assets=new URL('../assets/figure-eyes-v1/',import.meta.url),publicDir=new URL('../tools/cs2-companion/public/figure-eyes/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('catalog.json',publicDir),'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const names={classic:'Classic',dragon:'Drache',skull:'Totenkopf',kaiju:'Kaiju',tiger:'Tiger',cyber:'Cyber', 'bone-dragon':'Knochendrache',amethyst:'Amethyst',orbit:'Orbit',sabertooth:'Saebelzahn'};
const provenance=[];
for(const item of manifest.items){
 const layers={};
 for(const [key,file] of [['eyes','eyes'],['mouth','mouth-rest'],['talk','mouth-talk']]){
  const {data,info}=await sharp(path.join(directory,item.folder,file+'-48x32.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.width!==48||info.height!==32||info.channels!==4)throw Error('Invalid runtime face '+item.id);
  layers[key]=data.toString('base64');
 }
 cleanFaceLayers(layers);
 const face=composeFaceLayers(Buffer.from(layers.eyes,'base64'),Buffer.from(layers.mouth,'base64'));
 const id='face-'+item.id+'-v1';
 const bytes=Buffer.from(JSON.stringify({format:'tecmon-face-layers',version:1,pixels:face.toString('base64'),faceLayers:layers})+'\n');
 const target=new URL(id+'.json',assets);let old;try{old=await readFile(target);}catch(error){if(error.code!=='ENOENT')throw error;}
 if(old&&!old.equals(bytes))throw Error('Published face bytes cannot change: '+id);
 if(!old)await writeFile(target,bytes);
 const entry={id,name:names[item.id]+' · Gesicht',size:bytes.length,sha256:digest(bytes)};
 const index=catalog.findIndex(x=>x.id===id);
 if(index>=0&&Object.keys(entry).some(key=>catalog[index][key]!==entry[key]))throw Error('Published face metadata differs: '+id);
 if(index<0)catalog.push(entry);
 // Both animation states use the exact same per-layer pixels as the download.
 const talk=composeFaceLayers(Buffer.from(layers.eyes,'base64'),Buffer.from(layers.talk,'base64'));
 const preview=await sharp({create:{width:480,height:160,channels:4,background:'#100c1b'}}).composite([
  {input:await sharp(face,{raw:{width:48,height:32,channels:4}}).resize(240,160,{kernel:'nearest'}).png().toBuffer(),left:0,top:0},
  {input:await sharp(talk,{raw:{width:48,height:32,channels:4}}).resize(240,160,{kernel:'nearest'}).png().toBuffer(),left:240,top:0},
 ]).png().toBuffer();
 await writeFile(new URL(id+'.png',publicDir),preview);
 provenance.push({id,sourceEyeSha256:item.sourceEyeSha256,sourceJawSha256:item.sourceJawSha256,upper:item.upper,lower:item.lower,sha256:entry.sha256});
}
await writeFile(new URL('catalog.json',publicDir),JSON.stringify(catalog,null,2)+'\n');
const docs=new URL('../scripts/figure-3d/face-packs-v1/',import.meta.url);await mkdir(docs,{recursive:true});
await writeFile(new URL('provenance.json',docs),JSON.stringify({method:manifest.method,sourceCanvas:[1536,1024],runtimeCanvas:[48,32],items:provenance},null,2)+'\n');
console.log('Packaged all ten editable faces; previous eye packages preserved.');
