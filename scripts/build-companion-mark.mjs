import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import sharp from 'sharp';
const local=name=>new URL('../tools/cs2-companion/public/'+name,import.meta.url);
const template=await readFile(local('wordmark.template.svg'),'utf8');
// librsvg may silently omit embedded WebP images. Preserve the decoded pixels
// of the official logo in a format both the webview and librsvg understand.
const original=await readFile(local('logo.webp'));
const assemble=(type,bytes)=>template.replace('__TM_LOGO__','data:image/'+type+';base64,'+bytes.toString('base64'));
const master=assemble('png',await sharp(original).png().toBuffer());
const png=await sharp(Buffer.from(master)).png().toBuffer();
// Keep the full resolution files out of the Windows update. Chromium supports
// the original WebP directly, and the largest HUD only needs a few hundred pixels.
const hud=await sharp(png).resize(760).png().toBuffer();
await writeFile(local('wordmark.svg'),assemble('webp',original));
await writeFile(local('wordmark.png'),hud);
console.log('wordmark.png',createHash('sha256').update(hud).digest('hex'));
if(process.argv[2]){
  await writeFile(join(process.argv[2],'TecMon-Schriftzug.svg'),master);
  await writeFile(join(process.argv[2],'TecMon-Schriftzug.png'),png);
}
