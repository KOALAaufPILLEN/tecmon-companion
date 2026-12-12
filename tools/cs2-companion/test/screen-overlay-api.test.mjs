import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { createCompanion } from '../server.mjs';

test('screen overlay can persist its look without CS2, still requires auth and cannot bypass region consent', async t => {
  const dir=await mkdtemp(path.join(tmpdir(),'tecmon-screen-overlay-'));
  await writeFile(path.join(dir,'games.json'),JSON.stringify({installed:{}}));
  const {server,token}=await createCompanion({dataDir:dir,detectTools:async()=>({})});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});});
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(body,authenticated=true)=>fetch(base+'/api/screen-chat/overlay',{method:'POST',headers:{'content-type':'application/json',...(authenticated?{'x-tecmon-token':token}:{})},body:JSON.stringify(body)});
  assert.equal((await post({look:{cover:true}},false)).status,401);
  const saved=await post({look:{cover:true,width:43,height:19,font:18},enabled:true,accept:999});
  assert.equal(saved.status,200);
  const state=await (await fetch(base+'/api/screen-chat',{headers:{'x-tecmon-token':token}})).json();
  assert.equal(state.chat.look.cover,true);assert.equal(state.chat.look.width,43);
  assert.equal(state.chat.look.height,19);assert.equal(state.chat.look.font,18);
  assert.equal(state.screen.enabled,false,'appearance does not enable screen capture');
  assert.equal((await post({move:true})).status,400,'no move without an enabled, marked game');
  const disk=JSON.parse(await readFile(path.join(dir,'chat-translate.json'),'utf8'));
  assert.equal(disk.look.height,19);assert.equal(disk.enabled,false);
});
