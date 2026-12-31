import { addPieces, button, choosePhoto, KURTI, scan, scannerSees, scannerSeesEach, tab } from './scanner';
import { expect, googleButton, hoursLater, PICTURE, signIn, test, title, USER_ID } from './backend';

declare global {
  interface Window {
    droppedPhotos?: string[];
  }
}

test('a clear photo is saved in one tap and hangs in her closet', async ({ page, backend }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await expect(title(page, 'Your closet is empty')).toBeVisible();
  await scan(page);
  await expect(title(page, 'Mustard kurti')).toBeVisible();
  await button(page, 'Save to my closet').click();
  await expect(page.getByText(/ is saved\./)).toBeVisible();

  const [item] = backend.items.values();
  expect(item).toMatchObject({ kind: 'kurti', main_colour: 'mustard', pattern: 'plain', accent_colour: null, dressiness: 1, occasions: ['office', 'casual', 'festive', 'fusion'] });
  expect(item.photo_path).toBe(`${USER_ID}/${item.id}.webp`);
  expect(backend.photos.get(item.photo_path)).toBe(PICTURE.length); // the cut-out itself, whole
  expect(backend.corrections).toEqual([]);

  await button(page, 'Done').click();
  await expect(button(page, 'Mustard kurti')).toBeVisible();
  await expect(title(page, 'Your closet is empty')).toHaveCount(0);
});

test('B4, F1, F2: a wrong guess can be fixed, and both answers are recorded', async ({ page, backend }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Another kind').click();
  await button(page, 'Full outfits').click();
  await button(page, 'Saree').click();
  await button(page, 'Yellow').click();
  await expect(title(page, 'Yellow saree')).toBeVisible();
  await button(page, 'Heavy').click();
  await button(page, 'Save to my closet').click();
  await expect(page.getByText(/ is saved\./)).toBeVisible();
  expect([...backend.items.values()][0]).toMatchObject({ kind: 'saree', main_colour: 'yellow', dressiness: 3 });
  await expect.poll(() => backend.corrections.map(({ field, guessed, chosen }) => [field, guessed, chosen])).toEqual([
    ['kind', 'kurti', 'saree'],
    ['main_colour', 'mustard', 'yellow'],
  ]);
});

for (const failure of ['photo', 'item', 'answer lost'] as const) {
  test(`S7: when saving fails (${failure}), nothing is lost and trying again adds it once`, async ({ page, backend }) => {
    backend.failSaves = [failure];
    await scannerSees(page, KURTI);
    await signIn(page);
    await scan(page);
    await button(page, 'Save to my closet').click();
    await expect(page.getByText("It isn't saved yet. Check your internet and try again.")).toBeVisible();
    await button(page, 'Save to my closet').click();
    await expect(page.getByText(/ is saved\./)).toBeVisible();
    expect(backend.items.size).toBe(1);
    expect(backend.photos.size).toBe(1);
  });
}

for (const [problem, words] of [['dark', "It's too dark to see the colour"], ['nothing', "I can't find any clothes here"]] as const) {
  test(`S4, S5, B3: ${problem} photo gives the reason, and she can fill in the details herself`, async ({ page, backend }) => {
    await scannerSees(page, { ...KURTI, problem });
    await signIn(page);
    await scan(page);
    await expect(title(page, words)).toBeVisible();
    await button(page, 'Fill in the details myself').click();
    await expect(title(page, 'What is it?')).toBeVisible();
    await expect(button(page, 'Save to my closet')).toHaveCount(0);
    await button(page, 'Bottoms').click();
    await button(page, 'Palazzo').click();
    await button(page, 'Maroon').click();
    await button(page, 'Save to my closet').click();
    await expect(page.getByText(/ is saved\./)).toBeVisible();
    expect([...backend.items.values()][0]).toMatchObject({ kind: 'palazzo', main_colour: 'maroon' });
    expect(backend.corrections).toEqual([]);
  });
}

test('S15: when the scanner breaks she can still add the piece', async ({ page, backend }) => {
  await scannerSees(page, 'breaks');
  await signIn(page);
  await scan(page);
  await expect(title(page, "That scan didn't work")).toBeVisible();
  await button(page, 'Fill in the details myself').click();
  await button(page, 'Shirt').click();
  await button(page, 'White').click();
  await button(page, 'Save to my closet').click();
  await expect(page.getByText(/ is saved\./)).toBeVisible();
  expect([...backend.items.values()][0].photo_path).toBeNull();
});

test('F3: Scan again throws the first photo away and saves nothing', async ({ page, backend }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Scan again').click();
  await expect(title(page, 'Add clothes')).toBeVisible();
  await button(page, 'Close').click();
  await expect(title(page, 'Your closet is empty')).toBeVisible();
  await expect(page.getByText('waiting to be saved')).toHaveCount(0);
  expect(backend.items.size).toBe(0);
});

test('N4: closing the app while checking keeps the piece, with her changes', async ({ page }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Gold').click();
  await page.reload();
  await expect(title(page, 'Gold kurti')).toBeVisible();
});

test('A10: a session that ends mid-scan brings her back to the same piece', async ({ page, context, backend }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await expect(title(page, 'Mustard kurti')).toBeVisible();
  backend.refresh = 'rejected';
  await hoursLater(context, backend);
  await page.reload();
  await googleButton(page).click();
  await expect(title(page, 'Mustard kurti')).toBeVisible();
});

