import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Colour, Kind, KINDS, MOODS } from './catalog';
import { dayOf, wornWords } from './days';
import { findSaved, moodsFor, Piece, rankOutfits, readyOutfit, SavedOutfit, startMood, suggest, swapParts, whyTogether } from './suggest';

function piece(kind: Kind, colour: Colour, more: Partial<Piece> = {}): Piece {
  return {
    id: `${colour}-${kind}`, kind, colour, accents: [], patterned: false,
    dressiness: 1, moods: [], favourite: false, fitsNow: true, ...more,
  };
}
const kinds = (pieces: Piece[]) => pieces.map((p) => p.kind);
const partners = (p: Piece, closet: Piece[], ...rest: any[]) =>
  (rankOutfits as any)(p, closet, ...rest).map((o: any) => o.pieces.filter((x: Piece) => x.id !== p.id).map((x: Piece) => x.id));

const whiteShirt = piece('shirt', 'white');
const blueJeans = piece('jeans', 'denim');
const navyTrousers = piece('trousers', 'navy');
const kurti = piece('kurti', 'mustard', { patterned: true, accents: ['maroon'] });
const maroonGhagra = piece('ghagra', 'maroon');

describe('three options after a tap', () => {
  test('shows one owned outfit and two ideas', () => {
    const s = suggest(whiteShirt, [whiteShirt, blueJeans, navyTrousers]);
    assert.equal(s.owned.length, 1);
    assert.equal(s.ideas.length, 2);
  });
  test('shows three ideas when she owns no match', () => {
    const s = suggest(whiteShirt, [whiteShirt]);
    assert.equal(s.owned.length, 0);
    assert.equal(s.ideas.length, 3);
  });
  test('ideas are different kinds, and none is the kind already shown', () => {
    const s = suggest(whiteShirt, [whiteShirt, blueJeans], 'casual');
    const all = [...s.ideas.map((i) => i.kind), 'jeans'];
    assert.equal(new Set(all).size, 3);
  });
  test('never offers to sell her something she owns', () => {
    const closet = [whiteShirt, ...(['black', 'white', 'beige', 'navy', 'brown', 'grey', 'denim'] as Colour[]).map((c) => piece('trousers', c))];
    const { ideas } = suggest(whiteShirt, closet, 'formal');
    assert.equal(ideas.length, 2);
    for (const i of ideas) {
      assert.ok(!closet.some((p) => p.kind === i.kind && p.colour === i.colour), `${i.colour} ${i.kind}`);
    }
  });
  test('ideas link to a Myntra search', () => {
    const [idea] = suggest(whiteShirt, [whiteShirt]).ideas;
    assert.match(idea.link, /^https:\/\/www\.myntra\.com\/[a-z-]+$/);
  });
  test('tapping a bottom suggests tops', () => {
    const s = suggest(piece('shorts', 'denim'), [whiteShirt], 'casual');
    assert.deepEqual(kinds(s.owned[0].pieces).sort(), ['shirt', 'shorts']);
    for (const i of s.ideas) assert.equal(KINDS[i.kind].area, 'upper');
  });
  test('every matchable kind gives three options from an empty closet', () => {
    let checked = 0;
    for (const k of Object.keys(KINDS) as Kind[]) {
      if (KINDS[k].area === 'other') continue;
      const p = piece(k, 'black', { dressiness: 2 });
      const n = suggest(p, [p]).ideas.length;
      if (!moodsFor(p).length) continue;
      assert.equal(n, 3, k);
      checked++;
    }
    // Active top, gym tights and sports shoes wait for the gym mood in release two.
    assert.equal(checked, Object.values(KINDS).filter((k) => k.area !== 'other').length - 3);
  });
});

describe('ideas to buy', () => {
  test('pick up a colour from the print', () => {
    assert.ok(suggest(kurti, [kurti], 'festive').ideas.some((i) => i.colour === 'maroon'));
  });
  test('a saree gets a blouse and footwear, never a bottom', () => {
    const areas = suggest(piece('saree', 'red'), [], 'office').ideas.map((i) => KINDS[i.kind].area);
    assert.deepEqual([...new Set(areas)], ['upper', 'footwear']);
  });
  test('keep to what the mood allows', () => {
    const picks = suggest(whiteShirt, [], 'office').ideas.map((i) => i.kind);
    assert.deepEqual(picks, ['trousers', 'palazzo', 'jeans']);
  });
});

