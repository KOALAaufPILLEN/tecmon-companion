import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {composeFaceLayers} from '../tools/cs2-companion/figure-paint.mjs';
const root='scripts/figure-3d/led-eyes-v2',output=process.argv[2];
if(!output)throw Error('Usage: build-detailed-led-eyes.mjs <native-source-output>');
const sourceNames=['source.png','source-with-brows.png','source-brows-feline.png'];
const sources=await Promise.all(sourceNames.map(name=>readFile(path.join(root,name))));
const metas=await Promise.all(sources.map(source=>sharp(source).metadata()));
if(metas.some(meta=>!meta.hasAlpha))throw Error('Sprite sheet must be transparent.');
const mouthSource=await readFile(path.join(root,'source-mouths.png')),mouthMeta=await sharp(mouthSource).metadata();
const fangSource=await readFile(path.join(root,'source-mouths-fangs.png')),fangMeta=await sharp(fangSource).metadata();
if(!mouthMeta.hasAlpha)throw Error('Mouth sheet must be transparent.');
const old=JSON.parse(await readFile('scripts/figure-3d/led-eyes-v1/specs.json'));
const browCells=new Set([3,5,7,8,10,20,21,22,23,24]);
const felineBrowCells=new Set([5,7,8,22,23,24]);
const fangCells=new Set([3,7,8,10,20,22,24]);
const specs=old.map((s,i)=>({...s,id:s.id.replace(/v1$/,'v2'),spriteCell:i+1,brows:browCells.has(i+1),fangs:fangCells.has(i+1),maxEyeWidth:9,maxEyeHeight:browCells.has(i+1)?9:7,eyeCentres:s.model==='tiger-v2'?[17,30]:s.model==='wolf-v1'?[13,34]:[15,32],mouthY:['tiger-v2','skull-v1'].includes(s.model)?21:22})).filter(s=>s.model!=='tecmon-original');
function bounds(tile,x0,x1){
 const w=tile.info.width,h=tile.info.height,seen=new Uint8Array(w*h),groups=[];
 for(let y=0;y<h;y++)for(let x=x0;x<x1;x++){
  const start=y*w+x;if(seen[start]||tile.data[start*4+3]<128)continue;
  const queue=[start];seen[start]=1;const g={area:0,minX:x,maxX:x,minY:y,maxY:y};
  for(let n=0;n<queue.length;n++){
   const p=queue[n],px=p%w,py=Math.floor(p/w);g.area++;g.minX=Math.min(g.minX,px);g.maxX=Math.max(g.maxX,px);g.minY=Math.min(g.minY,py);g.maxY=Math.max(g.maxY,py);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const xx=px+dx,yy=py+dy,q=yy*w+xx;if(xx<x0||xx>=x1||yy<0||yy>=h||seen[q]||tile.data[q*4+3]<128)continue;
    seen[q]=1;queue.push(q);
   }
  }groups.push(g);
 }
 groups.sort((a,b)=>b.area-a.area);const main=groups[0];if(!main)throw Error('Empty generated eye');
 const result={...main},height=main.maxY-main.minY+1,width=main.maxX-main.minX+1;
 for(const g of groups.slice(1))if(g.area>=Math.max(4,main.area*0.02)&&g.minX>=main.minX-width/3&&g.maxX<=main.maxX+width/3&&g.minY>=main.minY-height*0.65&&g.maxY<=main.maxY+height/5){
  result.minX=Math.min(result.minX,g.minX);result.maxX=Math.max(result.maxX,g.maxX);result.minY=Math.min(result.minY,g.minY);result.maxY=Math.max(result.maxY,g.maxY);
 }return result;
}
await mkdir(output,{recursive:true});const proof=[];
for(let i=0;i<specs.length;i++){
 const s=specs[i],cell=s.spriteCell-1;let bytes;
 {
  const sourceIndex=felineBrowCells.has(s.spriteCell)?2:browCells.has(s.spriteCell)?1:0;
  const source=sources[sourceIndex],meta=metas[sourceIndex];
  const left=Math.round(cell%4*meta.width/4),right=Math.round((cell%4+1)*meta.width/4),top=Math.round(Math.floor(cell/4)*meta.height/6),bottom=Math.round((Math.floor(cell/4)+1)*meta.height/6);
  const tile=await sharp(source).extract({left,top,width:right-left,height:bottom-top}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const eyes=Buffer.alloc(6144);
  let leftEye;
  for(let side=0;side<2;side++){
   const x0=side?Math.floor(tile.info.width/2):0,x1=side?tile.info.width:Math.floor(tile.info.width/2);
   const {minX,minY,maxX,maxY}=bounds(tile,x0,x1);
   const eye=await sharp(tile.data,{raw:{width:tile.info.width,height:tile.info.height,channels:4}}).extract({left:minX,top:minY,width:maxX-minX+1,height:maxY-minY+1}).resize(s.maxEyeWidth,s.maxEyeHeight,{fit:'inside',kernel:'nearest'}).png({palette:true,colours:16,dither:0}).toBuffer();
   const sampled=await sharp(eye).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   const pixels=side?leftEye:sampled;if(!side)leftEye=pixels;
   const ox=s.eyeCentres[side]-Math.floor(pixels.info.width/2),oy=13+s.offsetY-Math.floor(pixels.info.height/2)-(s.brows?1:0);
   for(let y=0;y<pixels.info.height;y++)for(let x=0;x<pixels.info.width;x++){
    const a=(y*pixels.info.width+(side?pixels.info.width-1-x:x))*4,b=((oy+y)*48+ox+x)*4;
    if(pixels.data[a+3]>=128){eyes[b]=pixels.data[a];eyes[b+1]=pixels.data[a+1];eyes[b+2]=pixels.data[a+2];eyes[b+3]=255;}
   }
  }
  const ml=Math.round(cell%4*mouthMeta.width/4),mr=Math.round((cell%4+1)*mouthMeta.width/4),mt=Math.round(Math.floor(cell/4)*mouthMeta.height/6),mb=Math.round((Math.floor(cell/4)+1)*mouthMeta.height/6);
  const mouthTile=await sharp(mouthSource).extract({left:ml,top:mt,width:mr-ml,height:mb-mt}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const lips=[];
  for(let side=0;side<2;side++){
   const x0=side?Math.floor(mouthTile.info.width/2):0,x1=side?mouthTile.info.width:Math.floor(mouthTile.info.width/2);
   const b=bounds(mouthTile,x0,x1);
   const lip=await sharp(mouthTile.data,{raw:{width:mouthTile.info.width,height:mouthTile.info.height,channels:4}}).extract({left:b.minX,top:b.minY,width:b.maxX-b.minX+1,height:b.maxY-b.minY+1}).resize(8,2,{kernel:'nearest'}).png({palette:true,colours:16,dither:0}).toBuffer();
   const pixels=await sharp(lip).ensureAlpha().raw().toBuffer();for(let i=3;i<pixels.length;i+=4)pixels[i]=pixels[i]>=128?255:0;lips.push(pixels);
  }
  const mouth=Buffer.alloc(6144),talk=Buffer.alloc(6144),[upper,lower]=lips;
  for(let x=0;x<8;x++){
   let last=-1,first=-1;for(let y=0;y<2;y++){if(upper[(y*8+x)*4+3])last=y;if(first<0&&lower[(y*8+x)*4+3])first=y;}
   if(last>=0&&first>=0){const start=s.mouthY+last,gap=Math.round((s.fangs?3:2)*Math.sin(Math.PI*x/7));
    for(let y=start+1;y<start+gap;y++)talk.set([7,5,14,255],(y*48+20+x)*4);
    for(let y=0;y<2;y++){const p=(y*8+x)*4;if(lower[p+3])talk.set(lower.subarray(p,p+4),((start+gap+y-first)*48+20+x)*4);}
   }
  }
  for(let y=0;y<2;y++)for(let x=0;x<8;x++){const p=(y*8+x)*4;if(upper[p+3]){const to=((s.mouthY+y)*48+20+x)*4;mouth.set(upper.subarray(p,p+4),to);talk.set(upper.subarray(p,p+4),to);}}
  if(s.fangs){
   const fl=Math.round(cell%4*fangMeta.width/4),fr=Math.round((cell%4+1)*fangMeta.width/4),ft=Math.round(Math.floor(cell/4)*fangMeta.height/6),fb=Math.round((Math.floor(cell/4)+1)*fangMeta.height/6);
   const tile=await sharp(fangSource).extract({left:fl,top:ft,width:fr-fl,height:fb-ft}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   const b=bounds(tile,0,Math.floor(tile.info.width/2));
   const fang=await sharp(tile.data,{raw:{width:tile.info.width,height:tile.info.height,channels:4}}).extract({left:b.minX,top:b.minY,width:b.maxX-b.minX+1,height:b.maxY-b.minY+1}).resize(8,4,{kernel:'nearest'}).ensureAlpha().raw().toBuffer();
   for(const x of [2,5]){
    let sample;let best=-1;
    for(let y=2;y<4;y++)for(let xx=x-1;xx<=x+1;xx++){const p=(y*8+xx)*4;if(fang[p+3]>=128){const light=fang[p]+fang[p+1]+fang[p+2];if(light>best){best=light;sample=Buffer.from([fang[p],fang[p+1],fang[p+2],255]);}}}
    if(!sample)throw Error('Generated fang missing: '+s.id);
    mouth.set(sample,((s.mouthY+2)*48+20+x)*4);talk.set(sample,((s.mouthY+2)*48+20+x)*4);talk.set(sample,((s.mouthY+3)*48+20+x)*4);
   }
  }
  const faceLayers={eyes:eyes.toString('base64'),mouth:mouth.toString('base64'),talk:talk.toString('base64')};
  bytes=Buffer.from(JSON.stringify({format:'tecmon-face-layers',version:1,pixels:composeFaceLayers(eyes,mouth).toString('base64'),faceLayers})+'\n');
 }
 const pixels=Buffer.from(JSON.parse(bytes).faceLayers.eyes,'base64');
 await writeFile(path.join(output,s.id+'.json'),bytes);
 await sharp(pixels,{raw:{width:48,height:32,channels:4}}).png().toFile(path.join(output,s.id+'-48x32.png'));
 const pack=JSON.parse(bytes);
 for(const [name,value] of [['mouth-rest',pack.faceLayers.mouth],['mouth-talk',pack.faceLayers.talk],['face-rest',pack.pixels],['face-talk',composeFaceLayers(pixels,Buffer.from(pack.faceLayers.talk,'base64')).toString('base64')]])await sharp(Buffer.from(value,'base64'),{raw:{width:48,height:32,channels:4}}).png().toFile(path.join(output,s.id+'-'+name+'-48x32.png'));
 proof.push({...s,sha256:createHash('sha256').update(bytes).digest('hex')});
}
await writeFile(path.join(root,'specs.json'),JSON.stringify(specs,null,2)+'\n');
await writeFile(path.join(root,'pixel-lock.json'),JSON.stringify({canvas:[48,32],alpha:[0,255],scaling:'nearest-neighbour only',individualEyeLimits:[9,9],mouthLimits:[8,6],mouthAnimation:'Identical upper lip and fixed fang-root pixels in both states; the same lower lip is revealed with fixed corners and centre shifted by two or three rows. Fang tips reveal the same source colour.',sources:{...Object.fromEntries(sources.map((source,i)=>[sourceNames[i],createHash('sha256').update(source).digest('hex')])),'source-mouths.png':createHash('sha256').update(mouthSource).digest('hex'),'source-mouths-fangs.png':createHash('sha256').update(fangSource).digest('hex')},classic:'Original TecMon is excluded; its currently active face and built-in original eyes are not replaced.',items:proof},null,2)+'\n');
console.log('Built 23 detailed LED revisions; original TecMon excluded.');
