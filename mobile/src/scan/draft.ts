import { KINDS, MOOD_RULES, MOODS, type Colour, type Dressiness, type Kind, type Mood } from '../matching/catalog';

/** One piece between the photo and Save. Kept on the phone, so leaving halfway loses nothing. */
export interface Draft {
  id: string; // also the saved piece's id, so saving twice cannot add it twice
  cutout: string | null;
  seconds: number;
  /** The scanner's guesses, best first; empty when she fills in the details herself. */
  kinds: Kind[];
  colours: Colour[];
  kind: Kind | null;
  colour: Colour | null;
  patterned: boolean;
  /** The colour that stands out in the pattern, if she says. */
  accent: Colour | null;
  dressiness: Dressiness;
  moods: Mood[];
}

const usualMoods = (kind: Kind, dressiness: Dressiness) =>
  MOODS.filter((mood) => {
    const { kinds, dressiness: [min, max] } = MOOD_RULES[mood];
    return kinds.includes(kind) && dressiness >= min && dressiness <= max;
  });

/** A new kind brings its own usual dressiness and moods. */
export function changeKind(draft: Draft, kind: Kind): Draft {
  const partyOnly = MOOD_RULES.wedding.kinds.includes(kind) && !MOOD_RULES.casual.kinds.includes(kind);
  const dressiness = partyOnly ? 2 : 1;
  return { ...draft, kind, dressiness, moods: usualMoods(kind, dressiness) };
}

export function startDraft(id: string, seen: Pick<Draft, 'kinds' | 'colours' | 'cutout' | 'seconds'>): Draft {
  const draft: Draft = { id, ...seen, kind: null, colour: seen.colours[0] ?? null, patterned: false, accent: null, dressiness: 1, moods: [] };
  return seen.kinds[0] ? changeKind(draft, seen.kinds[0]) : draft;
}

/** "Maroon ghagra", without the kind's other names */
export const ideaName = (piece: { kind: Kind; colour: Colour }) => pieceName(piece).split(' or ')[0];

/** "maroon ghagra", for the middle of a sentence */
export const shortName = (piece: { kind: Kind; colour: Colour }) => pieceName(piece).toLowerCase().split(' or ')[0];

export function correctionsOf({ kinds, colours, kind, colour }: Draft) {
  return [
    { field: 'kind', guessed: kinds[0], chosen: kind },
    { field: 'main_colour', guessed: colours[0], chosen: colour },
  ].filter(({ guessed, chosen }) => guessed && chosen && guessed !== chosen);
}

/** "Mustard kurti" */
export function pieceName({ kind, colour }: { kind: Kind | null; colour: Colour | null }) {
  const words = [colour, kind && KINDS[kind].label.toLowerCase()].filter(Boolean).join(' ');
  return words && words[0].toUpperCase() + words.slice(1);
}
