import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
export const VERSION = "0.71.13";
const repo = "https://api.github.com/repos/KOALAaufPILLEN/tecmon-companion";
const releasePrefix = "https://github.com/KOALAaufPILLEN/tecmon-companion/releases/download/";
const version = /^\d+\.\d+\.\d+$/;
/** Größte Update-EXE. Bis 0.46.1 waren es 20 MB; der Release-Build hält die EXE trotzdem darunter, damit ältere Companions sie laden. */
export const MAX_UPDATE = 40 * 1024 * 1024;
const newer = (a, b) => {
  const left=a.split('.').map(Number), right=b.split('.').map(Number);
  for(let i=0;i<3;i++) if(left[i]!==right[i]) return left[i]>right[i];
  return false;
};
async function json(url, request) {
  const response=await request(url,{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw new Error(`GitHub-Updateprüfung fehlgeschlagen (${response.status}).`);
  return response.json();
}
export async function checkUpdate(current=VERSION, request=fetch) {
  const release=await json(`${repo}/releases/latest`,request);
  if(release.draft || release.prerelease) throw new Error('Keine stabile Update-Version verfügbar.');
  const next=String(release.tag_name||'').replace(/^v/,'');
  if(!version.test(next) || !version.test(current)) throw new Error('Ungültige Update-Version.');
  if(!newer(next,current)) return {available:false,current,latest:next};
  const manifestAsset=release.assets?.find(a=>a.name==='TecMon-Companion-Update.json');
  const prefix=`${releasePrefix}v${next}/`;
  if(manifestAsset?.browser_download_url!==prefix+'TecMon-Companion-Update.json') throw new Error('Update-Manifest fehlt.');
  const manifest=await json(manifestAsset.browser_download_url,request);
  const filename=`TecMon-Companion-Update-${next}.exe`;
  const binary=release.assets?.find(a=>a.name===filename);
  if(manifest.version!==next || manifest.filename!==filename || !/^[a-f0-9]{64}$/i.test(manifest.sha256) ||
    !Number.isSafeInteger(manifest.size) || manifest.size<1 || manifest.size>MAX_UPDATE ||
    binary?.browser_download_url!==prefix+filename || binary.size!==manifest.size)
    throw new Error('Ungültiges Update-Paket.');
  return {available:true,current,latest:next,sha256:manifest.sha256.toLowerCase(),size:manifest.size,url:binary.browser_download_url};
}
export async function downloadUpdate(root, update, request=fetch, limits={idle:45000,total:15*60000}, progress=()=>{}) {
  if(!update.available || !update.url.startsWith(releasePrefix) || update.size>MAX_UPDATE) throw new Error('Update nicht bestätigt.');
  /* Früher 120 s für den ganzen Download: Bei langsamer Leitung brach jedes Update ab und
     das automatische Update versuchte es jede Minute erneut. Jetzt bricht nur ein stehender
     Download ab (keine Daten für `idle` ms); die Gesamtzeit bleibt begrenzt. */
  const controller=new AbortController();
  const total=setTimeout(()=>controller.abort(new Error('Update-Download dauert zu lange.')),limits.total);
  let stall=null;
  const watch=()=>{clearTimeout(stall);stall=setTimeout(()=>controller.abort(new Error('Update-Download steht. Verbindung prüfen und erneut versuchen.')),limits.idle);};
  let bytes=0; const chunks=[];
  try {
    progress({phase:'download',received:0,total:update.size});
    watch();
    const response=await request(update.url,{signal:controller.signal});
    if(!response.ok || !response.body) throw new Error('Update konnte nicht heruntergeladen werden.');
    for await(const chunk of response.body) {
      watch();
      bytes+=chunk.length;
      if(bytes>update.size) throw new Error('Update größer als angekündigt.');
      chunks.push(Buffer.from(chunk));
      progress({phase:'download',received:bytes,total:update.size});
    }
  } catch(error) {
    if(controller.signal.aborted && controller.signal.reason instanceof Error) throw controller.signal.reason;
    throw error;
  } finally { clearTimeout(total); clearTimeout(stall); }
  const contents=Buffer.concat(chunks);
  progress({phase:'verify',received:bytes,total:update.size});
  if(bytes!==update.size || createHash('sha256').update(contents).digest('hex')!==update.sha256)
    throw new Error('Update-Prüfsumme stimmt nicht überein. Update wird nicht gestartet.');
  const directory=path.join(root,'updates'); await mkdir(directory,{recursive:true});
  const file=path.join(directory,`update-${randomUUID()}.exe`);
  await writeFile(file,contents,{flag:'wx'});
  return file;
}
