import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { createCompanion } from "../server.mjs";
import { atlasList, atlasJob, atlasPhoto, createAtlas, ATLAS_MAPS, ATLAS_COUNTS } from "../lineup-atlas.mjs";
import { cleanLineupJob, cleanProLineups, createLineupPractice, techniqueText } from "../lineup-practice.mjs";

test("Die Wurfarten unterscheiden Laufen, Stehen und Luftphase ohne erfasste Sprungtaste", () => {
  const air = atlasJob("de_anubis", [99], 10);
  const label = techniqueText(cleanLineupJob(air).lineups[0]);
  assert.match(label, /in der Luft/);
  assert.doesNotMatch(label, /stehend|Sprungwurf/);
  assert.deepEqual(atlasList("de_anubis")[98].styles, []);
  assert.deepEqual(atlasList("de_mirage")[49].styles, ["run", "jump"]);
});

test("Die Kistenposition bleibt auch bei älteren Importen und in der Statistik gesperrt", () => {
  const job = atlasJob("de_dust2", [1], 10);
  const box = { ...job.lineups[0], from: [-492.2, -228, 0.1], count: 2, players: 1 };
  assert.throws(() => cleanLineupJob({ ...job, lineups: [box] }));
  assert.deepEqual(cleanLineupJob({ ...job, lineups: [box, ...job.lineups] }), job);
  const pro = cleanProLineups({ version: 1, poses: { de_dust2: [box], de_mirage: [box] } });
  assert.equal(pro.maps.de_dust2, undefined);
  assert.equal(pro.maps.de_mirage.length, 1);
});

test("Sieben Karten und 4.188 eindeutige feste Dateien, nur erreichbare Würfe zum Üben", () => {
  const urls = new Set(), blocked = [];
  assert.equal(ATLAS_MAPS.length,7);
  for (const map of ATLAS_MAPS) for (const [i,row] of atlasList(map).entries()) {
    const n=i+1;
    assert.equal(row.point.id,n);
    assert.ok([...row.point.from,...row.point.to].every(v=>Number.isFinite(v)&&v>=0&&v<=1024));
    assert.ok(row.keys.length && row.steps.length && row.views.length===3);
    if (!row.practice) {
      blocked.push([map,n]);
      assert.throws(()=>atlasJob(map,[1,n],10));
    } else {
      const job = atlasJob(map,[n],10);
      assert.deepEqual(cleanLineupJob(job),job);
    }
    for (let view=0;view<3;view++) {
      const f=atlasPhoto(map,n,view);
      assert.ok(f.bytes>0&&f.bytes<=120*1024);
      assert.match(f.sha256,/^[a-f0-9]{64}$/);
      assert.match(f.url,/^https:\/\/raw\.githubusercontent\.com\/KOALAaufPILLEN\/tecmon-companion\/[0-9a-f]{40}\/([a-z0-9]+)\/\1-\d{2,3}-(aim|target|alternate)\.webp$/);
      urls.add(f.url);
    }
  }
  assert.equal(urls.size,4188);
  assert.deepEqual(blocked,[["de_dust2",8],["de_dust2",147]]);
  for(const ids of [null,[],[1,1],[0],[600],["1"],[2.2],Array.from({length:11},(_,i)=>i+1)])assert.throws(()=>atlasJob("de_mirage",ids,10));
  assert.throws(()=>atlasList("__proto__"));
  assert.throws(()=>atlasPhoto("de_mirage",1,"../demo"));
});

test("Auswahl schreibt die gewählte Reihenfolge. Nur ansehen und ungültige Zeilen ändern nichts",async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),"tm-atlas-")), cfg=path.join(dir,"cfg");
  await mkdir(cfg);
  const api=await createLineupPractice({dir,cfgDir:()=>cfg,request:async()=>{throw Error("Kein Netzwerk")}});
  const result=await api.selectThrows("de_mirage",[50,2,18]);
  assert.equal(result.count,3); assert.ok(result.written);
  const job=JSON.parse(await readFile(path.join(dir,"lineup-practice.json"),"utf8"));
  assert.deepEqual(job,atlasJob("de_mirage",[50,2,18],10));
  // Das bestehende cfg-Format setzt die Füße eine Einheit über den gemessenen Boden.
  assert.match(await readFile(path.join(cfg,"tecmon_lineup_1.cfg"),"utf8"),/setpos 1234 -1129 -208\nsetang -21.5 -169.2 0/);
  atlasList("de_dust2");
  assert.throws(()=>api.selectThrows("de_dust2",[8,147]));
  assert.equal(api.state().map,"de_mirage");
  assert.equal(api.state().lineups.length,3);
  assert.equal((await api.selectThrows("de_ancient",[1])).count,1);
});

