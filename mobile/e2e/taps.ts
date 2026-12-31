import type { Page } from '@playwright/test';
import { expect, type Backend } from './backend';
import { addOutfit, addPieces, KURTI } from './scanner';
import type { Scan } from '../src/scan/result';

/** What the stand-in scanner sees in photos 0 to 7. */
export const SCANS: (Scan | 'breaks')[] = [
  KURTI,
  { ...KURTI, kinds: ['trousers', 'capris'], colours: ['navy'] },
  { ...KURTI, kinds: ['blouse_top', 'shirt'], colours: ['white', 'beige'], sure: false },
  { ...KURTI, problem: 'dark' },
  { ...KURTI, problem: 'nothing' },
  'breaks',
  { ...KURTI, kinds: ['saree'], colours: ['red'] },
  { ...KURTI, kinds: ['swimwear'], colours: ['black'], sure: false },
];

/** A closet with something on every screen. */
export function fillCloset(backend: Backend) {
  addPieces(
    backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy', { is_favourite: true }], ['flats', 'black'], ['saree', 'red'], ['saree_blouse', 'gold'],
    ['ghagra', 'maroon'], ['jeans', 'denim'], ['dupatta', 'red'], ['swimwear', 'black', { photo_path: null }], ['kurti', 'pink', { needs_check: true }],
  );
  addOutfit(backend, 'a', { upper: '1', lower: '2', footwear: '3' }, { name: 'Monday', worn: ['2025-11-08'] });
  addOutfit(backend, 'b', { full: '4', upper: '5', footwear: '3' }, { occasion: 'festive', is_favourite: true });
  backend.wishes = [{ kind: 'palazzo', colour: 'beige', matched_item_id: '1' }];
}

export type Tap = { name: string; /** Which one, when several have the same name. */ nth: number; /** Already chosen, so tapping it again may rightly do nothing. */ on: boolean };

/** Everything she could tap now. Each is marked in the page, so `tap` can find it. */
export const tappable = (page: Page): Promise<Tap[]> =>
  page.evaluate(() => {
    const names = new Map<string, number>();
    document.querySelectorAll('[data-tap]').forEach((e) => e.removeAttribute('data-tap'));
    return [...document.querySelectorAll<HTMLElement>('[role="button"], [role="link"], [role="tab"], button')]
      .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.matches(':disabled, [aria-disabled="true"]'))
      .map((e) => {
        const name = e.getAttribute('aria-label') ?? e.innerText.trim();
        const nth = names.get(name) ?? 0;
        names.set(name, nth + 1);
        e.dataset.tap = `${name}#${nth}`;
        return { name, nth, on: e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-selected') === 'true' };
      });
  });

/** A real click, so something lying over the button counts as a failure. */
export const tap = (page: Page, { name, nth }: Pick<Tap, 'name' | 'nth'>) => page.locator(`[data-tap=${JSON.stringify(`${name}#${nth}`)}]`).click({ timeout: 3_000 });

/** There is something to read and something to tap. */
export async function expectNotStuck(page: Page) {
  await expect.poll(async () => {
    const words = await page.evaluate(() => document.getElementById('root')?.innerText.trim().length ?? 0);
    return words > 0 && (await tappable(page)).length > 0;
  }, { message: 'a blank page, or a screen with nothing to tap' }).toBe(true);
}
