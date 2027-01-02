import {mkdir, readFile, writeFile, rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {figureBaseModel} from './figure-model.mjs';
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
const inRange = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const rgb = (c) => Array.isArray(c) && c.length === 3 && c.every((v) => inRange(v, 0, 255));
/* Teile der Figur (seit 0.57, Nummern wie PartNames in TecMon.cs, nur anhängen): 1 Gold, 2 Platten, 3 Ohren, 4 Kamm,
   5 Seitenringe, 6 Leuchten, 7 Fugen, 8 Visierglas. 0 = ganze Figur in der Teilmaske. */
export const PART_COUNT = 21, FINISHES = 20; // 8–13 (Holo, Neon, Gold, Satin, Lack, Perlmutt) seit 0.64, 14–19 (Chamäleon, Glitzer, Glut, Frost, Samt, Eloxiert) seit 0.67
/* Muster stecken nur im Modellpaket der Figur; hier stehen nur ihre festen Kennungen (nur anhängen). */
export const PATTERN_IDS = ['carbon','hex','cyber','kaiju','lava','dragon','shadow','anime','sakura','tone','camo','galaxy','holo','ice','tiger','brushed','carbon-weave'];
const PART_CHARS = Math.ceil(PAINT_SIZE * PAINT_SIZE / 3) * 4;
export const PACK_ATLAS_IDS = Object.freeze(['cyber-v2','kaiju-v2','shadow-v2','anime-v2','sakura-v2','tone-v2','lava-v2','dragon-v2','ice-v2','galaxy-v2','holo-v2','tiger-v2','carbon-v2','camo-v2','hex-v2','abyss-v2','relic-v2','porcelain-v2','copper-v2','synth-v2','toxic-v2','scarab-v2','storm-v2','obsidian-v2','opal-v2','skull-v2','kaiju-v3','skull-v3','koi-v2','aurora-v2','candy-v2','reef-v2','prototype-v2','hoard-v2','prism-v2','damascus-v2','bloodmoon-v2','circuit-v2','wasteland-v2','marble-v2','sakura-night-v2','beast-v2']);
export const ATLAS_IDS = Object.freeze(['cyber','kaiju','shadow','anime','sakura','tone','lava','dragon','ice','galaxy','holo','tiger','carbon','camo','hex', ...PACK_ATLAS_IDS]);
export function cleanParts(input) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input) || input.length > PART_COUNT - 1) throw new Error('Ungültige Teile.');
  const seen = new Set();
  return input.map((part) => {
    const {id, c, f, pt, ps, gl, uv} = part ?? {};
    if (!inRange(id, 1, PART_COUNT - 1) || seen.has(id)) throw new Error('Ungültiges Teil.');
    seen.add(id);
    const clean = {id};
    if (c !== undefined) { if (!rgb(c)) throw new Error('Ungültige Teilfarbe.'); clean.c = [...c]; }
    if (f !== undefined) { if (!inRange(f, 0, FINISHES - 1)) throw new Error('Ungültige Oberfläche.'); if (f) clean.f = f; }
    if (pt !== undefined) { if (!PATTERN_IDS.includes(pt)) throw new Error('Unbekanntes Muster.'); clean.pt = pt; }
    if (uv !== undefined) { if (!ATLAS_IDS.includes(uv)) throw new Error('Ungültiger Design-Atlas.'); clean.uv = uv; }
    if (ps !== undefined) { if (!inRange(ps, 1, 8)) throw new Error('Ungültige Mustergröße.'); if (pt !== undefined && ps !== 4) clean.ps = ps; }
    if (gl !== undefined) { if (!inRange(gl, 0, 10)) throw new Error('Ungültige Leuchtstärke.'); if (gl !== 5) clean.gl = gl; }
    return clean;
  }).filter((part) => Object.keys(part).length > 1);
}
/* 3D-Striche (seit 0.56): freie Linien im Modellraum, z. B. Schnurrhaare. Nur Zahlen, feste Grenzen. */
/* Effekte (nur Darstellung in der Figur, Reihenfolge = StrokeEffects in TecMon.cs): 0 keiner, 1 Leuchten, 2 Wackeln,
   3 Regenbogen, 4 Funkeln, 5 Pulsieren, 6 Lauflicht, 7 Feuer, 8 Flackern, 9 Verlauf, 10 Schweben (5–10 seit 0.57). */
