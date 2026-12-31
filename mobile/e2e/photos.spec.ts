import type { Page } from '@playwright/test';
import type { Scan } from '../src/scan/result';
import { expect, googleButton, hoursLater, savedOnPhone, signIn, test, title, USER_ID } from './backend';
import { addPieces, button, choosePhoto, KURTI, scannerSeesEach, tab } from './scanner';

const sees = (kind: Scan['kinds'][number], colour: Scan['colours'][number], more: Partial<Scan> = {}): Scan => ({ ...KURTI, kinds: [kind], colours: [colour], ...more });
const says = (page: Page, words: string | RegExp) => page.getByText(words).filter({ visible: true });
const DONE = 'Ready ones are in your closet. Check the others now or later.';
const NOT_SAVED = /aren't saved yet\. Check your internet and try again\./;

/** Ten different pieces; the scanner isn't sure about the third and the sixth. */
const TEN: Scan[] = [
  sees('kurti', 'mustard'), sees('kurti', 'teal'), sees('blouse_top', 'white', { sure: false }), sees('palazzo', 'maroon'), sees('dress', 'purple'),
  sees('trousers', 'beige', { sure: false }), sees('sandals', 'brown'), sees('kurti', 'pink'), sees('jeans', 'denim'), sees('saree', 'red'),
];

async function addPhotos(page: Page, count: number, first = 0) {
  await button(page, 'Scan').filter({ visible: true }).click();
  await choosePhoto(page, count, first);
}
const hold = (page: Page, ...photos: number[]) => page.evaluate((held) => (window.heldPhotos = held), photos);

test('S10: ten photos at once are all kept when the app closes halfway, and the unsure ones say Please check', async ({ page, backend }) => {
  await scannerSeesEach(page, TEN);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => ((window.awake = true), { release: () => (window.awake = false) }) } });
  });
  await signIn(page);
  await hold(page, 4);
  await addPhotos(page, 10);
  await expect(title(page, '10 photos added')).toBeVisible();
  await expect(button(page, 'Mustard kurti, Ready')).toBeVisible();
  await expect(button(page, 'White blouse top, Please check')).toBeVisible();
  await expect(page.getByLabel('New photo, Still working')).toHaveCount(6);
  await expect(says(page, /^Keep Wardrobe AI open/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.awake)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.scanned)).toEqual([0, 1, 2, 3, 4]); // one at a time

  await page.reload();
  await button(page, 'See your photos').click();
  await expect(title(page, '10 photos added')).toBeVisible();
  await expect(says(page, DONE)).toBeVisible();
  await expect(page.getByRole('button', { name: /, Ready$/ })).toHaveCount(8);
  await expect(page.getByRole('button', { name: /, Please check$/ })).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => window.awake)).toBe(false);
  expect(backend.items.size).toBe(10);
  expect(backend.photos.size).toBe(10);
  expect([...backend.items.values()].filter((i) => i.needs_check).map((i) => i.kind)).toEqual(['blouse_top', 'trousers']);
  const kept = await page.evaluate((key) => localStorage.getItem(key)!, `photos-${USER_ID}`);
  expect(JSON.parse(kept)).toHaveLength(10);
  expect(kept).not.toContain('data:image'); // no copies of finished photos
});

test('B11: one unusable photo says why, and the other nine finish', async ({ page, backend }) => {
  const scans = [...TEN];
  scans[8] = { ...KURTI, problem: 'dark' };
  await scannerSeesEach(page, scans);
  await signIn(page);
  await addPhotos(page, 10);
  await expect(says(page, DONE)).toBeVisible();
  expect(backend.items.size).toBe(9);
  await button(page, 'Photo 9, Too dark, retake').click();
  await expect(title(page, "It's too dark to see the colour")).toBeVisible();
  await button(page, 'Fill in the details myself').click();
  await button(page, 'Shirt').click();
  await button(page, 'White').click();
  await button(page, 'Save to my closet').click();
  await expect(page.getByText(/ is saved\./)).toBeVisible();
  await button(page, 'Done').click();
  await expect(title(page, '9 photos added')).toBeVisible();
  await expect(page.getByLabel(/Too dark/)).toHaveCount(0);
  expect(backend.items.size).toBe(10);
});