describe('ideas stay useful', () => {
  test('a shirt gets bottoms, never a dress or shoes', () => {
    const picks = suggest(whiteShirt, [], 'formal').ideas.map((i) => i.kind);
    assert.deepEqual(picks, ['trousers', 'skirt', 'trousers']);
  });
  test('a second colour is offered when she has the first', () => {
    const closet = [{ ...navyTrousers, favourite: true }, piece('skirt', 'black')];
    const { ideas } = suggest(whiteShirt, closet, 'formal');
    assert.equal(ideas[0].kind, 'skirt');
    assert.notEqual(ideas[0].colour, 'black');
  });
  test('the colour that suits most of her closet comes first', () => {
    const prints = ['red', 'pink', 'black'].map((c) => piece('kurti', c as Colour, { patterned: true, accents: ['green'] }));
    const idea = suggest(piece('kurti', 'white'), prints, 'festive').ideas.find((i) => i.kind === 'palazzo');
    assert.equal(idea?.colour, 'green');
  });
  test('a heavy lehenga still gets fusion ideas', () => {
    assert.equal(suggest(piece('ghagra', 'red', { dressiness: 3 }), [], 'fusion').ideas.length, 3);
  });
  test('sneakers in fusion only bring jeans', () => {
    const picks = suggest(piece('sneakers', 'white', { dressiness: 2 }), [], 'fusion').ideas.map((i) => i.kind);
    assert.deepEqual([...new Set(picks)], ['jeans']);
  });
  test('a dupatta brings bottoms that are worn with one', () => {
    for (const i of suggest(piece('dupatta', 'red'), [], 'festive').ideas) {
      assert.ok(['ghagra', 'sharara', 'salwar', 'churidar'].includes(i.kind), i.kind);
    }
  });
  test('ideas share the mood of the outfit above them', () => {
    const s = suggest(whiteShirt, [piece('shorts', 'denim')]);
    assert.equal(s.owned[0].mood, 'casual');
    for (const i of s.ideas) assert.equal(i.mood, 'casual');
  });
  test('denim is searched for as blue jeans', () => {
    const idea = suggest(piece('tshirt', 'white'), [], 'casual').ideas.find((i) => i.kind === 'jeans');
    assert.equal(idea?.link, 'https://www.myntra.com/women-blue-jeans');
  });
  test('a wedding saree is offered gold footwear before black', () => {
    const shoes = suggest(piece('saree', 'red', { dressiness: 2 }), [], 'wedding').ideas.filter((i) => KINDS[i.kind].area === 'footwear');
    assert.equal(shoes[0].colour, 'gold');
  });
});

describe('moods', () => {
  test('the same outfit is listed once, not once per mood', () => {
    assert.equal(rankOutfits(whiteShirt, [blueJeans]).length, 1);
  });
  test('trousers come before jeans at the office when both match', () => {
    assert.deepEqual(partners(whiteShirt, [blueJeans, navyTrousers], 'office'), [['navy-trousers'], ['denim-jeans']]);
  });
  test('a shirt works as a saree blouse in fusion, not in formal', () => {
    const saree = piece('saree', 'red');
    assert.equal(rankOutfits(saree, [whiteShirt], 'fusion').length, 1);
    assert.deepEqual(rankOutfits(saree, [whiteShirt], 'formal'), []);
  });
  test('office gives a white shirt trousers, not a ghagra', () => {
    assert.deepEqual(partners(whiteShirt, [maroonGhagra, navyTrousers], 'office'), [['navy-trousers']]);
  });
  test('fusion gives a white shirt a ghagra, not trousers', () => {
    assert.deepEqual(partners(whiteShirt, [maroonGhagra, navyTrousers], 'fusion'), [['maroon-ghagra']]);
  });
  test('the first suggestion for a shirt is everyday, not fusion', () => {
    assert.deepEqual(partners(whiteShirt, [maroonGhagra, blueJeans])[0], ['denim-jeans']);
  });
  test('only moods that suit the piece are offered', () => {
    assert.deepEqual(moodsFor(whiteShirt), ['office', 'formal', 'casual', 'fusion']);
    assert.deepEqual(moodsFor(piece('ghagra', 'red', { dressiness: 3 })), ['festive', 'wedding', 'fusion']);
  });
  test('a mood she picked herself overrides the rules', () => {
    const shorts = piece('shorts', 'black', { moods: ['office'] });
    assert.ok(moodsFor(shorts).includes('office'));
    assert.deepEqual(partners(whiteShirt, [shorts], 'office'), [['black-shorts']]);
  });
  test('swimwear is only a record', () => {
    const swim = piece('swimwear', 'black');
    assert.deepEqual(moodsFor(swim), []);
    assert.deepEqual(suggest(swim, [swim, blueJeans]), { owned: [], ideas: [] });
  });
});

