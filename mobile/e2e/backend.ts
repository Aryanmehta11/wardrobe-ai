import { Buffer } from 'node:buffer';
import { test as base, expect, type BrowserContext, type Page, type Route } from '@playwright/test';

const SUPABASE = 'https://pnqnvjedqwvmzvxbgdkg.supabase.co';
export const USER_ID = '11111111-1111-4111-8111-111111111111';

/** A small mustard square, as WebP. */
export const PICTURE = Buffer.from('UklGRlgAAABXRUJQVlA4IEwAAABQBACdASo8AFoAPpFIoEylpCMiIWgAsBIJaQDU9oAACzIkSJEiRIkSJEfQAP7iRr//ME/X758+Qv/o+uEWVTvgY2T/1hGcsqQAAAAA', 'base64');

type Call = { method: string; path: string; query: URLSearchParams; body: any };

/**
 * Stands in for Supabase and Google. Every request the app makes ends here:
 * anything without an answer below is blocked, and fails the test.
 */
export class Backend {
  displayName = 'Rhea Kapoor';
  googleName = 'Rhea Kapoor';
  offline = false;
  /** What Google's page does: return signed in, stay open, or come back with an error. */
  google: 'approve' | 'wait' | { [param: string]: string } = 'approve';
  exchange: 'ok' | 'offline' | 'server error' | 'refused' = 'ok';
  refresh: 'ok' | 'rejected' | 'server error' | 'too many requests' | 'blocked page' = 'ok';
  health = 200;
  profile: 'ok' | 'server error' = 'ok';
  /** The profile answer arrives only after this. */
  profileDelay: Promise<void> = Promise.resolve();
  userId = USER_ID;
  lastActive: 'ok' | 'server error' = 'ok';
  /** Her saved clothes and photos, kept like the real database: one row per id. */
  items = new Map<string, any>();
  photos = new Map<string, number>();
  corrections: any[] = [];
  /** How her scans went, for the owner's report. */
  scans: any[] = [];
  disliked: { item_a: string; item_b: string; occasion: string }[] = [];
  /** Saved outfits, oldest first, with their pieces and the days worn. */
  outfits = new Map<string, { id: string; name: string | null; occasion: string; made_by: string; is_favourite: boolean; items: { item_id: string; slot: string }[]; worn: string[] }>();
  /** Ideas to buy she bookmarked, oldest first. */
  wishes: { kind: string; colour: string; matched_item_id: string | null }[] = [];
  /** Set once her account is deleted, like her row in the sign-in table. */
  accountGone = false;
  /** The first saves that fail, and where. */
  failSaves: ('wish' | 'photo list' | 'photo delete' | 'account' | 'account answer lost' | 'photo' | 'item' | 'answer lost' | 'dislike' | 'outfit' | 'outfit answer lost' | 'worn' | 'outfit change')[] = [];
  calls: Call[] = [];
  unexpected: string[] = [];
  /** The clock the fake tokens are issued against, in ms. */
  now = () => Date.now();

  count(method: string, path: string, grant?: string) {
    return this.calls.filter(
      (c) => c.method === method && c.path === path && (!grant || c.query.get('grant_type') === grant),
    ).length;
  }

