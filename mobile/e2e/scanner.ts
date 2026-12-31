import type { Page } from '@playwright/test';
import type { Scan } from '../src/scan/result';
import { PICTURE } from './backend';

const cutout = `data:image/webp;base64,${PICTURE.toString('base64')}`;
export const KURTI: Scan = { problem: null, kinds: ['kurti', 'tunic', 'long_kurta'], colours: ['mustard', 'gold', 'yellow'], cutout };

/** Decides what the stand-in scanner sees, or makes it break. */
export const scannerSees = (page: Page, scan: Scan | 'breaks') =>
  page.addInitScript((answer) => {
    window.testScan = async () => {
      if (answer === 'breaks') throw new Error('out of memory');
      return answer;
    };
  }, scan);

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

export async function choosePhoto(page: Page) {
  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Gallery').click();
  await (await chooser).setFiles({ name: 'photo.webp', mimeType: 'image/webp', buffer: PICTURE });
}

export async function scan(page: Page) {
  await button(page, 'Scan').click();
  await choosePhoto(page);
}