test('B11: a photo with no clothes, or one that breaks the scanner, does not stop the rest', async ({ page, backend }) => {
  await scannerSeesEach(page, ['breaks', { ...KURTI, problem: 'nothing' }, TEN[0]]);
  await signIn(page);
  await addPhotos(page, 3);
  await expect(button(page, "Photo 1, Didn't work, try again")).toBeVisible();
  await expect(button(page, 'Photo 2, No clothes found, retake')).toBeVisible();
  await expect(button(page, 'Mustard kurti, Ready')).toBeVisible();
  expect(backend.items.size).toBe(1);
  await button(page, 'See my clothes').click();
  await button(page, 'Back').click();
  await expect(says(page, '2 photos need another look.')).toBeVisible();
});

test('B12: a Please check piece is not suggested until she fixes it, and the wrong guess is recorded', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }]);
  await scannerSeesEach(page, [sees('capris', 'navy', { sure: false, kinds: ['capris', 'trousers', 'leggings'] }), TEN[6]]);
  await signIn(page);
  await addPhotos(page, 2);
  await expect(says(page, DONE)).toBeVisible();
  await button(page, 'See my clothes').click();
  await button(page, 'White shirt').click();
  await expect(title(page, 'Ideas to go with it')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Navy capris').click();
  await expect(says(page, 'Not suggested until you check its details.')).toBeVisible();
  await expect(button(page, 'See what goes with it')).toHaveCount(0);
  await button(page, 'Back').click();
  await button(page, 'Back').click();

  await expect(says(page, '1 piece to check.')).toBeVisible();
  await button(page, 'See your photos').click();
  await button(page, 'Navy capris, Please check').click();
  await button(page, 'Cancel').click();
  await expect(title(page, '2 photos added')).toBeVisible();
  await button(page, 'Navy capris, Please check').click();
  await button(page, 'Trousers').click();
  backend.failSaves = ['item'];
  await button(page, 'Save details').click();
  await expect(says(page, "It isn't saved yet. Check your internet and try again.")).toBeVisible();
  await button(page, 'Save details').click();
  await expect(button(page, 'Navy trousers, Ready')).toBeVisible();
  expect([...backend.items.values()][1]).toMatchObject({ kind: 'trousers', needs_check: false });
  await expect.poll(() => backend.corrections.map(({ field, guessed, chosen }) => [field, guessed, chosen])).toEqual([['kind', 'capris', 'trousers']]);

  await button(page, 'Navy trousers, Ready').click();
  await expect(title(page, 'With your white shirt')).toBeVisible();
  await button(page, 'Back').click();
  await expect(title(page, '2 photos added')).toBeVisible();
  await button(page, 'Back').click();
  await expect(button(page, 'See your photos')).toHaveCount(0);
});

test('a piece saved for checking on another phone can be checked here too', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { needs_check: true }]);
  await signIn(page);
  await expect(title(page, "Rhea's closet")).toBeVisible();
  await button(page, 'See your photos').click();
  await expect(title(page, '1 piece to check')).toBeVisible();
  await button(page, 'Mustard kurti, Please check').click();
  await button(page, 'Save details').click(); // the guess was right
  await expect(title(page, 'All done')).toBeVisible();
  expect(backend.items.get('1').needs_check).toBe(false);
  expect(backend.corrections).toEqual([]);
});

