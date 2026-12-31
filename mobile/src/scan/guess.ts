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
}

const isKind = (name: string): name is Kind => name in KINDS;
const isColour = (name: string): name is Colour => name in HUES || (NEUTRALS as readonly string[]).includes(name);

/** Compares a photo's numbers with every name's numbers: the closest names are the guesses. */
export function guess(photo: Float32Array, { names, vectors }: Words): Guess {
  const table = new Float32Array(Uint8Array.from(atob(vectors), (c) => c.charCodeAt(0)).buffer);
  if (table.length !== names.length * photo.length) throw new Error('The photo and the names do not fit together');
  const ranked = names
    .map((name, row) => ({ name, score: photo.reduce((sum, v, i) => sum + v * table[row * photo.length + i], 0) }))
    .sort((a, b) => b.score - a.score)
    .map(({ name }) => name);
  return {
    clothing: ranked.find((name) => isKind(name) || name === 'nothing') !== 'nothing',
    kinds: ranked.filter(isKind).slice(0, 3),
    colours: ranked.filter(isColour).slice(0, 3),
  };
}
