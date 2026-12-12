import path from 'node:path';
import {readFile, mkdir, writeFile, rename, unlink} from 'node:fs/promises';
import {createHash, randomUUID} from 'node:crypto';
import {cleanFigurePaint, PACK_ATLAS_IDS, FINISHES} from './figure-paint.mjs';

export const SKIN_PACK_ROOT = 'https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/main/assets/figure-skins-v2/';
export const MAX_SKIN_PACK = 1500000;
// Existing atlases use the original TecMon mesh/UV layout. New Meshy bases need their own skin catalogues.
export const SKIN_BASE_MODEL = Object.freeze({id: 'tecmon-original', name: 'TecMon Original', legacy: true});
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// The catalogue is shipped with the app. Network input never supplies paths, IDs or a manifest.
export async function createFigureSkinPacks(profile, {catalog, request = fetch, publicDir, paint} = {}) {
  catalog ??= JSON.parse(await readFile(new URL('./public/figure-skins/catalog.json', import.meta.url), 'utf8'));
  publicDir ??= new URL('./public/figure-skins/', import.meta.url);
  if (!Array.isArray(catalog) || catalog.length !== PACK_ATLAS_IDS.length) throw new Error('Ungültiger Skin-Katalog.');
  const entries = new Map();
  for (const item of catalog) {
    if (!PACK_ATLAS_IDS.includes(item.id) || entries.has(item.id) || !/^[a-f0-9]{64}$/.test(item.sha256) ||
        !Number.isSafeInteger(item.size) || item.size < 1 || item.size > MAX_SKIN_PACK ||
        typeof item.name !== 'string' || item.name.length > 40 || !Number.isInteger(item.finish) ||
        item.finish < 0 || item.finish >= FINISHES) throw new Error('Ungültiger Skin-Katalog.');
    entries.set(item.id, Object.freeze({...item}));
  }
  const directory = path.join(profile, 'figure-skins');
  const installed = new Map();
  let queue = Promise.resolve();
  const serial = fn => { const next = queue.catch(() => {}).then(fn); queue = next; return next; };
  const entry = id => {const item = entries.get(id); if (!item) throw new Error('Unbekanntes Skin-Paket.'); return item;};
  const file = id => path.join(directory, `${entry(id).id}.jpg`);
  const validate = (item, bytes) => {
    if (bytes.length !== item.size || digest(bytes) !== item.sha256) throw new Error('Skin-Prüfsumme stimmt nicht überein.');
    // Hash pins the complete, build-validated 1024² JPEG. No archive extraction or executable content.
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) throw new Error('Ungültiges Skin-Bild.');
    return bytes;
  };
  for (const item of entries.values()) {
    try { installed.set(item.id, validate(item, await readFile(file(item.id)))); } catch {}
  }
  return {
    has: id => installed.has(id),
    save(input) { return serial(async () => {
      const clean = cleanFigurePaint(input);
      if (clean.parts?.some(part => PACK_ATLAS_IDS.includes(part.uv) && !installed.has(part.uv)))
        throw new Error('Verwendetes Skin-Paket fehlt. Im Reiter Designs zuerst herunterladen oder ein anderes Design wählen.');
      return paint.set(clean);
    }); },
    async list() {
      return {baseModel: SKIN_BASE_MODEL, items: await Promise.all([...entries.values()].map(async item => ({
        id: item.id, baseModel: SKIN_BASE_MODEL.id, name: item.name, finish: item.finish, legacy: item.legacy ?? '', size: item.size,
        installed: installed.has(item.id),
        preview: (await readFile(new URL(`${item.id}.jpg`, publicDir))).toString('base64'),
      })))};
    },
    atlas(id) { entry(id); const bytes = installed.get(id); if (!bytes) throw new Error('Skin-Paket zuerst herunterladen.'); return {id, image: bytes.toString('base64')}; },
    install(id) { return serial(async () => {
      const item = entry(id);
      if (installed.has(id)) return {id, installed: true};
      const response = await request(SKIN_PACK_ROOT + id + '.jpg', {redirect: 'error', signal: AbortSignal.timeout(120000)});
      if (!response.ok || !response.body) throw new Error('Skin-Paket konnte nicht heruntergeladen werden.');
      const chunks = []; let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > item.size) throw new Error('Skin-Paket ist größer als angekündigt.');
        chunks.push(Buffer.from(chunk));
      }
      const bytes = validate(item, Buffer.concat(chunks));
      await mkdir(directory, {recursive: true});
      const temp = path.join(directory, `${id}.${randomUUID()}.tmp`);
      try { await writeFile(temp, bytes, {flag: 'wx'}); await rename(temp, file(id)); }
      finally { await unlink(temp).catch(() => {}); }
      installed.set(id, bytes); paint?.touch();
      return {id, installed: true};
    }); },
    remove(id) { return serial(async () => {
      entry(id);
      // Remove this atlas from the saved look first. Keep paint strokes, eyes and all other materials.
      if (paint) await paint.removeAtlas(id);
      await unlink(file(id)).catch(error => {if (error.code !== 'ENOENT') throw error;});
      installed.delete(id); paint?.touch();
      return {id, installed: false};
    }); },
  };
}
