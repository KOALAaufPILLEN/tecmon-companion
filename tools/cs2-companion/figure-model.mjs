import path from 'node:path';
import {readFile, mkdir, writeFile, rename, unlink} from 'node:fs/promises';
import {createHash, randomUUID} from 'node:crypto';

/*
 * 3D-Modell der Desktop-Figur (High process, Malstudio) als nachladbares Paket (seit 0.62.0).
 * Es steckt nicht mehr in der Update-EXE (20-MB-Grenze älterer Companions). Das Setup legt die Datei bei,
 * Updates übernehmen sie aus der bisherigen EXE; fehlt sie trotzdem, lädt der Dienst sie nur auf Anfrage
 * der Figur (High process oder Malstudio) aus dem festen Repository-Commit.
 * Größe und SHA-256 stehen fest in figure-model.json; keine freien URLs, Pfade oder Archive aus dem Netz.
 */
export const FIGURE_MODEL = Object.freeze(JSON.parse(await readFile(new URL('./figure-model.json', import.meta.url), 'utf8')));
export const FIGURE_MODEL_URL = 'https://raw.githubusercontent.com/KOALAaufPILLEN/tecmon-companion/582387614f892df4d68301163a0f7173a8eded16/tools/cs2-companion/windows/desktop-bot-model.zip';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function verifyFigureModel(bytes) {
  if (bytes.length !== FIGURE_MODEL.size || digest(bytes) !== FIGURE_MODEL.sha256) throw new Error('3D-Modell: Prüfsumme stimmt nicht überein.');
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('3D-Modell: ungültige Datei.');
  return bytes;
}

/** root = Programmordner (dort sucht auch die Figur: figure-model/desktop-bot-model.zip). */
export async function createFigureModel(root, {request = fetch, url = FIGURE_MODEL_URL} = {}) {
  const directory = path.join(root, 'figure-model');
  const target = path.join(directory, FIGURE_MODEL.file);
  let installed = false, downloading = false, error = '';
  try { verifyFigureModel(await readFile(target)); installed = true; } catch {}
  let pending = null;
  async function download() {
    const response = await request(url, {signal: AbortSignal.timeout(180000)});
    if (!response.ok || !response.body) throw new Error(`3D-Modell konnte nicht geladen werden (${response.status}).`);
    const chunks = []; let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > FIGURE_MODEL.size) throw new Error('3D-Modell ist größer als angekündigt.');
      chunks.push(Buffer.from(chunk));
    }
    const bytes = verifyFigureModel(Buffer.concat(chunks));
    await mkdir(directory, {recursive: true});
    const temp = path.join(directory, `${FIGURE_MODEL.file}.${randomUUID()}.tmp`);
    try { await writeFile(temp, bytes, {flag: 'wx'}); await rename(temp, target); }
    finally { await unlink(temp).catch(() => {}); }
  }
  return {
    state: () => ({installed, downloading, error, size: FIGURE_MODEL.size}),
    /** Lädt höchstens einmal gleichzeitig; ein vorhandenes, geprüftes Modell wird nicht erneut geladen. */
    install() {
      if (installed) return Promise.resolve({installed: true});
      pending ??= (async () => {
        downloading = true; error = '';
        try {
          // Eine inzwischen vorhandene Datei (Setup, Update) zuerst prüfen.
          try { verifyFigureModel(await readFile(target)); }
          catch { await download(); }
          installed = true;
          return {installed: true};
        } catch (failure) { error = failure.message; throw failure; }
        finally { downloading = false; pending = null; }
      })();
      return pending;
    },
  };
}
