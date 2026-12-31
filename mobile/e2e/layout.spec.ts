import type { Page } from '@playwright/test';
import type { Scan } from '../src/scan/result';
import { expect, googleButton, hoursLater, signIn, test, title, USER_ID } from './backend';
import { addOutfit, addPieces, button, choosePhoto, KURTI, scan, seeAll, tab } from './scanner';

declare global {
  interface Window {
    finishScan?: () => void;
    testLargeText?: boolean;
  }
}

/** The browser has no phone text-size setting, so grow the text the way Android does. */
async function growText(page: Page, most: number) {
  await page.evaluate((most) => {
    for (const el of document.querySelectorAll<HTMLElement>('[dir="auto"]')) {
      if (el.dataset.large) continue; // the closet stays open behind other screens
      el.dataset.large = 'yes';
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      const scale = size > 18 && !el.textContent?.startsWith('Add a few') ? Math.min(1.5, most) : most;
      el.style.fontSize = `${size * scale}px`;
      if (style.lineHeight !== 'normal') el.style.lineHeight = `${parseFloat(style.lineHeight) * scale}px`;
    }
  }, most);
}

async function expectTidy(page: Page) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const inSidewaysRow = (e: HTMLElement | null): boolean => !!e && (getComputedStyle(e).overflowX === 'auto' && getComputedStyle(e).overflowY !== 'auto' ? true : inSidewaysRow(e.parentElement));
    const texts = [...document.querySelectorAll<HTMLElement>('[dir="auto"]')].filter((e) => e.textContent && !inSidewaysRow(e));
    /** The part of it that shows: a list can scroll underneath a fixed button bar. */
    const visible = (e: HTMLElement) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      let list = e.parentElement;
      while (list && getComputedStyle(list).overflowY !== 'auto') list = list.parentElement;
      const frame = list?.getBoundingClientRect() ?? { top: -Infinity, bottom: Infinity };
      return { left, right, top: Math.max(top, frame.top), bottom: Math.min(bottom, frame.bottom) };
    };
    const boxes = texts.map((e) => ({ text: e.textContent!, box: visible(e), el: e })).filter(({ box }) => box.top < box.bottom);
    for (const { text, box, el } of boxes) {
      if (box.left < 15.5 || box.right > innerWidth - 15.5) found.push(`too near the side: ${text}`);
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 6) found.push(`cut off: ${text}`);
    }
    for (const a of boxes)
      for (const b of boxes)
        if (a !== b && a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1)
          found.push(`overlap: ${a.text} / ${b.text}`);
    if (document.documentElement.scrollWidth > innerWidth) found.push('page scrolls sideways');
    return found;
  });
  expect(problems).toEqual([]);
  for (const button of [...(await page.getByRole('button').all()), ...(await page.getByRole('link').all()), ...(await page.getByRole('tab').all())]) {
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ ratio: 0.99 });
    const box = (await button.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.width).toBeGreaterThanOrEqual(48);
  }
}

