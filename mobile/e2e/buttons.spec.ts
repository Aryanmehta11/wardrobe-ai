import type { Page } from '@playwright/test';
import { expect, signIn, test, title, type Backend } from './backend';
import { button, choosePhoto, scannerSeesEach, seeAll, tab } from './scanner';
import { expectNotStuck, fillCloset, SCANS, tap, tappable } from './taps';

/** The way to each screen, from Home with a full closet. */
const SCREENS: { [name: string]: (page: Page, backend: Backend) => Promise<unknown> } = {
  home: async () => {},
  'home, no outfit': (page) => button(page, 'Wedding').click(),
  'my clothes': (page) => seeAll(page),
  'my clothes, one removed': async (page) => {
    await remove(page);
    await button(page, 'Remove it').click();
    await expect(button(page, 'Undo')).toBeVisible();
  },
  'goes with': (page) => button(page, 'White shirt').click(),
  'goes with, only ideas': async (page) => {
    await button(page, 'White shirt').click();
    await button(page, 'Formal').click();
    await button(page, 'Not for me').click();
    await expect(title(page, 'Ideas to go with it')).toBeVisible();
  },
  'swap pieces': (page) => button(page, 'Try other pieces').click(),
  piece: (page) => details(page),
  'piece, removing': (page) => remove(page),
  'piece to check': async (page) => {
    await seeAll(page);
    await button(page, 'Pink kurti').click();
  },
  'fix details': async (page) => {
    await details(page);
    await button(page, 'Fix details').click();
  },
  'new photo': async (page) => {
    await details(page);
    await button(page, 'Take a new photo').click();
    await choosePhoto(page);
    await expect(title(page, 'Use this photo?')).toBeVisible();
  },
  'new photo, camera': async (page) => {
    await details(page);
    await button(page, 'Take a new photo').click();
    await expect(button(page, 'Take photo')).toBeVisible();
  },
  camera: async (page) => {
    await scan(page);
    await expect(button(page, 'Take photo')).toBeVisible();
  },
  scanning: async (page) => {
    await page.evaluate(() => (window.heldPhotos = [0]));
    await scanPhotos(page, 1);
    await expect(page.getByText('Looking at your photo…')).toBeVisible();
  },
  'photo not clear': async (page) => {
    await scanPhotos(page, 1, 3);
    await expect(title(page, "It's too dark to see the colour")).toBeVisible();
  },
  check: async (page) => {
    await scanPhotos(page, 1);
    await expect(title(page, 'Mustard kurti')).toBeVisible();
  },
  'check, all kinds and colours': async (page) => {
    await scanPhotos(page, 1);
    for (const more of ['Another kind', 'Another colour', 'Patterned']) await button(page, more).click();
  },
  saved: async (page) => {
    await scanPhotos(page, 1);
    await button(page, 'Save to my closet').click();
    await expect(page.getByText(/ is saved\./)).toBeVisible();
  },
  'photos added': async (page) => {
    await scanPhotos(page, 6);
    await expect(button(page, "Photo 6, Didn't work, try again")).toBeVisible();
    await expect(page.getByText(/^Ready ones are in your closet/)).toBeVisible();
  },
  'photos not saved': async (page, backend) => {
    backend.failSaves = ['item'];
    await scanPhotos(page, 2);
    await expect(button(page, 'Try again')).toBeVisible();
  },
  outfits: (page) => tab(page, 'Outfits').click(),
  outfit: (page) => openOutfit(page),
  'outfit, deleting': async (page) => {
    await openOutfit(page);
    await button(page, 'Delete this outfit').click();
  },
  wishlist: async (page) => {
    await tab(page, 'Outfits').click();
    await button(page, 'Wishlist').click();
    await expect(title(page, 'Beige palazzo')).toBeVisible();
  },
  profile: (page) => tab(page, 'Rhea').click(),
  'profile, deleting': async (page) => {
    await tab(page, 'Rhea').click();
    await button(page, 'Delete my account and closet').click();
  },
};

const scan = (page: Page) => button(page, 'Scan').click();
async function scanPhotos(page: Page, count: number, first = 0) {
  await scan(page);
  await choosePhoto(page, count, first);
}
async function details(page: Page) {
  await button(page, 'White shirt').click();
  await button(page, 'Details').click();
  await expect(button(page, 'Fix details')).toBeVisible();
}
async function remove(page: Page) {
  await details(page);
  await button(page, "I don't have this anymore").click();
}
async function openOutfit(page: Page) {
  await tab(page, 'Outfits').click();
  await page.getByRole('button', { name: /^Monday/ }).click();
  await expect(button(page, 'Delete this outfit')).toBeVisible();
}

test.use({ permissions: ['camera'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

for (const [name, open] of Object.entries(SCREENS)) {
  test(`K1: every button does something: ${name}`, async ({ page, context, backend }) => {
    test.slow();
    await scannerSeesEach(page, SCANS);
    await context.route('https://www.myntra.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Myntra' }));
    await signIn(page);
    // Leaving the page is something too: a shop tab, or the phone's gallery.
    let left = 0;
    context.on('page', (shop) => (left++, void shop.close()));
    page.on('filechooser', () => left++);

    const session = await page.evaluate(() => localStorage.getItem('session')!);
    const reset = async () => {
      for (const list of [backend.items, backend.photos, backend.outfits]) list.clear();
      Object.assign(backend, { disliked: [], corrections: [], failSaves: [], accountGone: false });
      fillCloset(backend);
      await page.evaluate((s) => (localStorage.clear(), localStorage.setItem('session', s)), session);
      await page.reload();
      await expect(title(page, 'Ready for the office')).toBeVisible();
      await open(page, backend);
      await expect.poll(async () => (await tappable(page)).length).toBeGreaterThan(0);
    };
    /** Everything a tap could change: what she sees, what is asked of the server, and leaving. */
    const seen = async () => JSON.stringify([await page.evaluate(() => document.getElementById('root')!.innerHTML.replace(/ data-tap="[^"]*"/g, '')), backend.calls.length, left]);

    await reset();
    const all = await tappable(page);
    let fresh = true;
    for (const [i, one] of all.entries()) {
      if (!fresh) await reset();
      await tappable(page);
      const before = await seen();
      const calls = backend.calls.length;
      await test.step(`tap "${one.name}"`, async () => {
        await tap(page, one);
        if (!one.on) await expect.poll(seen, { message: `"${one.name}" (${i + 1} of ${all.length}) does nothing` }).not.toBe(before);
        await expectNotStuck(page);
      });
      // A choice asks nothing of the server and leaves the same buttons, so the next one can be tapped right away.
      const now = await tappable(page);
      fresh = calls === backend.calls.length && now.length === all.length && now.every(({ name: n }, j) => n === all[j].name);
    }
  });
}