describe('outfits that must never appear', () => {
  test('mustard with purple', () => {
    assert.deepEqual(rankOutfits(piece('kurti', 'mustard'), [piece('palazzo', 'purple')], 'festive'), []);
    assert.equal(rankOutfits(piece('kurti', 'pink'), [piece('palazzo', 'purple')], 'festive').length, 1);
  });
  test('a kurti with shorts', () => {
    assert.deepEqual(partners(kurti, [piece('shorts', 'white'), blueJeans], 'casual'), [['denim-jeans']]);
  });
  test('a dress with a bottom', () => {
    const [o] = rankOutfits(piece('dress', 'black'), [blueJeans, piece('flats', 'black')], 'casual');
    assert.deepEqual(kinds(o.pieces), ['dress', 'flats']);
  });
  test('sneakers with a saree', () => {
    const saree = piece('saree', 'red', { dressiness: 2 });
    const closet = [piece('saree_blouse', 'gold', { dressiness: 2 }), whiteShirt, piece('sneakers', 'white')];
    for (const mood of ['office', 'festive', 'wedding', 'fusion'] as const) {
      const [o] = rankOutfits(saree, closet, mood);
      assert.ok(o, mood);
      assert.ok(!kinds(o.pieces).includes('sneakers'), mood);
      assert.deepEqual(o.missing, ['footwear'], mood);
    }
  });
  test('sneakers with a ghagra, even in fusion', () => {
    const [o] = rankOutfits(whiteShirt, [maroonGhagra, piece('sneakers', 'white')], 'fusion');
    assert.deepEqual(kinds(o.pieces), ['shirt', 'ghagra']);
  });
  test('a bridal ghagra with a plain office shirt', () => {
    const closet = [piece('ghagra', 'maroon', { dressiness: 3 }), piece('ghagra', 'green', { dressiness: 2 })];
    assert.deepEqual(partners(whiteShirt, closet, 'fusion'), [['green-ghagra']]);
  });
  test('a t-shirt as a saree blouse', () => {
    const closet = [piece('tshirt', 'black'), piece('saree_blouse', 'gold')];
    assert.deepEqual(partners(piece('saree', 'red'), closet, 'office'), [['gold-saree_blouse']]);
  });
  test('a lehenga blouse with jeans', () => {
    const denim = { ...blueJeans, moods: ['festive' as const] };
    assert.deepEqual(partners(piece('lehenga_blouse', 'gold'), [denim, maroonGhagra], 'festive'), [['maroon-ghagra']]);
  });
  test('two heavy pieces, unless both are Indian', () => {
    const heavy = { dressiness: 3 as const };
    const top = piece('crop_top', 'gold', heavy);
    assert.deepEqual(partners(top, [piece('ghagra', 'red', heavy), piece('ghagra', 'green', { dressiness: 2 })], 'fusion'), [['green-ghagra']]);
    assert.equal(rankOutfits(piece('long_kurta', 'gold', heavy), [piece('sharara', 'red', heavy)], 'wedding').length, 1);
  });
  test('short kurti with leggings, which need a long kurta', () => {
    const closet = [piece('leggings', 'black'), navyTrousers];
    assert.deepEqual(partners(piece('kurti', 'red'), closet, 'office'), [['navy-trousers']]);
    assert.equal(rankOutfits(piece('long_kurta', 'red'), closet, 'office').length, 2);
  });
  test('sneakers with a saree, even if she tagged them festive', () => {
    const closet = [piece('saree_blouse', 'gold'), piece('sneakers', 'white', { moods: ['festive'] })];
    assert.deepEqual(kinds(rankOutfits(piece('saree', 'red'), closet, 'festive')[0].pieces), ['saree', 'saree_blouse']);
  });
  test('two Indian pieces called fusion', () => {
    assert.deepEqual(partners(kurti, [piece('palazzo', 'maroon'), blueJeans], 'fusion'), [['denim-jeans']]);
  });
  test('two busy prints', () => {
    const closet = [piece('palazzo', 'green', { patterned: true }), piece('palazzo', 'white', { patterned: true }), piece('palazzo', 'maroon')];
    assert.deepEqual(partners(kurti, closet, 'festive'), [['maroon-palazzo']]);
  });
});

describe('colour', () => {
  test('a colour from the print beats a clashing colour', () => {
    assert.deepEqual(partners(kurti, [piece('palazzo', 'purple'), piece('palazzo', 'maroon')], 'festive'), [['maroon-palazzo']]);
  });
  test('a neutral beats an opposite colour', () => {
    const red = piece('kurti', 'red');
    const ids = partners(red, [piece('palazzo', 'blue'), piece('palazzo', 'beige')], 'festive').map((x: string[]) => x[0]);
    assert.equal(ids[0], 'beige-palazzo');
  });
});

