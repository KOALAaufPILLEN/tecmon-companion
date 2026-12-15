import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {once} from 'node:events';
import {FIGURE_BASE_MODELS,figureBaseModel,verifyFigureModel,createFigureModel} from '../figure-model.mjs';
import {createFigurePaint,cleanFigurePaint} from '../figure-paint.mjs';
import {createCompanion} from '../server.mjs';
import {readBaseModelPackage} from '../../../scripts/assemble-base-models.mjs';

const pixels=Buffer.alloc(256*256*4).toString('base64');

test('Fixed base-model IDs bind runtime packages, geometry budgets and immutable repository sources',async()=>{
  assert.equal(new Set(FIGURE_BASE_MODELS.map(x=>x.id)).size,FIGURE_BASE_MODELS.length);
  for(const item of FIGURE_BASE_MODELS){
    assert.match(item.url,/^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[a-f0-9]{40}\//);
    assert.ok(item.size<12*1024*1024);
    if(item.id!=='tecmon-original'){assert.equal(item.file,item.id+'.zip');assert.ok(item.triangles<=40000);assert.equal(item.textureSize,1024);}
    const data=await readBaseModelPackage(item);assert.equal(verifyFigureModel(data,item),data);
    const changed=Buffer.from(data);changed[100]^=1;assert.throws(()=>verifyFigureModel(changed,item),/Prüfsumme/);
  }
  assert.throws(()=>figureBaseModel('../outside'),/Unbekannt/);
  assert.throws(()=>cleanFigurePaint({version:1,pixels,baseModel:'tiger-v1',parts:[{id:2,uv:'kaiju-v3'}]}),/UV-Skin/);
});

test('Model switch/download → native state → separate saved paint; stale studio saves cannot cross UV layouts',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'tecmon-bases-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const requests=[];let fail='';
  const {server,token}=await createCompanion({dataDir:dir,detectTools:async()=>({}),figureModelOptions:{root:path.join(dir,'app'),request:async url=>{
    const item=FIGURE_BASE_MODELS.find(item=>(item.parts??[item]).some(part=>part.url===url));assert.ok(item,'Non-catalogue URL requested');
    const part=(item.parts??[item]).find(part=>part.url===url);if(url===item.url)requests.push(item.id);
    if(item.id===fail)throw new Error('offline');return new Response(item.parts?await readFile(new URL('../../../assets/figure-models-v1/'+part.file,import.meta.url)):await readBaseModelPackage(item));
  }}});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=async(route,body)=>{
    const response=await fetch(base+route,{method:body===undefined?'GET':'POST',headers:{'x-tecmon-token':token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const json=await response.json();return {status:response.status,json};
  };
  assert.notEqual((await fetch(base+'/api/figure-model/select',{method:'POST',headers:{'content-type':'application/json'},body:'{"id":"tiger-v1"}'})).status,200);
  const preview=await fetch(base+'/figure-models/tiger-v1.png');assert.equal(preview.status,200);assert.equal(preview.headers.get('content-type'),'image/png');
  assert.equal((await call('/api/figure-model')).json.id,'tecmon-original');assert.equal(requests.length,0);
  assert.equal((await call('/api/figure-paint',{version:1,pixels,model:{brightness:123}})).status,200);
  assert.equal((await call('/api/figure-model/select',{id:'tiger-v1'})).status,200);
  let state=(await call('/api/state')).json;assert.equal(state.figureModel.id,'tiger-v1');assert.equal(state.figurePaint.baseModel,'tiger-v1');assert.equal(state.figurePaint.active,false);
  assert.equal((await call('/api/figure-paint',{version:1,pixels})).status,400,'Stale original studio cannot overwrite tiger');
  assert.equal((await call('/api/figure-paint',{version:1,pixels,baseModel:'tiger-v1',model:{brightness:145}})).status,200);
  const runtime={key:state.desktop.menuKey,modifier:state.desktop.menuModifier,registered:false,studio:true,baseModel:'tiger-v1'};
  assert.equal((await call('/api/desktop/runtime',runtime)).status,200);
  assert.equal((await call('/api/figure-model/select',{id:'dragon-v1'})).status,400,'Open studio must protect pending image placements');
  await call('/api/desktop/runtime',{...runtime,studio:false});
  fail='dragon-v1';assert.equal((await call('/api/figure-model/select',{id:fail})).status,400);assert.equal((await call('/api/figure-model')).json.id,'tiger-v1','Failed download changes active model');
  assert.equal((await call('/api/figure-model/select',{id:'tecmon-original'})).status,200);
  assert.equal((await call('/api/figure-paint')).json.model.brightness,123);
  await call('/api/figure-model/select',{id:'tiger-v1'});
  assert.equal((await call('/api/figure-paint')).json.model.brightness,145);
  assert.equal(requests.filter(id=>id==='tiger-v1').length,1,'Installed model is downloaded twice');
  assert.equal((await createFigurePaint(dir)).get().model.brightness,145,'Selected base and its paint survive restart');
  assert.equal((await call('/api/figure-model/select',{id:'../secret'})).status,400);
});


test('A broken source part is discarded; one deadline covers all parts and only the final verified ZIP is installed',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'tecmon-part-check-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const item=figureBaseModel('tiger-v1');let corrupt=true;const signals=[];
  const model=await createFigureModel(dir,{active:()=>item.id,request:async(url,options)=>{
    signals.push(options.signal);const part=item.parts.find(part=>part.url===url);assert.ok(part);
    const bytes=await readFile(new URL('../../../assets/figure-models-v1/'+part.file,import.meta.url));if(corrupt)bytes[30]^=1;return new Response(bytes);
  }});
  await assert.rejects(model.install(),/Prüfsumme/);assert.equal(model.state().installed,false);
  await assert.rejects(readFile(path.join(dir,'figure-model',item.file)),{code:'ENOENT'});
  corrupt=false;signals.length=0;await model.install();assert.equal(new Set(signals).size,1);assert.equal(signals.length,item.parts.length);
  assert.ok((await readFile(path.join(dir,'figure-model',item.file))).equals(await readBaseModelPackage(item)));
});

test('new UV revisions keep old packages and paint profiles addressable without migrating a user design',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'tecmon-revisions-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const paint=await createFigurePaint(dir),model=await createFigureModel(dir,{active:()=>paint.state().baseModel});
  const state=model.state();
  for(const item of FIGURE_BASE_MODELS.filter(item=>item.supersedes)){
    const old=figureBaseModel(item.supersedes);assert.notEqual(item.sha256,old.sha256);
    assert.ok(state.items.find(x=>x.id===old.id).archived);
    assert.ok(state.items.findIndex(x=>x.id===item.id)<state.items.findIndex(x=>x.id===old.id));
    await paint.select(old.id);await paint.set({version:1,pixels,baseModel:old.id,model:{brightness:137}});
    await paint.select(item.id);assert.equal(paint.get().model,undefined);
    await paint.set({version:1,pixels,baseModel:item.id,model:{brightness:111}});
    await paint.select(old.id);assert.equal(paint.get().model.brightness,137);
    await paint.select(item.id);assert.equal(paint.get().model.brightness,111);
  }
});


test('model and matching face selection is optional, preserves custom profiles, and fails before switching',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'tecmon-model-face-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  let failEyes=false,eyeDownloads=0;
  const {server,token}=await createCompanion({dataDir:dir,detectTools:async()=>({}),figureModelOptions:{root:path.join(dir,'app'),request:async url=>{
    const item=FIGURE_BASE_MODELS.find(item=>(item.parts??[item]).some(part=>part.url===url));
    const part=(item.parts??[item]).find(part=>part.url===url);return new Response(item.parts?await readFile(new URL('../../../assets/figure-models-v1/'+part.file,import.meta.url)):await readBaseModelPackage(item));
  }},eyePackOptions:{request:async url=>{
    eyeDownloads++;if(failEyes)throw new Error('Eyes offline');
    return new Response(await readFile(new URL('../../../assets/figure-eyes-v1/'+new URL(url).pathname.split('/').at(-1),import.meta.url)));
  }}});
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
  const call=async(route,body)=>{const r=await fetch(`http://127.0.0.1:${server.address().port}`+route,{method:body===undefined?'GET':'POST',headers:{'x-tecmon-token':token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,data:await r.json()};};
  const catalog=JSON.parse(await readFile(new URL('../public/figure-eyes/catalog.json',import.meta.url)));
  const models=(await call('/api/figure-model')).data.items;
  for(const item of models)if(item.id!=='tecmon-original')assert.ok(catalog.some(face=>face.id===item.facePack&&!face.parked),'Missing recommended face '+item.id);
  assert.equal((await call('/api/figure-model/select',{id:'kaiju-v2',withFace:true})).status,200);
  let look=(await call('/api/figure-paint')).data;
  const kaiju=JSON.parse(await readFile(new URL('../../../assets/figure-eyes-v1/led-kaiju-v2.json',import.meta.url)));
  assert.deepEqual(look.faceLayers,kaiju.faceLayers);assert.equal(eyeDownloads,1);
  const ownFace=JSON.parse(await readFile(new URL('../../../assets/figure-eyes-v1/alien-v1.json',import.meta.url))).pixels;
  await call('/api/figure-paint',{version:1,baseModel:'kaiju-v2',pixels,face:ownFace,model:{brightness:137}});
  const own=(await call('/api/figure-paint')).data;
  await call('/api/figure-model/select',{id:'wolf-v1',withFace:false});assert.equal((await call('/api/figure-paint')).data.face,undefined);assert.equal(eyeDownloads,1);
  await call('/api/figure-model/select',{id:'kaiju-v2',withFace:true});assert.deepEqual((await call('/api/figure-paint')).data,own);
  failEyes=true;assert.equal((await call('/api/figure-model/select',{id:'dragon-v2',withFace:true})).status,400);
  assert.equal((await call('/api/figure-model')).data.id,'kaiju-v2');assert.deepEqual((await call('/api/figure-paint')).data,own);
  assert.equal((await call('/api/figure-model/select',{id:'wolf-v1',withFace:'yes'})).status,400);
  assert.equal((await call('/api/figure-model/select',{id:'tecmon-original',withFace:true})).status,200);
  assert.equal((await call('/api/figure-paint')).data.face,undefined,'Original must retain its built-in native face');
});
