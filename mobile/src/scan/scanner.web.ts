// The browser version exists only for tests, so its scanner gives the answers a test sets.
import type { Scan } from './result';

declare global {
  interface Window {
    testScan?: (uri: string) => Promise<Scan>;
  }
}

export const loadScanner = async () => {};

export async function scan(uri: string): Promise<Scan> {
  if (!window.testScan) throw new Error('Scanning works only on a phone');
  return window.testScan(uri);
}
