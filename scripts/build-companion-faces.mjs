import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
// Reuse fixed jaw pixels for rest/speech, rather than regenerate either state.
// Usage: node scripts/build-companion-faces.mjs <local-source-and-output-directory>
const root=process.argv[2];if(!root)throw Error('Provide the local face directory containing sources/.');
const W=1536,H=1024,lipRow=792,gap=88;
const specs=[['classic','01_classic_tecmon','Classic'],['dragon','02_dragon_red_gold','Dragon'],['skull','03_skull_rune','Skull'],['kaiju','04_kaiju_violet','Kaiju'],['tiger','05_tiger_plush','Tiger'],['cyber','06_cyber_sentinel','Cyber'],['bone-dragon','07_bone_dragon','Bone Dragon'],['amethyst','08_amethyst_crystal','Amethyst'],['orbit','09_orbit_space','Orbit'],['sabertooth','10_sabertooth_tiger','Sabertooth']];
const hash=b=>createHash('sha256').update(b).digest('hex');
async function bbox(pipeline){
 const {data,info}=await pipeline.ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let left=info.width,top=info.height,right=-1,bottom=-1;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>16){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 if(right<left)throw Error('Empty transparent tile');
 return {left,top,width:right-left+1,height:bottom-top+1};
}
async function jaw(input,rect){
 const tile=await sharp(input).extract(rect).png().toBuffer();const box=await bbox(sharp(tile));
 let art=await sharp(tile).extract(box).png().toBuffer();const meta=await sharp(art).metadata();
 const scale=Math.min(640/meta.width,240/meta.height);
 art=await sharp(art).resize(Math.round(meta.width*scale),Math.round(meta.height*scale)).png().toBuffer();
 const {data,info}=await sharp(art).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let peak=0,max=-1;
 for(let y=0;y<info.height;y++){let sum=0;for(let x=0;x<info.width;x++)sum+=data[(y*info.width+x)*4+3];if(sum>max){max=sum;peak=y;}}
 return {art,width:info.width,height:info.height,peak};
}
async function canvas(layers){return sharp({create:{width:W,height:H,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(layers).png().toBuffer();}
const manifest={format:'tecmon-local-face-assets',version:1,width:W,height:H,runtimeWidth:48,runtimeHeight:32,method:'One upper-jaw PNG reused unchanged. One lower-jaw PNG reused unchanged and translated down for speech. No independent tooth regeneration between states.',items:[]};
for(const [key,folder,name] of specs){
 const [eyesSource,jawSource]=await Promise.all([readFile(path.join(root,'sources',key+'-eyes.png')),readFile(path.join(root,'sources',key+'-jaws.png'))]);
 const dir=path.join(root,folder);await mkdir(dir,{recursive:true});
 if(!(await sharp(eyesSource).metadata()).hasAlpha)throw Error(key+' eyes lack alpha');
 const eyes=await sharp(eyesSource).resize(W,H,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).ensureAlpha().png().toBuffer();
 const m=await sharp(jawSource).metadata();if(!m.hasAlpha)throw Error(key+' jaws lack alpha');
 const half=Math.floor(m.width/2);
 const upper=await jaw(jawSource,{left:0,top:0,width:half,height:m.height});
 const lower=await jaw(jawSource,{left:half,top:0,width:m.width-half,height:m.height});
 const up={input:upper.art,left:Math.round((W-upper.width)/2),top:lipRow-upper.peak};
 const low={input:lower.art,left:Math.round((W-lower.width)/2),top:lipRow-lower.peak};
 // The closed upper lip occludes the lower teeth. Reuse the same lower jaw,
 // revealing it when it moves down; never put its tips above the upper lip.
 const lowerCanvas=await canvas([low]);
 const visibleLower=await sharp(lowerCanvas).extract({left:0,top:lipRow,width:W,height:H-lipRow}).png().toBuffer();
 const rest=await canvas([{input:visibleLower,left:0,top:lipRow},up]),talk=await canvas([{...low,top:low.top+gap},up]);
 const fullRest=await sharp(eyes).composite([{input:rest}]).png().toBuffer(),fullTalk=await sharp(eyes).composite([{input:talk}]).png().toBuffer();
 const files={'eyes.png':eyes,'mouth-rest.png':rest,'mouth-talk.png':talk,'face-rest.png':fullRest,'face-talk.png':fullTalk,'upper-jaw.png':upper.art,'lower-jaw.png':lower.art};
 for(const [file,bytes] of Object.entries(files))await writeFile(path.join(dir,file),bytes);
 for(const [file,bytes] of [['eyes',eyes],['mouth-rest',rest],['mouth-talk',talk],['face-rest',fullRest],['face-talk',fullTalk]])await sharp(bytes).resize(48,32).png().toFile(path.join(dir,file+'-48x32.png'));
 manifest.items.push({id:key,name,folder,sourceEyeSha256:hash(eyesSource),sourceJawSha256:hash(jawSource),upper:{sha256:hash(upper.art),left:up.left,top:up.top,width:upper.width,height:upper.height},lower:{sha256:hash(lower.art),left:low.left,restTop:low.top,talkTop:low.top+gap,width:lower.width,height:lower.height},files:Object.fromEntries(Object.entries(files).map(([file,bytes])=>[file,{sha256:hash(bytes),size:bytes.length}]))});
 console.log('built '+key);
}
await writeFile(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const cards=manifest.items.map(item=>`<article><h2>${item.name}</h2><div class="face"><img src="${item.folder}/eyes.png" alt="${item.name} eyes"><img class="mouth" data-rest="${item.folder}/mouth-rest.png" data-talk="${item.folder}/mouth-talk.png" src="${item.folder}/mouth-rest.png" alt="${item.name} mouth"></div><button class="talk">Sprechen testen</button><button class="pixel">48 × 32 testen</button><p><a href="${item.folder}/eyes.png" download>Augen</a> · <a href="${item.folder}/mouth-rest.png" download>Ruhemund</a> · <a href="${item.folder}/mouth-talk.png" download>Sprechmund</a></p></article>`).join('');
await writeFile(path.join(root,'index.html'),`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TecMon · Gesichter testen</title><style>body{background:#0d0e18;color:#eee;font:16px system-ui;margin:30px}h1,h2,a{color:#e8c573}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px}article{background:#171321;border:1px solid #a78bfa;padding:18px}h2{font-size:20px;margin-top:0}.face{position:relative;aspect-ratio:3/2;background:#090710}.face img{position:absolute;width:100%;height:100%;object-fit:contain}button{border:1px solid #a78bfa;background:#231b35;color:#eee;padding:10px;margin:12px 8px 0 0;cursor:pointer}button[aria-pressed=true]{background:#e8c573;color:#111}a{font-size:14px}p{line-height:1.6}.hint{max-width:1000px;color:#c2b9d1}</style><h1>TecMon · Gesichter testen</h1><p class="hint">Augen, Ruhemund und Sprechmund sind transparente PNGs auf derselben 3:2-Fläche. Im Malstudio die Option „PNG enthält die ganze Gesichtsfläche“ eingeschaltet lassen. Der Sprechmund verwendet dieselben Kieferteile; nur der Unterkiefer bewegt sich. „48 × 32“ zeigt die aktuelle Auflösung im Companion.</p><main>${cards}</main><script>for(const card of document.querySelectorAll('article')){let speaking=false,frame=false,pixel=false;const imgs=[...card.querySelectorAll('img')],mouth=card.querySelector('.mouth');const source=(p)=>pixel?p.replace('.png','-48x32.png'):p;const update=()=>{imgs[0].src=source(imgs[0].getAttribute('src').replace('-48x32.png','.png'));mouth.src=source(speaking&&frame?mouth.dataset.talk:mouth.dataset.rest);imgs.forEach(i=>i.style.imageRendering=pixel?'pixelated':'auto')};card.querySelector('.talk').onclick=e=>{speaking=!speaking;e.target.setAttribute('aria-pressed',String(speaking));e.target.textContent=speaking?'Sprechen stoppen':'Sprechen testen';frame=false;update()};card.querySelector('.pixel').onclick=e=>{pixel=!pixel;e.target.setAttribute('aria-pressed',String(pixel));update()};setInterval(()=>{if(speaking){frame=!frame;update()}},200)}</script></html>`);
await writeFile(path.join(root,'README.txt'),`TecMon faces — local editable PNG assets\n\nOpen index.html to compare rest and speaking.\nEach design: eyes.png, mouth-rest.png, mouth-talk.png.\nUse the full-face alignment option in Malstudio > Gesicht entwerfen.\nface-rest.png / face-talk.png are combined previews, not separate layers.\nThe -48x32 files preview the current Companion resolution.\nupper-jaw.png / lower-jaw.png are reusable source pieces, not full-face uploads.\nBoth mouth states use exactly the same upper/lower source pixels; only lower-jaw position changes.\nSource images/prompts and SHA-256 provenance remain in sources/ and manifest.json.\nOriginal user files were not replaced.\n`);
console.log('Ready designs: '+manifest.items.length);
