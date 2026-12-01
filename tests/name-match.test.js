// Same person, different script, no Gemini needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { soundKey } from '../lib/translit.js';
import { findByKeyOrStem } from '../lib/customer-match.js';
import { nameKey } from '../lib/customer-match.js';

const idx = (...names) => names.map((n, i) => ({ id: i + 1, name: n, keys: [nameKey(n)] }));

test('Hindi and Latin spellings share a sound key', () => {
  const pairs = [['श्याम', 'Shyam'], ['रामू', 'Ramu'], ['राम', 'Ram'], ['सीता', 'Sita'], ['गीता', 'Geeta'], ['मोहन', 'Mohan'], ['कमल', 'Kamal'],
    ['शर्मा', 'Sharma'], ['सुनीता', 'Sunita'], ['विजय', 'Vijay'], ['संजय', 'Sanjay'], ['रमेश', 'Ramesh'], ['गणेश', 'Ganesh'], ['अनिल', 'Anil'], ['राधा', 'Radha']];
  for (const [indic, latin] of pairs) assert.equal(soundKey(indic), soundKey(latin), `${indic} / ${latin}`);
});

test('other Indic scripts map to the same key', () => {
  assert.equal(soundKey('రాము'), soundKey('Ramu'));
  assert.equal(soundKey('সীতা'), soundKey('Sita'));
  assert.equal(soundKey('રામ'), soundKey('Ram'));
  assert.equal(soundKey('ਮੋਹਨ'), soundKey('Mohan'));
});

test('different people do not share a key', () => {
  assert.notEqual(soundKey('राम'), soundKey('Ramu'));
  assert.notEqual(soundKey('सीता'), soundKey('Gita'));
  assert.notEqual(soundKey('मोहन'), soundKey('Mohit'));
});

test('an existing Latin customer is found by the Devanagari name (and the reverse)', () => {
  assert.equal(findByKeyOrStem(idx('Shyam', 'Ramu'), 'श्याम'), 1);
  assert.equal(findByKeyOrStem(idx('Shyam', 'Ramu'), 'रामू'), 2);
  assert.equal(findByKeyOrStem(idx('श्याम', 'रामू'), 'Shyam'), 1);
  assert.equal(findByKeyOrStem(idx('श्याम', 'रामू'), 'ramu ji'), 2);
});

test('no match stays no match; ambiguity is never merged', () => {
  assert.equal(findByKeyOrStem(idx('Shyam'), 'मोहन'), null);
  assert.equal(findByKeyOrStem(idx('Shyam', 'Syam'), 'श्याम'), null);
  assert.equal(findByKeyOrStem(idx('Ram'), 'Ramu'), null, 'same script keeps strict matching');
  assert.equal(findByKeyOrStem(idx('Shyam'), 'م'), null);
});
