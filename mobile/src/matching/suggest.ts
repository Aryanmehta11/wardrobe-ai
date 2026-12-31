import { Area, BLOUSES, Colour, Dressiness, HUES, Kind, KINDS, MIXES, Mood, MOOD_RULES, MOODS, shopColours } from './catalog';
import { dayOf } from './days';

export interface Piece {
  id: string;
  kind: Kind;
  colour: Colour;
  /** Other colours in the piece, such as the flowers in a print. */
  accents: Colour[];
  patterned: boolean;
  dressiness: Dressiness;
  /** Moods she picked herself. They add to the built-in rules. */
  moods: Mood[];
  favourite: boolean;
  fitsNow: boolean;
  /** The scanner wasn't sure what it is and she hasn't looked yet, so it is never suggested. */
  needsCheck?: boolean;
}
export interface Outfit { mood: Mood; pieces: Piece[]; score: number; reason: string; missing: Area[]; /** The day in the past week she last wore its two main pieces together. */ worn?: string }
/** An outfit she saved. */
export interface SavedOutfit {
  id: string;
  name: string | null;
  mood: Mood;
  /** Her own version, not one the app suggested. */
  byHer: boolean;
  favourite: boolean;
  /** Ids of its pieces, the two main ones first. */
  pieces: string[];
  /** Days she wore it, newest first. */
  worn: string[];
}
export interface Idea { mood: Mood; kind: Kind; colour: Colour; score: number; reason: string; link: string }
export interface DislikedPair { a: string; b: string; mood: Mood }
export interface Suggestions { owned: Outfit[]; ideas: Idea[] }

const MATCH = 75;
const OPTIONS = 3;
/** The parts of an outfit, main ones first. */
export const ORDER: Area[] = ['full', 'upper', 'lower', 'dupatta', 'footwear'];
const SAREES: Kind[] = ['saree', 'draped_saree'];
const KURTAS: Kind[] = ['kurti', 'long_kurta', 'short_kurta'];
const TOO_SPORTY: Kind[] = ['sneakers', 'sports_shoes', 'slippers', 'boots'];
const TOO_DRESSY_FOR_SPORTY: Kind[] = ['saree', 'draped_saree', 'anarkali', 'gown', 'ghagra', 'sharara'];

const area = (p: { kind: Kind }): Area => KINDS[p.kind].area;
const indian = (p: Piece) => KINDS[p.kind].origin === 'indian';
const isSaree = (p: Piece) => SAREES.includes(p.kind);
export const inOrder = <P extends Piece>(pieces: P[]) => [...pieces].sort((x, y) => ORDER.indexOf(area(x)) - ORDER.indexOf(area(y)));
const label = (p: Piece) => KINDS[p.kind].label.toLowerCase();

export function moodsFor(piece: Piece): Mood[] {
  if (area(piece) === 'other' || piece.needsCheck) return [];
  return MOODS.filter((m) => {
    const { kinds, dressiness: [min, max] } = MOOD_RULES[m];
    return piece.moods.includes(m) || (kinds.includes(piece.kind) && piece.dressiness >= min && piece.dressiness <= max);
  });
}

/** Can these two be worn together at all? Colour is scored separately. */
function goTogether(a: Piece, b: Piece, mood: Mood): boolean {
  const [first, second] = inOrder([a, b]);
  const shoes = area(second) === 'footwear';
  const mixed = indian(a) !== indian(b);

  if (Math.abs(a.dressiness - b.dressiness) > 1) return false;
  if (shoes) return !(TOO_SPORTY.includes(second.kind) && TOO_DRESSY_FOR_SPORTY.includes(first.kind));
  if (area(second) === 'dupatta') return true;

  // A full outfit only takes a top when it is a saree, and that top is its blouse.
  if (area(first) === 'full' && !isSaree(first)) return false;
  if (area(first) === area(second)) return false;
  const top = area(first) === 'upper' ? first : second;
  const other = top === first ? second : first;
  if (BLOUSES[top.kind]) { if (!BLOUSES[top.kind]!.includes(other.kind)) return false; }
  else if (isSaree(first) && !mixed) return false;

  if (mood === 'fusion' ? !mixed : mixed && isSaree(first)) return false;
  if (mixed && !MIXES[a.kind]?.includes(b.kind) && !MIXES[b.kind]?.includes(a.kind)) return false;
  if (a.patterned && b.patterned && !isSaree(first)) return false;
  return !(a.dressiness === 3 && b.dressiness === 3 && mixed);
}