describe('neighbours on the colour wheel', () => {
  test('pink sits closer to red than blue does', () => {
    assert.deepEqual(partners(piece('kurti', 'red'), [piece('palazzo', 'blue'), piece('palazzo', 'pink')], 'festive')[0], ['pink-palazzo']);
  });
});

describe('completing an outfit', () => {
  test('a saree brings its blouse and footwear', () => {
    const closet = [piece('saree_blouse', 'gold', { dressiness: 2, patterned: true }), piece('heels', 'gold', { dressiness: 2 })];
    const [o] = rankOutfits(piece('saree', 'red', { dressiness: 2, patterned: true }), closet, 'wedding');
    assert.deepEqual(kinds(o.pieces), ['saree', 'saree_blouse', 'heels']);
  });
  test('a lehenga brings its dupatta', () => {
    const closet = [piece('lehenga_blouse', 'gold', { dressiness: 3 }), piece('dupatta', 'red', { dressiness: 3, patterned: true })];
    const [o] = rankOutfits(piece('ghagra', 'red', { dressiness: 3 }), closet, 'wedding');
    assert.deepEqual(kinds(o.pieces), ['lehenga_blouse', 'ghagra', 'dupatta']);
  });
  test('a lehenga worn with a shirt is Indo-Western and has no dupatta', () => {
    const [o] = rankOutfits(whiteShirt, [maroonGhagra, piece('dupatta', 'red', { moods: ['fusion'] })], 'fusion');
    assert.deepEqual(kinds(o.pieces), ['shirt', 'ghagra']);
    assert.match(o.reason, /Indo-Western/);
  });
  test('a kurta and sharara get a dupatta for a wedding, not for the office', () => {
    const dressy = { dressiness: 2 as const, moods: ['office' as const, 'wedding' as const] };
    const kurta = piece('long_kurta', 'maroon', dressy);
    const closet = [piece('sharara', 'gold', dressy), piece('dupatta', 'gold', dressy)];
    assert.deepEqual(kinds(rankOutfits(kurta, closet, 'wedding')[0].pieces), ['long_kurta', 'sharara', 'dupatta']);
    assert.deepEqual(kinds(rankOutfits(kurta, closet, 'office')[0].pieces), ['long_kurta', 'sharara']);
  });
  test('tapping a dupatta shows only outfits that wear one', () => {
    const closet = [piece('lehenga_blouse', 'gold'), maroonGhagra, kurti, piece('palazzo', 'maroon')];
    assert.deepEqual(rankOutfits(piece('dupatta', 'red'), closet, 'festive').map((o) => kinds(o.pieces)[0]).sort(), ['kurti', 'lehenga_blouse']);
    for (const o of rankOutfits(piece('dupatta', 'red'), closet, 'festive')) assert.deepEqual(kinds(o.pieces).slice(1), ['ghagra', 'dupatta']);
  });
  test('a favourite wins between two equally good shoes', () => {
    const shoes = [piece('flats', 'black'), piece('flats', 'beige', { favourite: true })];
    assert.equal(rankOutfits(whiteShirt, [navyTrousers, ...shoes], 'office')[0].pieces[2].id, 'beige-flats');
  });
  test('names the part she is missing', () => {
    const [lehenga] = rankOutfits(maroonGhagra, [piece('lehenga_blouse', 'gold')], 'festive');
    assert.deepEqual(lehenga.missing, ['dupatta', 'footwear']);
    const [noShoes] = rankOutfits(whiteShirt, [navyTrousers], 'office');
    assert.deepEqual(noShoes.missing, ['footwear']);
    const [whole] = rankOutfits(whiteShirt, [navyTrousers, piece('flats', 'black')], 'office');
    assert.deepEqual(whole.missing, []);
  });
  test('sneakers join a fusion outfit only with jeans', () => {
    const [o] = rankOutfits(piece('kurti', 'red'), [blueJeans, piece('sneakers', 'white')], 'fusion');
    assert.deepEqual(kinds(o.pieces), ['kurti', 'jeans', 'sneakers']);
    const [t] = rankOutfits(piece('kurti', 'red'), [navyTrousers, piece('sneakers', 'white')], 'fusion');
    assert.deepEqual(kinds(t.pieces), ['kurti', 'trousers']);
  });
  test('the best matching footwear is chosen', () => {
    const [o] = rankOutfits(kurti, [piece('palazzo', 'maroon'), piece('juttis', 'purple'), piece('juttis', 'green'), piece('juttis', 'gold')], 'festive');
    assert.equal(o.pieces[2].id, 'gold-juttis');
  });
  test('every mood gives a complete outfit from a closet of every kind', () => {
    const all = (Object.keys(KINDS) as Kind[]).map((k) => piece(k, 'black', { dressiness: 2 }));
    for (const mood of MOODS) {
      const whole = all.flatMap((p) => rankOutfits(p, all, mood)).filter((o) => !o.missing.length);
      assert.ok(whole.length, mood);
      for (const o of whole) for (const p of o.pieces) assert.ok(moodsFor(p).includes(mood), `${mood} ${p.kind}`);
    }
  });
  test('tapping footwear gives a full outfit with it', () => {
    const [o] = rankOutfits(piece('sneakers', 'white'), [piece('tshirt', 'black'), blueJeans], 'casual');
    assert.deepEqual(kinds(o.pieces), ['tshirt', 'jeans', 'sneakers']);
  });
});

