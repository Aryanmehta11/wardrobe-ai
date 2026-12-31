import type { Page } from '@playwright/test';
import { expect, signIn, test, title } from './backend';
import { addPieces, button, seeAll } from './scanner';

const piece = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const says = (page: Page, words: string) => page.getByText(words, { exact: true }).filter({ visible: true });
const NOT_SAVED = "That isn't saved. Check your internet and try again.";

test('R3, R4: her clothes by category, with the right counts', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard'], ['jeans', 'denim'], ['palazzo', 'white'], ['dupatta', 'red'], ['jacket', 'black']);
  await signIn(page);
  await seeAll(page);
  await expect(title(page, 'Tops 1')).toBeVisible();
  await expect(title(page, 'More 2')).toBeVisible();
  await button(page, 'Bottoms').click();
  await expect(title(page, 'Bottoms 2')).toBeVisible();
  await expect(piece(page, 'White palazzo')).toBeVisible();
  await expect(piece(page, 'Mustard kurti')).toHaveCount(0);
  await button(page, 'More').click();
  await expect(piece(page, 'Red dupatta')).toBeVisible();
  await expect(piece(page, 'Black jacket or layer')).toBeVisible();
  await piece(page, 'Black jacket or layer').click();
  await button(page, 'Back').click();
  await expect(title(page, 'More 2')).toBeVisible(); // the same place in her clothes
  await button(page, 'Footwear').click();
  await expect(page.getByText('Nothing here yet.')).toBeVisible();
  await button(page, 'Back').click();
  await expect(title(page, "Rhea's closet")).toBeVisible();
});

test('V1, V2: a favourite stays one after reopening, and the empty filter says what to do', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard'], ['jeans', 'denim']);
  await signIn(page);
  await button(page, 'Favourites').click();
  await expect(page.getByText('Open a piece and tap its heart to keep it here.')).toBeVisible();
  await expect(piece(page, 'Mustard kurti')).toHaveCount(0);
  await button(page, 'Office').click();
  await piece(page, 'Mustard kurti').click();
  await button(page, 'Favourite').click();
  await expect(page.getByRole('button', { name: 'Favourite', pressed: true })).toBeVisible();
  await page.reload();
  await button(page, 'Favourites').click();
  await expect(title(page, 'Your favourite')).toBeVisible();
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
  await expect(piece(page, 'Denim jeans')).toHaveCount(0);
});

test('a saved piece can be fixed without touching its photo', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { is_favourite: true }]);
  await signIn(page);
  await piece(page, 'Mustard kurti').click();
  await button(page, 'Details').click();
  await button(page, 'Fix details').click();
  await button(page, 'Another colour').click();
  await button(page, 'Yellow').click();
  await button(page, 'Heavy').click();
  await button(page, 'Patterned').click();
  await button(page, 'Maroon in the pattern').click();
  await button(page, 'Save changes').click();
  await expect(title(page, 'Yellow kurti')).toBeVisible();
  await expect(button(page, 'Fix details')).toBeVisible();
  expect(backend.items.get('1')).toMatchObject({ main_colour: 'yellow', pattern: 'patterned', accent_colour: 'maroon', dressiness: 3, occasions: ['casual'], is_favourite: true });
  expect(backend.count('POST', '/rest/v1/items')).toBe(0);
  expect(backend.corrections).toEqual([]);
});

test('a group of kinds she opened needs a choice before saving, and looking around changes nothing', async ({ page, backend }) => {
  addPieces(backend, ['saree', 'maroon', { dressiness: 3, occasions: ['wedding'] }]);
  await signIn(page);
  await button(page, 'Wedding').click();
  await piece(page, 'Maroon saree').click();
  await button(page, 'Details').click();
  await button(page, 'Fix details').click();
  await button(page, 'Another kind').click();
  await button(page, 'Dupattas').click();
  await expect(page.getByText('Choose the kind and colour to save it.')).toBeVisible();
  await expect(button(page, 'Save changes')).toHaveCount(0);
  await button(page, 'Full outfits').click();
  await button(page, 'Save changes').click();
  await expect(button(page, 'Fix details')).toBeVisible();
  expect(backend.items.get('1')).toMatchObject({ kind: 'saree', dressiness: 3, occasions: ['wedding'] });

  await button(page, 'Fix details').click();
  await button(page, 'Another kind').click();
  await button(page, 'Dupattas').click();
  await button(page, 'Dupatta').click();
  await button(page, 'Save changes').click();
  await expect(title(page, 'Maroon dupatta')).toBeVisible();
  await expect.poll(() => backend.items.get('1')!.kind).toBe('dupatta');
});

