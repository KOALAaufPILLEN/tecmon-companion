import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createFigurePaint,cleanFigurePaint,cleanModelEffects,ATLAS_IDS,PART_COUNT,FINISHES} from '../figure-paint.mjs';
import {createStatsProgress} from '../stats-progress.mjs';
import {createDesktopSettings} from '../desktop-settings.mjs';

test('Update status replaces idle in the always-visible activity bar',async()=>{
 const context=vm.createContext({});vm.runInContext(await readFile(new URL('../public/activity.js',import.meta.url),'utf8'),context);
 const activity=progress=>context.TecMonActivity.activities({updates:{progress}});
 for(const phase of ['checking','waiting','download','verify','install','error']){
  const rows=activity({phase,message:'Update: Test',received:4,total:10});
  assert.equal(rows[0].kind,'update');assert.ok(rows.every(row=>row.kind!=='idle'));
  assert.equal(rows[0].progress,phase==='download'?40:null);
  assert.equal(rows[0].waiting,phase==='waiting');assert.equal(rows[0].error,phase==='error');
 }
});

test('Bemalung bleibt lokal erhalten, lehnt ungültige Daten ab, serialisiert Speichervorgänge',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-paint-')),store=await createFigurePaint(dir);
 const paint=Buffer.alloc(256*256*4);paint.set([240,180,35,255],200);
 await store.set({version:1,pixels:paint.toString('base64')});
 assert.equal(store.state().active,true);
 assert.equal((await createFigurePaint(dir)).get().pixels,paint.toString('base64'));
 assert.throws(()=>cleanFigurePaint({version:1,pixels:'file:///secrets'}));
 assert.throws(()=>cleanFigurePaint({version:1,pixels:'!'.repeat(349528)}));
 const clean={version:1,pixels:Buffer.alloc(256*256*4).toString('base64')};
 await Promise.all([store.set(clean),store.set({version:1,pixels:paint.toString('base64')})]);
 assert.equal((await createFigurePaint(dir)).get().pixels,paint.toString('base64'));
 const settings=await createDesktopSettings(dir);await settings.set({followMouse:true});
 assert.equal((await createDesktopSettings(dir)).get().followMouse,true);
});
test('Stats-Fortschritt wird bei fehlendem Browser-Heartbeat als pausiert erkannt',()=>{
 let now=100;const progress=createStatsProgress(()=>now);
 progress.update('a',{id:'run-a',phase:'analyzing',total:2,completed:0,percent:30,secret:'nicht anzeigen'});
 assert.equal(progress.state()[0].paused,false);assert.ok(!JSON.stringify(progress.state()).includes('secret'));
 now+=31000;assert.equal(progress.state()[0].paused,true);
 assert.throws(()=>progress.update('a',{id:'run-a',phase:'analyzing',total:2,completed:3}));
 progress.update('a',{id:'run-a',phase:'error',total:2,completed:0});assert.equal(progress.state()[0].paused,false);
});
test('Footer trennt wartende Stats, echte Analyse und gleichzeitiges Video',async()=>{
 const context={};vm.runInNewContext(await readFile(new URL('../public/activity.js',import.meta.url),'utf8'),context);
 const activities=context.TecMonActivity.activities;
 assert.match(activities({backlog:{open:2}})[0].text,/wartet auf den Browser/);
 const rows=activities({statsActivity:[{phase:'analyzing',total:2,completed:1,percent:60}],jobs:[{status:'branding'}]});
 assert.equal(rows.length,2);assert.equal(rows[0].progress,60);assert.equal(rows[1].progress,null);
 assert.match(activities({statsActivity:[{phase:'analyzing',paused:true}]})[0].text,/Keine aktuelle Rückmeldung/);
});
test('Eigene Augen: optional, festes Format, leere Augen = Original',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-face-')),store=await createFigurePaint(dir);
 const pixels=Buffer.alloc(256*256*4).toString('base64'),face=Buffer.alloc(48*32*4);
 await store.set({version:1,pixels,face:face.toString('base64')});
 assert.equal(store.get().face,undefined);assert.equal(store.state().active,false);
 face.set([255,80,200,255],0);
 await store.set({version:1,pixels,face:face.toString('base64')});
 assert.equal(store.state().active,true);assert.equal(store.state().face,true);
 assert.equal((await createFigurePaint(dir)).get().face,face.toString('base64'));
 assert.throws(()=>cleanFigurePaint({version:1,pixels,face:'abc'}));
 assert.throws(()=>cleanFigurePaint({version:1,pixels,face:Buffer.alloc(48*32*4+3).toString('base64')}));
});
test('Mausblick: neuer Standard an, Altdateien bekommen ihn einmal',async()=>{
 const {writeFile}=await import('node:fs/promises');
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-look-'));
 await writeFile(path.join(dir,'desktop.json'),JSON.stringify({followMouse:false,quality:'low'}));
 const settings=await createDesktopSettings(dir);assert.equal(settings.get().followMouse,true);assert.equal(settings.get().quality,'low');
 await settings.set({followMouse:false});
 assert.equal((await createDesktopSettings(dir)).get().followMouse,false,'selbst abgeschaltet bleibt aus');
});
test('3D-Striche: nur Zahlen in festen Grenzen, bleiben gespeichert',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-strokes-')),store=await createFigurePaint(dir);
 const pixels=Buffer.alloc(256*256*4).toString('base64'),whisker={c:[255,255,255],w:2,p:[0.5,0.1,0.9,1.2,0.15,1.0004]};
 await store.set({version:1,pixels,strokes:[whisker]});
 assert.equal(store.state().active,true);assert.equal(store.state().strokes,1);
 assert.deepEqual((await createFigurePaint(dir)).get().strokes,[{c:[255,255,255],w:2,p:[0.5,0.1,0.9,1.2,0.15,1]}]);
 for(const bad of [[{...whisker,p:[0,0,0]}],[{...whisker,p:[0,0,0,9,0,0]}],[{...whisker,c:[1,2]}],[{...whisker,w:40}],[{...whisker,p:[0,0,0,'1',0,0]}],[{...whisker,fx:11}],[{...whisker,fx:"glow"}],Array(65).fill(whisker)])
  assert.throws(()=>cleanFigurePaint({version:1,pixels,strokes:bad}));
 await store.set({version:1,pixels,strokes:[{...whisker,fx:2},{...whisker,fx:0}]});
 assert.equal(store.get().strokes[0].fx,2);assert.equal(store.get().strokes[1].fx,undefined);
 await store.set({version:1,pixels,strokes:[]});assert.equal(store.get().strokes,undefined);assert.equal(store.state().active,false);
});
test('Malstudio 0.57: Teile, Muster, Teilmaske und neue Effekte nur in festen Grenzen',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-parts-')),store=await createFigurePaint(dir);
 const pixels=Buffer.alloc(256*256*4).toString('base64'),pp=Buffer.alloc(256*256);pp[5]=3;
 const whisker={c:[255,255,255],w:2,p:[0.5,0.1,0.9,1.2,0.15,1]};
 await store.set({version:1,pixels,pp:pp.toString('base64'),parts:[{id:2,pt:'kaiju',ps:3,gl:8,f:2},{id:6,c:[0,200,255],gl:5,f:0},{id:5}],
  strokes:[{...whisker,fx:10,fs:8,sp:2,tp:1,c2:[255,0,0]},{...whisker,fs:5,sp:5,tp:0}]});
 assert.equal(store.state().active,true);assert.equal(store.state().parts,2);
 const saved=(await createFigurePaint(dir)).get();
 assert.deepEqual(saved.parts,[{id:2,f:2,pt:'kaiju',ps:3,gl:8},{id:6,c:[0,200,255]}]);
 assert.deepEqual(saved.strokes,[{...whisker,fx:10,fs:8,sp:2,tp:1,c2:[255,0,0]},whisker]);
 assert.equal(saved.pp,pp.toString('base64'));
 await store.set({version:1,pixels,parts:[{id:1,c:[1,2,3]}]});assert.equal(store.state().active,true,'nur eingefärbt zählt als aktiv');
 const bad=Buffer.alloc(256*256);bad[0]=21;
 for(const input of [{pp:bad.toString('base64')},{pp:'abc'},{parts:[{id:0,c:[1,2,3]}]},{parts:[{id:21}]},{parts:[{id:2,pt:'../x.jpg'}]},{parts:[{id:2,f:20}]},
  {parts:[{id:2,ps:9}]},{parts:[{id:2,gl:11}]},{parts:[{id:2},{id:2,c:[1,1,1]}]},{parts:[{id:2,c:'#fff'}]},
  {strokes:[{...whisker,fx:11}]},{strokes:[{...whisker,fs:0}]},{strokes:[{...whisker,sp:11}]},{strokes:[{...whisker,tp:3}]},{strokes:[{...whisker,c2:[1,2]}]}])
  assert.throws(()=>cleanFigurePaint({version:1,pixels,...input}),undefined,JSON.stringify(input).slice(0,80));
});