describe('her choices', () => {
  test('not for me brings the next outfit in that mood only', () => {
    const closet = [blueJeans, navyTrousers];
    const [first, second] = partners(whiteShirt, closet, 'office');
    const no = [{ a: first[0], b: whiteShirt.id, mood: 'office' as const }];
    assert.deepEqual(partners(whiteShirt, closet, 'office', no), [second]);
    assert.equal(partners(whiteShirt, closet, 'casual', no).length, 2);
  });
  test('not for me brings clearly different bottoms, not twins', () => {
    const twins = [1, 2, 3].map((n) => piece('trousers', 'navy', { id: `navy${n}` }));
    const top3 = rankOutfits(whiteShirt, [...twins, blueJeans, piece('skirt', 'black')], 'office').slice(0, 3);
    assert.deepEqual(top3.map((o) => o.pieces[1].kind).sort(), ['jeans', 'skirt', 'trousers']);
  });
  test('not for me on shoes brings other shoes with the same dress', () => {
    const dress = piece('dress', 'red');
    const closet = [piece('flats', 'black'), piece('heels', 'gold')];
    const [first] = partners(dress, closet, 'office');
    assert.equal(partners(dress, closet, 'office', [{ a: dress.id, b: first[0], mood: 'office' }]).length, 1);
    assert.notDeepEqual(partners(dress, closet, 'office', [{ a: dress.id, b: first[0], mood: 'office' }])[0], first);
  });
  test('a favourite moves up but never turns a poor pair into a match', () => {
    const closet = [blueJeans, navyTrousers];
    for (const p of closet) {
      const liked = closet.map((c) => (c === p ? { ...c, favourite: true } : c));
      assert.deepEqual(partners(whiteShirt, liked, 'office')[0], [p.id]);
    }
    assert.deepEqual(rankOutfits(kurti, [piece('palazzo', 'purple', { favourite: true })], 'festive'), []);
  });
  test('a piece that does not fit right now is never suggested', () => {
    assert.deepEqual(partners(whiteShirt, [{ ...blueJeans, fitsNow: false }, navyTrousers], 'office'), [['navy-trousers']]);
  });
  test('B12: a piece the scanner was unsure about is never suggested or offered until she checks it', () => {
    const unsure = { ...navyTrousers, needsCheck: true };
    assert.deepEqual(partners(whiteShirt, [unsure, blueJeans], 'office'), [['denim-jeans']]);
    assert.equal(readyOutfit([whiteShirt, unsure], 'office'), undefined);
    assert.deepEqual(moodsFor(unsure), []);
    assert.deepEqual(swapParts([whiteShirt, blueJeans], 'office', [whiteShirt, blueJeans, unsure])[1].options.map((p) => p.id), ['denim-jeans']);
    assert.deepEqual(partners(whiteShirt, [{ ...unsure, needsCheck: false }], 'office'), [['navy-trousers']]);
  });
});

test('a big closet answers fast enough to feel instant', () => {
  const colours: Colour[] = ['black', 'white', 'red', 'green', 'blue', 'pink', 'beige', 'navy', 'grey', 'mustard'];
  const many = (k: Kind, n: number) => Array.from({ length: n }, (_, i) => piece(k, colours[i % 10], { id: `${k}${i}` }));
  const closet = [...many('tshirt', 50), ...many('jeans', 25), ...many('trousers', 25), ...many('sneakers', 10)];
  const start = performance.now();
  suggest(closet[0], closet);
  suggest(closet[100], closet);
  assert.ok(performance.now() - start < 500);
});

