import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {verifyFigureModel} from '../tools/cs2-companion/figure-model.mjs';

const [mode,argument]=process.argv.slice(2);
const assets=new URL('../assets/figure-models-v1/',import.meta.url);
const metadata=new URL('source-metadata-0.75.json',assets);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
if(mode==='prepare'){
 const reports=JSON.parse(await readFile(path.join(argument,'release-models.json'),'utf8'));
 if(reports.length!==23||new Set(reports.map(item=>item.id)).size!==23)throw Error('Expected 23 reviewed model packages.');
 await mkdir(assets,{recursive:true});
 const models=[];
 for(const item of reports){
  if(!/^[a-z0-9-]{1,40}$/.test(item.id)||item.file!==item.id+'.zip'||item.uvLayout!=='isolated-visor-v3')throw Error('Unreviewed model layout: '+item.id);
  const bytes=verifyFigureModel(await readFile(path.join(argument,item.file)),item),parts=[];
  for(let offset=0,index=1;offset<bytes.length;offset+=393216,index++){
   const chunk=bytes.subarray(offset,offset+393216),file=item.id+'.'+String(index).padStart(2,'0')+'.part',target=new URL(file,assets);
   let old;try{old=await readFile(target);}catch(error){if(error.code!=='ENOENT')throw error;}
   if(old&&!old.equals(chunk))throw Error('Published source part differs: '+file);
   if(!old)await writeFile(target,chunk,{flag:'wx'});
   parts.push({file,size:chunk.length,sha256:digest(chunk)});
  }
  models.push({...item,parts});
 }
 const bytes=JSON.stringify(models,null,2)+'\n';let old;try{old=await readFile(metadata,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
 if(old&&old!==bytes)throw Error('Source metadata already exists with different bytes.');
 if(!old)await writeFile(metadata,bytes,{flag:'wx'});
 console.log('Prepared 23 bounded source packages. Commit assets before pinning the catalogue.');
}else if(mode==='pin'){
 if(!/^[a-f0-9]{40}$/.test(argument))throw Error('Expected a full immutable source commit.');
 const models=JSON.parse(execFileSync('git',['show',argument+':assets/figure-models-v1/source-metadata-0.75.json'],{encoding:'utf8'}));
 const file=new URL('../tools/cs2-companion/figure-model-catalog.json',import.meta.url),catalog=JSON.parse(await readFile(file,'utf8'));
 for(const item of models){
  const prefix='https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/'+argument+'/assets/figure-models-v1/';
  const entry={...item,url:prefix+item.parts[0].file,parts:item.parts.map(part=>({...part,url:prefix+part.file}))};
  const existing=catalog.find(candidate=>candidate.id===item.id);
  if(existing&&JSON.stringify(existing)!==JSON.stringify(entry))throw Error('Published catalogue entry cannot change: '+item.id);
  if(!existing)catalog.push(entry);
 }
 await writeFile(file,JSON.stringify(catalog,null,2)+'\n');
 const eyesFile=new URL('../tools/cs2-companion/public/figure-eyes/catalog.json',import.meta.url),eyes=JSON.parse(await readFile(eyesFile,'utf8'));
 for(const item of eyes.filter(item=>item.id.startsWith('face-'))){
  const stored=execFileSync('git',['show',argument+':assets/figure-eyes-v1/'+item.id+'.json']);
  if(digest(stored)!==item.sha256||stored.length!==item.size)throw Error('Face package missing from source commit: '+item.id);
  const url='https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/'+argument+'/assets/figure-eyes-v1/'+item.id+'.json';
  if(item.url&&item.url!==url)throw Error('Published face URL cannot change: '+item.id);item.url=url;
 }
 await writeFile(eyesFile,JSON.stringify(eyes,null,2)+'\n');
 console.log('Catalogue pinned to '+argument);
}else throw Error('Usage: node scripts/package-base-models.mjs prepare <review-directory> | pin <source-commit>');
