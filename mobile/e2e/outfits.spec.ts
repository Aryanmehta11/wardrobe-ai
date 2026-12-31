import type { Page } from '@playwright/test';
import { expect, hoursLater, signIn, test, title, USER_ID, type Backend } from './backend';
import { addOutfit, addPieces, button, choosePhoto, KURTI, scannerSees, seeAll, tab } from './scanner';

const NOT_SAVED = "That isn't saved. Check your internet and try again.";
/** The clothes drawn as one look, read out as a list. */
const look = (page: Page, words: string) => page.getByRole('img', { name: words, exact: true }).filter({ visible: true });
const says = (page: Page, words: string | RegExp) => page.getByText(words, { exact: true }).filter({ visible: true });
const saved = (backend: Backend) => [...backend.outfits.values()];

/** A shirt with two bottoms and two pairs of shoes that all work at the office. */
const office = (backend: Backend) =>
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy'], ['jeans', 'denim'], ['flats', 'black'], ['juttis', 'gold']);

test('O1: an outfit is saved, named, then deleted, and the clothes stay', async ({ page, backend }) => {
  office(backend);
  await signIn(page);
  await tab(page, 'Outfits').click();
  await expect(title(page, 'No outfits yet')).toBeVisible();
  await tab(page, 'Closet').click();
  await button(page, 'White shirt').click();
  await button(page, 'Save').click();
  await expect(says(page, 'Saved in Outfits.')).toBeVisible();
  await expect(button(page, 'Save')).toHaveCount(0);
  expect(saved(backend)).toMatchObject([{ name: null, occasion: 'office', made_by: 'app', items: [{ item_id: '1', slot: 'upper' }, { item_id: '2', slot: 'lower' }, { item_id: '4', slot: 'footwear' }] }]);

  await button(page, 'Open it').click();
  await expect(title(page, 'White shirt, navy trousers and black flats')).toBeVisible();
  await page.getByLabel('Name').fill('  Monday meeting ');
  await button(page, 'Save changes').click();
  await expect(title(page, 'Monday meeting')).toBeVisible();
  expect(saved(backend)).toMatchObject([{ name: 'Monday meeting', made_by: 'app' }]);
  await button(page, 'Back').click();
  await expect(title(page, 'With your navy trousers')).toBeVisible();
  await button(page, 'Back').click();
  await tab(page, 'Outfits').click();
  await button(page, 'Monday meeting, not worn yet').click();

  await button(page, 'Delete this outfit').click();
  await expect(says(page, 'The clothes stay in your closet.')).toBeVisible();
  await button(page, 'Keep it').click();
  await button(page, 'Delete this outfit').click();
  await button(page, 'Delete it').click();
  await expect(says(page, 'Outfit deleted. The clothes are still in your closet.')).toBeVisible();
  await expect(title(page, 'No outfits yet')).toBeVisible();
  expect(backend.outfits.size).toBe(0);
  expect([...backend.items.values()].filter(({ removed_at }) => !removed_at)).toHaveLength(5);
  await tab(page, 'Closet').click();
  await expect(button(page, 'White shirt')).toBeVisible();
});

test('O2: swapping the footwear in a saved outfit changes only the footwear', async ({ page, backend }) => {
  office(backend);
  addOutfit(backend, 'a', { upper: '1', lower: '2', footwear: '4' }, { name: 'Monday meeting', is_favourite: true, worn: ['2025-11-08'] });
  await signIn(page);
  await tab(page, 'Outfits').click();
  await button(page, 'Monday meeting, worn 8 Nov 2025').click();
  await expect(page.getByRole('button', { name: 'Black flats', pressed: true })).toBeVisible();
  await button(page, 'Gold juttis').click();
  await expect(look(page, 'White shirt, navy trousers, gold juttis')).toBeVisible();
  await expect(button(page, 'Wear it today')).toHaveCount(0); // it would be marked with clothes that aren't saved
  await button(page, 'Save changes').click();
  await expect(button(page, 'Wear it today')).toBeVisible();
  expect(saved(backend)).toEqual([{
    id: 'a', name: 'Monday meeting', occasion: 'office', made_by: 'her', is_favourite: true, worn: ['2025-11-08'],
    items: [{ item_id: '1', slot: 'upper' }, { item_id: '2', slot: 'lower' }, { item_id: '5', slot: 'footwear' }],
  }]);
});

