import { Image } from 'expo-image';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { onAppActive, onReturnLink, returnAddress } from './platform';
import { stopSavingPhotos } from './savePhotos';
import { forgetPhotos } from './scan/waiting';
import { phone, SESSION_KEY, supabase, SUPABASE_KEY, SUPABASE_URL, timedFetch } from './supabase';

/** Who used this phone last. Kept when a session ends, erased when she signs out. */
type Person = { id: string; name: string };
const PERSON_KEY = 'person';

export type View =
  | { at: 'loading' }
  | { at: 'welcome' }
  | { at: 'welcome back'; name: string }
  | { at: 'home'; userId: string; name: string };

const firstName = (fullName: unknown) => (typeof fullName === 'string' ? fullName.trim().split(/\s+/)[0] : '');

async function read<T>(key: string): Promise<T | null> {
  try {
    return JSON.parse((await phone.getItem(key)) ?? 'null');
  } catch {
    return null;
  }
}

const remember = (person: Person) => phone.setItem(PERSON_KEY, JSON.stringify(person)).catch(() => {});

/**
 * Which screen to show, decided only by what is saved on the phone. The Supabase library keeps
 * the session there until the server really rejects it, so being offline never signs her out.
 */
async function currentView(): Promise<View> {
  const [session, person] = await Promise.all([read<Session>(SESSION_KEY), read<Person>(PERSON_KEY)]);
  if (session?.user) {
    const { id, user_metadata } = session.user;
    if (person?.id === id) return { at: 'home', userId: id, name: person.name };
    // Until her profile loads, use the name Google gave.
    const name = firstName(user_metadata?.full_name);
    void remember({ id, name });
    return { at: 'home', userId: id, name };
  }
  return person ? { at: 'welcome back', name: person.name } : { at: 'welcome' };
}

/** Notes that she opened the app and picks up her name. Either may fail without her noticing. */
async function openCloset(id: string) {
  const [{ data }] = await Promise.all([
    supabase.from('profiles').select('display_name').eq('id', id).maybeSingle(),
    supabase.from('profiles').update({ last_active_at: new Date().toISOString() }).eq('id', id),
  ]);
  // A slow answer may arrive after she signed out, or after someone else signed in.
  const session = await read<Session>(SESSION_KEY);
  if (data && session?.user.id === id) await remember({ id, name: firstName(data.display_name) });
}

/** How the latest sign-in is going; 'idle' also after success or cancelling. */
export type SignInState = 'idle' | 'busy' | 'offline' | 'failed';

export function useSession() {
  const [view, setView] = useState<View>({ at: 'loading' });
  const [signInState, setSignInState] = useState<SignInState>('idle');
  const running = useRef<Promise<SignInResult> | null>(null); // state only blocks taps after the next draw
  const sync = useCallback(async () => setView(await currentView()), []);
  const userId = view.at === 'home' ? view.userId : null;

  /** Shows the progress and outcome of a sign-in. If a return link takes over from the button, the link counts. */
  const follow = useCallback(async (attempt: Promise<SignInResult>) => {
    running.current = attempt;
    setSignInState('busy');
    const result = await attempt;
    if (running.current !== attempt) return;
    running.current = null;
    setSignInState(result === 'offline' || result === 'failed' ? result : 'idle');
  }, []);

  const startSignIn = useCallback(() => {
    if (!running.current) void follow(signIn());
  }, [follow]);

  useEffect(() => {
    void sync();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Not awaited: the library waits for this callback, and openCloset waits for the library.
      if (event === 'TOKEN_REFRESHED' && session) void openCloset(session.user.id).then(sync, () => {});
      else void sync();
    });
    const stopLinks = onReturnLink((url) => void follow(finishSignIn(url)));
    const stopActive = onAppActive((active) => {
      void (active ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh());
    });
    return () => {
      data.subscription.unsubscribe();
      stopLinks();
      stopActive();
    };
  }, [sync, follow]);

  useEffect(() => {
    if (userId) void openCloset(userId).then(sync, () => {});
  }, [userId, sync]);

  const signOut = useCallback(async () => {
    const session = await read<Session>(SESSION_KEY);
    phone.locked = true;
    stopSavingPhotos();
    try {
      await phone.clear();
      forgetPhotos();
      await Image.clearDiskCache(); // her clothes photos
    } catch (error) {
      phone.locked = false;
      throw error;
    }
    running.current = null;
    setSignInState('idle');
    await sync();
    // The phone is already clean. Also end the session on the server, if it can be reached.
    if (session) void supabase.auth.admin.signOut(session.access_token, 'local').catch(() => {});
  }, [sync]);

  return { view, signInState, signIn: startSignIn, signOut };
}

type SignInResult = 'signed in' | 'cancelled' | 'offline' | 'failed';

async function signIn(): Promise<SignInResult> {
  try {
    phone.locked = false;
    // Check first, or with no internet she would meet the browser's own error page.
    const health = await timedFetch(`${SUPABASE_URL}/auth/v1/health`, { headers: { apikey: SUPABASE_KEY } }).catch(() => null);
    if (!health) return 'offline';
    if (health.status >= 500) return 'failed';

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: returnAddress, skipBrowserRedirect: true },
    });
    if (error) return 'failed';
    const result = await WebBrowser.openAuthSessionAsync(data.url, returnAddress);
    return result.type === 'success' ? await finishSignIn(result.url) : 'cancelled';
  } catch {
    return 'failed';
  }
}

let lastReturn: { url: string; result: Promise<SignInResult> } | null = null;

/** The same return link can arrive twice on Android, but its code works only once. */
function finishSignIn(url: string) {
  if (lastReturn?.url !== url) lastReturn = { url, result: exchange(url).catch(() => 'failed' as const) };
  return lastReturn.result;
}

async function exchange(url: string): Promise<SignInResult> {
  const params = new URLSearchParams(url.split(/[?#]/).slice(1).join('&'));
  const code = params.get('code');
  if (!code) {
    // Supabase also says access_denied for its own refusals, but then adds an error_code.
    const cancelled = params.get('error') === 'access_denied' && !params.get('error_code');
    return cancelled ? 'cancelled' : 'failed';
  }
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) return 'signed in';
  // Android can hand over an old link again when the app is reopened: nothing is waiting for it.
  if (error.code === 'pkce_code_verifier_not_found') return 'cancelled';
  return isAuthRetryableFetchError(error) && !error.status ? 'offline' : 'failed';
}
