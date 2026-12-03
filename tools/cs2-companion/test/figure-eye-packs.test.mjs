import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {createFigureEyePacks,EYE_PACK_ROOT,EYE_PACK_IDS} from '../figure-eye-packs.mjs';
import {createCompanion} from '../server.mjs';

const publicDir=new URL('../public/figure-eyes/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('catalog.json',publicDir)));
const bytes=id=>readFile(new URL(`../../../assets/figure-eyes-v1/${id}.json`,import.meta.url));

test('all shipped eye designs have pinned editable pixels and previews',async()=>{
  assert.deepEqual(catalog.map(x=>x.id),EYE_PACK_IDS);
  for(const item of catalog){
    const data=await bytes(item.id);assert.equal(data.length,item.size);assert.equal(createHash('sha256').update(data).digest('hex'),item.sha256);
    const pixels=Buffer.from(JSON.parse(data).pixels,'base64');assert.equal(pixels.length,48*32*4);assert.ok(pixels.some((v,i)=>i%4===3&&v>0));
    assert.ok((await readFile(new URL(item.id+'.png',publicDir))).length>0);
  }
});

test('eye download API authenticates, selects, saves and removes without erasing edited face',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-eyes-'));t.after(()=>rm(dir,{recursive:true,force:true}));let calls=0;
  const request=async url=>{calls++;assert.ok(url.startsWith(EYE_PACK_ROOT));return new Response(await bytes(url.slice(EYE_PACK_ROOT.length,-5)));};
  const {server,token}=await createCompanion({dataDir:dir,detectTools:async()=>({cs2:''}),eyePackOptions:{request}});
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
  const base=`http://127.0.0.1:${server.address().port}`;
  const api=(route,body,headers={})=>fetch(base+route,{method:body===undefined?'GET':'POST',headers:{'x-tecmon-token':token,'content-type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
  assert.equal((await api('/api/figure-eyes',undefined,{'x-tecmon-token':''})).status,401);
  assert.equal((await api('/api/figure-eyes/install',{id:'alien-v1'},{origin:'https://example.com'})).status,403);
  assert.equal((await (await api('/api/figure-eyes')).json()).items.length,10);assert.equal(calls,0);
  assert.equal((await api('/api/figure-eyes/face?id=alien-v1')).status,400);
  assert.equal((await api('/api/figure-eyes/install',{id:'../elsewhere'})).status,400);assert.equal(calls,0);
  assert.equal((await api('/api/figure-eyes/install',{id:'alien-v1'})).status,200);assert.equal(calls,1);
  const selected=await (await api('/api/figure-eyes/face?id=alien-v1')).json();
  const look={version:1,pixels:Buffer.alloc(256*256*4).toString('base64'),face:selected.face,parts:[{id:2,f:2}]};
  assert.equal((await api('/api/figure-paint',look)).status,200);
  assert.equal((await api('/api/figure-eyes/remove',{id:'alien-v1'})).status,200);
  const saved=await (await api('/api/figure-paint')).json();assert.equal(saved.face,look.face);assert.deepEqual(saved.parts,look.parts);
  const restarted=await createFigureEyePacks(dir,{request});assert.equal((await restarted.list()).items.find(x=>x.id==='alien-v1').installed,false);
  await restarted.install('alien-v1');const again=await createFigureEyePacks(dir,{request});assert.equal(again.face('alien-v1').face,look.face);assert.equal(calls,2);
});

test('corrupt/oversized eye downloads and corrupt disk cache cannot become installed',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-eyes-corrupt-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  let bad=Buffer.from('bad');const pack=await createFigureEyePacks(dir,{request:async()=>new Response(bad)});
  await assert.rejects(pack.install('kaiju-v1'),/Prüfsumme/);
  bad=Buffer.alloc(12001);await assert.rejects(pack.install('kaiju-v1'),/größer/);
  await mkdir(path.join(dir,'figure-eyes'),{recursive:true});await writeFile(path.join(dir,'figure-eyes','kaiju-v1.json'),'bad');
  const restarted=await createFigureEyePacks(dir);assert.throws(()=>restarted.face('kaiju-v1'),/zuerst herunterladen/);
});
