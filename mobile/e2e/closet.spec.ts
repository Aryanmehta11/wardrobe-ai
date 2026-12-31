import type { Page } from '@playwright/test';
import { expect, signIn, test, title } from './backend';
import { addPieces, button } from './scanner';

const piece = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const NOT_SAVED = "That isn't saved. Check your internet and try again.";

test('R3, R4: her clothes by category, with the right counts', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard'], ['jeans', 'denim'], ['palazzo', 'white'], ['dupatta', 'red'], ['jacket', 'black']);
  await signIn(page);
  await expect(title(page, 'All 5')).toBeVisible();
  await button(page, 'Bottoms').click();
  await expect(title(page, 'Bottoms 2')).toBeVisible();
  await expect(piece(page, 'White palazzo')).toBeVisible();
  await expect(piece(page, 'Mustard kurti')).toHaveCount(0);
  await button(page, 'More').click();
  await expect(piece(page, 'Red dupatta')).toBeVisible();
  await expect(piece(page, 'Black jacket or layer')).toBeVisible();
  await button(page, 'Footwear').click();
  await expect(page.getByText('Nothing here yet.')).toBeVisible();
});

test('V1, V2: a favourite stays one after reopening, and the empty filter says what to do', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard'], ['jeans', 'denim']);
  await signIn(page);
  await expect(button(page, 'All')).toBeVisible();
  expect((await button(page, 'All').boundingBox())!.height).toBeLessThan(60);
  await button(page, 'Favourites').click();
  await expect(page.getByText('Open a piece and tap its heart to keep it here.')).toBeVisible();
  await button(page, 'All').click();
  await piece(page, 'Mustard kurti').click();
  await button(page, 'Favourite').click();
  await expect(page.getByRole('button', { name: 'Favourite', pressed: true })).toBeVisible();
  await page.reload();
  await button(page, 'Favourites').click();
  await expect(title(page, 'Favourites 1')).toBeVisible();
  await expect(piece(page, 'Mustard kurti')).toBeVisible();
});

test('a saved piece can be fixed without touching its photo', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard', { is_favourite: true }]);
  await signIn(page);
  await piece(page, 'Mustard kurti').click();
  await button(page, 'Fix details').click();
  await button(page, 'Another colour').click();
  await button(page, 'Yellow').click();
  await button(page, 'Heavy').click();
  await button(page, 'Save changes').click();
  await expect(title(page, 'Yellow kurti')).toBeVisible();
  await expect(button(page, 'Fix details')).toBeVisible();
  expect(backend.items.get('1')).toMatchObject({ main_colour: 'yellow', dressiness: 3, occasions: ['casual'], is_favourite: true });
  expect(backend.count('POST', '/rest/v1/items')).toBe(0);
  expect(backend.corrections).toEqual([]);
});

test('changes she cancels are not saved', async ({ page, backend }) => {
  addPieces(backend, ['kurti', 'mustard']);
  await signIn(page);
  await piece(page, 'Mustard kurti').click();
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
  await button(page, "I don't have this anymore").click();
  await button(page, 'Keep it').click();
  await button(page, "I don't have this anymore").click();
  await button(page, 'Remove it').click();
  await expect(title(page, 'All 1')).toBeVisible();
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
  await button(page, "I don't have this anymore").click();
  await button(page, 'Remove it').click();
  await expect(page.getByText(NOT_SAVED).filter({ visible: true })).toBeVisible();
  await button(page, 'Keep it').click();
  await button(page, 'Fix details').click();
  await button(page, 'Heavy').click();
  await button(page, 'Save changes').click();
  await expect(page.getByText("It isn't saved yet. Check your internet and try again.")).toBeVisible();
});
