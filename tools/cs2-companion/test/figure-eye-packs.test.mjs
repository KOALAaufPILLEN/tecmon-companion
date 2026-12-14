import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {createFigureEyePacks,EYE_PACK_ROOT,EYE_PACK_IDS,FACE_PACK_IDS,LED_PACK_IDS,LAYERED_PACK_IDS} from '../figure-eye-packs.mjs';
import {cleanFaceLayers,composeFaceLayers,createFigurePaint} from '../figure-paint.mjs';
import {createCompanion} from '../server.mjs';

const publicDir=new URL('../public/figure-eyes/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('catalog.json',publicDir)));
const bytes=id=>readFile(new URL(`../../../assets/figure-eyes-v1/${id}.json`,import.meta.url));

test('model-matched LED eyes are visible while illustrated face drafts remain preserved and parked',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-led-catalog-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const packs=await createFigureEyePacks(dir),visible=(await packs.list()).items.map(item=>item.id);
  assert.equal(LED_PACK_IDS.length,24);
  for(const id of LED_PACK_IDS)assert.ok(visible.includes(id));
  for(const id of FACE_PACK_IDS){assert.ok(!visible.includes(id));assert.equal(catalog.find(item=>item.id===id).parked,true);assert.ok((await bytes(id)).length);}
  const specs=JSON.parse(await readFile(new URL('../../../scripts/figure-3d/led-eyes-v1/specs.json',import.meta.url)));
  const models=JSON.parse(await readFile(new URL('../figure-model-catalog.json',import.meta.url)));
  const superseded=new Set(models.map(item=>item.supersedes).filter(Boolean));
  assert.deepEqual(new Set(specs.map(item=>item.model)),new Set(['tecmon-original',...models.filter(item=>!superseded.has(item.id)).map(item=>item.id)]));
});

test('all shipped eye designs have pinned editable pixels and previews',async()=>{
  assert.deepEqual(catalog.map(x=>x.id),EYE_PACK_IDS);
  for(const item of catalog){
    const data=await bytes(item.id);assert.equal(data.length,item.size);assert.equal(createHash('sha256').update(data).digest('hex'),item.sha256);
    const pixels=Buffer.from(JSON.parse(data).pixels,'base64');assert.equal(pixels.length,48*32*4);assert.ok(pixels.some((v,i)=>i%4===3&&v>0));
    assert.ok((await readFile(new URL(item.id+'.png',publicDir))).length>0);
    if(LAYERED_PACK_IDS.includes(item.id))assert.match(item.url,new RegExp('/[a-f0-9]{40}/assets/figure-eyes-v1/'+item.id+'\\.json$'));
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
  assert.equal((await (await api('/api/figure-eyes')).json()).items.length,catalog.filter(item=>!item.parked).length);assert.equal(calls,0);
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

test('all layered faces and LED sets survive download, selection, editing, uninstall and restart',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-layered-faces-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const request=async url=>new Response(await bytes(new URL(url).pathname.split('/').at(-1).slice(0,-5)));
  const packs=await createFigureEyePacks(dir,{request}),paint=await createFigurePaint(dir);
  for(const id of LAYERED_PACK_IDS){
    await packs.install(id);const selected=packs.face(id),layers=cleanFaceLayers(selected.faceLayers);
    assert.ok(layers.talk);
    if(LED_PACK_IDS.includes(id)){
      assert.equal(layers.mouth,layers.talk);
      assert.ok(Buffer.from(layers.mouth,'base64').every(value=>value===0));
    }else assert.notEqual(layers.mouth,layers.talk);
    assert.equal(composeFaceLayers(Buffer.from(layers.eyes,'base64'),Buffer.from(layers.mouth,'base64')).toString('base64'),selected.face);
    await paint.set({version:1,pixels:Buffer.alloc(256*256*4).toString('base64'),face:selected.face,faceLayers:layers,model:{brightness:123}});
    selected.faceLayers.eyes='mutated';assert.notEqual(packs.face(id).faceLayers.eyes,'mutated','caller changed cached package');
    await packs.remove(id);
    const saved=(await createFigurePaint(dir)).get();assert.deepEqual(saved.faceLayers,layers);assert.equal(saved.model.brightness,123);
  }
});

test('layered downloads reject mismatched flattened faces, missing speech, noncanonical layers and unknown fields',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-invalid-faces-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const id=FACE_PACK_IDS[0],original=JSON.parse(await bytes(id));
  for(const mutate of [data=>{data.pixels=Buffer.alloc(6144).toString('base64');},data=>{delete data.faceLayers.talk;},data=>{data.faceLayers.eyes+='\n';},data=>{data.faceLayers.url='file:///anything';},data=>{data.path='anything';}]){
    const data=structuredClone(original);mutate(data);const input=Buffer.from(JSON.stringify(data));
    const changed=catalog.map(item=>item.id===id?{...item,size:input.length,sha256:createHash('sha256').update(input).digest('hex')}:item);
    const packs=await createFigureEyePacks(dir,{catalog:changed,request:async()=>new Response(input)});
    await assert.rejects(packs.install(id));assert.equal((await packs.list()).items.some(item=>item.id===id&&item.installed),false);
  }
  for(const url of [undefined,'https://evil.example/face.json',EYE_PACK_ROOT+id+'.json',catalog.find(item=>item.id===id).url+'?override=1']){
    const changed=catalog.map(item=>item.id===id?{...item,url}:item);
    await assert.rejects(createFigureEyePacks(dir,{catalog:changed}),/Gesichtsquelle/);
  }
});
