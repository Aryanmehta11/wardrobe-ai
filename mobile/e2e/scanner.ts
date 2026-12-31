import { Buffer } from 'node:buffer';
import type { Page } from '@playwright/test';
import type { Scan } from '../src/scan/result';
import type { Colour, Kind } from '../src/matching/catalog';
import { PICTURE, USER_ID, type Backend } from './backend';

declare global {
  interface Window {
    heldPhotos?: number[];
    scanned?: number[];
  }
}

const cutout = `data:image/webp;base64,${PICTURE.toString('base64')}`;
export const KURTI: Scan = { problem: null, kinds: ['kurti', 'tunic', 'long_kurta'], colours: ['mustard', 'gold', 'yellow'], cutout, sure: true };

/** Decides what the stand-in scanner sees, or makes it break. */
export const scannerSees = (page: Page, scan: Scan | 'breaks') =>
  page.addInitScript((answer) => {
    window.testScan = async () => {
      if (answer === 'breaks') throw new Error('out of memory');
      return answer;
    };
  }, scan);

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Photo number n: the same picture with one more byte, which tells the stand-in scanner which one it is. */
export const photo = (n: number) => ({ name: `${n}.webp`, mimeType: 'image/webp', buffer: Buffer.concat([PICTURE, Buffer.of(n)]) });

/** Picks this many photos in the gallery, numbered from `first`. */
export async function choosePhoto(page: Page, count = 1, first = 0) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /^Gallery/ }).click();
  await (await chooser).setFiles(Array.from({ length: count }, (_, i) => photo(first + i)));
}

/** Decides what the stand-in scanner sees in each numbered photo. Photos listed in `window.heldPhotos` wait. */
export const scannerSeesEach = (page: Page, scans: (Scan | 'breaks')[]) =>
  page.addInitScript((answers) => {
    window.testScan = async (uri) => {
      const n = new Uint8Array(await (await fetch(uri)).arrayBuffer()).at(-1)!;
      window.scanned = [...(window.scanned ?? []), n];
      while (window.heldPhotos?.includes(n)) await new Promise((done) => setTimeout(done, 20));
      const answer = answers[n] ?? answers[0]; // a photo from the camera has no number
      if (answer === 'breaks') throw new Error('out of memory');
      return answer;
    };
  }, scans);

export async function scan(page: Page) {
  await button(page, 'Scan').click();
  await choosePhoto(page);
}

/** Clothes she saved earlier. The first one's id is '1'. */
export function addPieces(backend: Backend, ...pieces: [Kind, Colour, object?][]) {
  for (const [kind, main_colour, more] of pieces) {
    const id = String(backend.items.size + 1);
    const photo_path = `${USER_ID}/${id}.webp`;
    backend.photos.set(photo_path, 1);
    backend.items.set(id, { id, kind, main_colour, photo_path, pattern: 'plain', accent_colour: null, dressiness: 1, occasions: ['casual'], is_favourite: false, fits_now: true, removed_at: null, ...more });
  }
}

/** My clothes: everything she has, by category. */
export const seeAll = (page: Page) => button(page, 'See all').click();

export const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });

/** An outfit she saved earlier, from the ids of its pieces. */
export function addOutfit(backend: Backend, id: string, items: { [slot: string]: string }, more: object = {}) {
  backend.outfits.set(id, {
    id, name: null, occasion: 'office', made_by: 'app', is_favourite: false, worn: [],
    items: Object.entries(items).map(([slot, item_id]) => ({ slot, item_id })), ...more,
  });
}
