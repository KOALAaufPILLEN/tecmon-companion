import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {createCompanion} from '../server.mjs';
import {createFigureSkinPacks, SKIN_PACK_ROOT, SKIN_BASE_MODEL} from '../figure-skin-packs.mjs';
import {createFigurePaint, PACK_ATLAS_IDS} from '../figure-paint.mjs';

test('Gallery previews belong to the current renderer, model and pinned skin bytes', async () => {
  const root = new URL('../', import.meta.url);
  const read = file => readFile(new URL(file, root));
  const sha = bytes => createHash('sha256').update(bytes).digest('hex');
  const previews = JSON.parse(await read('public/figure-skins/previews.json'));
  const catalog = JSON.parse(await read('public/figure-skins/catalog.json'));
  const source = (await read('windows/TecMon.cs')).toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const renderer = source.slice(source.indexOf('sealed class FigureModel :'), source.indexOf('\n/*\n * Fadenkreuz-Overlay:'));
  const profiles = source.slice(source.indexOf('sealed class FigureEffects {'), source.indexOf('\nsealed class FigurePaintStudio :'));
  assert.equal(previews.modelSha256, sha(await read('windows/desktop-bot-model.zip')));
  const faces = source.slice(source.indexOf('  public static byte[] Template('),source.indexOf('  public static void ExportEyePacks('));
  assert.equal(previews.rendererSha256, sha(renderer + '\n' + profiles + '\n' + faces), 'Renderer changed: regenerate native previews and review them');
  assert.deepEqual(previews.camera, {yaw:35,pitch:0});
  assert.equal(previews.pixelParity, true);assert.equal(previews.classicParity, 15);
  assert.deepEqual(previews.items.map(x => x.id), PACK_ATLAS_IDS);
  for (const [i, item] of previews.items.entries()) {
    assert.equal(item.packageSha256, catalog[i].sha256);
    assert.equal(item.previewSha256, sha(await read(`public/figure-skins/${item.id}.jpg`)));
  }
});

async function fixture(request) {
  const dir = await mkdtemp(path.join(tmpdir(), 'tecmon-skin-packs-'));
  const bytes = Buffer.from([255, 216, 10, 20, 30, 255, 217]);
  const catalog = PACK_ATLAS_IDS.map(id => ({id, name:id, finish:2, size:bytes.length, sha256:createHash('sha256').update(bytes).digest('hex')}));
  const publicDir = pathToFileURL(dir + path.sep);
  for (const {id} of catalog) await writeFile(path.join(dir, id + '.jpg'), bytes);
  const paint = await createFigurePaint(dir);
  const options = {catalog, publicDir, paint, request:request ?? (async () => new Response(bytes))};
  return {dir, bytes, paint, options, packs:await createFigureSkinPacks(dir, options)};
}

test('Skin download verifies the pinned bytes and persists; browsing never downloads or changes painting', async () => {
  let calls=0;
  const f=await fixture(async (url, options) => {
    calls++; assert.equal(url, SKIN_PACK_ROOT+'kaiju-v2.jpg'); assert.equal(options.redirect,'error'); return new Response(f.bytes);
  });
  const list=await f.packs.list();
  assert.deepEqual(list.baseModel,SKIN_BASE_MODEL);
  assert.ok(list.items.every(item=>item.baseModel==='tecmon-original'));
  assert.equal(list.items.length,PACK_ATLAS_IDS.length);assert.equal(calls,0);assert.equal(f.paint.state().revision,0);
  await Promise.all([f.packs.install('kaiju-v2'),f.packs.install('kaiju-v2')]);assert.equal(calls,1);
  assert.equal((await createFigureSkinPacks(f.dir,f.options)).has('kaiju-v2'),true);
  assert.equal(f.packs.atlas('kaiju-v2').image,f.bytes.toString('base64'));
  assert.equal(f.paint.state().active,false,'download is not selection or saving');
  assert.throws(()=>f.packs.atlas('../../outside'));await assert.rejects(f.packs.install('https://example.com/x'));
});

