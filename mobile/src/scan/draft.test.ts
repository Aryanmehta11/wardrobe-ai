import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeKind, correctionsOf, pieceName, startDraft } from './draft';

const seen = { kinds: ['kurti', 'tunic'] as const, colours: ['mustard', 'gold'] as const, cutout: null, seconds: 2 };
const kurti = startDraft('id-1', { ...seen, kinds: [...seen.kinds], colours: [...seen.colours] });

test('a scan starts with the best guesses filled in', () => {
  assert.equal(kurti.kind, 'kurti');
  assert.equal(kurti.colour, 'mustard');
  assert.equal(pieceName(kurti), 'Mustard kurti');
});

test('everyday clothes start simple, party clothes start dressy, and the moods follow', () => {
  assert.equal(kurti.dressiness, 1);
  assert.deepEqual(kurti.moods, ['office', 'casual', 'festive', 'fusion']);
  const lehenga = changeKind(kurti, 'ghagra');
  assert.equal(lehenga.dressiness, 2);
  assert.deepEqual(lehenga.moods, ['festive', 'wedding', 'fusion']);
});

test('a piece that is never matched has no moods', () => {
  assert.deepEqual(changeKind(kurti, 'swimwear').moods, []);
});

test('only what she changed is recorded as a wrong guess', () => {
  assert.deepEqual(correctionsOf(kurti), []);
  assert.deepEqual(correctionsOf({ ...changeKind(kurti, 'saree'), colour: 'yellow' }), [
    { field: 'kind', guessed: 'kurti', chosen: 'saree' },
    { field: 'main_colour', guessed: 'mustard', chosen: 'yellow' },
  ]);
});

test('filling in by hand records no wrong guesses', () => {
  const byHand = startDraft('id-2', { kinds: [], colours: [], cutout: null, seconds: 0 });
  assert.equal(byHand.kind, null);
  assert.deepEqual(correctionsOf({ ...changeKind(byHand, 'saree'), colour: 'red' }), []);
});

test('a new piece is plain until she says otherwise', () => {
  assert.equal(kurti.patterned, false);
  assert.equal(kurti.accent, null);
});