test('O4: a saree outfit offers her blouses and footwear, not trousers or skirts', async ({ page, backend }) => {
  addPieces(backend, ['saree', 'red', { occasions: ['festive'] }], ['saree_blouse', 'gold'], ['juttis', 'gold'], ['trousers', 'navy'], ['ghagra', 'maroon'], ['saree_blouse', 'black'], ['tshirt', 'white']);
  await signIn(page);
  await button(page, 'Festive').click();
  await button(page, 'Red saree').click();
  await button(page, 'Swap pieces').click();
  await expect(title(page, 'Swap pieces')).toBeVisible();
  await expect(title(page, 'Blouses')).toBeVisible();
  await expect(title(page, 'Footwear')).toBeVisible();
  await expect(title(page, 'Bottoms')).toHaveCount(0);
  for (const name of ['Gold saree blouse', 'Black saree blouse', 'Gold juttis']) await expect(button(page, name).filter({ visible: true })).toBeVisible();
  for (const name of ['Navy trousers', 'Maroon ghagra or lehenga skirt', 'White t-shirt']) await expect(button(page, name).filter({ visible: true })).toHaveCount(0);
});

test('M18: one kurti gives a different outfit for Office and Festive, and both can be saved', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { occasions: ['office'], pattern: 'patterned', accent_colour: 'maroon' }], ['trousers', 'navy'], ['sharara', 'maroon'], ['juttis', 'gold']);
  await signIn(page);
  await button(page, 'Mustard kurti').click();
  await expect(title(page, 'With your navy trousers')).toBeVisible();
  await button(page, 'Save').click();
  await expect(says(page, 'Saved in Outfits.')).toBeVisible();
  await button(page, 'Festive').click();
  await expect(title(page, 'With your maroon sharara')).toBeVisible();
  await expect(says(page, 'Saved in Outfits.')).toHaveCount(0);
  await button(page, 'Save').click();
  await expect(says(page, 'Saved in Outfits.')).toBeVisible();
  expect(saved(backend).map(({ occasion }) => occasion)).toEqual(['office', 'festive']);

  await button(page, 'Back').click();
  await tab(page, 'Outfits').click();
  await button(page, 'Festive').filter({ visible: true }).click();
  await expect(button(page, 'Mustard kurti, maroon sharara and gold juttis, not worn yet')).toBeVisible();
  await expect(button(page, 'Mustard kurti, navy trousers and gold juttis, not worn yet')).toHaveCount(0);
  await button(page, 'Wedding').filter({ visible: true }).click();
  await expect(says(page, 'No wedding outfits saved yet.')).toBeVisible();
});

test("M19: a ghagra the app didn't suggest is saved, and shown first for that mood after reopening", async ({ page, backend }) => {
  office(backend);
  addPieces(backend, ['ghagra', 'maroon', { dressiness: 1 }]);
  await signIn(page);
  await button(page, 'White shirt').click();
  await expect(title(page, 'With your navy trousers')).toBeVisible();
  await button(page, 'Swap pieces').click();
  await button(page, 'Maroon ghagra or lehenga skirt').filter({ visible: true }).click();
  await button(page, 'Save').click();
  await expect(says(page, 'Saved in Outfits.')).toBeVisible();
  expect(saved(backend)).toMatchObject([{ occasion: 'office', made_by: 'her' }]);
  await button(page, 'Back').click();
  await expect(title(page, 'With your maroon ghagra')).toBeVisible();

  await page.reload();
  await expect(look(page, 'White shirt, maroon ghagra, black flats')).toBeVisible(); // ready for the office
  await button(page, 'White shirt').click();
  await expect(title(page, 'With your maroon ghagra')).toBeVisible();
  await button(page, 'Casual').click();
  await expect(title(page, 'With your denim jeans')).toBeVisible();

  // Not for me still works on her own version. It stays saved, but is no longer put first.
  await button(page, 'Office').click();
  await button(page, 'Not for me').click();
  await expect(title(page, 'With your navy trousers')).toBeVisible();
  await page.reload();
  await button(page, 'White shirt').click();
  await expect(title(page, 'With your navy trousers')).toBeVisible();
  expect(backend.outfits.size).toBe(1);
});

