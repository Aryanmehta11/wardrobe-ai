import type { Colour, Kind } from '../matching/catalog';

export interface Scan {
  /** Why the photo can't be used as it is; null when it is fine. */
  problem: 'dark' | 'nothing' | null;
  /** Up to three guesses each, best first. */
  kinds: Kind[];
  colours: Colour[];
  /** Whether the first guesses are clear enough to save without asking her. */
  sure: boolean;
  /** The garment on a transparent background, as a WebP data address. */
  cutout: string | null;
}