test("Nur geprüfte Vorschauen nach Anforderung, keine freien Adressen oder Umleitungen, begrenzte Wiederholungen",async()=>{
  const png=Buffer.from([137,80,78,71,13,10,26,10]), map="de_mirage";
  let calls=0,now=1,allowed=true;
  const atlas=createAtlas({
    allowed:()=>allowed,now:()=>now,timeout:5000,retryMs:1000,localRadar:()=>"",radarUrl:()=>"https://tecmon.online/radar",
    radars:{[map]:{bytes:png.length,sha256:createHash("sha256").update(png).digest("hex")}},
    request:async(url,settings)=>{calls++;assert.equal(settings.redirect,"error");return new Response(png);},
    readLimited:async r=>Buffer.from(await r.arrayBuffer()),
  });
  await assert.rejects(atlas.preview({map:"../../evil",view:"radar"}));assert.equal(calls,0);
  const radar=await atlas.preview({map,view:"radar"});
  assert.deepEqual(atlas.bytes(radar),png);
  await atlas.preview({map,view:"radar"});assert.equal(calls,1);
  const args={map,view:0,n:50};
  await assert.rejects(atlas.preview(args),/Bildprüfung/);await assert.rejects(atlas.preview(args),/später/);
  assert.equal(calls,2);now+=1200;await assert.rejects(atlas.preview(args));assert.equal(calls,3);
  atlas.clear();assert.equal(atlas.bytes(radar),undefined);allowed=false;
  await assert.rejects(atlas.preview(args));assert.equal(calls,3);
});

test("Lokale API verlangt das Sitzungstoken und nimmt nur IDs aus der gewählten Karte an",async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),"tm-atlas-api-"));
  const {server,token}=await createCompanion({dataDir:path.join(dir,"data"),detectTools:async()=>({cs2:""}),webFetch:async()=>new Response(null,{status:503})});
  server.listen(0,"127.0.0.1");await once(server,"listening");
  t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
  const base="http://127.0.0.1:"+server.address().port;
  const local=(url,body)=>fetch(base+url,{method:body?"POST":"GET",headers:{"x-tecmon-token":token,"content-type":"application/json"},body:body?JSON.stringify(body):undefined});
  const list="/api/lineups/atlas?map=de_mirage";
  const menu=(await (await local("/api/lineups")).json()).lineups.atlasMaps;
  assert.deepEqual(menu,ATLAS_COUNTS);
  assert.equal(Object.values(menu).reduce((a,b)=>a+b,0),1396);
  for(const [map,count] of Object.entries(menu)){
    assert.equal(count,atlasList(map).length);
    const preview=await fetch(base+"/lineup-maps/"+map+".webp");
    assert.equal(preview.status,200);
    assert.match(preview.headers.get("content-type"),/^image\/webp/);
    assert.equal(Buffer.from(await preview.arrayBuffer()).toString("ascii",8,12),"WEBP");
  }
  assert.equal((await fetch(base+"/lineup-maps/de_unknown.webp")).status,401);
  assert.equal((await local("/lineup-maps/de_unknown.webp")).status,404);
  assert.equal((await fetch(base+list)).status,401);
  assert.equal((await fetch(base+"/lineup-atlas/mirage-01-aim.webp")).status,404);
  assert.equal((await (await local(list)).json()).rows.length,204);
  assert.equal((await local("/api/lineups/atlas/apply",{map:"de_dust2",ids:[147]})).status,400);
  const result=await local("/api/lineups/atlas/apply",{map:"de_mirage",ids:[50,2]});
  assert.equal(result.status,200);assert.equal((await result.json()).count,2);
});