describe('tests from the build plan', () => {
  const whiteTee = piece('tshirt', 'white');
  test('M10: with 50 t-shirts and one pant, the pant comes first, then two other kinds', () => {
    const tees = Array.from({ length: 50 }, (_, i) => piece('tshirt', 'red', { id: `tee${i}` }));
    const s = suggest(whiteTee, [whiteTee, ...tees, navyTrousers]);
    assert.equal(s.owned[0].pieces[1].id, 'navy-trousers');
    assert.equal(new Set(['trousers', ...s.ideas.map((i) => i.kind)]).size, 3);
  });
  test('M13: a white t-shirt goes to the office with trousers, not shorts', () => {
    assert.deepEqual(partners(whiteTee, [piece('shorts', 'black'), piece('trousers', 'black')], 'office'), [['black-trousers']]);
  });
  test('M14: Not for me twice gives three clearly different pants', () => {
    const colours: Colour[] = ['black', 'navy', 'grey', 'beige', 'brown'];
    const pants = Array.from({ length: 50 }, (_, i) => piece(i % 2 ? 'jeans' : 'trousers', colours[i % 5], { id: `pant${i}` }));
    const no: { a: string; b: string; mood: 'casual' }[] = [];
    const looks = [1, 2, 3].map(() => {
      const [, pant] = suggest(whiteTee, [whiteTee, ...pants], 'casual', no).owned[0].pieces;
      no.push({ a: whiteTee.id, b: pant.id, mood: 'casual' });
      return `${pant.colour} ${pant.kind}`;
    });
    assert.equal(new Set(looks).size, 3);
  });
  test('M17: a t-shirt is not offered for a wedding', () => {
    assert.ok(moodsFor(whiteTee).includes('casual'));
    assert.ok(!moodsFor(whiteTee).includes('wedding'));
  });
});

describe('the mood a piece opens with', () => {
  test('is the one she tagged it for', () => {
    assert.equal(startMood({ ...whiteShirt, moods: ['casual'] }, [blueJeans, navyTrousers]), 'casual');
  });
  test('is one with an outfit, when her tag has none', () => {
    assert.equal(startMood({ ...whiteShirt, moods: ['formal'] }, [piece('shorts', 'denim')]), 'casual');
  });
  test('is still a mood when nothing matches, and none for a piece that is only a record', () => {
    assert.equal(startMood(whiteShirt, []), 'office');
    assert.equal(startMood(piece('swimwear', 'black'), []), undefined);
  });
});

describe('the ready outfit', () => {
  const flats = piece('flats', 'black');
  test('a complete one beats one that still needs footwear', () => {
    const lehenga = [piece('lehenga_blouse', 'gold'), maroonGhagra]; // needs a dupatta
    const whole = [piece('saree', 'red'), piece('saree_blouse', 'gold'), piece('juttis', 'gold')];
    assert.deepEqual(readyOutfit([...lehenga, ...whole], 'festive')!.missing, []);
  });
  test('Not for me moves on to the next, until none are left', () => {
    const closet = [whiteShirt, navyTrousers, blueJeans, flats];
    const no: { a: string; b: string; mood: 'office' }[] = [];
    const seen: string[] = [];
    for (let o = readyOutfit(closet, 'office', no); o; o = readyOutfit(closet, 'office', no)) {
      const [a, b] = o.pieces;
      seen.push(b.id);
      no.push({ a: a.id, b: b.id, mood: 'office' });
    }
    assert.deepEqual(seen, ['navy-trousers', 'denim-jeans']);
  });
  test('M29: a piece that does not fit is not in it', () => {
    assert.equal(readyOutfit([whiteShirt, navyTrousers], 'office')!.pieces.length, 2);
    assert.equal(readyOutfit([{ ...whiteShirt, fitsNow: false }, navyTrousers], 'office'), undefined);
  });
  test('without a mood it is built around a favourite', () => {
    const closet = [whiteShirt, navyTrousers, blueJeans];
    assert.equal(readyOutfit(closet), undefined);
    assert.equal(readyOutfit([whiteShirt, navyTrousers, { ...blueJeans, favourite: true }])!.pieces[1].id, 'denim-jeans');
  });
});

const daysAgo = (days: number) => dayOf(new Date(Date.now() - days * 86_400_000));
const saved = (mood: SavedOutfit['mood'], pieces: Piece[], more: Partial<SavedOutfit> = {}): SavedOutfit =>
  ({ id: pieces.map((p) => p.id).join(), name: null, mood, byHer: false, favourite: false, pieces: pieces.map((p) => p.id), worn: [], ...more });
const first = (p: Piece, closet: Piece[], mood: SavedOutfit['mood'], mine: SavedOutfit[] = [], no: any[] = []) =>
  rankOutfits(p, closet, mood, no, mine)[0]?.pieces.map((x) => x.id);

