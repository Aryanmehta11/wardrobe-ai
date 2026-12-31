import type { Page } from '@playwright/test';
import type { Colour, Kind } from '../src/matching/catalog';
import { expect, signIn, test, title, USER_ID } from './backend';
import { addPieces, button, KURTI, scan, scannerSees, seeAll } from './scanner';

const NOT_SAVED = "That isn't saved. Check your internet and try again.";
const ideas = (page: Page) => page.getByRole('link', { name: /on Myntra$/ });
/** The clothes drawn as one look, read out as a list. */
const look = (page: Page, words: string) => page.getByRole('img', { name: words, exact: true });

test('M2, M5: a kurti shows the palazzo she owns, why it works, and what is still missing', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { occasions: ['festive'], pattern: 'patterned', accent_colour: 'maroon' }], ['palazzo', 'maroon']);
  await signIn(page);
  await button(page, 'Mustard kurti').click();
  await expect(title(page, 'With your maroon palazzo')).toBeVisible();
  await expect(look(page, 'Mustard kurti, maroon palazzo')).toBeVisible();
  await expect(page.getByText('Maroon picks up the print. Still needs footwear.').filter({ visible: true })).toBeVisible();
  await expect(ideas(page)).toHaveCount(2);
});

test('M8: with nothing that matches she gets three ideas, and each opens a Myntra search', async ({ page, context, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }]);
  const searches: string[] = [];
  await context.route('https://www.myntra.com/**', (route) => {
    searches.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: 'Myntra' });
  });
  await signIn(page);
  await button(page, 'White shirt').click();
  await expect(page.getByText('Nothing in your closet matches it for the office yet.')).toBeVisible();
  await expect(ideas(page)).toHaveCount(3);
  await page.getByRole('link', { name: 'Black trousers, find it on Myntra' }).click();
  await expect.poll(() => searches).toEqual(['https://www.myntra.com/women-black-trousers']);
  await expect(title(page, 'White shirt')).toBeVisible();
});

test("M29: a piece that doesn't fit stays in the closet and is not suggested until it fits again", async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy']);
  await signIn(page);
  await expect(title(page, 'Ready for the office')).toBeVisible();
  await button(page, 'Navy trousers').click();
  await button(page, 'Details').click();
  await button(page, "Doesn't fit right now").click();
  await expect(page.getByText('Paused: not suggested until it fits again.')).toBeVisible();
  await expect(button(page, 'See what goes with it')).toHaveCount(0);
  expect(backend.items.get('2').fits_now).toBe(false);
  await button(page, 'Back').click();
  await expect(title(page, 'No office outfit yet')).toBeVisible();
  await button(page, 'White shirt').click();
  await expect(ideas(page)).toHaveCount(3);
  await button(page, 'Back').click();

  await seeAll(page);
  await button(page, 'Navy trousers').click();
  await button(page, "Doesn't fit right now").click();
  await button(page, 'See what goes with it').click();
  await expect(title(page, 'With your white shirt')).toBeVisible();
});

test('S18: swimwear is kept under More by name and colour, with no photo, and never suggested', async ({ page, backend }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Another kind').click();
  await button(page, 'More').click();
  await button(page, 'Swimwear').click();
  await expect(page.getByText('Swimwear is saved without its photo.')).toBeVisible();
  await button(page, 'Save to my closet').click();
  await expect(page.getByText('Your mustard swimwear is saved.')).toBeVisible();
  await expect(ideas(page)).toHaveCount(0);
  expect(backend.photos.size).toBe(0);
  expect([...backend.items.values()][0]).toMatchObject({ kind: 'swimwear', main_colour: 'mustard', photo_path: null });
  await button(page, 'Done').click();
  await seeAll(page);
  await expect(title(page, 'More 1')).toBeVisible();
  await expect(page.getByText('Mustard swimwear')).toBeVisible();
  await button(page, 'Mustard swimwear').click();
  await expect(button(page, 'Fix details')).toBeVisible();
  await expect(button(page, 'See what goes with it')).toHaveCount(0);
});