for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
  for (const scale of [1, 1.2, 2]) {
    const large = scale > 1.2;
    test(`every screen fits ${viewport.width}x${viewport.height} with text at ${scale}x`, async ({ page, context, backend }) => {
      test.slow(); // it visits every screen
      await page.setViewportSize(viewport);
      const check = async (name: string) => {
        await page.evaluate(() => document.fonts.ready);
        if (scale > 1) await growText(page, scale);
        await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
        await expectTidy(page);
      };

      await page.addInitScript((on) => (window.testLargeText = on), large);
      await page.addInitScript((dark) => {
        window.testScan = () => new Promise((done) => (window.finishScan = () => done(dark)));
      }, { ...KURTI, problem: 'dark' } as Scan);
      await page.goto('/');
      await expect(googleButton(page)).toBeVisible();
      if (scale === 1) await expect(googleButton(page)).toBeInViewport({ ratio: 1 });
      await check('welcome');

      backend.displayName = 'Priyadarshini Venkataraman';
      await signIn(page, "Priyadarshini's closet");
      await check('home-empty');
      await tab(page, 'Outfits').click();
      await expect(title(page, 'No outfits yet')).toBeVisible();
      await check('outfits-empty');
      await button(page, 'Wishlist').click();
      await expect(title(page, 'Your wishlist is empty')).toBeVisible();
      await check('wishlist-empty');
      await button(page, 'Back').click();
      await tab(page, 'Closet').click();
      await scan(page);
      await expect(page.getByText('Looking at your photo…')).toBeVisible();
      await check('scanning');
      await page.evaluate(() => window.finishScan!());
      await expect(title(page, "It's too dark to see the colour")).toBeVisible();
      await check('photo-not-clear');
      await button(page, 'Fill in the details myself').click();
      await check('check-by-hand');
      const seesGhagra = () => page.evaluate((good) => (window.testScan = async () => good), { ...KURTI, kinds: ['ghagra', 'skirt', 'gown'] as Scan['kinds'] });
      await seesGhagra();
      await button(page, 'Scan again').click();
      await expect(title(page, 'Add clothes')).toBeVisible();
      await check('camera');
      await choosePhoto(page);
      await expect(title(page, 'Mustard ghagra or lehenga skirt')).toBeVisible();
      await check('check');
      await button(page, 'Save to my closet').click();
      await expect(title(page, '3 pieces that would go with it')).toBeVisible();
      await page.getByRole('button', { name: /on your wishlist$/ }).first().click();
      await expect(page.getByText(/saved to your wishlist/)).toBeVisible();
      await check('saved-no-match');
      await button(page, 'Done').click();
      await expect(title(page, 'No office outfit yet')).toBeVisible();
      await check('home-no-outfit');

      addPieces(
        backend, ['shirt', 'white', { occasions: ['office'] }], ['trousers', 'navy'], ['flats', 'black'], ['saree', 'red'], ['kurti', 'pink'],
        ['swimwear', 'black', { photo_path: null }], ['dupatta', 'red'], ['jacket', 'black'], ['tshirt', 'grey'], ['tank_top', 'pink'],
      );
      await page.reload();
      await expect(title(page, 'Ready for the office')).toBeVisible();
      await check('home');
      await button(page, 'White shirt').click();
      await expect(title(page, 'With your navy trousers')).toBeVisible();
      await check('goes-with');
      await button(page, 'Save').click();
      await expect(page.getByText('Saved in Outfits.')).toBeVisible();
      await button(page, 'Wear it today').click();
      await expect(page.getByText('Wearing it today')).toBeVisible();
      await check('goes-with-wearing');
      await button(page, 'Swap pieces').click();
      await expect(title(page, 'Swap pieces')).toBeVisible();
      await check('swap');
      await button(page, 'Back').click();
      backend.failSaves = ['dislike'];
      await button(page, 'Not for me').click();
      await expect(page.getByText("That isn't saved.").filter({ visible: true })).toBeVisible();
      await button(page, 'Casual').click();
      await check('goes-with-no-match');
      await button(page, 'Back').click();
      await seesGhagra();
      await scan(page);
      await button(page, 'Another kind').click();
      await button(page, 'Tops').click();
      await button(page, 'Shirt').click();
      await button(page, 'Patterned').click();
      await check('check-patterned');
      await button(page, 'Save to my closet').click();
      await expect(title(page, 'It goes with this')).toBeVisible();
      await check('saved');
      await button(page, 'Done').click();
      await seeAll(page);
      await check('my-clothes');
      await button(page, 'Mustard ghagra or lehenga skirt').click();
      await button(page, 'Details').click();
      await check('piece');
      await button(page, 'Take a new photo').click();
      await check('new-photo-camera');
      await choosePhoto(page);
      await expect(title(page, 'Use this photo?')).toBeVisible();
      await check('new-photo');
      await button(page, 'Keep the old photo').click();
      await button(page, "I don't have this anymore").click();
      await check('piece-remove');
      await button(page, 'Keep it').click();
      await button(page, 'Fix details').click();
      await check('piece-fix');
      await button(page, 'Cancel').click();
      await button(page, "I don't have this anymore").click();
      await button(page, 'Remove it').click();
      await expect(button(page, 'Undo')).toBeVisible();
      await check('my-clothes-removed');
      await button(page, 'Back').click();
      await check('home-removed');

      // Four photos at once: one ready, one unsure, one too dark, one still being looked at.
      await page.evaluate(([sure, unsure, dark]) => {
        let seen = 0;
        window.testScan = () => new Promise((done) => (++seen < 4 ? done([sure, unsure, dark][seen - 1]) : (window.finishScan = () => done(sure))));
      }, [{ ...KURTI, kinds: ['formal_shoes'] }, { ...KURTI, kinds: ['blouse_top'], colours: ['white'], sure: false }, { ...KURTI, problem: 'dark' }] as Scan[]);
      await button(page, 'Scan').filter({ visible: true }).click();
      await choosePhoto(page, 4);
      await expect(button(page, 'Photo 3, Too dark, retake')).toBeVisible();
      await expect(title(page, '4 photos added')).toBeVisible();
      await check('photos');
      await button(page, 'Back').click();
      await expect(page.getByText('Still adding 1 photo. 1 photo needs another look. 1 piece to check.')).toBeVisible();
      await check('home-photos');
      await button(page, 'See your photos').click();
      backend.failSaves = ['item'];
      await page.evaluate(() => window.finishScan!());
      await expect(button(page, 'Try again')).toBeVisible();
      await check('photos-not-saved');
      await page.evaluate((dark) => (window.testScan = async () => dark), { ...KURTI, problem: 'dark' } as Scan);
      await button(page, 'Photo 3, Too dark, retake').click();
      await expect(button(page, 'Leave this photo out')).toBeVisible();
      await check('photo-not-clear-from-list');
      await button(page, 'Back').click();
      await button(page, 'Close').click();
      await button(page, 'White blouse top, Please check').click();
      await check('photos-check');
      await button(page, 'Cancel').click();
      await button(page, 'See my clothes').click();
      await button(page, 'White blouse top').click();
      await expect(button(page, 'Check the details')).toBeVisible();
      await check('piece-to-check');
      await button(page, 'Back').click();
      await tab(page, 'You').click();
      await expect(page.getByText("2 photos aren't saved yet")).toBeVisible();
      await check('profile-waiting');
      await page.evaluate((key) => localStorage.removeItem(key), `photos-${USER_ID}`);

      // A long name with a day last year, an outfit with no name, and a saree.
      const [ghagra, shirt, trousers, flats, saree] = [...backend.items.keys()];
      addOutfit(backend, 'a', { upper: shirt, lower: trousers, footwear: flats }, { name: 'Monday meeting with the whole team', worn: ['2025-11-08'], is_favourite: true });
      addOutfit(backend, 'b', { upper: shirt, lower: ghagra, footwear: flats }, { occasion: 'fusion', made_by: 'her' });
      addOutfit(backend, 'c', { full: saree, footwear: flats }, { occasion: 'festive' });
      backend.items.get(ghagra).removed_at = null;
      await page.reload();
      await expect(title(page, 'Ready for the office')).toBeVisible();
      await tab(page, 'Outfits').click();
      await expect(page.getByText('Monday meeting with the whole team')).toBeVisible();
      await check('outfits');
      backend.wishes = [{ kind: 'draped_saree', colour: 'mustard', matched_item_id: ghagra }, { kind: 'jeans', colour: 'denim', matched_item_id: null }, { kind: 'palazzo', colour: 'beige', matched_item_id: shirt }];
      await button(page, 'Wishlist').click();
      await expect(title(page, 'Beige palazzo')).toBeVisible();
      await check('wishlist');
      await page.getByRole('button', { name: 'Keep denim jeans on your wishlist' }).click();
      await expect(button(page, 'Undo')).toBeVisible();
      await check('wishlist-removed');
      await button(page, 'Back').click();
      await page.getByRole('button', { name: /^Monday meeting.*Nov 2025$/ }).click();
      await check('outfit');
      await button(page, 'Delete this outfit').click();
      await page.getByLabel('Name').fill('Monday');
      backend.failSaves = ['outfit'];
      await button(page, 'Save changes').click();
      await expect(page.getByText("That isn't saved.")).toBeVisible();
      await page.getByLabel('Name').scrollIntoViewIfNeeded();
      await check('outfit-delete');
      await button(page, 'Back').click();
      // The trousers turn out to be a shirt, on another phone.
      backend.items.get(trousers).kind = 'shirt';
      await page.reload();
      await tab(page, 'Outfits').click();
      await page.getByRole('button', { name: /^Monday meeting.*Nov 2025$/ }).click();
      await expect(page.getByText('Choose a top and a bottom to save it.')).toBeVisible();
      await check('outfit-changed-piece');
      await button(page, 'Back').click();
      await tab(page, 'Closet').click();
      await button(page, 'Favourites').click();
      await expect(page.getByText(/^Your favourite outfit isn't ready/)).toBeVisible();
      await check('home-favourite-not-ready');
      await tab(page, 'You').click();
      await expect(title(page, 'Priyadarshini')).toBeVisible();
      await check('profile');
      await button(page, 'Save my photos to this phone').click();
      await expect(page.getByText(/in the Wardrobe AI album/)).toBeVisible();
      await check('profile-photos-saved');
      await button(page, 'Delete my account and closet').click();
      await expect(title(page, 'Delete everything?')).toBeVisible();
      await check('profile-delete');
      backend.failSaves = ['photo delete'];
      await button(page, 'Delete my account').click();
      await expect(page.getByText(/^Deleting didn't finish/)).toBeVisible();
      await check('profile-delete-failed');

      backend.refresh = 'rejected';
      await hoursLater(context, backend);
      await page.reload();
      await expect(title(page, 'Welcome back, Priyadarshini')).toBeVisible();
      backend.offline = true;
      await googleButton(page).click();
      await expect(page.getByText(/offline/)).toBeVisible();
      await check('welcome-back');
      await button(page, 'Not you? Clear this phone').click();
      await check('welcome-back-clear');

      if (scale > 1) return;
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await googleButton(page).click();
      await expect(page.getByText(/offline/)).toBeVisible();
      await expect(page.getByText(/^Only you/)).toBeInViewport({ ratio: 1 });
    });
  }
}