describe('outfits she saved', () => {
  const flats = piece('flats', 'black');
  const closet = [whiteShirt, navyTrousers, blueJeans, maroonGhagra, flats];
  const hers = saved('office', [whiteShirt, maroonGhagra, flats], { byHer: true });

  test('M18: one kurti gets a different outfit for Office and for Festive', () => {
    const clothes = [kurti, navyTrousers, piece('sharara', 'maroon'), piece('juttis', 'gold'), flats];
    assert.deepEqual(first(kurti, clothes, 'office')?.slice(0, 2), ['mustard-kurti', 'navy-trousers']);
    assert.deepEqual(first(kurti, clothes, 'festive')?.slice(0, 2), ['mustard-kurti', 'maroon-sharara']);
  });
  test('M19: her own version comes first, for that mood only', () => {
    assert.ok(!partners(whiteShirt, closet, 'office').some((ids: string[]) => ids.includes('maroon-ghagra')));
    assert.deepEqual(first(whiteShirt, closet, 'office', [hers]), ['white-shirt', 'maroon-ghagra', 'black-flats']);
    assert.deepEqual(first(whiteShirt, closet, 'casual', [hers])?.[1], 'denim-jeans');
    assert.deepEqual(readyOutfit(closet, 'office', [], [hers])!.pieces.map((p) => p.id), hers.pieces);
    assert.match(suggest(whiteShirt, closet, 'office', [], [hers]).owned[0].reason, /^Your own choice\./);
  });
  test('M19: it comes first even after she once said no to those two pieces', () => {
    const no = [{ a: 'maroon-ghagra', b: 'white-shirt', mood: 'office' as const }];
    assert.equal(first(whiteShirt, closet, 'office', [hers], no)?.[1], 'maroon-ghagra');
    // Not for me takes "her own" away from it, and then it is gone from the suggestions.
    assert.equal(first(whiteShirt, closet, 'office', [{ ...hers, byHer: false }], no)?.[1], 'navy-trousers');
  });
  test('her version is not suggested while one of its pieces does not fit, or is gone', () => {
    const tight = closet.map((p) => (p.id === 'maroon-ghagra' ? { ...p, fitsNow: false } : p));
    assert.equal(first(whiteShirt, tight, 'office', [hers])?.[1], 'navy-trousers');
    assert.equal(first(whiteShirt, closet.filter((p) => p !== maroonGhagra), 'office', [hers])?.[1], 'navy-trousers');
  });
  test('her version of what the app would say is not shown twice', () => {
    const mine = saved('office', [whiteShirt, navyTrousers, flats], { byHer: true });
    const looks = rankOutfits(whiteShirt, closet, 'office', [], [mine]).map((o) => o.pieces.map((p) => p.id).join());
    assert.equal(new Set(looks).size, looks.length);
  });
  test('M20: a better new bottom is suggested, and the saved outfit is unchanged', () => {
    const plain = [kurti, navyTrousers, flats];
    const mine = [saved('office', [kurti, navyTrousers, flats])];
    const before = structuredClone(mine);
    const palazzo = piece('palazzo', 'maroon');
    assert.equal(first(kurti, plain, 'office', mine)?.[1], 'navy-trousers');
    assert.equal(first(kurti, [...plain, palazzo], 'office', mine)?.[1], 'maroon-palazzo');
    assert.deepEqual(mine, before);
  });
  test('M26: the best office outfit, worn yesterday, waits behind one not worn this week', () => {
    const best = first(whiteShirt, closet, 'office')!;
    assert.equal(best[1], 'navy-trousers');
    const worn = (...days: number[]) => [saved('office', [whiteShirt, navyTrousers, flats], { worn: days.map(daysAgo) })];
    for (const day of [1, 7]) {
      assert.equal(first(whiteShirt, closet, 'office', worn(day))?.[1], 'denim-jeans', `worn ${day} days ago`);
      assert.equal(readyOutfit(closet, 'office', [], worn(day))!.pieces[1].id, 'denim-jeans', `ready, worn ${day} days ago`);
    }
    assert.equal(first(whiteShirt, closet, 'office', worn(8))?.[1], 'navy-trousers');
  });
  test('M26: it also waits when she wore it with other shoes, or for another mood', () => {
    const mine = [saved('casual', [whiteShirt, navyTrousers, piece('sandals', 'brown')], { worn: [daysAgo(2)] })];
    assert.equal(first(whiteShirt, closet, 'office', mine)?.[1], 'denim-jeans');
  });
  test('when all were worn this week, the one worn longest ago comes first', () => {
    const mine = [
      saved('office', [whiteShirt, navyTrousers, flats], { worn: [daysAgo(1)] }),
      saved('office', [whiteShirt, blueJeans, flats], { worn: [daysAgo(3), daysAgo(20)] }),
    ];
    const few = [whiteShirt, navyTrousers, blueJeans, flats];
    assert.equal(first(whiteShirt, few, 'office', mine)?.[1], 'denim-jeans');
    assert.equal(readyOutfit(few, 'office', [], mine)!.pieces[1].id, 'denim-jeans');
  });
  test('what she is wearing today stays on the screen', () => {
    assert.equal(first(whiteShirt, closet, 'office', [saved('office', [whiteShirt, navyTrousers, flats], { worn: [daysAgo(0)] })])?.[1], 'navy-trousers');
  });
  test('a favourite outfit is the ready one under the heart, until Not for me', () => {
    const loved = saved('casual', [whiteShirt, blueJeans, flats], { favourite: true });
    assert.deepEqual(readyOutfit(closet, undefined, [], [loved])!.pieces.map((p) => p.id), loved.pieces);
    assert.equal(readyOutfit(closet, undefined, [{ a: 'denim-jeans', b: 'white-shirt', mood: 'casual' }], [loved]), undefined);
  });
  test('the same clothes in the same mood are found again, in any order', () => {
    assert.equal(findSaved([hers], { mood: 'office', pieces: [flats, whiteShirt, maroonGhagra] }), hers);
    assert.equal(findSaved([hers], { mood: 'fusion', pieces: [flats, whiteShirt, maroonGhagra] }), undefined);
    assert.equal(findSaved([hers], { mood: 'office', pieces: [whiteShirt, maroonGhagra] }), undefined);
  });
});

