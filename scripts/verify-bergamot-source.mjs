import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { ENGINE, ENGINE_PATCH, patchEngineFile } from '../tools/cs2-companion/chat-translate.mjs';

const folder = new URL('../third_party/bergamot/', import.meta.url);
const metadata = JSON.parse(await readFile(new URL('source.json', folder), 'utf8'));
const patched = await readFile(new URL('translator-worker.js', folder));
const license = await readFile(new URL('LICENSE', folder));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

assert.equal(metadata.archiveUrl, ENGINE.url);
assert.equal(metadata.version, ENGINE.version);
assert.equal(metadata.archiveIntegrity, ENGINE.integrity);
assert.equal(metadata.sourceFile, ENGINE_PATCH.file);
assert.equal(hash(patched), metadata.patchedSha256);
assert.equal(hash(license), metadata.licenseSha256);
const text = patched.toString('utf8');
assert.equal(text.split(ENGINE_PATCH.to).length, 2, 'Expected exactly one Windows path patch');
const original = Buffer.from(text.replace(ENGINE_PATCH.to, ENGINE_PATCH.from), 'utf8');
assert.equal(hash(original), metadata.sourceSha256);
assert.deepEqual(patchEngineFile(ENGINE_PATCH.file, original), patched);
console.log('Bergamot source, Windows patch and complete MPL licence verified.');