test('with no connection she is told the photos are not saved, and trying again adds each one once', async ({ page, backend }) => {
  await scannerSeesEach(page, TEN);
  await signIn(page);
  await expect(title(page, 'Your closet is empty')).toBeVisible();
  backend.offline = true;
  await addPhotos(page, 5);
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await expect(page.getByLabel('New photo, Not saved yet')).toHaveCount(5);
  await expect(page.getByRole('button', { name: /Ready$/ })).toHaveCount(0);
  await button(page, 'Back').click();
  await expect(says(page, /^5 photos aren't saved yet\./)).toBeVisible();
  await button(page, 'See your photos').click();
  backend.offline = false;
  backend.failSaves = ['photo', 'item', 'answer lost']; // three in a row, so it stops again
  await button(page, 'Try again').click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await button(page, 'Try again').click();
  await expect(says(page, DONE)).toBeVisible();
  expect(backend.items.size).toBe(5);
  expect(backend.photos.size).toBe(5);
});

test('a piece she already checked is not overwritten when its lost answer is tried again', async ({ page, backend }) => {
  await scannerSeesEach(page, [TEN[2], TEN[5]]);
  await signIn(page);
  backend.failSaves = ['answer lost'];
  await addPhotos(page, 2);
  await expect(says(page, /^1 photo isn't saved yet/)).toBeVisible();
  const [first] = backend.items.values();
  Object.assign(first, { kind: 'shirt', needs_check: false }); // she checked it on another phone
  await page.reload();
  await expect(button(page, 'See your photos')).toBeVisible();
  await button(page, 'See your photos').click();
  await expect(button(page, 'White shirt, Ready')).toBeVisible();
  expect(backend.items.get(first.id)).toMatchObject({ kind: 'shirt', needs_check: false });
});

test('ten at a time: more are left out and she is told, and the next ten join the first', async ({ page, backend }) => {
  await scannerSeesEach(page, [...TEN, ...TEN]);
  await signIn(page);
  await hold(page, 0, 10);
  await addPhotos(page, 12);
  await expect(says(page, 'Only the first 10 were added. Choose the rest next.')).toBeVisible();
  await button(page, 'Add more photos').click();
  await choosePhoto(page, 10, 10);
  await expect(title(page, '20 photos added')).toBeVisible();
  await hold(page);
  await expect(says(page, DONE)).toBeVisible();
  expect(backend.items.size).toBe(20);
  // Finished ones make room for the next lot; those to check stay.
  await button(page, 'Add more photos').click();
  await choosePhoto(page, 2);
  await expect(title(page, '2 photos added')).toBeVisible();
  await expect(page.getByRole('button', { name: /, Please check$/ })).toHaveCount(4);
  await expect.poll(() => backend.items.size).toBe(22);
});

test('she can scan a single piece while her photos are still being added', async ({ page, backend }) => {
  await scannerSeesEach(page, TEN);
  await signIn(page);
  await hold(page, 0);
  await addPhotos(page, 3);
  await button(page, 'Back').click();
  await expect(says(page, 'Still adding 3 photos.')).toBeVisible();
  await addPhotos(page, 1, 9);
  await expect(says(page, 'Looking at your photo…')).toBeVisible();
  await hold(page);
  await expect(title(page, 'Red saree')).toBeVisible();
  await button(page, 'Save to my closet').click();
  await expect(page.getByText(/ is saved\./)).toBeVisible();
  await expect.poll(() => backend.items.size).toBe(4);
  expect(await page.evaluate(() => window.scanned)).toEqual([0, 9, 1, 2]);
});

test('signing out warns about unfinished photos and leaves none on the phone; nobody else sees them', async ({ page, context, backend }) => {
  await scannerSeesEach(page, TEN);
  await signIn(page);
  await hold(page, 0);
  await addPhotos(page, 3);
  await button(page, 'Back').click();
  await tab(page, 'Rhea').click();
  await expect(says(page, "3 photos aren't saved yet")).toBeVisible();

  // Someone else signs in after her session ended.
  backend.refresh = 'rejected';
  await hoursLater(context, backend);
  await page.reload();
  await expect(googleButton(page)).toBeVisible();
  backend.userId = '99999999-9999-4999-8999-999999999999';
  await googleButton(page).click();
  await expect(title(page, 'Your closet is empty')).toBeVisible();
  await expect(button(page, 'See your photos')).toHaveCount(0);
  expect(backend.items.size).toBe(0);
  await tab(page, 'Rhea').click();
  await button(page, 'Sign out').click();
  await expect(googleButton(page)).toBeVisible();
  expect(await savedOnPhone(page)).toEqual([]);
});

test('A7: deleting the account while photos are being added leaves no photo behind', async ({ page, backend }) => {
  await scannerSeesEach(page, TEN);
  await signIn(page);
  // The second photo is on its way to the server when she taps Delete.
  let go = () => {};
  let sending = 0;
  const held = new Promise<void>((done) => (go = done));
  await page.route('**/storage/v1/object/clothes/**', async (route) => {
    if (route.request().method() === 'POST' && ++sending === 2) await held;
    return route.fallback();
  });
  await addPhotos(page, 3);
  await expect.poll(() => sending).toBe(2);
  await button(page, 'Back').click();
  await tab(page, 'Rhea').click();
  await button(page, 'Delete my account and closet').click();
  await button(page, 'Delete my account').click();
  await page.waitForTimeout(300); // time for the deletion to run ahead, if it wrongly would
  go();
  await expect(title(page, 'Find what goes with what you own')).toBeVisible();
  await page.waitForTimeout(300); // time for a late photo to arrive, if one wrongly would
  expect(backend.photos.size).toBe(0);
  expect(backend.items.size).toBe(0);
  expect(await savedOnPhone(page)).toEqual([]);
  expect([...backend.calls].filter(({ path }) => path.includes(USER_ID) && path.includes('/clothes/')).length).toBe(2); // never the third
});

declare global {
  interface Window {
    awake?: boolean;
  }
}

for (const kinds of [['swimwear', 'crop_top', 'kurti'], ['crop_top', 'swimwear', 'kurti']] as Scan['kinds'][]) {
  test(`S18: a photo that may be swimwear (${kinds[0]} first) stays on the phone until she says what it is`, async ({ page, backend }) => {
    await scannerSeesEach(page, [TEN[1], { ...KURTI, kinds, sure: false }]);
    await signIn(page);
    await addPhotos(page, 2);
    await expect(says(page, DONE)).toBeVisible();
    expect(backend.items.size).toBe(1);
    expect(backend.photos.size).toBe(1);
    await page.reload();
    await button(page, 'See your photos').click();
    await button(page, 'Photo 2, Please check').click();
    await expect(page.locator('img[src^="data:image/webp"]').filter({ visible: true })).toHaveCount(1); // she can see which one it is
    await button(page, 'Kurti').click();
    await button(page, 'Save to my closet').click();
    await expect(page.getByText(/ is saved\./)).toBeVisible();
    expect([...backend.items.values()].map((i) => [i.kind, !!i.photo_path])).toEqual([['kurti', true], ['kurti', true]]);
    expect(backend.photos.size).toBe(2);
    await button(page, 'Done').click();
    await expect(page.getByLabel(/Please check/)).toHaveCount(0);
  });
}

test('B11: a photo that did not work stays in the list until it is saved or she leaves it out', async ({ page, backend }) => {
  await scannerSeesEach(page, [TEN[1], { ...KURTI, problem: 'dark' }, KURTI]);
  await signIn(page);
  await addPhotos(page, 2);
  const dark = button(page, 'Photo 2, Too dark, retake');
  await dark.click();
  await button(page, 'Take it again').click();
  await button(page, 'Close').click();
  await expect(title(page, '2 photos added')).toBeVisible();
  // Filling it in halfway waits in Closet, and the photo leads back to it.
  await dark.click();
  await button(page, 'Fill in the details myself').click();
  await button(page, 'Shirt').click();
  await button(page, 'Back').click();
  await dark.click();
  await expect(title(page, 'Shirt')).toBeVisible();
  // A better photo takes its place.
  await button(page, 'Scan again').click();
  await choosePhoto(page, 1, 2);
  await button(page, 'Save to my closet').click();
  await button(page, 'Done').click();
  await expect(dark).toHaveCount(0);
  expect(backend.items.size).toBe(2);

  await button(page, 'Add more photos').click();
  await choosePhoto(page, 2);
  await button(page, 'Photo 2, Too dark, retake').click();
  await button(page, 'Leave this photo out').click();
  await expect(title(page, '1 photo added')).toBeVisible();
  await expect(page.getByLabel(/Too dark/)).toHaveCount(0);
});
