import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {cleanFigurePaint,composeFaceLayers,createFigurePaint} from '../figure-paint.mjs';
const empty=()=>Buffer.alloc(48*32*4),pixels=Buffer.alloc(256*256*4).toString('base64');
const layer=b=>b.toString('base64');
test('eyes, rest and speaking mouths survive save/restart/base switches without touching paint',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tecmon-layers-'));
 try{
  const eyes=empty(),mouth=empty(),talk=empty();eyes.set([200,90,255,255],16);mouth.set([50,150,240,128],16);talk.set([255,200,80,255],4*48*25);
  const faceLayers={eyes:layer(eyes),mouth:layer(mouth),talk:layer(talk)},flat=composeFaceLayers(eyes,mouth);
  assert.deepEqual([...flat.subarray(16,20)],[125,120,247,255]);
  const store=await createFigurePaint(dir);await store.set({version:1,pixels,faceLayers});
  assert.equal(store.get().face,layer(flat));assert.deepEqual(store.get().faceLayers,faceLayers);assert.equal(store.get().pixels,pixels);
  assert.deepEqual((await createFigurePaint(dir)).get(),store.get());
  await store.select('kaiju-v1');assert.equal(store.get().faceLayers,undefined);
  await store.set({version:1,baseModel:'kaiju-v1',pixels,faceLayers:{eyes:layer(talk),mouth:layer(empty())}});
  await store.select('tecmon-original');assert.deepEqual(store.get().faceLayers,faceLayers);
  const copy=store.get();copy.faceLayers.eyes='broken';assert.equal(store.get().faceLayers.eyes,layer(eyes));
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('strict bounded face layers reject invalid or inconsistent profiles',()=>{
 const good={eyes:layer(empty()),mouth:layer(empty())};
 for(const faceLayers of [null,[],{}, {...good,eyes:'x'}, {...good,mouth:layer(Buffer.alloc(8))}, {...good,talk:null},{...good,url:'https://example.com/image.png'}])assert.throws(()=>cleanFigurePaint({version:1,pixels,faceLayers}));
 const eyes=empty();eyes.set([1,2,3,255]);assert.throws(()=>cleanFigurePaint({version:1,pixels,face:layer(eyes),faceLayers:good}));
 const clean=cleanFigurePaint({version:1,pixels,faceLayers:good});assert.equal(clean.face,undefined);assert.deepEqual(clean.faceLayers,good);
 assert.equal(composeFaceLayers(empty(),empty()).equals(empty()),true);
 const a=empty(),b=empty();a.set([240,100,10,128]);b.set([30,50,250,100]);assert.deepEqual([...composeFaceLayers(a,b).subarray(0,4)],[122,72,145,178]);
});
