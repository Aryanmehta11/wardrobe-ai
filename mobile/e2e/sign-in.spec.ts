import { expect, googleButton, hoursLater, pass, savedOnPhone, signIn, test, title, USER_ID } from './backend';

const OFFLINE = 'You seem to be offline, so check your internet and try again.';
const FAILED = "Google sign-in didn't work, so please try again.";

test.describe('Welcome', () => {
  test('A11: says what the app does and who can see her closet', async ({ page }) => {
    await page.goto('/');
    await expect(title(page, 'Find what goes with what you own')).toBeVisible();
    await expect(page.getByText('Add a few clothes and Wardrobe AI starts pairing them up.')).toBeVisible();
    await expect(page.getByText("Only you and the app's owner can see your closet.")).toBeVisible();
    await expect(page.getByRole('img', { name: /Three kurtis/ })).toBeVisible();
    await expect(googleButton(page)).toBeInViewport({ ratio: 1 });
  });

  test('signing in with Google opens her empty closet', async ({ page, backend }) => {
    await signIn(page);
    const authorize = backend.calls.find((c) => c.path === '/auth/v1/authorize')!;
    expect(authorize.query.get('provider')).toBe('google');
    expect(authorize.query.get('code_challenge_method')).toBe('s256');
    const exchange = backend.calls.find((c) => c.query.get('grant_type') === 'pkce')!;
    expect(exchange.body.auth_code).toBe('google-code-1');
    expect(exchange.body.code_verifier).toBeTruthy();
    await expect(googleButton(page)).toHaveCount(0);
  });

  for (const [how, google] of [
    ['closing the page', 'wait'],
    ['pressing Cancel', { error: 'access_denied', error_description: 'The user denied access' }],
  ] as const) {
    test(`A2: ${how} on Google returns quietly, and she can try again`, async ({ page, backend }) => {
      backend.google = google;
      await page.goto('/');
      const popup = page.waitForEvent('popup');
      await googleButton(page).click();
      if (google === 'wait') await (await popup).close();
      else await popup;
      await expect(googleButton(page)).toBeEnabled();
      await expect(title(page, 'Find what goes with what you own')).toBeVisible();
      await expect(page.getByText(/offline|didn't work/)).toHaveCount(0);

      backend.google = 'approve';
      await googleButton(page).click();
      await expect(title(page, "Rhea's closet")).toBeVisible();
    });
  }

  for (const [what, message, breakIt] of [
    ['no internet before Google opens', OFFLINE, (b) => (b.offline = true)],
    ['Supabase is down', FAILED, (b) => (b.health = 503)],
    ['no internet after Google', OFFLINE, (b) => (b.exchange = 'offline')],
    ['a server error after Google', FAILED, (b) => (b.exchange = 'server error')],
    ['a refused sign-in', FAILED, (b) => (b.exchange = 'refused')],
    ['sign-ups turned off', FAILED, (b) => (b.google = { error: 'access_denied', error_code: 'signup_disabled' })],
    ['a server error on Google’s side', FAILED, (b) => (b.google = { error: 'server_error', error_description: 'x' })],
  ] as [string, string, (b: import('./backend').Backend) => void][]) {
    test(`failure: ${what} shows one sentence, and the button works again`, async ({ page, backend }) => {
      const working = { offline: false, health: 200, exchange: 'ok', google: 'approve' } as const;
      breakIt(backend);
      await page.goto('/');
      await googleButton(page).click();
      const notice = page.locator('[aria-live="assertive"]');
      await expect(notice).toHaveText(message);

      Object.assign(backend, working);
      await googleButton(page).click();
      await expect(title(page, "Rhea's closet")).toBeVisible();
    });
  }

  test('the button shows progress and ignores a double tap', async ({ page, context, backend }) => {
    backend.google = 'wait';
    await page.goto('/');
    // Two taps before the screen has had time to redraw.
    await googleButton(page).evaluate((button: HTMLElement) => {
      button.click();
      button.click();
    });
    const busy = page.getByRole('button', { name: 'Signing in…' });
    await expect(busy).toBeDisabled();
    await busy.click({ force: true });
    await expect.poll(() => backend.count('GET', '/auth/v1/authorize')).toBe(1);
    await page.waitForTimeout(300);
    expect(backend.count('GET', '/auth/v1/authorize')).toBe(1);
    await expect.poll(() => context.pages().length).toBe(2);
    expect(backend.count('GET', '/auth/v1/health')).toBe(1);
  });
});

test.describe('Home', () => {
  test('is empty, says what to do next, and has no unfinished controls', async ({ page }) => {
    await signIn(page);
    await expect(page.getByText('Your closet is empty')).toBeVisible();
    await expect(page.getByText('Tap Scan to add your first piece.')).toBeVisible();
    await expect(page.getByRole('button')).toHaveText(['Scan']);
  });

  for (const blank of ['', '   ']) {
    test(`is called "Your closet" when her name is ${JSON.stringify(blank)}`, async ({ page, backend }) => {
      backend.displayName = blank;
      await signIn(page, 'Your closet');
    });
  }

  test('uses the name in her profile, not the one from Google', async ({ page, backend }) => {
    backend.displayName = 'Riya';
    await signIn(page, "Riya's closet");
  });

  test('still opens when her profile cannot be loaded', async ({ page, backend }) => {
    backend.profile = 'server error';
    backend.googleName = '';
    await signIn(page, 'Your closet');
    await expect(page.getByRole('button', { name: 'Scan' })).toBeEnabled();
  });

  test('records when she opened the app', async ({ page, backend }) => {
    await signIn(page);
    await expect.poll(() => backend.count('PATCH', '/rest/v1/profiles')).toBeGreaterThan(0);
    const { query, body } = backend.calls.find((c) => c.method === 'PATCH')!;
    expect(query.get('id')).toBe(`eq.${USER_ID}`);
    expect(Object.keys(body)).toEqual(['last_active_at']);
    expect(Math.abs(Date.parse(body.last_active_at) - Date.now())).toBeLessThan(60_000);

    const before = backend.count('PATCH', '/rest/v1/profiles');
    await page.reload();
    await expect.poll(() => backend.count('PATCH', '/rest/v1/profiles')).toBeGreaterThan(before);
  });

  test('stays silent when that record fails', async ({ page, backend }) => {
    backend.lastActive = 'server error';
    await signIn(page);
    await expect.poll(() => backend.count('PATCH', '/rest/v1/profiles')).toBeGreaterThan(0);
    await expect(title(page, "Rhea's closet")).toBeVisible();
    await expect(page.locator('[aria-live]')).toHaveText(['']);
  });
});

test.describe('Reopening', () => {
  test('A3: she is still signed in, even with no internet', async ({ page, backend }) => {
    await signIn(page);
    backend.offline = true;
    await page.reload();
    await expect(title(page, "Rhea's closet")).toBeVisible();
  });

  test('A3: after more than an hour the session is refreshed', async ({ page, context, backend }) => {
    await signIn(page);
    await hoursLater(context, backend);
    await page.reload();
    await expect(title(page, "Rhea's closet")).toBeVisible();
    await expect.poll(() => backend.count('POST', '/auth/v1/token', 'refresh_token')).toBe(1);
    await expect.poll(async () => JSON.stringify(await savedOnPhone(page))).toContain('refresh-refreshed');
    await expect(title(page, "Rhea's closet")).toBeVisible();
  });

  for (const [why, down, up] of [
    ['the phone is offline', { offline: true }, { offline: false }],
    ['the server is down', { refresh: 'server error' }, { refresh: 'ok' }],
    ['the server is too busy', { refresh: 'too many requests' }, { refresh: 'ok' }],
    ['the network blocks it', { refresh: 'blocked page' }, { refresh: 'ok' }],
  ] as const) {
    test(`A3: a refresh that fails because ${why} does not sign her out`, async ({ page, context, backend }) => {
      await signIn(page);
      Object.assign(backend, down);
      await hoursLater(context, backend);
      await page.reload();
      await expect(title(page, "Rhea's closet")).toBeVisible();
      // Long enough for the library to run out of retries.
      await pass(page, 60);
      expect(backend.count('POST', '/auth/v1/token', 'refresh_token')).toBeGreaterThan(3);
      await expect(title(page, "Rhea's closet")).toBeVisible();

      Object.assign(backend, up);
      const active = backend.count('PATCH', '/rest/v1/profiles');
      await pass(page, 100);
      await expect.poll(async () => JSON.stringify(await savedOnPhone(page))).toContain('refresh-refreshed');
      await expect.poll(() => backend.count('PATCH', '/rest/v1/profiles')).toBeGreaterThan(active);
      await expect(title(page, "Rhea's closet")).toBeVisible();
    });
  }

  test('A4: an ended session shows Welcome back, and signing in opens her closet', async ({ page, context, backend }) => {
    await signIn(page);
    backend.refresh = 'rejected';
    await hoursLater(context, backend);
    await page.reload();
    await expect(title(page, 'Welcome back, Rhea')).toBeVisible();
    await expect(page.getByText('Please sign in again. Your closet is safe.')).toBeVisible();
    await expect(page.getByText('Find what goes with what you own')).toHaveCount(0);

    await page.reload();
    await expect(title(page, 'Welcome back, Rhea')).toBeVisible();

    await googleButton(page).click();
    await expect(title(page, "Rhea's closet")).toBeVisible();
  });

  test('A4: Welcome back leaves the name out when it is unknown', async ({ page, context, backend }) => {
    backend.displayName = '';
    await signIn(page, 'Your closet');
    backend.refresh = 'rejected';
    await hoursLater(context, backend);
    await page.reload();
    await expect(title(page, 'Welcome back')).toBeVisible();
  });
});

test.describe('Signing out', () => {
  test('A8: someone else can clear this phone from Welcome back', async ({ page, context, backend }) => {
    await signIn(page);
    backend.refresh = 'rejected';
    await hoursLater(context, backend);
    await page.reload();
    await page.getByRole('button', { name: 'Not you? Clear this phone' }).click();
    await expect(page.getByText(/^This removes Rhea's clothes from this phone/)).toBeVisible();
    await page.getByRole('button', { name: 'Keep them' }).click();
    expect(Object.fromEntries(await savedOnPhone(page))).toHaveProperty('person');
    await page.getByRole('button', { name: 'Not you? Clear this phone' }).click();
    await page.getByRole('button', { name: 'Clear this phone', exact: true }).click();
    await expect(title(page, 'Find what goes with what you own')).toBeVisible();
    expect(await savedOnPhone(page)).toEqual([]);
    backend.refresh = 'ok';
    await googleButton(page).click();
    await expect(title(page, "Rhea's closet")).toBeVisible();
  });

  test('A8: shows Welcome, clears the phone, and Back never returns to Home', async ({ page, backend }) => {
    await signIn(page);
    await page.getByRole('tab', { name: 'Rhea' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(title(page, 'Find what goes with what you own')).toBeVisible();
    expect(await savedOnPhone(page)).toEqual([]);
    await expect.poll(() => backend.count('POST', '/auth/v1/logout')).toBe(1);
    expect(backend.calls.find((c) => c.path === '/auth/v1/logout')!.query.get('scope')).toBe('local');

    await page.goBack();
    await page.goForward();
    await expect(title(page, 'Find what goes with what you own')).toBeVisible();
    await page.reload();
    await expect(title(page, 'Find what goes with what you own')).toBeVisible();
  });

  test('A8: a late profile answer does not bring her name back', async ({ page, backend }) => {
    let answer = () => {};
    backend.profileDelay = new Promise((resolve) => (answer = resolve));
    await signIn(page);
    await page.getByRole('tab', { name: 'Rhea' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    backend.google = 'wait';
    const popup = page.waitForEvent('popup');
    await googleButton(page).click();
    await popup;

    const late = page.waitForResponse((r) => r.url().includes('/profiles') && r.request().method() === 'GET');
    answer();
    await late;
    await page.waitForTimeout(300);
    await expect(page.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
    await (await popup).close();
    await expect(googleButton(page)).toBeEnabled();
    await expect(title(page, 'Find what goes with what you own')).toBeVisible();
    expect(Object.fromEntries(await savedOnPhone(page))).not.toHaveProperty('person');
  });

  test('A8: works offline at once, even with an expired session', async ({ page, context, backend }) => {
    await signIn(page);
    backend.offline = true;
    await hoursLater(context, backend);
    await page.reload();
    await page.getByRole('tab', { name: 'Rhea' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(title(page, 'Find what goes with what you own')).toBeVisible({ timeout: 2_000 });
    expect(await savedOnPhone(page)).toEqual([]);

    // The refresh that was still being retried must not bring her back.
    backend.offline = false;
    await pass(page, 40);
    await expect(title(page, 'Find what goes with what you own')).toBeVisible();
    expect(await savedOnPhone(page)).toEqual([]);

    await googleButton(page).click();
    await expect(title(page, "Rhea's closet")).toBeVisible();
  });
});