test.describe('in India', () => {
  test.use({ timezoneId: 'Asia/Kolkata' });

  test('M25: Wear it today, tapped twice at 1 at night, is saved once with her own date and shown the next day', async ({ page, context, backend }) => {
    office(backend);
    const night = Date.parse('2026-12-21T01:00:00+05:30'); // still 20 December in London
    backend.now = () => night;
    await context.clock.install({ time: night });
    await signIn(page);
    await button(page, 'White shirt').click();
    await button(page, 'Wear it today').evaluate((b: HTMLElement) => (b.click(), b.click()));
    await expect(says(page, 'Wearing it today')).toBeVisible();
    await expect(button(page, 'Wear it today')).toHaveCount(0);
    expect(saved(backend)).toMatchObject([{ occasion: 'office', made_by: 'app', worn: ['2026-12-21'] }]);
    await expect(title(page, 'With your navy trousers')).toBeVisible(); // still what she is wearing

    backend.now = () => night + 24 * 3_600_000;
    await context.clock.setSystemTime(backend.now());
    await page.reload();
    await expect(look(page, 'White shirt, denim jeans, black flats')).toBeVisible(); // not the same look two days running
    await tab(page, 'Outfits').click();
    await button(page, 'White shirt, navy trousers and black flats, worn yesterday').click();
    await expect(says(page, 'For the office. Worn yesterday.')).toBeVisible();
    await button(page, 'Wear it today').click();
    await expect(says(page, 'Wearing it today')).toBeVisible();
    expect(saved(backend)[0].worn).toEqual(['2026-12-21', '2026-12-22']);
  });
});

test('N6: Wear it today with no internet says it is not saved, and nothing is half-saved', async ({ page, backend }) => {
  office(backend);
  await signIn(page);
  await button(page, 'White shirt').click();
  backend.offline = true;
  await button(page, 'Wear it today').click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await expect(button(page, 'Wear it today')).toBeVisible();
  await button(page, 'Save').click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  backend.offline = false;
  expect(backend.outfits.size).toBe(0);
});

test('N6: a connection that drops halfway is told as it is, and trying again adds nothing twice', async ({ page, backend }) => {
  office(backend);
  await signIn(page);
  await button(page, 'White shirt').click();
  backend.failSaves = ['outfit answer lost', 'worn'];
  await button(page, 'Wear it today').click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await button(page, 'Wear it today').click();
  await expect(says(page, "The outfit is saved, but not that you're wearing it today. Check your internet and try again.")).toBeVisible();
  await button(page, 'Wear it today').click();
  await expect(says(page, 'Wearing it today')).toBeVisible();
  expect(saved(backend)).toHaveLength(1);
  expect(saved(backend)[0].worn).toHaveLength(1);
});