test('a saved piece she changes to swimwear loses its photo', async ({ page, backend }) => {
  addPieces(backend, ['jacket', 'black']);
  await signIn(page);
  await seeAll(page);
  await button(page, 'Black jacket or layer').click();
  await button(page, 'Fix details').click();
  await button(page, 'Another kind').click();
  await button(page, 'Swimwear').click();
  await button(page, 'Save changes').click();
  await expect(title(page, 'Black swimwear')).toBeVisible();
  await expect.poll(() => backend.photos.size).toBe(0);
  await expect.poll(() => backend.items.get('1').photo_path).toBeNull(); // saved just after the photo goes
});

test('M27: a white shirt gets trousers and closed shoes for Formal, and a ghagra for Fusion', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white'], ['trousers', 'navy'], ['formal_shoes', 'brown'], ['ghagra', 'maroon'], ['jeans', 'denim'], ['sandals', 'brown']);
  await signIn(page);
  await button(page, 'White shirt').click();
  await expect(page.getByRole('button', { name: 'Casual', pressed: true })).toBeVisible(); // the mood it is tagged for
  await expect(button(page, 'Wedding')).toHaveCount(0);
  await button(page, 'Formal').click();
  await expect(look(page, 'White shirt, navy trousers, brown formal shoes')).toBeVisible();
  await button(page, 'Fusion').click();
  await expect(title(page, 'With your maroon ghagra')).toBeVisible();
  await expect(page.getByText(/^Indo-Western/)).toBeVisible();
});

test('M6: a mood with nothing to wear says what to scan or tag', async ({ page, backend }) => {
  addPieces(backend, ['tshirt', 'white'], ['jeans', 'denim']);
  await signIn(page);
  await button(page, 'Casual').click();
  await expect(title(page, 'Ready for a day out')).toBeVisible();
  await button(page, 'Wedding').click();
  await expect(title(page, 'No wedding outfit yet')).toBeVisible();
  await expect(page.getByText(/^Scan a saree and its blouse.* choose Wedding/)).toBeVisible();
  await expect(button(page, 'Not for me')).toHaveCount(0);
});

test('M9, M28: her best match comes first, and Not for me shows the next one for good', async ({ page, backend }) => {
  const bottoms: [Kind, Colour][] = [['trousers', 'navy'], ['jeans', 'denim'], ['skirt', 'black'], ['trousers', 'beige'], ['palazzo', 'white']];
  addPieces(backend, ['shirt', 'maroon', { occasions: ['office'] }], ...bottoms);
  await signIn(page);
  await button(page, 'Maroon shirt').click();
  const heading = page.getByRole('heading', { name: /^With your/ });
  await expect(heading).toBeVisible();
  const first = await heading.innerText();
  await expect(ideas(page)).toHaveCount(2);
  await button(page, 'Not for me').click();
  await expect(heading).not.toHaveText(first);
  const second = await heading.innerText();
  expect(backend.disliked).toHaveLength(1);
  expect(backend.disliked[0]).toMatchObject({ item_a: '1', occasion: 'office' });

  // As on another phone: only the server remembers.
  await page.evaluate((key) => localStorage.removeItem(key), `disliked-${USER_ID}`);
  await page.reload();
  await button(page, 'Maroon shirt').click();
  await expect(heading).toHaveText(second);
  await button(page, 'Casual').click(); // only the office said no
  await expect(heading).toBeVisible();
});

test('M28: after the last match, Not for me says so and leaves three ideas', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy']);
  await signIn(page);
  await button(page, 'White shirt').click();
  await button(page, 'Not for me').click();
  await expect(page.getByText('Nothing else in your closet matches it for the office.')).toBeVisible();
  await expect(ideas(page)).toHaveCount(3);
  await button(page, 'Back').click();
  await expect(title(page, 'No more office outfits yet')).toBeVisible();
});

test('Not for me on the ready outfit brings the next one', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white'], ['trousers', 'navy'], ['jeans', 'denim'], ['flats', 'black']);
  await signIn(page);
  await expect(look(page, 'White shirt, navy trousers, black flats')).toBeVisible();
  await button(page, 'Not for me').click();
  await expect(look(page, 'White shirt, denim jeans, black flats')).toBeVisible();
  expect(backend.disliked).toEqual([{ item_a: '1', item_b: '2', occasion: 'office' }]);
});

