import { test as base, expect, type BrowserContext, type Page, type Route } from '@playwright/test';

const SUPABASE = 'https://pnqnvjedqwvmzvxbgdkg.supabase.co';
export const USER_ID = '11111111-1111-4111-8111-111111111111';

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
  lastActive: 'ok' | 'server error' = 'ok';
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
      access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: USER_ID, exp: expires_at, tag })}.c2ln`,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at,
      refresh_token: `refresh-${tag}`,
      user: { id: USER_ID, aud: 'authenticated', email: 'rhea@example.com', app_metadata: {}, user_metadata: { full_name: this.googleName }, created_at: '2026-01-01T00:00:00Z' },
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
    const call = { method: request.method(), path: url.pathname, query: url.searchParams, body: request.postDataJSON() };
    this.calls.push(call);
    if (this.offline) return route.abort('internetdisconnected');

    switch (`${call.method} ${call.path}`) {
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
  await expect(title(page, heading)).toBeVisible();
}

/** Moves the phone's clock past the life of the access token (one hour). */
export async function hoursLater(context: BrowserContext, backend: Backend) {
  const jump = 2 * 60 * 60 * 1000;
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