test('R1, R2: removing a piece warns about the two outfits that use it, and Undo brings all three back', async ({ page, backend }) => {
  office(backend);
  addOutfit(backend, 'a', { upper: '1', lower: '2' }, { name: 'Monday meeting' });
  addOutfit(backend, 'b', { upper: '1', lower: '3' }, { name: 'Friday lunch', occasion: 'casual', is_favourite: true });
  addOutfit(backend, 'c', { lower: '2', footwear: '4' }, { name: 'No shirt' });
  await signIn(page);
  await button(page, 'White shirt').click();
  await button(page, 'Details').click();
  await button(page, "I don't have this anymore").click();
  await expect(says(page, 'The 2 saved outfits that use it will go too. You can undo this right after.')).toBeVisible();
  await button(page, 'Remove it').click();
  await expect(button(page, 'Undo')).toBeVisible();
  await tab(page, 'Outfits').click();
  await expect(button(page, 'No shirt, not worn yet')).toBeVisible();
  await expect(button(page, 'Monday meeting, not worn yet')).toHaveCount(0);
  await expect(button(page, 'Friday lunch, not worn yet')).toHaveCount(0);

  await tab(page, 'Closet').click();
  await button(page, 'Undo').click();
  await expect(button(page, 'White shirt')).toBeVisible();
  await tab(page, 'Outfits').click();
  await expect(button(page, 'Monday meeting, not worn yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Favourite, Friday lunch', pressed: true })).toBeVisible();
});

test('F4: a new photo replaces the old one and keeps the details, heart and outfits', async ({ page, backend }) => {
  office(backend);
  Object.assign(backend.items.get('1'), { is_favourite: true });
  addOutfit(backend, 'a', { upper: '1', lower: '2' }, { name: 'Monday meeting' });
  await scannerSees(page, KURTI); // a wrong guess must not change her details
  await signIn(page);
  const before = { ...backend.items.get('1') };
  await button(page, 'White shirt').click();
  await button(page, 'Details').click();
  await button(page, 'Take a new photo').click();
  await button(page, 'Close').click();
  await expect(button(page, 'Take a new photo')).toBeVisible();

  await button(page, 'Take a new photo').click();
  await choosePhoto(page);
  await expect(title(page, 'Use this photo?')).toBeVisible();
  expect(backend.items.get('1')).toEqual(before); // nothing changes until she says so
  backend.failSaves = ['photo'];
  await button(page, 'Use this photo').click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await button(page, 'Use this photo').click();
  await expect(says(page, 'The new photo is saved.')).toBeVisible();
  await expect(title(page, 'White shirt')).toBeVisible();

  const { photo_path, ...rest } = backend.items.get('1');
  expect({ ...rest, photo_path: before.photo_path }).toEqual(before);
  expect(photo_path).not.toBe(before.photo_path); // the phone keeps photos by address, so the old one would stay on screen
  expect(photo_path.startsWith(`${USER_ID}/1`)).toBe(true);
  await expect.poll(() => [...backend.photos.keys()].filter((path) => path.startsWith(`${USER_ID}/1`))).toEqual([photo_path]);
  expect(backend.items.size).toBe(5);
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await tab(page, 'Outfits').click();
  await expect(button(page, 'Monday meeting, not worn yet')).toBeVisible();
});

test('F4: a new photo that is too dark leaves the old one alone, and a piece she was adding still waits', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white']);
  await scannerSees(page, KURTI);
  await signIn(page);
  await button(page, 'Scan').click();
  await choosePhoto(page);
  await expect(title(page, 'Mustard kurti')).toBeVisible();
  await page.evaluate((dark) => (window.testScan = async () => dark), { ...KURTI, problem: 'dark' as const });
  // Android's Back leaves the check with the piece still waiting. The browser has no such button, so put it back by hand.
  const draft = await page.evaluate((key) => localStorage.getItem(key), `draft-${USER_ID}`);
  await button(page, 'Scan again').click();
  await button(page, 'Close').click();
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [`draft-${USER_ID}`, draft!]);
  await button(page, 'White shirt').click();
  await button(page, 'Details').click();
  await button(page, 'Take a new photo').click();
  await choosePhoto(page);
  await expect(title(page, "It's too dark to see the colour")).toBeVisible();
  await button(page, 'Keep the old photo').click();
  await expect(button(page, 'Fix details')).toBeVisible();
  expect([...backend.photos.keys()]).toEqual([`${USER_ID}/1.webp`]);
  expect(await page.evaluate((key) => localStorage.getItem(key), `draft-${USER_ID}`)).toBe(draft);
});

