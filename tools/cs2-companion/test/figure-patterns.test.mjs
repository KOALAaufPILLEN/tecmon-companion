import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PATTERN_IDS, cleanParts} from '../figure-paint.mjs';

const source = (await readFile(new URL('../windows/TecMon.cs', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
const list = name => source.match(new RegExp(`${name}=\\{([^}]*)\\}`))[1].split(',').map(x => x.trim().replaceAll('"', ''));

test('service and figure know the same patterns in the same order', () => {
  assert.deepEqual(PATTERN_IDS, list('string\\[\\] PatternIds'));
  assert.equal(list('string\\[\\] PatternNames').length, PATTERN_IDS.length);
  assert.equal(list('bool\\[\\] PatternGlows').length, PATTERN_IDS.length);
});

test('carbon with relief is a new pattern behind the 16 old ones', () => {
  assert.equal(PATTERN_IDS[0], 'carbon');
  assert.equal(PATTERN_IDS.indexOf('carbon-weave'), 16);
  assert.equal(cleanParts([{id: 2, pt: 'carbon-weave', ps: 4}])[0].pt, 'carbon-weave');
});