const hue = (c: Colour): number | undefined => (HUES as Partial<Record<Colour, number>>)[c];

function colourScore(a: Colour, b: Colour): { points: number; reason: string } {
  const x = hue(a), y = hue(b);
  if (a === b) return { points: 15, reason: `Both are ${a}, so it looks put together` };
  if (x === undefined || y === undefined) return { points: 25, reason: `${x === undefined ? a : b} goes with almost anything` };
  if ([a, b].includes('mustard') && [a, b].includes('purple')) return { points: -20, reason: '' };
  const gap = Math.min(Math.abs(x - y), 12 - Math.abs(x - y));
  if (gap === 0) return { points: 15, reason: `${a} and ${b} are close shades` };
  if (gap <= 2) return { points: 20, reason: `${a} and ${b} sit well together` };
  if (gap >= 5) return { points: 10, reason: `${a} and ${b} make a bright contrast` };
  return { points: 0, reason: `${a} with ${b}, kept simple` };
}

/** 50 to start, 75 or more is a match. Favourites are left out, so they can't rescue a poor pair. */
function scorePair(a: Piece, b: Piece): { score: number; reason: string } {
  const colour = colourScore(a.colour, b.colour);
  let score = 50 + 15 + 15 + colour.points; // suits the mood, and a style that goes together
  let reason = colour.reason;
  if (a.patterned !== b.patterned) {
    score += 10;
    const [print, plain] = a.patterned ? [a, b] : [b, a];
    if (print.accents.includes(plain.colour)) {
      score += 25;
      reason = `${plain.colour} picks up the print`;
    }
  }
  return { score, reason: reason.charAt(0).toUpperCase() + reason.slice(1) };
}

/** How well two pieces match, or 0 when they don't. */
function matchScore(a: Piece, b: Piece, mood: Mood): number {
  if (!goTogether(a, b, mood)) return 0;
  const { score } = scorePair(a, b);
  return score >= MATCH ? score : 0;
}

/** Why an outfit works, or '' when the rules wouldn't put its main pieces together. */
export function whyTogether(pieces: Piece[], mood: Mood): string {
  const [a, b] = inOrder(pieces);
  return b && matchScore(a, b, mood) ? reasonFor(a, b, mood) : '';
}

const mainPair = (ids: string[]) => ids.slice(0, 2).sort().join();

/** When she last wore each main pair, in the 7 days before today. Today is left out, so an outfit stays put while she wears it. */
function wornLately(saved: SavedOutfit[]): Map<string, string> {
  const [weekAgo, today] = [dayOf(new Date(), 7), dayOf(new Date())];
  const last = new Map<string, string>();
  for (const { pieces, worn } of saved) {
    for (const day of worn) if (day >= weekAgo && day < today && day > (last.get(mainPair(pieces)) ?? '')) last.set(mainPair(pieces), day);
  }
  return last;
}

/** Marks what she wore this week and moves it to the end, longest ago first. */
function freshFirst(outfits: Outfit[], saved: SavedOutfit[]): Outfit[] {
  const last = wornLately(saved);
  if (!last.size) return outfits;
  const day = (o: Outfit) => o.worn ?? '';
  return outfits.map((o) => ({ ...o, worn: last.get(mainPair(o.pieces.map(({ id }) => id))) }))
    .sort((x, y) => (day(x) < day(y) ? -1 : day(x) > day(y) ? 1 : 0));
}

/** The saved outfit with exactly these clothes, for this mood. */
export const findSaved = (saved: SavedOutfit[], { mood, pieces }: Pick<Outfit, 'mood' | 'pieces'>) =>
  saved.find((o) => o.mood === mood && o.pieces.length === pieces.length && pieces.every(({ id }) => o.pieces.includes(id)));

/** One piece for each part. After she changes what a piece is, a saved outfit can hold two tops, or a jacket for a skirt. */
export const onePerPart = <P extends { kind: Kind }>(pieces: P[]) =>
  pieces.filter((p, i) => ORDER.includes(area(p)) && pieces.findIndex((other) => area(other) === area(p)) === i);