test('UV-Designs und einzelne Materialien bleiben nach Neustart erhalten; keine fremden Assets',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-uv-')),store=await createFigurePaint(dir);
 const pixels=Buffer.alloc(256*256*4).toString('base64');
 const parts=[{id:9,f:2,uv:'kaiju'},{id:10,f:2,uv:'kaiju'},{id:11,f:1,uv:'kaiju'},{id:12,f:1,uv:'kaiju'},{id:18,c:[0,100,150]}];
 await store.set({version:1,pixels,parts});
 assert.deepEqual((await createFigurePaint(dir)).get(),{version:1,pixels,parts});
 assert.equal(store.state().active,true);
 for(const uv of ['../kaiju','https://example.com/skin.png','unknown',4,null])
  assert.throws(()=>cleanFigurePaint({version:1,pixels,parts:[{id:9,uv}]}));
 await store.set({version:1,pixels,parts:[]});
 assert.equal(store.state().active,false);
});

test('Native Flächen und feste Atlas-Kennungen stimmen mit dem Speicherdienst überein',async()=>{
 const source=await readFile(new URL('../windows/TecMon.cs',import.meta.url),'utf8');
 const finishes=source.match(/string\[\] Finishes=\{([^}]+)\}/)[1].match(/"[^"]*"/g);
 assert.equal(finishes.length,FINISHES);
 assert.equal(source.match(/string\[\] FinishHints=\{([^}]+)\}/)[1].match(/"[^"]*"/g).length,FINISHES);
 assert.equal(cleanModelEffects({finish:13}).finish,13);assert.equal(cleanModelEffects({finish:19}).finish,19);
 const names=source.match(/string\[\] PartNames=\{([^}]+)\}/)[1].match(/"[^"]*"/g);
 const ids=JSON.parse('['+source.match(/string\[\] AtlasIds=\{([^}]+)\}/)[1]+']');
 assert.equal(names.length,PART_COUNT);
 assert.deepEqual(ids,ATLAS_IDS);
});

test('Modelleffekte allein aktivieren die Figur und überstehen Speichern, Neustart und Rücksetzen',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-model-fx-')),store=await createFigurePaint(dir);
 const pixels=Buffer.alloc(256*256*4).toString('base64');
 const model={brightness:145,contrast:110,saturation:80,glow:125,finish:6,roughness:35,metal:12,rim:40};
 await store.set({version:1,pixels,model});
 assert.equal(store.state().active,true);
 assert.deepEqual((await createFigurePaint(dir)).get().model,model);
 for(const invalid of [{brightness:251},{brightness:-1},{brightness:50.5},{contrast:201},{saturation:201},{glow:301},{finish:20},{roughness:101},{metal:-2},{rim:101},{brightness:'100'},{finish:true},{shader:'x'},{toString:1},[],'bad'])
  assert.throws(()=>cleanFigurePaint({version:1,pixels,model:invalid}));
 await store.set({version:1,pixels,model:{brightness:100,contrast:100,saturation:100,glow:100,finish:0,roughness:-1,metal:-1,rim:0}});
 assert.equal(store.state().active,false);assert.equal(store.get().model,undefined);
});
