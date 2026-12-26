import test from 'node:test';
import assert from 'node:assert/strict';
import {planRetention, pruneReleases, verifyRepositoryAssets} from '../../../scripts/prune-releases.mjs';
import {readFile} from 'node:fs/promises';
import {requiresBundledArtwork} from '../../../scripts/release-policy.mjs';

const releases = (count = 5) => Array.from({length: count}, (_, i) => ({
  id: 1000 - i, tag_name: i === 0 ? 'v0.69.1' : `v0.68.${1000-i}`,
  draft: false, prerelease: false, published_at: new Date(Date.UTC(2026, 11, 6) - i * 60000).toISOString(),
  assets: i ? [] : ['TecMon-Companion-Setup-0.69.1.exe', 'TecMon-Companion-Update-0.69.1.exe', 'TecMon-Companion-Update.json'].map(name => ({name, state:'uploaded', size:1})),
}));
function github(items, {changeLatest = false, failDelete = false, assetsDisappearAt = Infinity} = {}) {
  const calls = []; let latestCalls = 0;
  return {calls, request: async (url, options) => {
    calls.push([options.method, url]);
    const parsed = new URL(url), endpoint = parsed.pathname.replace('/repos/KOALAaufPILLEN/tecmon-companion', '');
    if (endpoint === '/releases/latest') {
      latestCalls++;
      return Response.json(changeLatest && latestCalls > 1 ? {...items[0], id:9999}
        : latestCalls >= assetsDisappearAt ? {...items[0], assets:items[0].assets.slice(1)} : items[0]);
    }
    if (endpoint === '/releases') {
      const start = (Number(parsed.searchParams.get('page')) - 1) * 100;
      return Response.json(items.slice(start, start + 100));
    }
    const item = items.find(item => `/releases/${item.id}` === endpoint);
    assert.ok(item, `Unexpected request ${url}`);
    if (options.method === 'DELETE') return new Response(null, {status:failDelete ? 500 : 204});
    return Response.json(item);
  }};
}
test('Retention keeps three newest published releases, excludes drafts and protects Latest', () => {
  const items = releases();
  const plan = planRetention([items[4], {...items[0],id:2000,draft:true}, ...items.slice(0,4)],items[0].id);
  assert.deepEqual(plan.keep.map(x=>x.id), [1000,999,998]);
  assert.deepEqual(plan.remove.map(x=>x.id), [997,996]);
  assert.throws(()=>planRetention(items,items[4].id),/Latest/);
  assert.throws(()=>planRetention([...items,items[0]],1000),/duplicate/);
  assert.throws(()=>planRetention([{...items[0],tag_name:'unknown'}],1000),/Unrecognised/);
  assert.equal(planRetention([...items.slice(0,3), {...items[4],tag_name:'v.0.3.1'}],1000).remove[0].tag_name,'v.0.3.1');
});
test('Historical installer rebuilds skip only the new artwork requirement; 0.69.1+ must check it', () => {
  for (const version of ['0.13.0','0.68.5','0.69.0','v0.69.0']) assert.equal(requiresBundledArtwork(version),false,version);
  for (const version of ['0.69.1','v0.69.1','0.69.2','0.70.0','1.0.0']) assert.equal(requiresBundledArtwork(version),true,version);
});
test('Latest losing an uploaded asset stops cleanup before the first or next DELETE even with the same ID/tag', async () => {
  for (const assetsDisappearAt of [2,3]) {
    const mock=github(releases(),{assetsDisappearAt});
    await assert.rejects(pruneReleases({...mock,token:'test-token',apply:true,verifyAssets:async()=>{},log:()=>{}}),/Latest release is incomplete/);
    assert.equal(mock.calls.filter(([method])=>method==='DELETE').length,assetsDisappearAt - 2);
  }
});
test('Retention reads all pages before deleting, validates assets, deletes only release IDs and keeps tags', async () => {
  const mock = github(releases(101)); let verified = false;
  const plan = await pruneReleases({...mock, token:'test-token',apply:true,log:()=>{},verifyAssets:async()=>{
    assert.equal(mock.calls.filter(([method])=>method==='DELETE').length,0);
    assert.ok(mock.calls.some(([,url])=>url.endsWith('page=2'))); verified = true;
  }});
  assert.ok(verified);
  assert.equal(plan.remove.length,98);
  assert.deepEqual(mock.calls.filter(([method])=>method==='DELETE').map(([,url])=>Number(url.split('/').at(-1))),plan.remove.map(x=>x.id));
  assert.ok(mock.calls.every(([,url])=>!url.includes('/git/')));
});
test('Dry run and fewer than four releases never delete', async () => {
  for (const [items,apply] of [[releases(),false],[releases(3),true]]) {
    const mock=github(items);
    await pruneReleases({...mock,token:'test-token',apply,verifyAssets:async()=>{},log:()=>{}});
    assert.equal(mock.calls.filter(([method])=>method==='DELETE').length,0);
  }
});
test('Old or incomplete latest, missing replacement files and a changing Latest stop cleanup', async () => {
  for (const kind of ['old','incomplete','unavailable','changed']) {
    const items=releases();
    if(kind==='old')items[0].tag_name='v0.69.0';
    if(kind==='incomplete')items[0].assets=[];
    const mock=github(items,{changeLatest:kind==='changed'});
    await assert.rejects(pruneReleases({...mock,token:'test-token',apply:true,log:()=>{},verifyAssets:async()=>{if(kind==='unavailable')throw Error('missing');}}));
    assert.equal(mock.calls.filter(([method])=>method==='DELETE').length,0);
  }
});
test('A GitHub deletion error stops instead of deleting further releases', async () => {
  const mock=github(releases(),{failDelete:true});
  await assert.rejects(pruneReleases({...mock,token:'test-token',apply:true,verifyAssets:async()=>{},log:()=>{}}),/HTTP 500/);
  assert.equal(mock.calls.filter(([method])=>method==='DELETE').length,1);
});
test('Repository replacement files must match the pinned branding, animation and model bytes', async () => {
  const request = async url => new Response(await readFile(new URL('../' + url.split('/tools/cs2-companion/')[1],import.meta.url)));
  await verifyRepositoryAssets(request);
  await assert.rejects(verifyRepositoryAssets(async()=>new Response('changed')),/Prüfsumme/);
  await assert.rejects(verifyRepositoryAssets(async()=>new Response(null,{status:404})),/unavailable/);
  // 503 wird begrenzt wiederholt, 404 und falsche Prüfsummen nie.
  const waits = [], wait = async ms => { waits.push(ms); };
  let busy = 2;
  await verifyRepositoryAssets(async (...args) => busy-- > 0 ? new Response('busy',{status:503}) : request(...args), wait);
  assert.deepEqual(waits,[5000,15000]);
  waits.length = 0;
  await assert.rejects(verifyRepositoryAssets(async()=>new Response(null,{status:503}),wait),/unavailable: 503/);
  assert.equal(waits.length,3);
  waits.length = 0;
  await assert.rejects(verifyRepositoryAssets(async()=>new Response(null,{status:404}),wait),/unavailable: 404/);
  assert.equal(waits.length,0);
});
