import type { Page } from '@playwright/test';
import { expect, signIn, test, title, USER_ID } from './backend';
import { addPieces, button, KURTI, scan, scannerSees, tab } from './scanner';

const NOT_SAVED = "That isn't saved. Check your internet and try again.";
const says = (page: Page, words: string) => page.getByText(words, { exact: true }).filter({ visible: true });
const bookmark = (page: Page, name: string, on: boolean) => page.getByRole('button', { name: `Keep ${name} on your wishlist`, exact: true, pressed: on }).filter({ visible: true });
const openWishlist = async (page: Page) => {
  await tab(page, 'Outfits').click();
  await button(page, 'Wishlist').click();
  await expect(title(page, 'Wishlist')).toBeVisible();
};

test('O3: an idea is kept on the wishlist with its Myntra search, then removed', async ({ page, context, backend }) => {
  const visited: string[] = [];
  await context.route('https://www.myntra.com/**', (route) => {
    visited.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: 'Myntra' });
  });
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }]);
  await signIn(page);
  await openWishlist(page);
  await expect(title(page, 'Your wishlist is empty')).toBeVisible();
  await button(page, 'Back').click();
  await tab(page, 'Closet').click();
  await button(page, 'White shirt').click();
  await bookmark(page, 'black trousers', false).click();
  await expect(bookmark(page, 'black trousers', true)).toBeVisible();
  await expect(says(page, 'Black trousers saved to your wishlist.')).toBeVisible();
  expect(backend.wishes).toEqual([{ kind: 'trousers', colour: 'black', matched_item_id: '1' }]);

  await page.reload();
  await openWishlist(page);
  await expect(title(page, 'Black trousers')).toBeVisible();
  await expect(says(page, 'For your white shirt')).toBeVisible();
  const popup = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Black trousers, find it on Myntra' }).click();
  await (await popup).close();
  expect(visited).toEqual(['https://www.myntra.com/women-black-trousers']);

  await bookmark(page, 'black trousers', true).click();
  await expect(title(page, 'Black trousers')).toHaveCount(0);
  await expect(says(page, 'Black trousers removed.')).toBeVisible();
  expect(backend.wishes).toEqual([]);
  await button(page, 'Undo').click();
  await expect(title(page, 'Black trousers')).toBeVisible();
  expect(backend.wishes).toEqual([{ kind: 'trousers', colour: 'black', matched_item_id: '1' }]);
  await bookmark(page, 'black trousers', true).click();
  await expect(title(page, 'Your wishlist is empty')).toBeVisible();
  await page.reload();
  await openWishlist(page);
  await expect(title(page, 'Your wishlist is empty')).toBeVisible();
});

test('B10: the same idea bookmarked from two pieces is kept once', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }], ['shirt', 'pink', { occasions: ['office'] }]);
  await signIn(page);
  await button(page, 'White shirt').click();
  await bookmark(page, 'black trousers', false).click();
  await expect(bookmark(page, 'black trousers', true)).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Pink shirt').click();
  await expect(bookmark(page, 'black trousers', true)).toBeVisible(); // it already knows
  // Another phone can't know yet, and saving again there must not add a copy.
  await page.evaluate((key) => localStorage.removeItem(key), `wishlist-${USER_ID}`);
  await page.route('**/rest/v1/wishlist?select*', (route) => route.abort());
  await page.reload();
  await button(page, 'Pink shirt').click();
  await bookmark(page, 'black trousers', false).click();
  await expect(says(page, 'Black trousers saved to your wishlist.')).toBeVisible();
  expect(backend.wishes).toEqual([{ kind: 'trousers', colour: 'black', matched_item_id: '1' }]);
});

test('offline, the wishlist still shows, and changes say they are not saved', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }]);
  backend.wishes = [{ kind: 'sharara', colour: 'teal', matched_item_id: 'gone' }];
  await signIn(page);
  await button(page, 'White shirt').click();
  backend.failSaves = ['wish'];
  await bookmark(page, 'black trousers', false).click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await expect(bookmark(page, 'black trousers', false)).toBeVisible();
  await button(page, 'Back').click();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), `wishlist-${USER_ID}`)).toContain('sharara');
  backend.offline = true;
  await page.reload();
  await openWishlist(page);
  await expect(title(page, 'Teal sharara')).toBeVisible();
  await expect(page.getByText(/^For your/)).toHaveCount(0); // that piece is gone
  await expect(says(page, "Your wishlist can't be reached, so this is the copy on your phone.")).toBeVisible({ timeout: 15_000 });
  await bookmark(page, 'teal sharara', true).click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await expect(title(page, 'Teal sharara')).toBeVisible();
});

test('a wishlist that cannot be loaded is never called empty', async ({ page }) => {
  await page.route('**/rest/v1/wishlist*', (route) => route.fulfill({ status: 404, json: { message: 'no such table' } }));
  await signIn(page);
  await openWishlist(page);
  await expect(title(page, "Your wishlist can't be loaded right now")).toBeVisible();
});

test('after buying one she scans it, and comes back to the wishlist', async ({ page, backend }) => {
  backend.wishes = [{ kind: 'sharara', colour: 'teal', matched_item_id: null }];
  await scannerSees(page, KURTI);
  await signIn(page);
  await openWishlist(page);
  await button(page, 'I bought one, scan it').click();
  await button(page, 'Close').click();
  await expect(title(page, 'Wishlist')).toBeVisible();
  await button(page, 'Back').click();
  await expect(page.getByRole('tab', { name: 'Outfits', selected: true })).toBeVisible();
});

test('N1: closing a scan that is still running goes back to the camera, and its answer is dropped', async ({ page, backend }) => {
  await page.addInitScript((seen) => {
    let first = true;
    window.testScan = () => (first ? ((first = false), new Promise((done) => (window.finishScan = () => done({ ...seen, kinds: ['saree'] })))) : Promise.resolve(seen));
  }, KURTI);
  await signIn(page);
  await scan(page);
  await expect(says(page, 'Looking at your photo…')).toBeVisible();
  await button(page, 'Close').click();
  await expect(button(page, 'Gallery, up to 10')).toBeVisible();
  await page.evaluate(() => window.finishScan!());
  await page.waitForTimeout(300);
  await expect(button(page, 'Gallery, up to 10')).toBeVisible();
  await button(page, 'Close').click();
  await expect(page.getByText(/waiting to be saved/)).toHaveCount(0);
  await scan(page);
  await expect(title(page, 'Mustard kurti')).toBeVisible();
  expect(backend.items.size).toBe(0);
});

test('an idea on the wishlist is shown worn with the piece it was for', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white']);
  backend.wishes = [{ kind: 'palazzo', colour: 'beige', matched_item_id: '1' }, { kind: 'jeans', colour: 'denim', matched_item_id: null }];
  await signIn(page);
  await openWishlist(page);
  await expect(page.getByRole('img', { name: 'White shirt, beige palazzo', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Denim jeans', exact: true })).toBeVisible();
});