/** A saved outfit as a suggestion, unless one of its pieces is gone or doesn't fit. */
function fromSaved({ mood, byHer, pieces: ids }: SavedOutfit, closet: Piece[]): Outfit[] {
  const pieces = ids.flatMap((id) => closet.find((p) => p.id === id && p.fitsNow) ?? []);
  if (onePerPart(pieces).length < ids.length) return [];
  const why = whyTogether(pieces, mood);
  return [{ mood, pieces, score: 0, missing: [], reason: byHer ? `Your own choice. ${why}`.trim() : why }];
}

function wantsDupatta(core: Piece[], mood: Mood): boolean {
  const top = core.find((p) => area(p) === 'upper');
  const bottom = core.find((p) => area(p) === 'lower');
  if (!top || !bottom || !indian(top)) return false;
  if (bottom.kind === 'ghagra') return true;
  return (mood === 'festive' || mood === 'wedding') && KURTAS.includes(top.kind)
    && ['sharara', 'salwar', 'churidar'].includes(bottom.kind);
}

/** Every outfit that includes this piece: her own versions, then best first, then those worn this week. Without a mood, everyday moods come before fusion. */
export function rankOutfits(piece: Piece, closet: Piece[], mood?: Mood, disliked: DislikedPair[] = [], saved: SavedOutfit[] = []): Outfit[] {
  const inMood = (m: Mood) => {
    if (!moodsFor(piece).includes(m)) return [];
    const mine = saved.filter((o) => o.byHer && o.mood === m && o.pieces.includes(piece.id));
    const others = outfitsInMood(piece, closet, m, disliked).filter((o) => !findSaved(mine, o));
    return [...mine.flatMap((o) => fromSaved(o, closet)), ...others];
  };
  if (mood) return freshFirst(inMood(mood), saved);
  const seen = new Set<string>();
  return freshFirst(moodsFor(piece).flatMap(inMood).filter((o) => {
    const key = o.pieces.map((p) => p.id).join();
    return !seen.has(key) && seen.add(key);
  }), saved);
}

function outfitsInMood(piece: Piece, closet: Piece[], mood: Mood, disliked: DislikedPair[]): Outfit[] {
  const pool = closet.filter((p) => p.fitsNow && moodsFor(p).includes(mood));
  const no = new Set(disliked.filter((d) => d.mood === mood).flatMap((d) => [`${d.a}|${d.b}`, `${d.b}|${d.a}`]));
  const match = (a: Piece, b: Piece) => (no.has(`${a.id}|${b.id}`) ? 0 : matchScore(a, b, mood));
  // The tapped piece is the only choice for its own part of the outfit.
  const of = (a: Area) => (area(piece) === a ? [piece] : pool.filter((p) => area(p) === a));
  const tapped = area(piece);
  const shoes = of('footwear');
  const dupattas = of('dupatta');

  const pairs: [Piece, Piece][] = [];
  const pairUp = (as: Piece[], bs: Piece[]) => { for (const a of as) for (const b of bs) pairs.push([a, b]); };
  if (tapped !== 'full') pairUp(of('upper'), of('lower'));
  if (tapped !== 'lower') {
    const fulls = of('full');
    pairUp(fulls.filter(isSaree), of('upper'));
    if (tapped !== 'upper') pairUp(fulls.filter((f) => !isSaree(f)), shoes);
  }

  const kindOrder = MOOD_RULES[mood].kinds;
  const place = (p: Piece) => { const i = kindOrder.indexOf(p.kind); return i < 0 ? kindOrder.length : i; };
  const best = (options: Piece[], core: Piece[]) => options
    .map((p) => {
      const scores = core.map((c) => match(p, c));
      return { p, score: scores.includes(0) ? 0 : scores.reduce((x, y) => x + y, p.favourite ? 5 : 0) };
    })
    .filter((x) => x.score)
    .sort((x, y) => y.score - x.score || place(x.p) - place(y.p))[0]?.p;

  const outfits: (Outfit & { place: number; look: string })[] = [];
  for (const core of pairs) {
    const score = match(core[0], core[1]);
    if (!score) continue;
    const pieces: Piece[] = [...core];
    const missing: Area[] = [];
    if (wantsDupatta(core, mood)) {
      const dupatta = best(dupattas, core);
      if (dupatta) pieces.push(dupatta);
      else if (core[1].kind === 'ghagra') missing.push('dupatta');
    }
    if (area(core[1]) !== 'footwear') {
      const jeans = core.some((p) => p.kind === 'jeans');
      const shoe = best(shoes.filter((s) => mood !== 'fusion' || jeans || s.kind !== 'sneakers'), core);
      if (shoe) pieces.push(shoe);
      else missing.push('footwear');
    }
    if (!pieces.includes(piece)) continue;
    const others = core.filter((p) => p !== piece);
    outfits.push({
      mood, pieces, missing,
      score: score + (others.some((p) => p.favourite) ? 5 : 0),
      reason: reasonFor(core[0], core[1], mood),
      place: others.reduce((sum, p) => sum + place(p), 0),
      look: others.map((p) => `${p.colour} ${p.kind}`).join(),
    });
  }
  outfits.sort((x, y) => y.score - x.score || x.place - y.place);

  // Near-identical looks wait until every different one has had a turn.
  const seen = new Set<string>();
  const twins: typeof outfits = [];
  const different = outfits.filter((o) => (seen.has(o.look) ? (twins.push(o), false) : seen.add(o.look)));
  return [...different, ...twins].map(({ place: _p, look: _l, ...o }) => o);
}