test('changes she cancels are not saved', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard']);
  await signIn(page);
  await piece(page, 'Mustard kurti').click();
  await button(page, 'Details').click();
  await button(page, 'Fix details').click();
  await button(page, 'Heavy').click();
  await button(page, 'Cancel').click();
  await expect(button(page, 'Fix details')).toBeVisible();
  expect(backend.items.get('1').dressiness).toBe(1);
});

test('B5: a removed piece leaves, and Undo brings it back with its photo and heart', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { is_favourite: true }], ['jeans', 'denim']);
  await signIn(page);
  await piece(page, 'Mustard kurti').click();
  await button(page, 'Details').click();
  await button(page, "I don't have this anymore").click();
  await button(page, 'Keep it').click();
  await button(page, "I don't have this anymore").click();
  await button(page, 'Remove it').click();
  await expect(title(page, "Rhea's closet")).toBeVisible();
  await expect(piece(page, 'Denim jeans')).toBeVisible();
  await expect(piece(page, 'Mustard kurti')).toHaveCount(0);
  await button(page, 'Undo').click();
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
  await expect(button(page, 'Undo')).toHaveCount(0);
  expect(backend.items.get('1')).toMatchObject({ is_favourite: true, removed_at: null });
  expect(backend.photos.size).toBe(2);
});

test('B6: a piece removed 31 days ago is gone with its photo; one removed 29 days ago stays', async ({ page, backend }) => {
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  addPieces(backend, ['kurti', 'mustard', { removed_at: daysAgo(31) }], ['jeans', 'denim', { removed_at: daysAgo(29) }], ['saree', 'red']);
  await signIn(page);
  await expect.poll(() => [...backend.items.keys()]).toEqual(['2', '3']);
  expect(backend.photos.size).toBe(2);
});

test('N2, B7: with no connection the closet opens from the phone and changes say they are not saved', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard']);
  await signIn(page);
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
  backend.offline = true;
  await page.reload();
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
  await expect(page.getByText("Your closet can't be reached, so this is the copy on your phone.")).toBeVisible({ timeout: 15_000 });
  await piece(page, 'Mustard kurti').click();
  await button(page, 'Favourite').click();
  await expect(page.getByText(NOT_SAVED).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Favourite', pressed: false })).toBeVisible();
  await button(page, 'Details').click();
  await button(page, "Doesn't fit right now").click();
  await expect(page.getByText(NOT_SAVED).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('button', { name: "Doesn't fit right now", pressed: false })).toBeVisible();
  await button(page, "I don't have this anymore").click();
  await button(page, 'Remove it').click();
  await expect(page.getByText(NOT_SAVED).filter({ visible: true })).toBeVisible();
  await button(page, 'Keep it').click();
  await button(page, 'Fix details').click();
  await button(page, 'Heavy').click();
  await button(page, 'Save changes').click();
  await expect(page.getByText("It isn't saved yet. Check your internet and try again.")).toBeVisible();
});

test('when the internet comes back, her closet catches up by itself', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard']);
  await signIn(page);
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
  backend.offline = true;
  await page.reload();
  const oldCopy = page.getByText("Your closet can't be reached, so this is the copy on your phone.");
  await expect(oldCopy).toBeVisible({ timeout: 15_000 });
  addPieces(backend, ['jeans', 'denim']); // from another phone
  backend.offline = false;
  await expect(piece(page, 'Denim jeans')).toBeVisible({ timeout: 15_000 });
  await expect(oldCopy).toHaveCount(0);
});

test('trying again by itself never brings back a message she moved past', async ({ page, backend }) => {
  test.slow();
  addPieces(backend, ['kurti', 'mustard']);
  await signIn(page);
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
  backend.offline = true;
  await page.reload();
  const oldCopy = page.getByText("Your closet can't be reached, so this is the copy on your phone.");
  await expect(oldCopy).toBeVisible({ timeout: 15_000 });
  await openDetails(page, 'Mustard kurti');
  await page.waitForTimeout(20_000); // at least one try that fails
  await expect(oldCopy.filter({ visible: true })).toHaveCount(0);
});

