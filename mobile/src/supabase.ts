import './webCrypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Both values are public by design; the database's privacy rules protect the data.
export const SUPABASE_URL = 'https://pnqnvjedqwvmzvxbgdkg.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_IFLb9JIN5Vb4-bDqbC6afg_PMrp1VuX';
export const SESSION_KEY = 'session';

const TIMEOUT_MS = 20_000;

/** fetch on Android can wait forever on a bad connection; this one gives up. */
export function timedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  let timer: ReturnType<typeof setTimeout>;
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TypeError('Request timed out')), TIMEOUT_MS);
  });
  return Promise.race([fetch(input, init), tooLong]).finally(() => clearTimeout(timer));
}

/**
 * The phone's storage. While `locked` (from signing out until the next sign-in) nothing is
 * written, so work still running in the background cannot bring the old session back.
 */
export const phone = {
  locked: false,
  getItem: (key: string) => AsyncStorage.getItem(key),
  setItem: async (key: string, value: string) => {
    if (!phone.locked) await AsyncStorage.setItem(key, value);
  },
  removeItem: (key: string) => AsyncStorage.removeItem(key),
  clear: () => AsyncStorage.clear(),
};

/**
 * The library ends her session on any 4xx answer to a refresh. Only a real refusal from Supabase
 * should: "too busy", or a page from something in between, counts as no connection and is retried.
 */
async function supabaseFetch(input: RequestInfo | URL, init?: RequestInit) {
  const response = await timedFetch(input, init);
  if (!response.ok && String(input).includes('grant_type=refresh_token')) {
    const fromSupabase = response.headers.get('content-type')?.includes('json');
    if (!fromSupabase || response.status === 429 || response.status === 408) throw new TypeError('Refresh not answered');
  }
  return response;
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: phone, storageKey: SESSION_KEY, flowType: 'pkce', detectSessionInUrl: false },
  global: { fetch: supabaseFetch },
});
