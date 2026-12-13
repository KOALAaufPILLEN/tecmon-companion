import {readFile,mkdir,writeFile,rename,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {FIGURE_BASE_MODELS,verifyFigureModel,verifyFigureModelPart} from '../tools/cs2-companion/figure-model.mjs';

const root=new URL('../assets/figure-models-v1/',import.meta.url);
export async function readBaseModelPackage(item){
  if(!item.parts)return verifyFigureModel(await readFile(new URL('../tools/cs2-companion/windows/desktop-bot-model.zip',import.meta.url)),item);
  const chunks=[];
  for(const part of item.parts)chunks.push(verifyFigureModelPart(await readFile(new URL(part.file,root)),part));
  return verifyFigureModel(Buffer.concat(chunks),item);
}
export async function assembleBaseModels(directory){
  await mkdir(directory,{recursive:true});
  for(const item of FIGURE_BASE_MODELS.slice(1)){
    const bytes=await readBaseModelPackage(item),target=path.join(directory,item.file),temp=target+'.'+randomUUID()+'.tmp';
    try{await writeFile(temp,bytes,{flag:'wx'});await rename(temp,target);}finally{await unlink(temp).catch(()=>{});}
  }
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  if(process.argv.length!==3)throw new Error('Usage: node scripts/assemble-base-models.mjs <output-directory>');
  await assembleBaseModels(path.resolve(process.argv[2]));
  console.log('Verified runtime models assembled in '+path.resolve(process.argv[2]));
}
