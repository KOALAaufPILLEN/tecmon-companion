import sharp from 'sharp';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';

const [sources,renders,preview,previousPreview]=process.argv.slice(2);
if(!sources||!renders||!preview)throw Error('Usage: package-led-eyes.mjs <native-sources> <native-renders> <local-preview>');
const sourceCommit='2f8a2fe23c1067b17dda00c0202448379ca29174';
const specs=JSON.parse(await readFile('scripts/figure-3d/led-eyes-v1/specs.json'));
const catalogFile='tools/cs2-companion/public/figure-eyes/catalog.json';
const catalog=JSON.parse(await readFile(catalogFile));
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const item of catalog)if(item.id.startsWith('face-'))item.parked=true;
await mkdir(preview,{recursive:true});
const proof=[];
for(const s of specs){
 const bytes=await readFile('assets/figure-eyes-v1/'+s.id+'.json');
 if(!bytes.equals(await readFile(path.join(sources,s.id+'.json'))))throw Error('Native source differs: '+s.id);
 const entry={id:s.id,name:s.name+' · LED',size:bytes.length,sha256:hash(bytes),url:`https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/${sourceCommit}/assets/figure-eyes-v1/${s.id}.json`};
 const existing=catalog.find(item=>item.id===s.id);
 if(existing&&JSON.stringify(existing)!==JSON.stringify(entry))throw Error('Published LED metadata differs: '+s.id);
 if(!existing)catalog.push(entry);
 const front=await readFile(path.join(renders,s.id+'-rest.png'));
 await writeFile('tools/cs2-companion/public/figure-eyes/'+s.id+'.png',front);
 for(const state of ['rest','blink'])await copyFile(path.join(renders,s.id+'-'+state+'.png'),path.join(preview,s.id+'-'+state+'.png'));
 await copyFile(path.join(sources,s.id+'-48x32.png'),path.join(preview,s.id+'-48x32.png'));
 proof.push({...s,sha256:entry.sha256,previewSha256:hash(front)});
}
await writeFile(catalogFile,JSON.stringify(catalog,null,2)+'\n');
await writeFile('scripts/figure-3d/led-eyes-v1/provenance.json',JSON.stringify({sourceCommit,method:'Existing native FigurePaintStudio.Template LED shapes and model-specific colours; remove template mouth pixels, then apply model-specific eye height; empty mouth/talk layers keep eye colour stable during speech. No image generation.',items:proof},null,2)+'\n');
const cards=specs.map(s=>`<article><h2>${s.name}</h2><img class="model" src="${s.id}-rest.png" data-rest="${s.id}-rest.png" data-blink="${s.id}-blink.png" alt="${s.name} mit LED-Augen"><p><span style="color:#${s.color}">◆ #${s.color}</span> · ${s.shape}</p><button>Blinzeln testen</button><a href="${s.id}-48x32.png" download>Augen-PNG</a></article>`).join('');
const html=`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TecMon · passende LED-Augen</title><style>body{background:#0d0e18;color:#eee;font:16px system-ui;margin:30px}h1,h2,a{color:#e8c573}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}article{background:#171321;border:1px solid #a78bfa;padding:18px}h2{font-size:20px}.model{width:100%;height:auto}button{background:#231b35;color:#eee;border:1px solid #a78bfa;padding:10px;margin-right:15px;cursor:pointer}a{font-size:14px}.hint{max-width:1000px;color:#c2b9d1}</style><h1>TecMon · passende LED-Augen</h1><p class="hint">24 Varianten auf den tatsächlichen 3D-Modellen. Klare LED-Formen wie vorher, farblich auf die Hülle abgestimmt. Keine zusätzlichen Münder. Augenfarbe bleibt beim Sprechen erhalten; Blinzeln und Blickbewegung bleiben aktiv. Die ausgearbeiteten Gesichter sind vorerst zurückgestellt und bleiben im <a href="../tecmon_faces_ready_v2/illustrated-faces-archive.html">Entwurfsarchiv</a>.</p><main>${cards}</main><script>for(const card of document.querySelectorAll('article')){const image=card.querySelector('img');card.querySelector('button').onclick=()=>{image.src=image.dataset.blink;setTimeout(()=>image.src=image.dataset.rest,180)}};</script></html>`;
await writeFile(path.join(preview,'index.html'),html);
if(previousPreview){
 const archive=path.join(previousPreview,'illustrated-faces-archive.html');
 try{await readFile(archive);}catch(error){if(error.code!=='ENOENT')throw error;await copyFile(path.join(previousPreview,'index.html'),archive);}
 const prefix=path.relative(previousPreview,preview).replaceAll('\\','/');
 const current=html.replace(/(src|data-rest|data-blink|href)="(led-[^"]+)"/g,(_,key,file)=>`${key}="${prefix}/${file}"`);
 await writeFile(path.join(previousPreview,'index.html'),current);
}
const tiles=await Promise.all(specs.map(async(s,i)=>({input:await sharp(path.join(renders,s.id+'-rest.png')).resize(300,203,{fit:'contain',background:'#100c1b'}).png().toBuffer(),left:i%4*300,top:Math.floor(i/4)*203})));
await sharp({create:{width:1200,height:1218,channels:4,background:'#100c1b'}}).composite(tiles).jpeg({quality:90}).toFile('docs/companion-0.75-review/led-eyes-models.jpg');
console.log('Packaged 24 model-specific LED sets; illustrated face revisions parked.');
