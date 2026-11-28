import {mkdir, readFile, writeFile, rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
export const PAINT_SIZE = 256;
export function cleanFigurePaint(input) {
  if (input?.version !== 1 || typeof input.pixels !== 'string' || input.pixels.length !== 349528) throw new Error('Ungültige Bemalung.');
  const data=Buffer.from(input.pixels,'base64');
  if(data.length!==PAINT_SIZE*PAINT_SIZE*4||data.toString('base64')!==input.pixels)throw new Error('Ungültige Farbwerte.');
  return {version:1,pixels:input.pixels};
}
export async function createFigurePaint(dir) {
  const file=path.join(dir,'figure-paint.json');
  let current={version:1,pixels:Buffer.alloc(PAINT_SIZE*PAINT_SIZE*4).toString('base64')},revision=0,open=0,active=false;
  try{current=cleanFigurePaint(JSON.parse(await readFile(file,'utf8')));revision=1;active=Buffer.from(current.pixels,'base64').some((v,i)=>i%4===3&&v>0);}catch{}
  let writing=Promise.resolve();
  return {
    get:()=>({...current}), state:()=>({revision,open,active}), open:()=>++open,
    set(input){
      const next=cleanFigurePaint(input);
      const task=writing.catch(()=>{}).then(async()=>{
        await mkdir(dir,{recursive:true});const temp=`${file}.${randomUUID()}.tmp`;
        await writeFile(temp,JSON.stringify(next),{mode:0o600});await rename(temp,file);
        current=next;active=Buffer.from(next.pixels,'base64').some((v,i)=>i%4===3&&v>0);revision++;return {revision};
      });writing=task;return task;
    },
  };
}
