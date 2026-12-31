// The clothes, colours and moods Wardrobe AI knows, and which clothes suit which mood.
// Pure data: change a rule here and the matching follows.

export type Area = 'upper' | 'lower' | 'full' | 'footwear' | 'dupatta' | 'other';
type Origin = 'western' | 'indian';

function kind(label: string, area: Area, origin: Origin = 'western') {
  return { label, area, origin };
}

export const KINDS = {
  tshirt: kind('T-shirt', 'upper'),
  jersey: kind('Jersey', 'upper'),
  shirt: kind('Shirt', 'upper'),
  blouse_top: kind('Blouse top', 'upper'),
  crop_top: kind('Crop top', 'upper'),
  tank_top: kind('Tank top', 'upper'),
  bodysuit: kind('Bodysuit', 'upper'),
  polo: kind('Polo', 'upper'),
  sweater: kind('Sweater', 'upper'),
  hoodie: kind('Hoodie', 'upper'),
  active_top: kind('Active top', 'upper'),
  kurti: kind('Kurti', 'upper', 'indian'),
  long_kurta: kind('Long kurta', 'upper', 'indian'),
  short_kurta: kind('Short kurta', 'upper', 'indian'),
  tunic: kind('Tunic', 'upper', 'indian'),
  saree_blouse: kind('Saree blouse', 'upper', 'indian'),
  lehenga_blouse: kind('Lehenga blouse', 'upper', 'indian'),

  jeans: kind('Jeans', 'lower'),
  trousers: kind('Trousers', 'lower'),
  shorts: kind('Shorts', 'lower'),
  skirt: kind('Skirt', 'lower'),
  leggings: kind('Leggings', 'lower'),
  capris: kind('Capris', 'lower'),
  gym_tights: kind('Gym tights', 'lower'),
  joggers: kind('Joggers', 'lower'),
  palazzo: kind('Palazzo', 'lower', 'indian'),
  ethnic_pants: kind('Straight ethnic pants', 'lower', 'indian'),
  churidar: kind('Churidar', 'lower', 'indian'),
  salwar: kind('Salwar', 'lower', 'indian'),
  patiala: kind('Patiala', 'lower', 'indian'),
  sharara: kind('Sharara', 'lower', 'indian'),
  dhoti_pants: kind('Dhoti pants', 'lower', 'indian'),
  ghagra: kind('Ghagra or lehenga skirt', 'lower', 'indian'),

  dress: kind('Dress', 'full'),
  gown: kind('Gown', 'full'),
  jumpsuit: kind('Jumpsuit', 'full'),
  playsuit: kind('Playsuit', 'full'),
  kaftan: kind('Kaftan', 'full'),
  saree: kind('Saree', 'full', 'indian'),
  draped_saree: kind('Pre-draped saree', 'full', 'indian'),
  anarkali: kind('Anarkali', 'full', 'indian'),

  sneakers: kind('Sneakers', 'footwear'),
  sports_shoes: kind('Sports shoes', 'footwear'),
  heels: kind('Heels', 'footwear'),
  block_heels: kind('Block heels', 'footwear'),
  sandals: kind('Sandals', 'footwear'),
  flats: kind('Flats', 'footwear'),
  boots: kind('Boots', 'footwear'),
  formal_shoes: kind('Formal shoes', 'footwear'),
  slippers: kind('Slippers or flip-flops', 'footwear'),
  juttis: kind('Juttis', 'footwear', 'indian'),
  kolhapuris: kind('Kolhapuris', 'footwear', 'indian'),

  dupatta: kind('Dupatta', 'dupatta', 'indian'),

  // Kept as a record in the closet, never matched in release one.
  swimwear: kind('Swimwear', 'other'),
  jacket: kind('Jacket or layer', 'other'),
  sherwani: kind('Sherwani', 'other', 'indian'),
  other: kind('Something else', 'other'),
} as const;

export type Kind = keyof typeof KINDS;

export const NEUTRALS = [
  'black', 'white', 'grey', 'beige', 'brown', 'navy', 'denim', 'gold', 'silver',
] as const;

/** Where each colour sits on a 12-step colour wheel. */
export const HUES = {
  red: 0, maroon: 0, orange: 1, yellow: 2, mustard: 2, green: 4, teal: 5,
  blue: 7, purple: 9, pink: 11,
} as const;

export type Colour = (typeof NEUTRALS)[number] | keyof typeof HUES;

export const MOODS = ['office', 'formal', 'casual', 'festive', 'wedding', 'fusion'] as const;
export type Mood = (typeof MOODS)[number];

/** 1 simple, 2 dressy, 3 heavy. */
export type Dressiness = 1 | 2 | 3;

export interface MoodRule {
  kinds: readonly Kind[];
  dressiness: readonly [min: Dressiness, max: Dressiness];
}

