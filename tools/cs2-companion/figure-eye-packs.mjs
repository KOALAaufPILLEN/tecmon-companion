import path from 'node:path';
import {readFile,mkdir,writeFile,rename,unlink} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {FACE_W,FACE_H} from './figure-paint.mjs';

export const EYE_PACK_IDS=Object.freeze(['fuchs-v1','alien-v1','roboter-v1','schlafend-v1','regenbogen-v1','totenkopf-v1','herz-v1','stern-v1','kaiju-v1','anime-v1']);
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
       !Number.isInteger(item.size)||item.size<1||item.size>12000||!/^[a-f0-9]{64}$/.test(item.sha256))throw new Error('Ungültiger Augen-Katalog.');
    entries.set(item.id,Object.freeze({...item}));
  }
  const directory=path.join(profile,'figure-eyes');
  const entry=id=>{const item=entries.get(id);if(!item)throw new Error('Unbekanntes Augen-Paket.');return item;};
  const file=id=>path.join(directory,entry(id).id+'.json');
  const validate=(item,bytes)=>{
    if(bytes.length!==item.size||digest(bytes)!==item.sha256)throw new Error('Augen-Prüfsumme stimmt nicht überein.');
    const data=JSON.parse(bytes.toString('utf8')),pixels=typeof data.pixels==='string'?Buffer.from(data.pixels,'base64'):Buffer.alloc(0);
    if(data.format!=='tecmon-eyes'||data.version!==1||pixels.length!==FACE_W*FACE_H*4||pixels.toString('base64')!==data.pixels||Object.keys(data).some(k=>!['format','version','pixels'].includes(k)))throw new Error('Ungültige Augen-Datei.');
    return data.pixels;
  };
  for(const item of entries.values())try{installed.set(item.id,validate(item,await readFile(file(item.id))));}catch{}
  let queue=Promise.resolve();const serial=fn=>{const next=queue.catch(()=>{}).then(fn);queue=next;return next;};
  return {
    async list(){return {items:await Promise.all([...entries.values()].map(async item=>({...item,installed:installed.has(item.id),preview:(await readFile(new URL(item.id+'.png',publicDir))).toString('base64')}))) };},
    face(id){entry(id);if(!installed.has(id))throw new Error('Augen-Paket zuerst herunterladen.');return {id,face:installed.get(id)};},
    install(id){return serial(async()=>{
      const item=entry(id);if(installed.has(id))return {id,installed:true};
      const response=await request(EYE_PACK_ROOT+id+'.json',{redirect:'error',signal:AbortSignal.timeout(120000)});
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
