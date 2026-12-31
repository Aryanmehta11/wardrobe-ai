import type { Page } from '@playwright/test';
import { expect, googleButton, savedOnPhone, signIn, test, title, USER_ID, type Backend } from './backend';
import { addOutfit, addPieces, button, tab } from './scanner';

const says = (page: Page, words: string) => page.getByText(words, { exact: true }).filter({ visible: true });
const OTHER = '22222222-2222-4222-8222-222222222222/1.webp';
const gallery = (page: Page) => page.evaluate(() => [...(window.testGallery ?? [])].sort());
const DONE = 'Your photos are in the gallery, in the Wardrobe AI album.';

const closet = (backend: Backend) =>
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy'], ['flats', 'black'], ['swimwear', 'black', { photo_path: null }]);

test('B13: saving her photos twice leaves one of each in the gallery', async ({ page, backend }) => {
  closet(backend);
  await signIn(page);
  await tab(page, 'Rhea').click();
  await button(page, 'Save my photos to this phone').click();
  await expect(says(page, DONE)).toBeVisible();
  expect(await gallery(page)).toEqual(['1.webp', '2.webp', '3.webp']);
  await button(page, 'Photos saved to this phone').click();
  await expect(says(page, DONE)).toBeVisible();
  expect(await gallery(page)).toHaveLength(3);
  // Leaving halfway and tapping again joins the save that is still running.
  addPieces(backend, ['juttis', 'gold']);
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route('**/object/sign/clothes/**/5.webp*', async (route) => (await held, route.fallback()));
  await tab(page, 'Closet').click();
  await tab(page, 'Rhea').click();
  await button(page, 'Save my photos to this phone').click();
  await tab(page, 'Closet').click();
  await tab(page, 'Rhea').click();
  await button(page, 'Save my photos to this phone').click();
  await page.waitForTimeout(500); // time for a second save to start, if it wrongly would
  go();
  await expect(says(page, DONE)).toBeVisible();
  expect(await gallery(page)).toEqual(['1.webp', '2.webp', '3.webp', '5.webp']);
});

test('B13: a dropped connection or a refusal is said plainly, and the next tap saves the rest', async ({ page, backend }) => {
  await signIn(page);
  await tab(page, 'Rhea').click();
  const save = button(page, 'Save my photos to this phone');
  await save.click();
  await expect(says(page, 'There are no photos to save yet.')).toBeVisible();
  closet(backend);
  backend.offline = true;
  await save.click();
  await expect(says(page, "Your photos can't be reached. Check your internet and try again.")).toBeVisible({ timeout: 15_000 });
  backend.offline = false;
  await page.evaluate(() => (window.testGallery = 'refused'));
  await save.click();
  await expect(says(page, "Your phone doesn't let Wardrobe AI save photos. Allow it in the phone's settings, then try again.")).toBeVisible();
  await page.evaluate(() => (window.testGallery = []));
  await page.route('**/object/sign/clothes/**/2.webp*', (route) => route.abort(), { times: 1 });
  await save.click();
  await expect(says(page, '2 of 3 photos are in your gallery. Check your internet and tap again for the rest.')).toBeVisible();
  await save.click();
  await expect(says(page, DONE)).toBeVisible();
  expect(await gallery(page)).toEqual(['1.webp', '2.webp', '3.webp']);
});

