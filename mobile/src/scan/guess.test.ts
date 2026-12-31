import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KINDS, NEUTRALS, HUES } from '../matching/catalog';
import { guess, type Words } from './guess';
import words from './words.json';

/** Four made-up words, each pointing its own way. */
const vectors = Buffer.from(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]).buffer).toString('base64');
const tiny: Words = { names: ['kurti', 'saree', 'nothing', 'red'], vectors };

test('puts the closest kinds and colours first', () => {
  const found = guess(Float32Array.of(0.2, 0.9, 0.1, 0.3), tiny);
  assert.deepEqual(found, { clothing: true, kinds: ['saree', 'kurti'], colours: ['red'], sure: true });
});

test('says so when the photo is closer to something that is not clothing', () => {
  assert.equal(guess(Float32Array.of(0.2, 0.3, 0.9, 0), tiny).clothing, false);
});

test('is sure only when the first kind and the first colour are both well ahead', () => {
  const colourful: Words = { ...tiny, names: ['kurti', 'saree', 'navy', 'red'] };
  const sure = (...photo: number[]) => guess(Float32Array.from(photo), colourful).sure;
  assert.equal(sure(0.9, 0.8, 0.2, 0.3), true);
  assert.equal(sure(0.9, 0.89, 0.2, 0.3), false); // two kinds too close
  assert.equal(sure(0.9, 0.8, 0.3, 0.305), false); // two colours too close
  assert.equal(sure(9, 8.9, 2, 3), false); // a bigger vector is not a surer one
});

test('offers three guesses at most', () => {
  const found = guess(new Float32Array(768).fill(0.1), words);
  assert.equal(found.kinds.length, 3);
  assert.equal(found.colours.length, 3);
});

test('refuses a picture vector of the wrong length', () => {
  assert.throws(() => guess(new Float32Array(10), words));
});

test('knows every kind and colour in the catalogue', () => {
  const known = new Set(words.names);
  const wanted = [...Object.keys(KINDS).filter((k) => k !== 'other'), ...NEUTRALS, ...Object.keys(HUES)];
  assert.deepEqual(wanted.filter((name) => !known.has(name)), []);
});