test('N2: Not for me with no connection says it is not saved and keeps the outfit; saved ones still count offline', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy'], ['jeans', 'denim']);
  await signIn(page);
  await button(page, 'White shirt').click();
  backend.failSaves = ['dislike'];
  await button(page, 'Not for me').click();
  await expect(page.getByText(NOT_SAVED).filter({ visible: true })).toBeVisible();
  await expect(title(page, 'With your navy trousers')).toBeVisible();
  await button(page, 'Not for me').click();
  await expect(title(page, 'With your denim jeans')).toBeVisible();
  await expect(page.getByText(NOT_SAVED).filter({ visible: true })).toHaveCount(0);

  backend.offline = true;
  await page.reload();
  await button(page, 'White shirt').click();
  await expect(title(page, 'With your denim jeans')).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), `disliked-${USER_ID}`)).toContain('office');
});

test('the closet still opens when the list of disliked pairs cannot be read', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white'], ['trousers', 'navy']);
  await page.route('**/rest/v1/disliked_pairs*', (route) => route.fulfill({ status: 404, json: { message: 'no such table' } }));
  await signIn(page);
  await expect(title(page, 'Ready for the office')).toBeVisible();
  await expect(page.getByText(/can't be reached/)).toHaveCount(0);
});

test('M14: with 50 t-shirts and 50 pants, Not for me twice gives three different pants, each within a second', async ({ page, backend }) => {
  const colours: Colour[] = ['black', 'navy', 'grey', 'beige', 'brown'];
  addPieces(backend, ['tshirt', 'white']);
  for (let i = 0; i < 50; i++) addPieces(backend, ['tshirt', 'red'], [i % 2 ? 'jeans' : 'trousers', colours[i % 5]]);
  await signIn(page);
  await button(page, 'Casual').click();
  await seeAll(page);
  await expect(title(page, 'Bottoms 50')).toBeVisible();
  await button(page, 'White t-shirt').scrollIntoViewIfNeeded();
  await button(page, 'White t-shirt').click();
  const heading = page.getByRole('heading', { name: /^With your/ });
  const looks = new Set<string>();
  for (let turn = 0; turn < 3; turn++) {
    if (turn) await button(page, 'Not for me').click();
    await expect.poll(async () => looks.has(await heading.innerText({ timeout: 1000 })), { timeout: 1000, intervals: [50] }).toBe(false);
    looks.add(await heading.innerText());
  }
  expect(looks.size).toBe(3);
});

test('straight after a scan she sees what it goes with, and can open the outfit', async ({ page, backend }) => {
  addPieces(backend, ['palazzo', 'maroon'], ['juttis', 'gold']);
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Patterned').click();
  await button(page, 'Maroon in the pattern').click();
  await button(page, 'Save to my closet').click();
  await expect(title(page, 'It goes with this')).toBeVisible();
  await expect(page.getByText('Your mustard kurti is saved.')).toBeVisible();
  await expect(title(page, 'With your maroon palazzo')).toBeVisible();
  await expect(look(page, 'Mustard kurti, maroon palazzo, gold juttis')).toBeVisible();
  await expect(ideas(page)).toHaveCount(2);
  expect([...backend.items.values()][2]).toMatchObject({ pattern: 'patterned', accent_colour: 'maroon' });
  await button(page, 'See the outfit').click();
  await expect(title(page, 'Mustard kurti')).toBeVisible();
  await expect(title(page, 'With your maroon palazzo')).toBeVisible();
});

test('a first scan gets three ideas, and says nothing she owns matches yet', async ({ page }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Save to my closet').click();
  await expect(title(page, '3 pieces that would go with it')).toBeVisible();
  await expect(page.getByText('Your mustard kurti is saved. Nothing in your closet matches it yet.')).toBeVisible();
  await expect(ideas(page)).toHaveCount(3);
});

test('S18: a change to swimwear is not called saved while its photo is still online', async ({ page, backend }) => {
  addPieces(backend, ['jacket', 'black']);
  await signIn(page);
  await seeAll(page);
  await button(page, 'Black jacket or layer').click();
  await button(page, 'Fix details').click();
  await button(page, 'Another kind').click();
  await button(page, 'Swimwear').click();
  backend.failSaves = ['photo delete'];
  await button(page, 'Save changes').click();
  await expect(page.getByText("It isn't saved yet. Check your internet and try again.")).toBeVisible();
  expect(backend.items.get('1').kind).toBe('jacket');
  await button(page, 'Save changes').click();
  await expect(title(page, 'Black swimwear')).toBeVisible();
  expect(backend.photos.size).toBe(0);
});