function reasonFor(a: Piece, b: Piece, mood: Mood): string {
  const { reason } = scorePair(a, b);
  return mood === 'fusion' ? `Indo-Western: ${label(a)} with ${label(b)}. ${reason}.` : `${reason}.`;
}

/** The mood to open a piece with: one she tagged it for if she can, and one she has an outfit for. */
export function startMood(piece: Piece, closet: Piece[], disliked: DislikedPair[] = [], saved: SavedOutfit[] = []): Mood | undefined {
  const all = moodsFor(piece);
  const moods = [...all.filter((m) => piece.moods.includes(m)), ...all.filter((m) => !piece.moods.includes(m))];
  return moods.find((m) => rankOutfits(piece, closet, m, disliked, saved).length) ?? moods[0];
}

const ENOUGH = 5; // comparing every top in a big closet takes a phone seconds

/** One outfit to wear now, her own version first. Without a mood, a favourite outfit or one built around a favourite piece. */
export function readyOutfit(closet: Piece[], mood?: Mood, disliked: DislikedPair[] = [], saved: SavedOutfit[] = []): Outfit | undefined {
  const saidNo = ({ mood: m, pieces: [a, b] }: SavedOutfit) => disliked.some((d) => d.mood === m && [d.a, d.b].includes(a) && [d.a, d.b].includes(b));
  const mine = saved.filter((o) => (mood ? o.byHer && o.mood === mood : o.favourite && (o.byHer || !saidNo(o)))).flatMap((o) => fromSaved(o, closet));
  const starts = closet.filter((p) => p.fitsNow && (mood ? ['upper', 'full'].includes(area(p)) : p.favourite));
  const found: Outfit[] = [];
  for (const p of starts) {
    found.push(...rankOutfits(p, closet, mood, disliked, saved).slice(0, 1));
    if (found.filter((o) => !o.missing.length && !o.worn).length === ENOUGH) break;
  }
  found.sort((x, y) => x.missing.length - y.missing.length || y.score - x.score);
  return freshFirst([...mine, ...found], saved)[0];
}

