import {mkdir, readFile, writeFile, rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
/* Bemalung der Metallhülle: feste 256×256 RGBA. */
export const PAINT_SIZE = 256;
/* Eigene Augen (seit 0.56): feste 48×32 RGBA-Pixel in Bildschirmrichtung, als LED im Visier. Optional. */
export const FACE_W = 48, FACE_H = 32;
const PAINT_CHARS = 349528, FACE_CHARS = Math.ceil(FACE_W * FACE_H * 4 / 3) * 4;
function canonical(text, bytes, chars, label) {
  if (typeof text !== 'string' || text.length !== chars) throw new Error(`Ungültige ${label}.`);
  const data = Buffer.from(text, 'base64');
  if (data.length !== bytes || data.toString('base64') !== text) throw new Error(`Ungültige ${label}.`);
  return data;
}
/* 3D-Striche (seit 0.56): freie Linien im Modellraum, z. B. Schnurrhaare. Nur Zahlen, feste Grenzen. */
/* Effekte: 0 keiner, 1 Leuchten, 2 Wackeln, 3 Regenbogen, 4 Funkeln (nur Darstellung in der Figur). */
export const STROKE_EFFECTS = 5;
export const MAX_STROKES = 64, MAX_STROKE_POINTS = 256, MAX_TOTAL_POINTS = 4096, STROKE_RANGE = 3;
export function cleanStrokes(input) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input) || input.length > MAX_STROKES) throw new Error('Ungültige 3D-Striche.');
  let total = 0;
  return input.map((stroke) => {
    const {c, w, p, fx} = stroke ?? {};
    if (fx !== undefined && !(Number.isInteger(fx) && fx >= 0 && fx < STROKE_EFFECTS)) throw new Error('Ungültiger Stricheffekt.');
    if (!Array.isArray(c) || c.length !== 3 || !c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)) throw new Error('Ungültige Strichfarbe.');
    if (!Number.isInteger(w) || w < 1 || w > 12) throw new Error('Ungültige Strichbreite.');
    if (!Array.isArray(p) || p.length < 6 || p.length % 3 || p.length > MAX_STROKE_POINTS * 3) throw new Error('Ungültige Strichpunkte.');
    if (!p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= STROKE_RANGE)) throw new Error('Ungültige Strichpunkte.');
    total += p.length / 3; if (total > MAX_TOTAL_POINTS) throw new Error('Zu viele 3D-Striche.');
    const clean = {c: [...c], w, p: p.map((v) => Math.round(v * 1000) / 1000)};
    if (fx) clean.fx = fx;
    return clean;
  });
}
const visible = (data) => data.some((v, i) => i % 4 === 3 && v > 0);
export function cleanFigurePaint(input) {
  if (input?.version !== 1) throw new Error('Ungültige Bemalung.');
  canonical(input.pixels, PAINT_SIZE * PAINT_SIZE * 4, PAINT_CHARS, 'Bemalung');
  const out = {version: 1, pixels: input.pixels};
  // Leere oder fehlende Augen = Original-Gesicht; nur sichtbare Augen werden gespeichert.
  if (input.face !== undefined && input.face !== null) {
    const face = canonical(input.face, FACE_W * FACE_H * 4, FACE_CHARS, 'Augen');
    if (visible(face)) out.face = input.face;
  }
  const strokes = cleanStrokes(input.strokes);
  if (strokes.length) out.strokes = strokes;
  return out;
}
const isActive = (value) => visible(Buffer.from(value.pixels, 'base64')) || Boolean(value.face) || Boolean(value.strokes?.length);
export async function createFigurePaint(dir) {
  const file=path.join(dir,'figure-paint.json');
  let current={version:1,pixels:Buffer.alloc(PAINT_SIZE*PAINT_SIZE*4).toString('base64')},revision=0,open=0,active=false;
  try{current=cleanFigurePaint(JSON.parse(await readFile(file,'utf8')));revision=1;active=isActive(current);}catch{}
  let writing=Promise.resolve();
  return {
    get:()=>({...current}), state:()=>({revision,open,active,face:Boolean(current.face),strokes:current.strokes?.length||0}), open:()=>++open,
    set(input){
      const next=cleanFigurePaint(input);
      const task=writing.catch(()=>{}).then(async()=>{
        await mkdir(dir,{recursive:true});const temp=`${file}.${randomUUID()}.tmp`;
        await writeFile(temp,JSON.stringify(next),{mode:0o600});await rename(temp,file);
        current=next;active=isActive(next);revision++;return {revision};
      });writing=task;return task;
    },
  };
}