test('A7: deleting the account asks first, then removes photos, rows and the copy on the phone', async ({ page, backend }) => {
  closet(backend);
  addOutfit(backend, 'a', { upper: '1', lower: '2' });
  // More than one page of photos, one at a replaced photo's address, and someone else's.
  for (let i = 0; i < 120; i++) backend.photos.set(`${USER_ID}/1-${i}.webp`, 1);
  backend.photos.set(OTHER, 1);
  await signIn(page);
  await tab(page, 'Rhea').click();
  await button(page, 'Delete my account and closet').click();
  await expect(title(page, 'Delete everything?')).toBeVisible();
  await button(page, 'Keep my closet').click();
  await expect(button(page, 'Sign out')).toBeVisible();
  expect(backend.items.size).toBe(4);
  await button(page, 'Delete my account and closet').click();
  await button(page, 'Delete my account').click();
  await expect(title(page, 'Find what goes with what you own')).toBeVisible();
  expect([...backend.photos.keys()]).toEqual([OTHER]);
  expect(backend.accountGone).toBe(true);
  expect(await savedOnPhone(page)).toEqual([]);
  const order = backend.calls.map(({ method, path }) => `${method} ${path}`);
  expect(order.lastIndexOf('DELETE /storage/v1/object/clothes')).toBeLessThan(order.indexOf('POST /rest/v1/rpc/delete_my_account'));
  await signIn(page);
  await expect(title(page, 'Your closet is empty')).toBeVisible();
});

test('A7: when deleting fails she stays signed in, is told how far it got, and can try again', async ({ page, backend }) => {
  closet(backend);
  await signIn(page);
  await tab(page, 'Rhea').click();
  await button(page, 'Delete my account and closet').click();
  const go = button(page, 'Delete my account');
  const HALFWAY = "Deleting didn't finish. Some photos may already be gone, but you're still signed in. Check your internet, then tap Delete my account again.";

  backend.failSaves = ['photo list'];
  await go.click();
  await expect(says(page, 'Nothing is deleted. Check your internet and try again.')).toBeVisible();
  expect(backend.photos.size).toBe(4);
  expect(backend.accountGone).toBe(false);

  backend.failSaves = ['photo delete'];
  await go.click();
  await expect(says(page, HALFWAY)).toBeVisible();
  expect(backend.count('POST', '/rest/v1/rpc/delete_my_account')).toBe(0); // never the account before the photos

  backend.failSaves = ['account'];
  await go.click();
  await expect.poll(() => backend.count('POST', '/rest/v1/rpc/delete_my_account')).toBe(1);
  await expect(says(page, HALFWAY)).toBeVisible();
  expect(backend.accountGone).toBe(false);
  expect(JSON.stringify(await savedOnPhone(page))).toContain('access_token');

  // The account goes but the answer is lost: trying again must not leave her stuck.
  backend.failSaves = ['account answer lost'];
  await go.click();
  await expect.poll(() => backend.accountGone).toBe(true);
  await expect(says(page, HALFWAY)).toBeVisible();
  await go.click();
  await expect(title(page, 'Find what goes with what you own')).toBeVisible();
  expect(await savedOnPhone(page)).toEqual([]);
});

test('A7: photos the server silently keeps stop the deletion', async ({ page, backend }) => {
  closet(backend);
  await page.route('**/storage/v1/object/clothes', (route) => (route.request().method() === 'DELETE' ? route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } }) : route.fallback()));
  await signIn(page);
  await tab(page, 'Rhea').click();
  await button(page, 'Delete my account and closet').click();
  await button(page, 'Delete my account').click();
  await expect(page.getByText(/^Deleting didn't finish/)).toBeVisible();
  expect(backend.accountGone).toBe(false);
});

test('B13: signing out stops saving photos, and the next person gets her own answer', async ({ page, backend }) => {
  closet(backend);
  await signIn(page);
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route('**/object/sign/clothes/**/3.webp*', async (route) => (await held, route.fallback()));
  await tab(page, 'Rhea').click();
  await button(page, 'Save my photos to this phone').click();
  await page.waitForTimeout(300); // the first photo is on its way
  await button(page, 'Sign out').click();
  await expect(title(page, 'Find what goes with what you own')).toBeVisible();

  backend.userId = '22222222-2222-4222-8222-222222222222';
  backend.items.clear();
  await googleButton(page).click();
  await tab(page, 'Rhea').click();
  await button(page, 'Save my photos to this phone').click();
  await expect(says(page, 'There are no photos to save yet.')).toBeVisible();
  go();
  await page.waitForTimeout(500);
  expect(await gallery(page)).toEqual(['3.webp']); // only the one already on its way
});
