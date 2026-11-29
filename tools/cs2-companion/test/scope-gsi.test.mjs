import test from 'node:test';
import assert from 'node:assert/strict';
import { createScopeGsi } from '../scope-gsi.mjs';
import { cleanOverlayOptions, createOverlaySettings, OVERLAY_NOTICE_VERSION } from '../crosshair.mjs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createCompanion } from '../server.mjs';
import { createGsiSettings } from '../gsi-config.mjs';
import { once } from 'node:events';
const own = (name='weapon_awp') => ({provider:{appid:730,steamid:'123'},map:{name:'de_mirage'},player:{steamid:'123',activity:'playing',team:'CT',state:{health:100},weapons:{weapon_0:{name,state:'active'},weapon_1:{name:'weapon_ssg08',state:'holstered'}}}});
test('scope follows only own active sniper and expires missing GSI',()=>{
  let now=0; const scope=createScopeGsi(()=>now);
  assert.equal(scope.state().active,false);
  for(const name of ['weapon_awp','weapon_ssg08','weapon_scar20','weapon_g3sg1']) {scope.ingest(own(name));assert.equal(scope.state().active,true);}
  scope.ingest(own('weapon_knife'));assert.equal(scope.state().active,false);
  scope.ingest(own());now=6000;assert.equal(scope.state().active,false);
  scope.ingest(own());scope.clear();assert.equal(scope.state().active,false);
});
test('scope rejects spectator, dead, menu, malformed and ambiguous states',()=>{
  const scope=createScopeGsi();
  for(const mutate of [p=>p.player.steamid='456',p=>p.player.state.health=0,p=>p.player.activity='menu',p=>delete p.map,p=>p.player.team='SPECTATOR',p=>delete p.player.weapons,p=>p.provider.appid=570,p=>p.player.weapons.weapon_1.state='active']){
    scope.ingest(own());const p=own();mutate(p);scope.ingest(p);assert.equal(scope.state().active,false);
  }
  for(const p of [null,{},[],{provider:{appid:730,steamid:'123'}}]) {scope.ingest(p);assert.equal(scope.state().active,false);}
});
test('custom overlay hotkey and sniper opt-in persist without enabling overlay',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-scope-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const settings=await createOverlaySettings(dir);
  await settings.configure({hotkey:'G',hotkeyModifier:'Alt',autoSniper:true});
  const saved=(await createOverlaySettings(dir)).get();
  assert.equal(saved.hotkey,'G');assert.equal(saved.hotkeyModifier,'Alt');assert.equal(saved.autoSniper,true);assert.equal(saved.enabled,false);
  await assert.rejects(settings.set(true,0),/Hinweis/);await settings.set(true,OVERLAY_NOTICE_VERSION);
  assert.equal(cleanOverlayOptions({hotkey:'SendKeys()',hotkeyModifier:'exec',autoSniper:'true'}).autoSniper,false);
  assert.equal(cleanOverlayOptions({hotkey:'F11'}).hotkeyModifier,'ControlAlt','legacy shortcut preserved');
});
test('authenticated GSI reaches native state without bypassing overlay consent',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-scope-api-'));
  const gsi=await createGsiSettings(dir);
  await gsi.setEnabled(false);
  const {server,token}=await createCompanion({dataDir:dir,detectTools:async()=>({})});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});});
  const base=`http://127.0.0.1:${server.address().port}`;
  const send=(route,data,headers={})=>fetch(base+route,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)});
  const auth={'x-tecmon-token':token};
  assert.equal((await send('/gsi',own())).status,401);
  const payload={...own(),auth:{token:gsi.token}};
  assert.equal((await send('/gsi',payload)).status,200);
  let state=await (await fetch(base+'/api/state',{headers:auth})).json();
  assert.equal(state.overlay.sniperActive,true);assert.equal(state.overlay.enabled,false);
  assert.equal((await send('/api/crosshair/profile',{overlay:{autoSniper:true}},auth)).status,200);
  assert.equal((await send('/gsi',{...payload,player:{...payload.player,state:{health:0}}})).status,200);
  state=await (await fetch(base+'/api/state',{headers:auth})).json();assert.equal(state.overlay.sniperActive,false);
  assert.equal((await send('/gsi',payload,{origin:'https://example.org'})).status,403);
});
