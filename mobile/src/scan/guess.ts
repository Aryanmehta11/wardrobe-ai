import { HUES, KINDS, NEUTRALS, type Colour, type Kind } from '../matching/catalog';

/** The names the scanner can give, each turned into numbers once on the laptop by FashionSigLIP. */
export interface Words {
  names: string[];
  /** One row of 32-bit floats per name, base64. */
  vectors: string;
}

export interface Guess {
  /** False when the photo looks more like a cup or a room than like any piece of clothing. */
  clothing: boolean;
  /** Up to three each, best first. */
  kinds: Kind[];
  colours: Colour[];
  /** Whether the first kind and colour can be saved without asking her. */
  sure: boolean;
}

// How far ahead of the second guess the first must be, as a difference in cosine similarity. On the 68 test
// photos this lets 22 through, 18 of them right in both kind and colour; without it, 42 of 68 are right.
const KIND_LEAD = 0.02;
const COLOUR_LEAD = 0.01;

const isKind = (name: string): name is Kind => name in KINDS;
const isColour = (name: string): name is Colour => name in HUES || (NEUTRALS as readonly string[]).includes(name);

/** Compares a photo's numbers with every name's numbers: the closest names are the guesses. */
export function guess(photo: Float32Array, { names, vectors }: Words): Guess {
  const table = new Float32Array(Uint8Array.from(atob(vectors), (c) => c.charCodeAt(0)).buffer);
  if (table.length !== names.length * photo.length) throw new Error('The photo and the names do not fit together');
  const ranked = names
    .map((name, row) => ({ name, score: photo.reduce((sum, v, i) => sum + v * table[row * photo.length + i], 0) }))
    .sort((a, b) => b.score - a.score);
  const kinds = ranked.filter(({ name }) => isKind(name)).slice(0, 3);
  const colours = ranked.filter(({ name }) => isColour(name)).slice(0, 3);
  const length = Math.hypot(...photo); // the names all have length 1, but a photo's numbers don't
  const lead = ([first, second]: typeof ranked) => (second ? (first.score - second.score) / length : Infinity);
  return {
    clothing: ranked.find(({ name }) => isKind(name) || name === 'nothing')?.name !== 'nothing',
    kinds: kinds.map(({ name }) => name as Kind),
    colours: colours.map(({ name }) => name as Colour),
    sure: lead(kinds) >= KIND_LEAD && lead(colours) >= COLOUR_LEAD,
  };
}