test('Corrupt, oversized, failed and truncated packages are never installed; a retry succeeds', async () => {
  const f=await fixture(async () => new Response(Buffer.alloc(20)));
  await assert.rejects(f.packs.install('kaiju-v2'));assert.equal(f.packs.has('kaiju-v2'),false);
  for (const response of [new Response(f.bytes.subarray(0,4)),new Response(Buffer.from([255,216,0,0,0,255,217])),new Response('no',{status:404})]) {
    const packs=await createFigureSkinPacks(f.dir,{...f.options,request:async()=>response});
    await assert.rejects(packs.install('kaiju-v2'));assert.equal(packs.has('kaiju-v2'),false);
  }
  const packs=await createFigureSkinPacks(f.dir,{...f.options,request:async()=>new Response(f.bytes)});
  await packs.install('kaiju-v2');assert.equal(packs.has('kaiju-v2'),true);
  await writeFile(path.join(f.dir,'figure-skins','kaiju-v2.jpg'),'broken');
  assert.equal((await createFigureSkinPacks(f.dir,f.options)).has('kaiju-v2'),false);
});

test('Removal preserves custom pixels, eyes, strokes, global effects and other installed skins, including after restart', async () => {
  const f=await fixture();await f.packs.install('kaiju-v2');await f.packs.install('cyber-v2');
  const pixels=Buffer.alloc(256*256*4);pixels.set([1,2,3,255],0);
  const face=Buffer.alloc(48*32*4);face.set([4,5,6,255],0);
  const look={version:1,pixels:pixels.toString('base64'),face:face.toString('base64'),strokes:[{c:[1,2,3],w:2,p:[0,0,0,1,1,1]}],model:{brightness:120},parts:[{id:9,uv:'kaiju-v2',f:2},{id:11,uv:'cyber-v2',f:1}]};
  // Removal must be sequenced behind an outstanding save.
  await Promise.all([f.paint.set(look),f.packs.remove('kaiju-v2')]);
  const saved=(await createFigurePaint(f.dir)).get();
  assert.deepEqual(saved,{...look,parts:[{id:9,f:2},{id:11,f:1,uv:'cyber-v2'}]});
  assert.equal(f.packs.has('kaiju-v2'),false);assert.equal(f.packs.has('cyber-v2'),true);
  await assert.rejects(readFile(path.join(f.dir,'figure-skins','kaiju-v2.jpg')));
  await f.packs.remove('kaiju-v2');assert.equal(f.packs.has('cyber-v2'),true);
  await assert.rejects(f.packs.save(look),/Skin-Paket fehlt/);
  await f.packs.install('kaiju-v2');await f.packs.save(look);
  await Promise.all([f.packs.remove('kaiju-v2'),assert.rejects(f.packs.save(look),/Skin-Paket fehlt/)]);
  assert.ok(!f.paint.get().parts.some(part=>part.uv==='kaiju-v2'));
});

test('Local package API requires the session token and local origin; complete install, save and remove flow', async t => {
  const f=await fixture();let downloads=0;
  const {server,token}=await createCompanion({dataDir:f.dir,detectTools:async()=>({cs2:''}),skinPackOptions:{...f.options,request:async()=>{downloads++;return new Response(f.bytes);}}});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
  const base=`http://127.0.0.1:${server.address().port}`;
  const request=(route,body,headers={})=>fetch(base+route,{method:body===undefined?'GET':'POST',headers:{'x-tecmon-token':token,'content-type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
  assert.equal((await request('/api/figure-packs',undefined,{'x-tecmon-token':''})).status,401);
  assert.equal((await request('/api/figure-packs/install',{id:'kaiju-v2'},{origin:'https://example.com'})).status,403);
  assert.equal((await (await request('/api/figure-packs')).json()).items.length,PACK_ATLAS_IDS.length);assert.equal(downloads,0);
  assert.equal((await request('/api/figure-packs/install',{id:'../outside'})).status,400);
  assert.equal((await request('/api/figure-packs/install',{id:'kaiju-v2'})).status,200);assert.equal(downloads,1);
  const look={version:1,pixels:Buffer.alloc(256*256*4).toString('base64'),parts:[{id:9,uv:'kaiju-v2',f:2}]};
  assert.equal((await request('/api/figure-paint',look)).status,200);
  assert.equal((await request('/api/figure-packs/remove',{id:'kaiju-v2'})).status,200);
  assert.deepEqual((await (await request('/api/figure-paint')).json()).parts,[{id:9,f:2}]);
  assert.equal((await request('/api/figure-paint',look)).status,400);
});