describe('swapping pieces', () => {
  const saree = piece('saree', 'red'), blouse = piece('saree_blouse', 'gold'), juttis = piece('juttis', 'gold'), sandals = piece('sandals', 'brown');
  const lehenga = piece('lehenga_blouse', 'gold'), dupatta = piece('dupatta', 'red'), tee = piece('tshirt', 'white');
  const all = [saree, piece('saree', 'teal'), blouse, juttis, sandals, lehenga, dupatta, tee, whiteShirt, kurti, navyTrousers, blueJeans, maroonGhagra];
  const parts = (pieces: Piece[], kept?: string, closet = all) => Object.fromEntries(swapParts(pieces, 'festive', closet, kept).map(({ area, options }) => [area, options.map((p) => p.id).sort()]));

  test('O4: a saree offers her blouses and footwear, never trousers, skirts or a t-shirt', () => {
    assert.deepEqual(parts([saree, blouse, juttis]), { upper: ['gold-saree_blouse', 'white-shirt'], footwear: ['brown-sandals', 'gold-juttis'] });
  });
  test('a kurti she tapped offers every bottom she owns, and footwear', () => {
    assert.deepEqual(parts([kurti, navyTrousers], 'mustard-kurti'), { lower: ['denim-jeans', 'maroon-ghagra', 'navy-trousers'], footwear: ['brown-sandals', 'gold-juttis'] });
  });
  test('with no piece tapped, the top can change too', () => {
    assert.ok(parts([kurti, navyTrousers]).upper.includes('white-shirt'));
  });
  test('a lehenga also offers dupattas, and a dress only footwear', () => {
    assert.deepEqual(Object.keys(parts([lehenga, maroonGhagra, juttis])), ['upper', 'lower', 'dupatta', 'footwear']);
    assert.deepEqual(Object.keys(parts([piece('dress', 'black'), juttis])), ['footwear']);
  });
  test('the best match for the mood comes first', () => {
    assert.equal(swapParts([kurti, navyTrousers], 'festive', all, 'mustard-kurti')[0].options[0].id, 'maroon-ghagra');
  });
  test('a piece that does not fit is not offered, unless it is already in the outfit', () => {
    const closet = all.map((p) => (p === navyTrousers || p === blueJeans ? { ...p, fitsNow: false } : p));
    assert.deepEqual(parts([kurti, navyTrousers], 'mustard-kurti', closet).lower, ['maroon-ghagra', 'navy-trousers']);
  });
  test('says why it works, and nothing when the rules would not pair them', () => {
    assert.equal(whyTogether([navyTrousers, whiteShirt], 'office'), 'White goes with almost anything.');
    assert.equal(whyTogether([piece('shorts', 'denim'), kurti], 'casual'), '');
  });
});

describe('the day an outfit was worn', () => {
  const now = new Date(2026, 11, 31, 0, 30); // half past midnight on her phone
  test('is the date on her phone, not in London', () => {
    assert.equal(dayOf(now), '2026-12-31');
  });
  test('is said in plain words', () => {
    assert.equal(wornWords(undefined, now), 'Not worn yet');
    assert.equal(wornWords('2026-12-31', now), 'Worn today');
    assert.equal(wornWords('2026-12-30', now), 'Worn yesterday');
    assert.equal(wornWords('2026-12-21', now), 'Worn 21 Dec');
    assert.equal(wornWords('2025-11-08', now), 'Worn 8 Nov 2025');
  });
});