test('a slow try that fails after a newer one worked does not call her closet old', async ({ page, backend }) => {
  test.slow();
  addPieces(backend, ['kurti', 'mustard']);
  await signIn(page);
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
  backend.offline = true;
  await page.reload();
  const oldCopy = page.getByText("Your closet can't be reached, so this is the copy on your phone.");
  await expect(oldCopy).toBeVisible({ timeout: 15_000 });
  const stuck: (() => Promise<void>)[] = [];
  await page.route('**/storage/v1/object/sign/**', (route) => {
    if (stuck.length) return route.fallback();
    stuck.push(() => route.abort('timedout'));
  });
  backend.offline = false;
  await expect.poll(() => stuck.length, { timeout: 15_000 }).toBe(1);
  await expect(oldCopy).toHaveCount(0, { timeout: 15_000 });
  await stuck[0]();
  await page.waitForTimeout(2000);
  await expect(oldCopy).toHaveCount(0);
});

/** Answers this kind of request to the clothes table only when told to, one at a time. */
async function hold(page: Page, method: string) {
  const waiting: (() => void)[] = [];
  await page.route('**/rest/v1/items*', async (route) => {
    if (route.request().method() === method) await new Promise<void>((go) => waiting.push(go));
    return route.fallback();
  });
  return waiting;
}
const openDetails = async (page: Page, name: string) => {
  await piece(page, name).click();
  await button(page, 'Details').click();
};

test('B5: a slow removal shows it is busy, happens once, and never pulls her off another screen', async ({ page, backend }) => {
  addPieces(backend, ['trousers', 'navy'], ['jeans', 'denim']);
  await signIn(page);
  await openDetails(page, 'Navy trousers');
  await button(page, "I don't have this anymore").click();
  const waiting = await hold(page, 'PATCH');
  await button(page, 'Remove it').evaluate((b: HTMLElement) => (b.click(), b.click()));
  await expect(button(page, 'Removing…')).toBeDisabled();
  await button(page, 'Back').click();
  await button(page, 'Details').click();
  await expect(button(page, 'Removing…')).toBeDisabled(); // still on its way when she comes back
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await openDetails(page, 'Denim jeans');
  expect(waiting).toHaveLength(1);
  waiting[0]();
  await expect.poll(() => !!backend.items.get('1').removed_at).toBe(true);
  await page.waitForTimeout(300);
  await expect(title(page, 'Denim jeans')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await expect(piece(page, 'Navy trousers')).toHaveCount(0);
  await button(page, 'Undo').click();
  await expect.poll(() => waiting.length).toBe(2);
  waiting[1]();
  await expect(piece(page, 'Navy trousers')).toBeVisible();
  expect(backend.items.get('1').removed_at).toBeNull();
});

test('a saved change shows even when the closet cannot be loaded again', async ({ page, backend }) => {
  addPieces(backend, ['trousers', 'navy'], ['jeans', 'denim']);
  await signIn(page);
  await openDetails(page, 'Navy trousers');
  await page.route('**/rest/v1/items*', (route) => (route.request().method() === 'GET' ? route.abort() : route.fallback()));
  await button(page, 'Fix details').click();
  await button(page, 'Another colour').click();
  await button(page, 'Maroon').click();
  await button(page, 'Save changes').click();
  await expect(title(page, 'Maroon trousers')).toBeVisible();
  await button(page, "I don't have this anymore").click();
  await button(page, 'Remove it').click();
  await expect(says(page, 'Maroon trousers removed.')).toBeVisible();
  await expect(piece(page, 'Maroon trousers')).toHaveCount(0);
  await button(page, 'Undo').click();
  await expect(piece(page, 'Maroon trousers')).toBeVisible();
  // The copy on the phone has it too.
  await page.reload();
  await expect(piece(page, 'Maroon trousers')).toBeVisible();
});

test('a list asked for before a change does not undo it on the screen', async ({ page, backend }) => {
  addPieces(backend, ['trousers', 'navy'], ['jeans', 'denim']);
  await signIn(page);
  await openDetails(page, 'Navy trousers');
  await button(page, "I don't have this anymore").click();
  await button(page, 'Remove it').click();
  await expect(button(page, 'Undo')).toBeVisible();
  // This list is read on the server now, and reaches her only after the next change.
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  let lists = 0;
  await page.route('**/rest/v1/items*', async (route) => {
    if (route.request().method() !== 'GET' || lists++) return route.fallback();
    const old = [...backend.items.values()].map((i) => ({ ...i }));
    await held;
    await route.fulfill({ json: old, headers: { 'access-control-allow-origin': '*' } });
  });
  await button(page, 'Undo').click();
  await openDetails(page, 'Navy trousers');
  await button(page, "Doesn't fit right now").click();
  await expect(says(page, 'Paused: not suggested until it fits again.')).toBeVisible();
  go();
  await page.waitForTimeout(400);
  await expect(says(page, 'Paused: not suggested until it fits again.')).toBeVisible();
});
