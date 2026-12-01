// Hindi as a phone speech recogniser delivers it: garbled or missing action words must not lose the amount.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRules } from '../lib/parser.js';

const one = (text) => parseRules(text)[0];

test('"ramu ke 100 rupee udhaar" in every spelling a recogniser produces', () => {
  for (const t of [
    'ramu ke 100 rupee udhaar', 'रामू के 100 रुपये उधार', 'रामू के 100 रुपए उधारी', 'रामु के 100 रुपये उधार', 'रामों के 100 रुपए उधार लिख दो।',
    'रामू के ₹100 उधार', 'रामू के 100रुपये उधार', 'रामू के सौ रुपये उधार', 'रामू के 100 उधार',
  ]) {
    const i = one(t);
    assert.equal(i.action, 'udhaar', t);
    assert.equal(i.amount, 100, t);
    assert.ok(i.customer, t);
  }
});

test('a misheard udhaar still gives udhaar with the right amount', () => {
  for (const t of ['रामू के 100 रुपये उधर', 'रामू के 100 रुपये ओधार', 'रामू के 100 रुपये उदार', 'रामू के 100 रुपये उद्धार', 'ramu ke 100 rupee odhar', 'ramu ke 100 rupee udar']) {
    const i = one(t);
    assert.equal(i.action, 'udhaar', t);
    assert.equal(i.amount, 100, t);
  }
});

test('"add to his account" phrasing is udhaar', () => {
  for (const t of ['रामू के खाते में 100 रुपये जोड़ दो', 'रामू के 100 रुपये चढ़ा दो', 'रामू से 100 रुपये लेने हैं']) {
    const i = one(t);
    assert.equal(i.action, 'udhaar', t);
    assert.equal(i.amount, 100, t);
  }
});

test('name and amount with no action word at all default to udhaar (read-back asks for confirmation)', () => {
  for (const t of ['रामू के 100 रुपये', 'रामू के 100', 'ramu ke 100', 'ramu ke 100 rupee']) {
    const i = one(t);
    assert.equal(i.action, 'udhaar', t);
    assert.equal(i.amount, 100, t);
  }
});

test('payments and questions are not turned into udhaar', () => {
  assert.equal(one('रामू ने 100 रुपये दिए').action, 'payment');
  assert.equal(one('रामू के 500 रुपये जमा').action, 'payment');
  assert.equal(one('रामू का कितना बाकी है').action, 'balance');
  assert.equal(one('कुल उधार कितना है').action === 'udhaar', false);
});

test('no amount still asks for the amount', () => {
  const i = one('रामू के उधार');
  assert.equal(i.action, 'unknown');
  assert.equal(i.amount, null);
});