/** Kinds are listed best first: ideas to buy are offered in this order. */
export const MOOD_RULES: Record<Mood, MoodRule> = {
  office: {
    kinds: [
      'shirt', 'blouse_top', 'kurti', 'long_kurta', 'tshirt', 'polo', 'sweater', 'tunic', 'saree_blouse',
      'trousers', 'palazzo', 'jeans', 'ethnic_pants', 'leggings', 'churidar', 'salwar', 'skirt',
      'dress', 'saree',
      'flats', 'block_heels', 'formal_shoes', 'juttis', 'sandals', 'heels',
    ],
    dressiness: [1, 2],
  },
  formal: {
    kinds: ['shirt', 'blouse_top', 'saree_blouse', 'trousers', 'skirt', 'dress', 'saree', 'heels', 'formal_shoes', 'block_heels'],
    dressiness: [1, 2],
  },
  casual: {
    kinds: [
      'tshirt', 'shirt', 'crop_top', 'kurti', 'short_kurta', 'tank_top', 'polo', 'blouse_top', 'bodysuit',
      'tunic', 'long_kurta', 'sweater', 'hoodie', 'jersey',
      'jeans', 'palazzo', 'shorts', 'leggings', 'skirt', 'trousers', 'capris', 'joggers', 'salwar', 'patiala',
      'dress', 'jumpsuit', 'playsuit', 'kaftan',
      'sneakers', 'sandals', 'flats', 'kolhapuris', 'boots', 'slippers', 'juttis',
    ],
    dressiness: [1, 2],
  },
  festive: {
    kinds: [
      'kurti', 'long_kurta', 'short_kurta', 'lehenga_blouse', 'saree_blouse',
      'palazzo', 'sharara', 'ghagra', 'churidar', 'salwar', 'patiala', 'dhoti_pants', 'ethnic_pants',
      'saree', 'anarkali', 'draped_saree',
      'juttis', 'sandals', 'block_heels', 'kolhapuris', 'heels', 'dupatta',
    ],
    dressiness: [1, 3],
  },
  wedding: {
    kinds: [
      'lehenga_blouse', 'saree_blouse', 'long_kurta', 'kurti', 'short_kurta', 'ghagra', 'sharara',
      'saree', 'anarkali', 'draped_saree', 'gown',
      'heels', 'juttis', 'block_heels', 'sandals', 'dupatta',
    ],
    dressiness: [2, 3],
  },
  fusion: {
    kinds: [
      'shirt', 'crop_top', 'short_kurta', 'kurti',
      'ghagra', 'palazzo', 'dhoti_pants', 'sharara', 'jeans', 'trousers', 'skirt',
      'saree',
      'sandals', 'block_heels', 'juttis', 'sneakers', 'kolhapuris',
    ],
    dressiness: [1, 3],
  },
};

/** The only Western pieces an Indian one goes with, and the other way round. */
export const MIXES: Partial<Record<Kind, readonly Kind[]>> = {
  shirt: ['ghagra', 'sharara', 'palazzo', 'dhoti_pants', 'saree', 'draped_saree'],
  crop_top: ['ghagra', 'sharara', 'palazzo', 'dhoti_pants', 'saree', 'draped_saree'],
  blouse_top: ['palazzo'],
  tshirt: ['palazzo', 'dhoti_pants'],
  tank_top: ['palazzo', 'dhoti_pants'],
  jeans: ['kurti', 'short_kurta'],
  trousers: ['kurti', 'long_kurta'],
  leggings: ['long_kurta'],
};

/** Blouses only go with these; they are never worn as an ordinary top. */
export const BLOUSES: Partial<Record<Kind, readonly Kind[]>> = {
  saree_blouse: ['saree', 'draped_saree', 'ghagra', 'sharara'],
  lehenga_blouse: ['ghagra', 'sharara'],
};

/** Colours an idea to buy can come in, plainest first. */
const WESTERN_COLOURS: readonly Colour[] = ['black', 'navy', 'white', 'beige', 'brown', 'grey', 'maroon', 'green', 'pink'];
const INDIAN_COLOURS: readonly Colour[] = ['gold', 'maroon', 'white', 'beige', 'black', 'red', 'pink', 'green', 'teal', 'mustard', 'navy'];
const FOOTWEAR_COLOURS: readonly Colour[] = ['black', 'brown', 'beige', 'gold', 'white', 'silver'];
export function shopColours(k: Kind, mood: Mood): readonly Colour[] {
  if (k === 'jeans') return ['denim', 'black', 'white', 'grey'];
  if (KINDS[k].area === 'footwear') {
    return mood === 'festive' || mood === 'wedding' ? ['gold', 'silver', 'beige', 'brown'] : FOOTWEAR_COLOURS;
  }
  return KINDS[k].origin === 'indian' ? INDIAN_COLOURS : WESTERN_COLOURS;
}
