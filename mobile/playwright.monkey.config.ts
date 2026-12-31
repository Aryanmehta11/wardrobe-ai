// The slow random-tapping test (K2), kept out of the everyday suite. Run it with "npm run test:monkey".
import { defineConfig } from '@playwright/test';
import everyday from './playwright.config';

export default defineConfig({ ...everyday, testMatch: 'monkey.ts', timeout: 15 * 60_000 });