test('someone else signing in on this phone sees none of her clothes', async ({ page, context, backend }) => {
  await scannerSees(page, KURTI);
  addPieces(backend, ['saree', 'red']);
  await signIn(page);
  await expect(button(page, 'Red saree')).toBeVisible();
  await scan(page);
  await expect(title(page, 'Mustard kurti')).toBeVisible();
  backend.refresh = 'rejected';
  await hoursLater(context, backend);
  await page.reload();
  backend.userId = '99999999-9999-4999-8999-999999999999';
  await page.route('**/rest/v1/items*', (route) => route.abort());
  await googleButton(page).click();
  await expect(title(page, "Your clothes can't be loaded right now")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/kurti|saree/i)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /kurti|saree/i })).toHaveCount(0);
});

test('A8: signing out leaves no clothes on the phone', async ({ page }) => {
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Save to my closet').click();
  await button(page, 'Done').click();
  await expect(button(page, 'Mustard kurti')).toBeVisible();
  await tab(page, 'Rhea').click();
  await button(page, 'Sign out').click();
  await expect(googleButton(page)).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('her clothes still show with no internet, and an unknown closet is never called empty', async ({ page, backend }) => {
  addPieces(backend, ['saree', 'red']);
  await signIn(page);
  await expect(button(page, 'Red saree')).toBeVisible();
  backend.offline = true;
  await page.reload();
  await expect(button(page, 'Red saree')).toBeVisible();
  await page.evaluate((key) => localStorage.removeItem(key), `closet-${USER_ID}`);
  await page.reload();
  await expect(title(page, "Your clothes can't be loaded right now")).toBeVisible({ timeout: 15_000 });
});

test('N4: a second single photo joins her photos, and the piece she was checking still waits', async ({ page, backend }) => {
  await scannerSeesEach(page, [KURTI, { ...KURTI, kinds: ['saree'], colours: ['red'] }]);
  await signIn(page);
  await scan(page);
  await button(page, 'Gold').click();
  await button(page, 'Back').click();
  await expect(page.getByText('Gold kurti is waiting to be saved.')).toBeVisible();
  await button(page, 'Scan').click();
  await choosePhoto(page, 1, 1);
  await expect(page.getByText('Your gold kurti is still waiting in Closet.')).toBeVisible();
  await expect(button(page, 'Red saree, Ready')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Finish adding it').click();
  await expect(title(page, 'Gold kurti')).toBeVisible();
  await button(page, 'Save to my closet').click();
  await expect(page.getByText(/ is saved\./)).toBeVisible();
  expect(backend.items.size).toBe(2);
});

test('her own copy of each photo is deleted from the phone once it has been read', async ({ page }) => {
  const dropped = () => page.evaluate(() => window.droppedPhotos?.length ?? 0);
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await expect(title(page, 'Mustard kurti')).toBeVisible();
  await expect.poll(dropped).toBe(1);
  await button(page, 'Save to my closet').click();
  await button(page, 'Scan the next one').click();
  await choosePhoto(page, 12); // two too many
  await expect(page.getByText(/^Ready ones are in your closet/)).toBeVisible();
  await expect.poll(dropped).toBe(13);
  await button(page, 'Back').click();
  await button(page, 'Mustard kurti').first().click();
  await button(page, 'Details').click();
  await button(page, 'Take a new photo').click();
  await choosePhoto(page);
  await expect(title(page, 'Use this photo?')).toBeVisible();
  await expect.poll(dropped).toBe(14);
});

test("failed and retaken scans are noted for the owner's report", async ({ page, backend }) => {
  await scannerSeesEach(page, [{ ...KURTI, problem: 'dark' }, { ...KURTI, problem: 'nothing' }, 'breaks', KURTI]);
  await signIn(page);
  await scan(page);
  await button(page, 'Take it again').click();
  await choosePhoto(page, 3, 1);
  await expect.poll(() => backend.scans.length).toBe(4);
  await button(page, 'Add more photos').click();
  await choosePhoto(page, 1, 3);
  await button(page, 'Scan again').click();
  await expect.poll(() => backend.scans.map(({ result, reason }) => [result, reason])).toEqual([
    ['failed', 'too dark'], ['failed', 'no clothes found'], ['failed', 'scanner stopped'], ['saved', undefined], ['retaken', undefined],
  ]);
  expect(backend.scans.every(({ seconds }) => seconds >= 0)).toBe(true);
});

test('S18: a photo sent before she chose Swimwear is taken back', async ({ page, backend }) => {
  backend.failSaves = ['item'];
  await scannerSees(page, KURTI);
  await signIn(page);
  await scan(page);
  await button(page, 'Save to my closet').click();
  await expect(page.getByText("It isn't saved yet. Check your internet and try again.")).toBeVisible();
  expect(backend.photos.size).toBe(1);
  await button(page, 'Another kind').click();
  await button(page, 'More').click();
  await button(page, 'Swimwear').click();
  backend.failSaves = ['photo delete'];
  await button(page, 'Save to my closet').click();
  await expect(page.getByText("It isn't saved yet. Check your internet and try again.")).toBeVisible();
  expect(backend.items.size).toBe(0);
  await button(page, 'Save to my closet').click();
  await expect(page.getByText(/ is saved\./)).toBeVisible();
  expect(backend.photos.size).toBe(0);
});