/** What she can change in an outfit: each part with her clothes for it, best match first. The piece she tapped stays. */
export function swapParts<P extends Piece>(pieces: P[], mood: Mood, closet: P[], tapped?: string): { area: Area; options: P[] }[] {
  const now = inOrder(pieces);
  const [main, second] = now;
  const parts: Area[] = area(main) !== 'full' ? ['upper', 'lower', 'footwear'] : isSaree(main) ? ['upper', 'footwear'] : ['footwear'];
  if (wantsDupatta(now, mood) || now.some((p) => area(p) === 'dupatta')) parts.push('dupatta');
  const blouse = (k: Kind) => !!(BLOUSES[k] ?? MIXES[k])?.includes('saree');
  const suits = (p: Piece, other?: Piece) => (moodsFor(p).includes(mood) ? 1000 : 0) + (other ? matchScore(p, other, mood) : 0);
  return ORDER.filter((a) => parts.includes(a) && !now.some((p) => p.id === tapped && area(p) === a)).map((a) => {
    const other = area(main) === a ? second : main;
    const options = closet.filter((p) => area(p) === a && !p.needsCheck && (p.fitsNow || now.some(({ id }) => id === p.id)) && (!isSaree(main) || a !== 'upper' || blouse(p.kind)));
    return { area: a, options: options.map((p) => ({ p, score: suits(p, other) })).sort((x, y) => y.score - x.score).map(({ p }) => p) };
  }).filter(({ options }) => options.length);
}

/** Three options: her best owned outfit first, then ideas to buy in the same mood. */
export function suggest(piece: Piece, closet: Piece[], mood?: Mood, disliked: DislikedPair[] = [], saved: SavedOutfit[] = []): Suggestions {
  const owned = rankOutfits(piece, closet, mood, disliked, saved).slice(0, 1);
  const ideaMood = mood ?? owned[0]?.mood ?? moodsFor(piece)[0];
  if (!ideaMood) return { owned, ideas: [] };
  const shown = owned.flatMap((o) => o.pieces.map((p) => p.kind));
  return { owned, ideas: ideasToBuy(piece, closet, ideaMood, shown).slice(0, OPTIONS - owned.length) };
}

function ideasToBuy(piece: Piece, closet: Piece[], mood: Mood, shown: Kind[]): Idea[] {
  if (!moodsFor(piece).includes(mood)) return [];
  const { kinds } = MOOD_RULES[mood];
  const dressiness = Math.min(2, piece.dressiness) as Dressiness;
  const sameArea = closet.filter((c) => area(c) === area(piece));
  const perKind = kinds.filter((k) => !shown.includes(k) && worthBuying(piece, k, mood)).map((k) =>
    shopColours(k, mood)
      .map((colour): Piece => ({ id: '', kind: k, colour, accents: [], patterned: false, dressiness, moods: [], favourite: false, fitsNow: true }))
      .filter((p) => goTogether(piece, p, mood) && !closet.some((c) => c.kind === k && c.colour === p.colour))
      .map((p) => ({
        p, ...scorePair(piece, p),
        suits: sameArea.reduce((sum, c) => sum + (goTogether(c, p, mood) ? scorePair(c, p).score : 0), 0),
      }))
      .sort((x, y) => y.score - x.score || y.suits - x.suits));
  // One of each kind first, then second colours, so there are always enough.
  const rounds = Math.max(0, ...perKind.map((k) => k.length));
  return Array.from({ length: rounds }, (_, i) => perKind.flatMap((k) => k.slice(i, i + 1))).flat().map(({ p, score }) => ({
    mood, kind: p.kind, colour: p.colour, score, reason: reasonFor(piece, p, mood), link: myntraLink(p.kind, p.colour),
  }));
}

/** Is this kind a part the outfit still needs? A top needs a bottom before it needs shoes. */
function worthBuying(piece: Piece, k: Kind, mood: Mood): boolean {
  const a = KINDS[k].area;
  switch (area(piece)) {
    case 'upper': return a === 'lower' || a === 'full';
    case 'lower': return a === 'upper';
    case 'full': return a === 'footwear' || (a === 'upper' && isSaree(piece));
    case 'footwear': return (a === 'lower' || a === 'full') && (mood !== 'fusion' || piece.kind !== 'sneakers' || k === 'jeans');
    default: return ['ghagra', 'sharara', 'salwar', 'churidar'].includes(k);
  }
}

const SEARCH_WORDS: Partial<Record<Kind, string>> = {
  tshirt: 'tshirts', ghagra: 'lehenga-skirt', draped_saree: 'ready-to-wear-saree', slippers: 'flip-flops',
};
/** A search on Myntra, in women's clothes. */
export function myntraLink(k: Kind, colour: Colour): string {
  return `https://www.myntra.com/women-${colour === 'denim' ? 'blue' : colour}-${SEARCH_WORDS[k] ?? k.replace(/_/g, '-')}`;
}