  private session(tag: string) {
    const expires_at = Math.floor(this.now() / 1000) + 3600;
    const part = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
    return {
      access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: this.userId, exp: expires_at, tag })}.c2ln`,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at,
      refresh_token: `refresh-${tag}`,
      user: { id: this.userId, aud: 'authenticated', email: 'rhea@example.com', app_metadata: {}, user_metadata: { full_name: this.googleName }, created_at: '2026-01-01T00:00:00Z' },
    };
  }

  async answer(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === 'localhost') return route.continue();
    if (url.origin !== SUPABASE) {
      this.unexpected.push(`${request.method()} ${url}`);
      return route.abort();
    }
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const json = (status: number, body: unknown) => route.fulfill({ status, headers, json: body });
    const isPhoto = url.pathname.startsWith('/storage/v1/object/clothes/');
    const call = { method: request.method(), path: url.pathname, query: url.searchParams, body: isPhoto ? null : request.postDataJSON() };
    this.calls.push(call);
    if (this.offline) return route.abort('internetdisconnected');

    if (isPhoto && call.method === 'POST') {
      if (this.failSaves[0] === 'photo') return this.failSaves.shift(), route.abort('internetdisconnected');
      this.photos.set(call.path.split('/clothes/')[1], request.postDataBuffer()?.length ?? 0);
      return json(200, { Id: 'x', Key: call.path });
    }
    if (call.path.startsWith('/storage/v1/object/sign/clothes/')) {
      if (this.failSaves[0] === 'photo') return this.failSaves.shift(), route.abort('internetdisconnected');
      return route.fulfill({ headers, contentType: 'image/webp', body: PICTURE });
    }

    switch (`${call.method} ${call.path}`) {
      case 'GET /rest/v1/items': {
        const before = call.query.get('removed_at')!.match(/^lt\.(.+)/)?.[1];
        return json(200, [...this.items.values()].reverse().filter(({ removed_at }) => (before ? removed_at && removed_at < before : !removed_at)));
      }
      case 'PATCH /rest/v1/items': {
        if (this.failSaves[0] === 'item') return this.failSaves.shift(), route.abort('internetdisconnected');
        const id = call.query.get('id')!.replace('eq.', '');
        this.items.set(id, { ...this.items.get(id), ...call.body });
        return route.fulfill({ status: 204, headers });
      }
      case 'DELETE /rest/v1/items':
        for (const id of call.query.get('id')!.replace(/^in\.\(|\)$/g, '').split(',')) {
          this.items.delete(id);
          for (const o of this.outfits.values()) if (o.items.some(({ item_id }) => item_id === id)) this.outfits.delete(o.id);
        }
        return route.fulfill({ status: 204, headers });
      case 'DELETE /storage/v1/object/clothes':
        if (this.failSaves[0] === 'photo delete') return this.failSaves.shift(), route.abort('internetdisconnected');
        return json(200, call.body.prefixes.filter((path: string) => this.photos.delete(path)).map((name: string) => ({ name })));
      case 'POST /storage/v1/object/list/clothes': {
        if (this.failSaves[0] === 'photo list') return this.failSaves.shift(), route.abort('internetdisconnected');
        const folder = `${call.body.prefix}/`;
        const names = [...this.photos.keys()].filter((path) => path.startsWith(folder)).map((path) => ({ id: path, name: path.slice(folder.length) }));
        return json(200, names.slice(0, call.body.limit));
      }
      case 'POST /rest/v1/rpc/delete_my_account': {
        const failure = ['account', 'account answer lost'].includes(this.failSaves[0]) && this.failSaves.shift();
        if (failure === 'account') return route.abort('internetdisconnected');
        if (this.accountGone) return json(400, { code: 'P0001', message: 'Nobody is signed in' });
        this.accountGone = true;
        this.items.clear();
        this.outfits.clear();
        this.disliked = [];
        this.wishes = [];
        return failure ? route.abort('internetdisconnected') : route.fulfill({ status: 204, headers });
      }
      case 'GET /rest/v1/wishlist':
        return json(200, [...this.wishes].reverse());
      case 'POST /rest/v1/wishlist': {
        if (this.failSaves[0] === 'wish') return this.failSaves.shift(), route.abort('internetdisconnected');
        const known = this.wishes.some(({ kind, colour }) => kind === call.body.kind && colour === call.body.colour);
        if (known && !request.headers().prefer?.includes('ignore-duplicates')) return json(409, { message: 'already there' });
        if (!known) this.wishes.push(call.body);
        return route.fulfill({ status: 201, headers });
      }
      case 'DELETE /rest/v1/wishlist': {
        if (this.failSaves[0] === 'wish') return this.failSaves.shift(), route.abort('internetdisconnected');
        const [kind, colour] = ['kind', 'colour'].map((column) => call.query.get(column)!.replace('eq.', ''));
        this.wishes = this.wishes.filter((w) => w.kind !== kind || w.colour !== colour);
        return route.fulfill({ status: 204, headers });
      }
      case 'POST /rest/v1/items': {
        const failure = ['item', 'answer lost'].includes(this.failSaves[0]) && this.failSaves.shift();
        if (failure !== 'item') this.items.set(call.body.id, { needs_check: false, is_favourite: false, fits_now: true, removed_at: null, ...call.body });
        return failure ? route.abort('internetdisconnected') : route.fulfill({ status: 201, headers });
      }
      case 'GET /rest/v1/disliked_pairs':
        return json(200, this.disliked);
      case 'POST /rest/v1/disliked_pairs': {
        if (this.failSaves[0] === 'dislike') return this.failSaves.shift(), route.abort('internetdisconnected');
        if (call.body.item_a >= call.body.item_b) return json(400, { message: 'item_a must come before item_b' });
        if (!this.disliked.some((d) => JSON.stringify(d) === JSON.stringify(call.body))) this.disliked.push(call.body);
        return route.fulfill({ status: 201, headers });
      }
      case 'GET /rest/v1/outfits':
        // The database gives an outfit's pieces and days in no fixed order.
        return json(200, [...this.outfits.values()].reverse().map(({ items, worn, ...o }) => ({ ...o, outfit_items: [...items].reverse(), worn_log: worn.map((worn_on) => ({ worn_on })) })));
      case 'POST /rest/v1/rpc/save_outfit': {
        const failure = ['outfit', 'outfit answer lost'].includes(this.failSaves[0]) && this.failSaves.shift();
        if (failure === 'outfit') return route.abort('internetdisconnected');
        const { p_id: id, p_name: name, p_occasion: occasion, p_made_by: made_by, p_items: items } = call.body;
        const slots = items.map(({ slot }: { slot: string }) => slot);
        const known = ['full', 'upper', 'lower', 'dupatta', 'footwear'];
        if (!slots.length || new Set(slots).size < slots.length || slots.some((s: string) => !known.includes(s)) || items.some((i: any) => !this.items.has(i.item_id)))
          return json(400, { message: 'refused' });
        this.outfits.set(id, { is_favourite: false, worn: [], ...this.outfits.get(id), id, name, occasion, made_by, items });
        return failure ? route.abort('internetdisconnected') : route.fulfill({ status: 204, headers });
      }
      case 'PATCH /rest/v1/outfits': {
        if (this.failSaves[0] === 'outfit change') return this.failSaves.shift(), route.abort('internetdisconnected');
        for (const id of call.query.get('id')!.replace(/^in\.\(|\)$/g, '').split(',')) Object.assign(this.outfits.get(id.replaceAll('"', ''))!, call.body);
        return route.fulfill({ status: 204, headers });
      }
      case 'DELETE /rest/v1/outfits':
        if (this.failSaves[0] === 'outfit change') return this.failSaves.shift(), route.abort('internetdisconnected');
        this.outfits.delete(call.query.get('id')!.replace('eq.', ''));
        return route.fulfill({ status: 204, headers });
      case 'POST /rest/v1/worn_log': {
        if (this.failSaves[0] === 'worn') return this.failSaves.shift(), route.abort('internetdisconnected');
        const outfit = this.outfits.get(call.body.outfit_id);
        if (!outfit) return json(409, { message: 'no such outfit' });
        if (outfit.worn.includes(call.body.worn_on) && !request.headers().prefer?.includes('ignore-duplicates')) return json(409, { message: 'already there' });
        outfit.worn = [...new Set([...outfit.worn, call.body.worn_on])];
        return route.fulfill({ status: 201, headers });
      }
      case 'POST /rest/v1/scan_corrections':
        this.corrections.push(...call.body);
        return route.fulfill({ status: 201, headers });
      case 'POST /rest/v1/scan_log':
        this.scans.push(call.body);
        return route.fulfill({ status: 201, headers });
      case 'POST /storage/v1/object/sign/clothes':
        return json(200, call.body.paths.map((path: string) => ({ path, error: null, signedURL: `/object/sign/clothes/${path}?token=t` })));
      case 'GET /auth/v1/health':
        return json(this.health, {});
      case 'GET /auth/v1/authorize': {
        if (this.google === 'wait') return route.fulfill({ contentType: 'text/html', body: 'Google' });
        const back = new URL(call.query.get('redirect_to')!);
        const params = this.google === 'approve' ? { code: `google-code-${this.count('GET', '/auth/v1/authorize')}` } : this.google;
        for (const [k, v] of Object.entries(params)) back.searchParams.set(k, v);
        return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(String(back))})</script>` });
      }
      case 'POST /auth/v1/token':
        if (call.query.get('grant_type') === 'pkce') {
          if (this.exchange === 'offline') return route.abort('internetdisconnected');
          if (this.exchange === 'server error') return json(500, { message: 'boom' });
          if (this.exchange === 'refused') return json(400, { error_code: 'bad_code_verifier', msg: 'code challenge does not match' });
          return json(200, this.session('first'));
        }
        if (this.refresh === 'server error') return json(503, { message: 'busy' });
        if (this.refresh === 'too many requests') return json(429, { error_code: 'over_request_rate_limit', msg: 'Slow down' });
        if (this.refresh === 'blocked page') return route.fulfill({ status: 403, headers, contentType: 'text/html', body: 'Blocked' });
        if (this.refresh === 'rejected') return json(400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
        return json(200, this.session('refreshed'));
      case 'POST /auth/v1/logout':
        return route.fulfill({ status: 204, headers });
      case 'GET /rest/v1/profiles':
        await this.profileDelay;
        if (this.profile !== 'ok') return json(500, { message: 'boom' });
        return json(200, [{ display_name: this.displayName }]);
      case 'PATCH /rest/v1/profiles':
        if (this.lastActive !== 'ok') return json(500, { message: 'boom' });
        return route.fulfill({ status: 204, headers });
    }
    this.unexpected.push(`${call.method} ${url}`);
    return route.abort();
  }
}