export const STROKE_EFFECTS = 11, STROKE_SHAPES = 3;
export const MAX_STROKES = 64, MAX_STROKE_POINTS = 256, MAX_TOTAL_POINTS = 4096, STROKE_RANGE = 3;
export function cleanStrokes(input) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input) || input.length > MAX_STROKES) throw new Error('Ungültige 3D-Striche.');
  let total = 0;
  return input.map((stroke) => {
    const {c, w, p, fx, fs, sp, tp, c2} = stroke ?? {};
    if (fx !== undefined && !inRange(fx, 0, STROKE_EFFECTS - 1)) throw new Error('Ungültiger Stricheffekt.');
    // Seit 0.57: Stärke und Tempo 1–10 (Standard 5), Form 0 gleich / 1 spitz / 2 Tropfen, zweite Farbe.
    if (fs !== undefined && !inRange(fs, 1, 10)) throw new Error('Ungültige Effektstärke.');
    if (sp !== undefined && !inRange(sp, 1, 10)) throw new Error('Ungültiges Effekttempo.');
    if (tp !== undefined && !inRange(tp, 0, STROKE_SHAPES - 1)) throw new Error('Ungültige Strichform.');
    if (c2 !== undefined && !rgb(c2)) throw new Error('Ungültige zweite Strichfarbe.');
    if (!rgb(c)) throw new Error('Ungültige Strichfarbe.');
    if (!Number.isInteger(w) || w < 1 || w > 12) throw new Error('Ungültige Strichbreite.');
    if (!Array.isArray(p) || p.length < 6 || p.length % 3 || p.length > MAX_STROKE_POINTS * 3) throw new Error('Ungültige Strichpunkte.');
    if (!p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= STROKE_RANGE)) throw new Error('Ungültige Strichpunkte.');
    total += p.length / 3; if (total > MAX_TOTAL_POINTS) throw new Error('Zu viele 3D-Striche.');
    const clean = {c: [...c], w, p: p.map((v) => Math.round(v * 1000) / 1000)};
    if (fx) clean.fx = fx;
    if (fs !== undefined && fs !== 5) clean.fs = fs;
    if (sp !== undefined && sp !== 5) clean.sp = sp;
    if (tp) clean.tp = tp;
    if (c2 !== undefined) clean.c2 = [...c2];
    return clean;
  });
}
const visible = (data) => data.some((v, i) => i % 4 === 3 && v > 0);
export function cleanModelEffects(input) {
 if(input===undefined||input===null)return {};
 if(typeof input!=='object'||Array.isArray(input))throw new Error('Ungültige Modelleffekte.');
 const limits={brightness:[0,250,100],contrast:[0,200,100],saturation:[0,200,100],glow:[0,300,100],finish:[0,FINISHES-1,0],roughness:[-1,100,-1],metal:[-1,100,-1],rim:[0,100,0]},out={};
 for(const [key,value] of Object.entries(input)){const bounds=limits[key];if(!Object.hasOwn(limits,key)||!inRange(value,bounds[0],bounds[1]))throw new Error('Ungültiger Modelleffekt.');if(value!==bounds[2])out[key]=value;}
 return out;
}
/* Independent local face layers; keep a flattened face for older clients. Mouth is over eyes. */
export function composeFaceLayers(eyes, mouth) {
  const out=Buffer.alloc(FACE_W*FACE_H*4);
  for(let i=0;i<out.length;i+=4){
    const ea=eyes[i+3],ma=mouth[i+3],den=ma*255+ea*(255-ma);
    if(!den)continue;
    out[i+3]=Math.floor((den+127)/255);
    for(let k=0;k<3;k++)out[i+k]=Math.floor((mouth[i+k]*ma*255+eyes[i+k]*ea*(255-ma)+Math.floor(den/2))/den);
  }
  return out;
}
export function cleanFaceLayers(input) {
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['eyes','mouth','talk'].includes(k)))throw new Error('Ungültige Gesichtsebenen.');
  const out={};
  for(const key of ['eyes','mouth','talk']){
    if(key==='talk'&&input[key]===undefined)continue;
    canonical(input[key],FACE_W*FACE_H*4,FACE_CHARS,'Gesichtsebene');out[key]=input[key];
  }
  return out;
}
export function cleanFigurePaint(input) {
  if (input?.version !== 1) throw new Error('Ungültige Bemalung.');
  canonical(input.pixels, PAINT_SIZE * PAINT_SIZE * 4, PAINT_CHARS, 'Bemalung');
  const out = {version: 1, pixels: input.pixels};
  const baseModel=figureBaseModel(input.baseModel ?? 'tecmon-original').id;
  if(baseModel!=='tecmon-original')out.baseModel=baseModel;
  // Leere oder fehlende Augen = Original-Gesicht; nur sichtbare Augen werden gespeichert.
  if (input.face !== undefined && input.face !== null) {
    const face = canonical(input.face, FACE_W * FACE_H * 4, FACE_CHARS, 'Augen');
    if (visible(face)) out.face = input.face;
  }
  if(input.faceLayers!==undefined){
    out.faceLayers=cleanFaceLayers(input.faceLayers);
    const face=composeFaceLayers(Buffer.from(out.faceLayers.eyes,'base64'),Buffer.from(out.faceLayers.mouth,'base64'));
    if(input.face!==undefined&&input.face!==null&&!face.equals(Buffer.from(input.face,'base64')))throw new Error('Gesicht passt nicht zu seinen Ebenen.');
    if(visible(face))out.face=face.toString('base64');else delete out.face;
  }
  const strokes = cleanStrokes(input.strokes);
  if (strokes.length) out.strokes = strokes;
  // Teilmaske (seit 0.57): je Malpixel die Teilnummer, mit der gemalt wurde; leer wird nicht gespeichert.
  if (input.pp !== undefined && input.pp !== null) {
    const pp = canonical(input.pp, PAINT_SIZE * PAINT_SIZE, PART_CHARS, 'Teilmaske');
    if (pp.some((v) => v >= PART_COUNT)) throw new Error('Ungültige Teilmaske.');
    if (pp.some((v) => v !== 0)) out.pp = input.pp;
  }
  const parts = cleanParts(input.parts);
  if(baseModel!=='tecmon-original' && parts.some(part=>part.uv))throw new Error('Dieser UV-Skin gehört zum bisherigen Basismodell.');
  if (parts.length) out.parts = parts;
  const model=cleanModelEffects(input.model);if(Object.keys(model).length)out.model=model;
  return out;
}
const isActive = (value) => visible(Buffer.from(value.pixels, 'base64')) || Boolean(value.face) || Boolean(value.faceLayers) || Boolean(value.strokes?.length) || Boolean(value.parts?.length) || Boolean(value.model && Object.keys(value.model).length);
export async function createFigurePaint(dir) {
  let baseModel='tecmon-original';
  const selection=path.join(dir,'figure-base.json');
  try {baseModel=figureBaseModel(JSON.parse(await readFile(selection,'utf8')).id).id;}catch{}
  const paintFile=id=>path.join(dir,id==='tecmon-original'?'figure-paint.json':`figure-paint-${figureBaseModel(id).id}.json`);
  let file=paintFile(baseModel);
  const empty=id=>({version:1,pixels:Buffer.alloc(PAINT_SIZE*PAINT_SIZE*4).toString('base64'),...(id==='tecmon-original'?{}:{baseModel:id})});
  let current=empty(baseModel),revision=0,open=0,active=false;
  try{const saved=cleanFigurePaint(JSON.parse(await readFile(file,'utf8')));if((saved.baseModel??'tecmon-original')!==baseModel)throw new Error('UV mismatch');current=saved;revision=1;active=isActive(current);}catch{}
  let writing=Promise.resolve();
  const store = resolve => {
    const task=writing.catch(()=>{}).then(async()=>{
      const next=cleanFigurePaint(resolve());
      await mkdir(dir,{recursive:true});const temp=`${file}.${randomUUID()}.tmp`;
      await writeFile(temp,JSON.stringify(next),{mode:0o600});await rename(temp,file);
      current=next;active=isActive(next);revision++;return {revision};
    });writing=task;return task;
  };
  return {
    get:()=>structuredClone(current), state:()=>({baseModel,revision,open,active,face:Boolean(current.face||current.faceLayers),strokes:current.strokes?.length||0,parts:current.parts?.length||0}), open:()=>++open,
    select(id,{face}={}){
      figureBaseModel(id);
      const task=writing.catch(()=>{}).then(async()=>{
        let next=id===baseModel?structuredClone(current):empty(id);
        try{const saved=id===baseModel?current:cleanFigurePaint(JSON.parse(await readFile(paintFile(id),'utf8')));if((saved.baseModel??'tecmon-original')===id)next=saved;}catch{}
        await mkdir(dir,{recursive:true});
        if(face && !next.face && !next.faceLayers){
          next=cleanFigurePaint({...next,face:face.face,...(face.faceLayers?{faceLayers:face.faceLayers}:{})});
          const profile=paintFile(id),pending=`${profile}.${randomUUID()}.tmp`;
          await writeFile(pending,JSON.stringify(next),{mode:0o600});await rename(pending,profile);
        }
        const temp=`${selection}.${randomUUID()}.tmp`;
        await writeFile(temp,JSON.stringify({id}),{mode:0o600});await rename(temp,selection);
        baseModel=id;file=paintFile(id);current=next;active=isActive(next);revision++;return {id};
      });writing=task;return task;
    },
    set(input){
      const next=cleanFigurePaint(input);
      return store(()=>{if((next.baseModel??'tecmon-original')!==baseModel)throw new Error('Basismodell wurde gewechselt. Malstudio erneut öffnen.');return next;});
    },
    touch(){revision++;},
    removeAtlas(id){return store(()=>({...current,parts:(current.parts??[]).map(part=>{
      if(part.uv!==id)return part;const {uv,...rest}=part;return rest;
    })}));},
  };
}
