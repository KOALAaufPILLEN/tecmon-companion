import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {checkUpdate,downloadUpdate} from '../updater.mjs';
const prefix='https://github.com/KOALAaufPILLEN/tecmon-companion/releases/download/v0.4.1/';
const contents=Buffer.from('test update, not executable');
const manifest={version:'0.4.1',filename:'TecMon-Companion-Update-0.4.1.exe',size:contents.length,sha256:createHash('sha256').update(contents).digest('hex')};
const release={tag_name:'v0.4.1',draft:false,prerelease:false,assets:[{name:'TecMon-Companion-Update.json',browser_download_url:prefix+'TecMon-Companion-Update.json'},{name:manifest.filename,browser_download_url:prefix+manifest.filename,size:contents.length}]};
const request=async(url)=>Response.json(url.endsWith('/latest')?release:manifest);
test('updater finds stable, newer release without accepting external asset URLs',async()=>{
  const update=await checkUpdate('0.4.0',request);
  assert.equal(update.available,true);assert.equal(update.latest,'0.4.1');
  assert.equal((await checkUpdate('0.4.1',request)).available,false);
  await assert.rejects(checkUpdate('0.4.0',async(url)=>Response.json(url.endsWith('/latest')?{...release,assets:release.assets.map(a=>({...a,browser_download_url:'https://evil.example/file'}))}:manifest)),/Manifest/);
  await assert.rejects(checkUpdate('0.4.0',async()=>Response.json({...release,prerelease:true})),/stabile/);
});
test('updater verifies size and SHA256 before saving any executable',async(t)=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'tecmon-update-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const update=await checkUpdate('0.4.0',request);
  await assert.rejects(downloadUpdate(root,update,async()=>new Response(Buffer.from('wrong'))),/Prüfsumme/);
  const file=await downloadUpdate(root,update,async()=>new Response(contents));
  assert.deepEqual(await readFile(file),contents);
  assert.ok(file.startsWith(path.join(root,'updates')));
});
test('updater aborts a stalled download instead of hanging, but tolerates slow steady ones',async(t)=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'tecmon-update-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const update=await checkUpdate('0.4.0',request);
  // Erster Teil kommt, danach nichts mehr: der Abbruch muss am Signal hängen, nicht an einer festen Gesamtzeit.
  const stalled=async(url,{signal})=>new Response(new ReadableStream({start(c){c.enqueue(contents.subarray(0,4));signal.addEventListener('abort',()=>c.error(signal.reason));}}));
  await assert.rejects(downloadUpdate(root,update,stalled,{idle:50,total:5000}),/steht/);
  // Langsam, aber stetig: jede Lieferung setzt die Wartezeit zurück, auch wenn die Summe länger dauert.
  const slow=async()=>new Response(new ReadableStream({async start(c){for(let i=0;i<contents.length;i+=4){await new Promise(r=>setTimeout(r,20));c.enqueue(contents.subarray(i,i+4));}c.close();}}));
  const file=await downloadUpdate(root,update,slow,{idle:60,total:5000});
  assert.deepEqual(await readFile(file),contents);
});

test('download reports received bytes and verification separately, including stalled failure',async(t)=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'tecmon-update-progress-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const update=await checkUpdate('0.4.0',request), events=[];
  const chunks=async()=>new Response(new ReadableStream({start(c){c.enqueue(contents.subarray(0,4));c.enqueue(contents.subarray(4));c.close();}}));
  const file=await downloadUpdate(root,update,chunks,undefined,event=>events.push(event));
  assert.deepEqual(events.map(e=>[e.phase,e.received,e.total]),[
    ['download',0,contents.length],['download',4,contents.length],['download',contents.length,contents.length],['verify',contents.length,contents.length],
  ]);
  assert.deepEqual(await readFile(file),contents);
  const stalled=async(url,{signal})=>new Response(new ReadableStream({start(c){c.enqueue(contents.subarray(0,4));signal.addEventListener('abort',()=>c.error(signal.reason));}}));
  events.length=0;
  await assert.rejects(downloadUpdate(root,update,stalled,{idle:30,total:1000},event=>events.push(event)),/steht/);
  assert.equal(events.at(-1).received,4);
  assert.ok(events.every(e=>e.phase==='download'),'no verification phase for an incomplete download');
});
