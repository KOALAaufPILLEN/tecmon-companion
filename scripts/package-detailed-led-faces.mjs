import sharp from 'sharp';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const [sources,renders,sourceCommit]=process.argv.slice(2);
if(!sources||!renders||!/^[a-f0-9]{40}$/.test(sourceCommit??''))throw Error('Provide locked PNG sources, native renders and the immutable source commit.');
const specs=JSON.parse(await readFile('scripts/figure-3d/led-eyes-v2/specs.json'));
const file='tools/cs2-companion/public/figure-eyes/catalog.json',catalog=JSON.parse(await readFile(file));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const entry of catalog)if(entry.id.startsWith('face-')||entry.id.startsWith('led-')&&entry.id.endsWith('-v1'))entry.parked=true;
const proof=[];
for(const s of specs){
 if(s.model==='tecmon-original')throw Error('The active original TecMon face must remain unchanged.');
 const bytes=await readFile('assets/figure-eyes-v1/'+s.id+'.json');
 if(!bytes.equals(await readFile(path.join(sources,s.id+'.json'))))throw Error('Source differs: '+s.id);
 const entry={id:s.id,name:s.name+' · LED',size:bytes.length,sha256:hash(bytes),url:`https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/${sourceCommit}/assets/figure-eyes-v1/${s.id}.json`};
 const old=catalog.find(item=>item.id===s.id);if(old&&JSON.stringify(old)!==JSON.stringify(entry))throw Error('Published LED metadata differs: '+s.id);if(!old)catalog.push(entry);
 const render=await readFile(path.join(renders,s.id+'-rest.png'));
 const thumbnail=await sharp(render).resize(240,162,{fit:'contain',background:{r:16,g:12,b:27,alpha:0}}).png().toBuffer();
 await writeFile('tools/cs2-companion/public/figure-eyes/'+s.id+'.png',thumbnail);
 proof.push({...s,sha256:entry.sha256,previewSha256:hash(thumbnail),nativeRestSha256:hash(render),nativeTalkSha256:hash(await readFile(path.join(renders,s.id+'-talk.png')))});
}
await writeFile(file,JSON.stringify(catalog,null,2)+'\n');
await writeFile('scripts/figure-3d/led-eyes-v2/provenance.json',JSON.stringify({sourceCommit,tool:'built-in image_gen',originalTecMon:'Excluded. Active original face and built-in original eyes retained.',pixelLock:JSON.parse(await readFile('scripts/figure-3d/led-eyes-v2/pixel-lock.json')),items:proof},null,2)+'\n');
console.log('Packaged 23 detailed LED faces, parked all older LED/illustrated drafts, original TecMon preserved.');
