import path from 'node:path';
import {readFile, mkdir, writeFile, rename, unlink} from 'node:fs/promises';
import {createHash, randomUUID} from 'node:crypto';

/*
 * 3D-Modell der Desktop-Figur (High process, Malstudio) als nachladbares Paket (seit 0.62.0).
 * Es steckt nicht mehr in der Update-EXE (20-MB-Grenze älterer Companions). Das Setup legt die Datei bei,
 * Updates übernehmen sie aus der bisherigen EXE; fehlt sie trotzdem, lädt der Dienst sie nur auf Anfrage
 * der Figur (High process oder Malstudio) aus dem festen Repository-Commit.
 * Größe und SHA-256 stehen fest in figure-model.json; keine freien URLs, Pfade oder Archive aus dem Netz.
 */
export const FIGURE_MODEL = Object.freeze(JSON.parse(await readFile(new URL('./figure-model.json', import.meta.url), 'utf8')));
export const FIGURE_MODEL_URL = 'https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/582387614f892df4d68301163a0f7173a8eded16/tools/cs2-companion/windows/desktop-bot-model.zip';
export const FIGURE_BASE_MODELS = Object.freeze([
  Object.freeze({id:'tecmon-original', name:'TecMon Original · bisheriges Basismodell', ...FIGURE_MODEL, url:FIGURE_MODEL_URL}),
  ...JSON.parse(await readFile(new URL('./figure-model-catalog.json', import.meta.url), 'utf8')).map(Object.freeze),
]);
const entries = new Map(FIGURE_BASE_MODELS.map(item => [item.id,item]));
if(entries.size!==FIGURE_BASE_MODELS.length)throw new Error('Doppelte Basismodell-Kennung.');
for(const item of FIGURE_BASE_MODELS.slice(1)){
  if(!/^[a-z0-9-]{1,40}$/.test(item.id)||item.file!==item.id+'.zip'||!Number.isSafeInteger(item.size)||item.size<1||item.size>12*1024*1024||
    !/^[a-f0-9]{64}$/.test(item.sha256)||typeof item.name!=='string'||item.name.length>40||!Array.isArray(item.parts)||!item.parts.length||item.parts.length>32)throw new Error('Ungültiger Basismodell-Katalog.');
  let total=0;const prefix=item.url.slice(0,item.url.lastIndexOf('/')+1);
  if(!/^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[a-f0-9]{40}\/assets\/figure-models-v1\/$/.test(prefix))throw new Error('Ungültige Modellquelle.');
  item.parts.forEach((part,index)=>{
    const file=item.id+'.'+String(index+1).padStart(2,'0')+'.part';
    if(part.file!==file||part.url!==prefix+file||!Number.isSafeInteger(part.size)||part.size<1||part.size>512*1024||!/^[a-f0-9]{64}$/.test(part.sha256))throw new Error('Ungültiger Modellteil.');total+=part.size;
  });
  if(total!==item.size||item.url!==item.parts[0].url)throw new Error('Unvollständiges Modell.');
}
export function figureBaseModel(id = 'tecmon-original') {
  const item=entries.get(id); if(!item) throw new Error('Unbekanntes Basismodell.'); return item;
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const replacedModels=new Set(FIGURE_BASE_MODELS.flatMap(item=>item.supersedes?[item.supersedes]:[]));
for(const item of FIGURE_BASE_MODELS)if(item.supersedes&&(!entries.has(item.supersedes)||item.id===item.supersedes||entries.get(item.supersedes).supersedes))throw new Error('Ungültige Modellrevision.');

export function verifyFigureModelPart(bytes,item){
  if(bytes.length!==item.size||digest(bytes)!==item.sha256)throw new Error("3D-Modellteil: Prüfsumme stimmt nicht überein.");return bytes;
}
export function verifyFigureModel(bytes, item = FIGURE_MODEL) {
  if (bytes.length !== item.size || digest(bytes) !== item.sha256) throw new Error('3D-Modell: Prüfsumme stimmt nicht überein.');
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('3D-Modell: ungültige Datei.');
  return bytes;
}

/** root = Programmordner (dort sucht auch die Figur: figure-model/desktop-bot-model.zip). */
export async function createFigureModel(root, {request = fetch, url = FIGURE_MODEL_URL, active = () => 'tecmon-original'} = {}) {
  const directory = path.join(root, 'figure-model');
  const installed = new Set(), pending = new Map(), errors = new Map();
  let downloading=Promise.resolve();
  for(const item of entries.values()) {
    try { verifyFigureModel(await readFile(path.join(directory,item.file)),item); installed.add(item.id); } catch {}
  }
  async function download(item) {
    const chunks=[],signal=AbortSignal.timeout(180000);let size=0;
    for(const part of item.parts??[item]){
      const response=await request(item.id==='tecmon-original'?url:part.url,{redirect:'error',signal});
      if(!response.ok||!response.body)throw new Error(`3D-Modell konnte nicht geladen werden (${response.status}).`);
      const local=[];let received=0;
      for await(const chunk of response.body){
        received+=chunk.length;size+=chunk.length;
        if(received>part.size||size>item.size)throw new Error('3D-Modell ist größer als angekündigt.');local.push(Buffer.from(chunk));
      }
      chunks.push(verifyFigureModelPart(Buffer.concat(local),part));
    }
    const bytes=verifyFigureModel(Buffer.concat(chunks),item);
    await mkdir(directory, {recursive: true});
    const temp = path.join(directory, `${item.file}.${randomUUID()}.tmp`);
    try { await writeFile(temp, bytes, {flag: 'wx'}); await rename(temp, path.join(directory,item.file)); }
    finally { await unlink(temp).catch(() => {}); }
  }
  return {
    state: () => ({id:active(), installed:installed.has(active()), downloading:pending.has(active()), error:errors.get(active())||'', size:figureBaseModel(active()).size,
      items:[...FIGURE_BASE_MODELS.filter(item=>!replacedModels.has(item.id)),...FIGURE_BASE_MODELS.filter(item=>replacedModels.has(item.id))].map(({id,name,size,triangles,facePack})=>({id,facePack:facePack??null,name:replacedModels.has(id)?name+' · bisherige Version':name,size,triangles,archived:replacedModels.has(id),installed:installed.has(id),downloading:pending.has(id)}))}),
    /** Lädt höchstens einmal gleichzeitig; ein vorhandenes, geprüftes Modell wird nicht erneut geladen. */
    install(id=active()) {
      const item=figureBaseModel(id);
      if (installed.has(id)) return Promise.resolve({installed: true});
      if(pending.has(id))return pending.get(id);
      const task = downloading.catch(()=>{}).then(async () => {
        errors.delete(id);
        try {
          // Eine inzwischen vorhandene Datei (Setup, Update) zuerst prüfen.
          try { verifyFigureModel(await readFile(path.join(directory,item.file)),item); }
          catch { await download(item); }
          installed.add(id);
          return {installed: true};
        } catch (failure) { errors.set(id,failure.message); throw failure; }
        finally { pending.delete(id); }
      });
      downloading=task;pending.set(id,task);return task;
    },
  };
}
