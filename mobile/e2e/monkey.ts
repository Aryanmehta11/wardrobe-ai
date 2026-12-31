// K2: 1,000 random actions in each of three fixed runs. "npm run test:monkey" starts all three.
// A failure names a file with everything it did. To do exactly that again, in PowerShell:
//   $env:MONKEY_REPLAY = 'path/to/actions.json'; npx playwright test -c playwright.monkey.config.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, signIn, test, USER_ID, type Backend } from './backend';
import { photo, scannerSeesEach, tab } from './scanner';
import { expectNotStuck, fillCloset, SCANS, tap, tappable, type Tap } from './taps';

const ACTIONS = 1_000;
const SEEDS = [1, 2, 3];
/** These would end the run in seconds. The other buttons that remove things stay in. */
const LEFT_OUT = ['Sign out', 'Delete my account and closet'];
/** Ways back, the gentlest first. */
const WAYS_OUT = ['Back', 'Close', 'Cancel', 'Done', 'Keep it', 'Keep the old photo', 'Scan again', 'Take it again'];
const FAILURES: Backend['failSaves'] = ['photo', 'item', 'answer lost', 'dislike', 'outfit', 'outfit answer lost', 'worn', 'outfit change', 'wish'];

type Action =
  | { do: 'tap'; what: Pick<Tap, 'name' | 'nth'>; /** Which photos to pick, if the gallery opens. */ photos: number[] }
  | { do: 'type'; words: string }
  | { do: 'connection'; offline: boolean }
  | { do: 'fail next'; save: Backend['failSaves'][number] }
  | { do: 'reopen' }
  | { do: 'leave' };

/** Random numbers that are the same every time for the same seed. */
function randomFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const replay: Action[] | null = process.env.MONKEY_REPLAY ? JSON.parse(readFileSync(process.env.MONKEY_REPLAY, 'utf8')) : null;

for (const seed of replay ? [0] : SEEDS) {
  test(`K2: ${replay ? 'the same actions again' : `${ACTIONS} random actions, seed ${seed}`}`, async ({ page, context, backend }, info) => {
    const random = randomFrom(seed);
    const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)];
    const crashes: string[] = [];
    page.on('pageerror', (error) => crashes.push(String(error)));
    await scannerSeesEach(page, SCANS);
    await context.route('https://www.myntra.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Myntra' }));
    fillCloset(backend);
    await signIn(page);
    context.on('page', (shop) => void shop.close());
    let photos = [0];
    page.on('filechooser', (gallery) => void gallery.setFiles((gallery.isMultiple() ? photos : photos.slice(0, 1)).map(photo)).catch(() => {}));

    const choose = async (n: number): Promise<Action> => {
      if (n % 50 === 49) return { do: 'leave' };
      const roll = random();
      if (roll < 0.02) return { do: 'connection', offline: !backend.offline };
      if (backend.offline && roll < 0.1) return { do: 'connection', offline: false }; // mostly online, or nothing would ever change
      if (roll < 0.12) return { do: 'fail next', save: pick(FAILURES) };
      if (roll < 0.13) return { do: 'reopen' };
      if (roll < 0.2 && (await page.getByLabel('Name').count())) return { do: 'type', words: pick(['Diwali', 'दिवाली', '   ', "Rhea's <b>best</b> 100%", 'x'.repeat(60)]) };
      const options = (await tappable(page)).filter(({ name }) => !LEFT_OUT.includes(name));
      const { name, nth } = pick(options);
      return { do: 'tap', what: { name, nth }, photos: Array.from({ length: 1 + Math.floor(random() * 4) }, () => Math.floor(random() * SCANS.length)) };
    };
    /** From anywhere, ways back must lead to a screen with the three tabs. */
    const leave = async () => {
      for (let i = 0; i < 12; i++) {
        const names = (await tappable(page)).map(({ name }) => name);
        if (await tab(page, 'Closet').count()) return tap(page, { name: 'Closet', nth: 0 });
        const way = WAYS_OUT.find((name) => names.includes(name));
        if (way) await tap(page, { name: way, nth: 0 }).catch(() => {}); // the screen may just have moved on by itself
        await page.waitForTimeout(100); // a save has no way out until it ends
      }
      throw new Error('There is no way back to the closet');
    };
    const act = async (action: Action) => {
      switch (action.do) {
        case 'tap': {
          photos = action.photos;
          const now = await tappable(page);
          // Something that finished in the meantime may have taken the button away. That is not a fault.
          if (!now.some(({ name, nth }) => name === action.what.name && nth === action.what.nth)) return;
          return tap(page, action.what).catch(async (error) => {
            const still = (await tappable(page)).some(({ name, nth }) => name === action.what.name && nth === action.what.nth);
            if (still) await tap(page, action.what).catch(() => { throw error; });
          });
        }
        case 'type': return page.getByLabel('Name').fill(action.words, { timeout: 1_000 }).catch(() => {});
        case 'connection': return void (backend.offline = action.offline);
        case 'fail next': return void (backend.failSaves = [action.save]);
        case 'reopen': return void (await page.reload());
        case 'leave': return leave();
      }
    };
    /** Waits until the screen stops changing, so the same seed sees the same buttons. */
    const settle = async () => {
      let before = '';
      for (let i = 0; i < 12; i++) {
        const now = await page.evaluate(() => document.getElementById('root')!.innerText);
        if (now === before) return;
        before = now;
        await page.waitForTimeout(25);
      }
    };

    const done: Action[] = [];
    try {
      for (let n = 0; n < (replay?.length ?? ACTIONS); n++) {
        await settle();
        const action = replay?.[n] ?? (await choose(n));
        done.push(action);
        await act(action);
        await expectNotStuck(page);
        expect(crashes).toEqual([]);
      }

      // K5: her closet is still whole, on the server and on the screen.
      backend.offline = false;
      backend.failSaves = [];
      await page.reload();
      await expectNotStuck(page);
      await leave();
      await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]').filter((p: { state: string }) => p.state === 'waiting').length, `photos-${USER_ID}`), { timeout: 60_000 }).toBe(0);
      expectWhole(backend);
    } catch (error) {
      const file = info.outputPath('actions.json');
      writeFileSync(file, JSON.stringify(done));
      console.log(`Failed after ${done.length} actions, the last being ${JSON.stringify(done.at(-1))}.\nTo do the same again, set MONKEY_REPLAY to ${file}`);
      throw error;
    }
    console.log(`Seed ${seed}: ${done.length} actions, ${backend.items.size} pieces, ${backend.outfits.size} outfits`);
  });
}

/** Every photo and every piece of an outfit is still there. */
function expectWhole({ items, photos, outfits }: Backend) {
  for (const { id, photo_path, kind, main_colour } of items.values()) {
    expect(kind && main_colour, `piece ${id} has a kind and a colour`).toBeTruthy();
    if (photo_path) expect([...photos.keys()], `the photo of ${main_colour} ${kind}`).toContain(photo_path);
  }
  for (const outfit of outfits.values())
    for (const { item_id } of outfit.items) expect([...items.keys()], `the pieces of outfit ${outfit.id}`).toContain(item_id);
}
