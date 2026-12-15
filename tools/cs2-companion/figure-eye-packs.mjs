import path from 'node:path';
import {readFile,mkdir,writeFile,rename,unlink} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {FACE_W,FACE_H,cleanFaceLayers,composeFaceLayers} from './figure-paint.mjs';

export const FACE_PACK_IDS=Object.freeze(['face-classic-v1','face-dragon-v1','face-skull-v1','face-kaiju-v1','face-tiger-v1','face-cyber-v1','face-bone-dragon-v1','face-amethyst-v1','face-orbit-v1','face-sabertooth-v1','face-classic-v2']);
export const COARSE_LED_PACK_IDS=Object.freeze(['led-tecmon-original-v1','led-amethyst-v1','led-bone-dragon-v1','led-copper-phoenix-v1','led-cyber-tiger-v1','led-deepsea-v1','led-dragon-v1','led-green-crest-v1','led-industry-v1','led-kaiju-v1','led-mecha-blue-v1','led-mecha-cyan-v1','led-mecha-silver-v1','led-orbit-v1','led-phoenix-v1','led-reef-v1','led-rosegold-v1','led-scarab-v1','led-silver-turquoise-v1','led-skull-v1','led-steel-v1','led-tiger-v1','led-white-tiger-v1','led-wolf-v1']);
export const DETAILED_LED_PACK_IDS=Object.freeze(["led-amethyst-v2","led-bone-dragon-v2","led-copper-phoenix-v2","led-cyber-tiger-v2","led-deepsea-v2","led-dragon-v2","led-green-crest-v2","led-industry-v2","led-kaiju-v2","led-mecha-blue-v2","led-mecha-cyan-v2","led-mecha-silver-v2","led-orbit-v2","led-phoenix-v2","led-reef-v2","led-rosegold-v2","led-scarab-v2","led-silver-turquoise-v2","led-skull-v2","led-steel-v2","led-tiger-v2","led-white-tiger-v2","led-wolf-v2"]);
export const ACTIVE_LED_PACK_IDS=DETAILED_LED_PACK_IDS;
export const LED_PACK_IDS=Object.freeze([...COARSE_LED_PACK_IDS,...DETAILED_LED_PACK_IDS]);
export const LAYERED_PACK_IDS=Object.freeze([...FACE_PACK_IDS,...LED_PACK_IDS]);
export const EYE_PACK_IDS=Object.freeze(['fuchs-v1','alien-v1','roboter-v1','schlafend-v1','regenbogen-v1','totenkopf-v1','herz-v1','stern-v1','kaiju-v1','anime-v1',...FACE_PACK_IDS,...LED_PACK_IDS]);
export const EYE_PACK_ROOT='https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/main/assets/figure-eyes-v1/';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

// Shipped catalogue, fixed URLs, pinned bytes. An eye design is copied into the
// existing editable face canvas; uninstalling the download preserves that canvas.
export async function createFigureEyePacks(profile,{catalog,publicDir,request=fetch}={}){
  catalog??=JSON.parse(await readFile(new URL('./public/figure-eyes/catalog.json',import.meta.url),'utf8'));
  publicDir??=new URL('./public/figure-eyes/',import.meta.url);
  if(!Array.isArray(catalog)||catalog.length!==EYE_PACK_IDS.length)throw new Error('Ungültiger Augen-Katalog.');
  const entries=new Map(),installed=new Map();
  for(const item of catalog){
    if(!EYE_PACK_IDS.includes(item.id)||entries.has(item.id)||typeof item.name!=='string'||item.name.length>40||
       (item.parked!==undefined&&typeof item.parked!=='boolean')||!Number.isInteger(item.size)||item.size<1||item.size>(LAYERED_PACK_IDS.includes(item.id)?40000:12000)||!/^[a-f0-9]{64}$/.test(item.sha256))throw new Error('Ungültiger Augen-Katalog.');
    if(LAYERED_PACK_IDS.includes(item.id)?!new RegExp('^https://raw\\.githubusercontent\\.com/KOALAaufPILLEN/tecmon-companion/[a-f0-9]{40}/assets/figure-eyes-v1/'+item.id+'\\.json$').test(item.url):item.url!==undefined)throw new Error('Ungültige Gesichtsquelle.');
    entries.set(item.id,Object.freeze({...item}));
  }
  const directory=path.join(profile,'figure-eyes');
  const entry=id=>{const item=entries.get(id);if(!item)throw new Error('Unbekanntes Augen-Paket.');return item;};
  const file=id=>path.join(directory,entry(id).id+'.json');
  const validate=(item,bytes)=>{
    if(bytes.length!==item.size||digest(bytes)!==item.sha256)throw new Error('Augen-Prüfsumme stimmt nicht überein.');
    const data=JSON.parse(bytes.toString('utf8')),pixels=typeof data.pixels==='string'?Buffer.from(data.pixels,'base64'):Buffer.alloc(0);
    const layered=LAYERED_PACK_IDS.includes(item.id);
    if(data.format!==(layered?'tecmon-face-layers':'tecmon-eyes')||data.version!==1||pixels.length!==FACE_W*FACE_H*4||pixels.toString('base64')!==data.pixels||Object.keys(data).some(k=>!(layered?['format','version','pixels','faceLayers']:['format','version','pixels']).includes(k)))throw new Error('Ungültige Augen-Datei.');
    if(!layered)return {face:data.pixels};
    const faceLayers=cleanFaceLayers(data.faceLayers);
    if(!faceLayers.talk||composeFaceLayers(Buffer.from(faceLayers.eyes,'base64'),Buffer.from(faceLayers.mouth,'base64')).toString('base64')!==data.pixels)throw new Error('Gesicht passt nicht zu seinen Ebenen.');
    return {face:data.pixels,faceLayers};
  };
  for(const item of entries.values())try{installed.set(item.id,validate(item,await readFile(file(item.id))));}catch{}
  let queue=Promise.resolve();const serial=fn=>{const next=queue.catch(()=>{}).then(fn);queue=next;return next;};
  return {
    async list(){return {items:await Promise.all([...entries.values()].filter(item=>!item.parked).map(async item=>({...item,installed:installed.has(item.id),preview:(await readFile(new URL(item.id+'.png',publicDir))).toString('base64')}))) };},
    face(id){entry(id);if(!installed.has(id))throw new Error('Augen-Paket zuerst herunterladen.');return structuredClone({id,...installed.get(id)});},
    install(id){return serial(async()=>{
      const item=entry(id);if(installed.has(id))return {id,installed:true};
      const response=await request(item.url??EYE_PACK_ROOT+id+'.json',{redirect:'error',signal:AbortSignal.timeout(120000)});
      if(!response.ok||!response.body)throw new Error('Augen-Paket konnte nicht geladen werden.');
      const chunks=[];let size=0;
      for await(const chunk of response.body){size+=chunk.length;if(size>item.size)throw new Error('Augen-Paket ist größer als angekündigt.');chunks.push(Buffer.from(chunk));}
      const bytes=Buffer.concat(chunks),face=validate(item,bytes);await mkdir(directory,{recursive:true});
      const temporary=path.join(directory,id+'.'+randomUUID()+'.tmp');
      try{await writeFile(temporary,bytes,{flag:'wx'});await rename(temporary,file(id));}finally{await unlink(temporary).catch(()=>{});}
      installed.set(id,face);return {id,installed:true};
    });},
    remove(id){return serial(async()=>{entry(id);await unlink(file(id)).catch(e=>{if(e.code!=='ENOENT')throw e;});installed.delete(id);return {id,installed:false};});},
  };
}