test('swimwear is never asked for a photo', async ({ page, backend }) => {
  addPieces(backend, ['swimwear', 'black', { photo_path: null }]);
  await signIn(page);
  await seeAll(page);
  await button(page, 'Black swimwear').click();
  await expect(button(page, 'Fix details')).toBeVisible();
  await expect(button(page, 'Take a new photo')).toHaveCount(0);
});

test('a favourite outfit keeps its heart and is ready under the heart on Home', async ({ page, backend }) => {
  office(backend);
  addOutfit(backend, 'a', { upper: '1', lower: '3', footwear: '5' }, { name: 'Friday lunch' });
  await signIn(page);
  await tab(page, 'Outfits').click();
  const heart = (pressed: boolean) => page.getByRole('button', { name: 'Favourite, Friday lunch', pressed });
  backend.failSaves = ['outfit change'];
  await heart(false).click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await heart(false).click();
  await expect(heart(true)).toBeVisible();
  await expect(says(page, NOT_SAVED)).toHaveCount(0);
  await page.reload();
  await button(page, 'Favourites').click();
  await expect(title(page, 'Your favourite')).toBeVisible();
  await expect(look(page, 'White shirt, denim jeans, gold juttis')).toBeVisible();
});

test('from Home she can try other pieces, change the top too, and wear the result', async ({ page, backend }) => {
  office(backend);
  addPieces(backend, ['blouse_top', 'black']);
  await signIn(page);
  await button(page, 'Try other pieces').click();
  await expect(look(page, 'Black blouse top, navy trousers, gold juttis')).toBeVisible();
  await button(page, 'White shirt').filter({ visible: true }).click();
  await button(page, 'Gold juttis').filter({ visible: true }).click(); // tapping the shoes again takes them off
  await expect(look(page, 'White shirt, navy trousers')).toBeVisible();
  await button(page, 'Navy trousers').filter({ visible: true }).click(); // but never half an outfit
  await expect(look(page, 'White shirt, navy trousers')).toBeVisible();
  await button(page, 'Wear it today').click();
  await expect(says(page, 'Wearing it today')).toBeVisible();
  expect(saved(backend)).toMatchObject([{ made_by: 'her', items: [{ item_id: '1', slot: 'upper' }, { item_id: '2', slot: 'lower' }] }]);
  await button(page, 'Back').click();
  await expect(title(page, "Rhea's closet")).toBeVisible();
});

test('N2: offline, her outfits still show from the phone, and changes say they are not saved', async ({ page, backend }) => {
  office(backend);
  addOutfit(backend, 'a', { upper: '1', lower: '2', footwear: '4' }, { name: 'Monday meeting' });
  await signIn(page);
  await tab(page, 'Outfits').click();
  await expect(button(page, 'Monday meeting, not worn yet')).toBeVisible();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), `outfits-${USER_ID}`)).toContain('Monday meeting');
  backend.offline = true;
  await page.reload();
  await tab(page, 'Outfits').click();
  await button(page, 'Monday meeting, not worn yet').click();
  await page.getByLabel('Name').fill('Tuesday');
  await button(page, 'Save changes').click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await expect(page.getByLabel('Name')).toHaveValue('Tuesday'); // what she typed is still there to try again
  await button(page, 'Delete this outfit').click();
  await button(page, 'Delete it').click();
  await expect(says(page, NOT_SAVED)).toBeVisible();
  await button(page, 'Back').click();
  await expect(says(page, "Your outfits can't be reached, so this is the copy on your phone.")).toBeVisible({ timeout: 15_000 });
  await expect(button(page, 'Monday meeting, not worn yet')).toBeVisible();
});