export const test = base.extend<{ backend: Backend }>({
  backend: [
    async ({ context }, use) => {
      const backend = new Backend();
      const crashes: string[] = [];
      context.on('weberror', (e) => crashes.push(String(e.error())));
      await context.route('**/*', (route) => backend.answer(route));
      await use(backend);
      expect(backend.unexpected, 'requests nobody expected').toEqual([]);
      expect(crashes, 'uncaught errors').toEqual([]);
    },
    { auto: true },
  ],
});

export const googleButton = (page: Page) => page.getByRole('button', { name: 'Continue with Google' });
export const title = (page: Page, text: string) => page.getByRole('heading', { name: text, exact: true });
export const savedOnPhone = (page: Page) => page.evaluate(() => Object.entries(localStorage));

export async function signIn(page: Page, heading = "Rhea's closet") {
  await page.goto('/');
  await googleButton(page).click();
  // The stand-in for Google opens a second copy of the app, which can be slow on a busy computer.
  await expect(title(page, heading)).toBeVisible({ timeout: 20_000 });
}

/** Moves the phone's clock forward, past the life of the access token (one hour). */
export async function hoursLater(context: BrowserContext, backend: Backend, hours = 2) {
  const jump = hours * 60 * 60 * 1000;
  backend.now = () => Date.now() + jump;
  await context.clock.install({ time: backend.now() });
}

/** Lets fake time pass in small steps, with room for the network and storage work in between. */
export async function pass(page: Page, seconds: number) {
  for (let t = 0; t < seconds; t += 5) {
    await page.clock.runFor(5_000);
    await page.waitForTimeout(30);
  }
}

export { expect };