test('outfits that cannot be loaded are never called empty, and removing a piece still warns', async ({ page, backend }) => {
  office(backend);
  await page.route('**/rest/v1/outfits*', (route) => route.fulfill({ status: 404, json: { message: 'no such table' } }));
  await signIn(page);
  await expect(page.getByText(/can't be reached/)).toHaveCount(0);
  await tab(page, 'Outfits').click();
  await expect(title(page, "Your outfits can't be loaded right now")).toBeVisible();
  await tab(page, 'Closet').click();
  await button(page, 'White shirt').click();
  await button(page, 'Details').click();
  await button(page, "I don't have this anymore").click();
  await expect(says(page, 'Any saved outfit that uses it will go too. You can undo this right after.')).toBeVisible();
});

test('the three tabs lead to her closet, outfits and profile', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('tab')).toHaveText(['Closet', 'Outfits', 'Rhea']);
  await expect(page.getByRole('tab', { name: 'Closet', selected: true })).toBeVisible();
  await tab(page, 'Rhea').click();
  await expect(title(page, 'Rhea')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Rhea', selected: true })).toBeVisible();
  await expect(says(page, 'Your closet is backed up')).toBeVisible();
  await expect(button(page, 'Sign out')).toBeVisible();
  await tab(page, 'Closet').click();
  await expect(title(page, "Rhea's closet")).toBeVisible();
});

test('O1: deleting an outfit she opened from a piece leads to her outfits, not a blank page', async ({ page, backend }) => {
  addPieces(backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy']);
  addOutfit(backend, 'a', { upper: '1', lower: '2' });
  await signIn(page);
  await button(page, 'White shirt').click();
  await button(page, 'Open it').click();
  await button(page, 'Delete this outfit').click();
  await button(page, 'Delete it').click();
  await expect(page.getByText('Outfit deleted. The clothes are still in your closet.')).toBeVisible();
  await tab(page, 'Closet').click();
  await expect(title(page, "Rhea's closet")).toBeVisible();
});

test("an outfit whose bottom turns out to be a top says so, is not suggested, and can be put right", async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { occasions: ['office'] }], ['leggings', 'black'], ['flats', 'black'], ['trousers', 'navy']);
  addOutfit(backend, 'a', { upper: '1', lower: '2', footwear: '3' }, { name: 'Monday', made_by: 'her' });
  await signIn(page);
  await expect(look(page, 'Mustard kurti, black leggings, black flats')).toBeVisible();
  await seeAll(page);
  await button(page, 'Black leggings').click();
  await button(page, 'Details').click();
  await button(page, 'Fix details').click();
  await button(page, 'Another kind').click();
  await button(page, 'Tops').click();
  await button(page, 'Tunic').click();
  await button(page, 'Save changes').click();
  await expect(title(page, 'Black tunic')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await expect(look(page, 'Mustard kurti, navy trousers, black flats')).toBeVisible(); // two tops are no outfit

  await tab(page, 'Outfits').click();
  await button(page, 'Monday, not worn yet').click();
  await expect(says(page, 'You changed what one of these pieces is, so it no longer fits in this outfit. Choose another and save.')).toBeVisible();
  await expect(says(page, 'Choose a top and a bottom to save it.')).toBeVisible();
  await expect(page.getByRole('button', { pressed: true }).filter({ visible: true })).toHaveCount(2); // the kurti and the flats
  await button(page, 'Navy trousers').filter({ visible: true }).click();
  await page.getByLabel('Name').fill('Tuesday');
  await button(page, 'Save changes').click();
  await expect(title(page, 'Tuesday')).toBeVisible();
  await expect(says(page, 'You changed what one of these pieces is, so it no longer fits in this outfit. Choose another and save.')).toHaveCount(0);
  expect(saved(backend)).toMatchObject([{ name: 'Tuesday', items: [{ item_id: '1', slot: 'upper' }, { item_id: '4', slot: 'lower' }, { item_id: '3', slot: 'footwear' }] }]);
});

test('a favourite outfit that cannot be worn now is not called no favourites', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { fits_now: false }], ['trousers', 'navy']);
  addOutfit(backend, 'a', { upper: '1', lower: '2' }, { is_favourite: true });
  await signIn(page);
  await button(page, 'Favourites').click();
  await expect(says(page, "Your favourite outfit isn't ready to wear right now. You can open it in Outfits.")).toBeVisible();
  await expect(title(page, 'No favourites yet')).toHaveCount(0);
});
