import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import apiClient, { onSessionExpired } from './api/client.js';
import { safeInternalPath } from './lib/roles.js';
import { ADMIN_USER, axios401, mockApi, renderAt, TECH_USER } from './test/renderApp.jsx';

const here = () => screen.getByTestId('location').textContent;

function fillAndSubmit(email = 'admin@campus.test', password = 'secret-pass') {
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

// A POST /auth/login that the test settles by hand, to see the loading state.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('login page', () => {
  it('shows the server message for a wrong password and lets the user try again', async () => {
    const { post } = mockApi();
    post.mockRejectedValue(
      Object.assign(new Error('401'), {
        response: {
          status: 401,
          data: { error: { code: 'UNAUTHENTICATED', message: 'Invalid email or password.' } },
        },
      }),
    );
    renderAt('/login');
    await screen.findByLabelText(/^Email/);

    fillAndSubmit('admin@campus.test', 'wrong');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(post).toHaveBeenCalledWith('/auth/login', {
      email: 'admin@campus.test',
      password: 'wrong',
    });
    expect(here()).toBe('/login');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(screen.getByLabelText(/^Password/)).toBeEnabled();
  });

  it('shows the rate-limit message from the server', async () => {
    const { post } = mockApi();
    post.mockRejectedValue(
      Object.assign(new Error('429'), {
        response: {
          status: 429,
          data: {
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many login attempts. Please try again later.',
            },
          },
        },
      }),
    );
    renderAt('/login');
    await screen.findByLabelText(/^Email/);
    fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many login attempts');
  });

  it('shows a friendly message when the server cannot be reached', async () => {
    const { post } = mockApi();
    post.mockRejectedValue(new Error('Network Error'));
    renderAt('/login');
    await screen.findByLabelText(/^Email/);
    fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server");
  });

  it('shows a loading state while signing in: disabled form, "Signing in…"', async () => {
    const { post } = mockApi();
    const pending = deferred();
    post.mockReturnValue(pending.promise);
    renderAt('/login');
    await screen.findByLabelText(/^Email/);

    fillAndSubmit();

    const button = await screen.findByRole('button', { name: 'Signing in…' });
    expect(button).toBeDisabled();
    expect(screen.getByLabelText(/^Email/)).toBeDisabled();
    expect(screen.getByLabelText(/^Password/)).toBeDisabled();

    pending.resolve({ data: { data: ADMIN_USER } });
    await waitFor(() => expect(here()).toBe('/admin'));
  });

  it('asks for both fields without calling the server when they are empty', async () => {
    const { post } = mockApi();
    renderAt('/login');
    await screen.findByLabelText(/^Email/);

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter your email.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('can show and hide the password', async () => {
    mockApi();
    renderAt('/login');
    const field = await screen.findByLabelText(/^Password/);
    expect(field).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(field).toHaveAttribute('type', 'password');
  });

  it('sends an admin to /admin after login', async () => {
    const { post } = mockApi();
    post.mockResolvedValue({ data: { data: ADMIN_USER } });
    renderAt('/login');
    await screen.findByLabelText(/^Email/);
    fillAndSubmit();
    await waitFor(() => expect(here()).toBe('/admin'));
    expect(await screen.findByTestId('staff-shell')).toBeInTheDocument();
  });

  it('sends a technician to /tech after login', async () => {
    const { post } = mockApi();
    post.mockResolvedValue({ data: { data: TECH_USER } });
    renderAt('/login');
    await screen.findByLabelText(/^Email/);
    fillAndSubmit('tech@campus.test');
    await waitFor(() => expect(here()).toBe('/tech'));
    expect(await screen.findByTestId('staff-shell')).toBeInTheDocument();
  });

  it('returns to the page the user was sent away from', async () => {
    const { post } = mockApi();
    post.mockResolvedValue({ data: { data: ADMIN_USER } });
    renderAt('/admin/tickets');
    await screen.findByLabelText(/^Email/);
    expect(here()).toBe('/login');
    fillAndSubmit();
    await waitFor(() => expect(here()).toBe('/admin/tickets'));
  });

  it('sends a signed-in user away from /login to their home page', async () => {
    mockApi({ user: TECH_USER });
    renderAt('/login');
    await waitFor(() => expect(here()).toBe('/tech'));
  });
});

describe('protected routes', () => {
  it('keeps the session when a staff page is opened cold (refresh)', async () => {
    mockApi({ user: ADMIN_USER });
    renderAt('/admin/tickets');

    // While "who am I?" loads: skeleton, not the login page.
    expect(screen.getByTestId('auth-loading')).toBeInTheDocument();
    expect(here()).toBe('/admin/tickets');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ticket queue' }),
    ).toBeInTheDocument();
    expect(here()).toBe('/admin/tickets');
    expect(screen.queryByTestId('auth-loading')).not.toBeInTheDocument();
  });

  it('sends a guest from a staff page to /login', async () => {
    mockApi();
    renderAt('/admin');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Staff login' }),
    ).toBeInTheDocument();
    expect(here()).toBe('/login');
  });

  it.each([
    '/admin',
    '/admin/tickets',
    '/admin/locations',
    '/admin/settings',
    '/admin/qr-sheet/32',
  ])('redirects a technician who opens %s to /tech', async (url) => {
    mockApi({ user: TECH_USER });
    renderAt(url);
    await waitFor(() => expect(here()).toBe('/tech'));
    expect(await screen.findByRole('heading', { level: 1, name: 'My jobs' })).toBeInTheDocument();
  });

  it.each(['/tech', '/assets', '/assets/9', '/tickets/42'])(
    'lets a technician open %s',
    async (url) => {
      mockApi({ user: TECH_USER });
      renderAt(url);
      await screen.findByTestId('staff-shell');
      await waitFor(() => expect(screen.queryByTestId('auth-loading')).not.toBeInTheDocument());
      expect(here()).toBe(url);
    },
  );

  it('lets an admin open /tech', async () => {
    mockApi({ user: ADMIN_USER });
    renderAt('/tech');
    expect(await screen.findByRole('heading', { level: 1, name: 'My jobs' })).toBeInTheDocument();
    expect(here()).toBe('/tech');
  });

  it('keeps /styleguide open to everyone', async () => {
    mockApi();
    renderAt('/styleguide');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Styleguide' }),
    ).toBeInTheDocument();
    expect(here()).toBe('/styleguide');
  });

  it('keeps public pages open without a login', async () => {
    mockApi();
    renderAt('/find');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Find an asset' }),
    ).toBeInTheDocument();
  });

  it('offers a retry when the session check fails for a reason other than 401', async () => {
    const { get } = mockApi();
    get.mockImplementation(async (url) => {
      if (url === '/auth/me') throw new Error('Network Error');
      return { data: { data: { status: 'ok' } } };
    });
    renderAt('/admin');
    expect(await screen.findByText("Can't check your session")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(here()).toBe('/admin');
  });
});

describe('staff header', () => {
  async function openMenu() {
    fireEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    return screen.findByRole('menu');
  }

  it('shows who is signed in, with a Log out item', async () => {
    mockApi({ user: TECH_USER });
    renderAt('/tech');
    const menu = await openMenu();
    expect(within(menu).getByText('Tara Tech')).toBeInTheDocument();
    expect(within(menu).getByText('tech@campus.test')).toBeInTheDocument();
    expect(within(menu).getByText('Technician · HVAC')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Log out' })).toBeInTheDocument();
  });

  it('logs out: calls the API, forgets the user and lands on /login', async () => {
    const { post } = mockApi({ user: ADMIN_USER });
    renderAt('/admin');
    await openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));

    await waitFor(() => expect(here()).toBe('/login'));
    expect(post).toHaveBeenCalledWith('/auth/logout');
    expect(await screen.findByLabelText(/^Email/)).toBeInTheDocument();
    // The session is gone: going back to a staff page sends the user to /login again.
    expect(screen.queryByTestId('staff-shell')).not.toBeInTheDocument();
  });

  it('stays signed in and says so when the logout call fails', async () => {
    // The cookie is still valid on the server, so pretending to log out would be unsafe.
    const { post } = mockApi({ user: ADMIN_USER });
    post.mockRejectedValue(new Error('Network Error'));
    renderAt('/admin');
    await openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('You are still signed in.');
    expect(here()).toBe('/admin');
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toBeEnabled();
  });

  it('shows no sidebar links while the session is still being checked', async () => {
    const { get } = mockApi({ user: TECH_USER });
    get.mockImplementation(() => new Promise(() => {})); // /auth/me never answers
    renderAt('/tech');
    fireEvent.click(await screen.findByLabelText('Open navigation'));
    const nav = await screen.findByRole('navigation', { name: 'Staff navigation' });
    expect(within(nav).queryAllByRole('link')).toHaveLength(0);
  });

  it('shows technicians only the links they can open', async () => {
    mockApi({ user: TECH_USER });
    renderAt('/tech');
    // The test window has no wide-screen match, so the sidebar is a closed drawer: open it.
    fireEvent.click(await screen.findByLabelText('Open navigation'));
    const nav = await screen.findByRole('navigation', { name: 'Staff navigation' });
    expect(within(nav).getByRole('link', { name: 'My jobs' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Assets' })).toBeInTheDocument();
    for (const hidden of ['Dashboard', 'Tickets', 'Locations', 'Settings']) {
      expect(within(nav).queryByRole('link', { name: hidden })).not.toBeInTheDocument();
    }
  });

  it('shows admins every link', async () => {
    mockApi({ user: ADMIN_USER });
    renderAt('/admin');
    fireEvent.click(await screen.findByLabelText('Open navigation'));
    const nav = await screen.findByRole('navigation', { name: 'Staff navigation' });
    for (const label of ['Dashboard', 'Tickets', 'My jobs', 'Assets', 'Locations', 'Settings']) {
      expect(within(nav).getByRole('link', { name: label })).toBeInTheDocument();
    }
  });
});

describe('401 interceptor', () => {
  const originalAdapter = apiClient.defaults.adapter;
  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
  });

  // A fake network layer that goes through the real Axios interceptors.
  function fakeNetwork(handler) {
    apiClient.defaults.adapter = async (config) => {
      const result = await handler(config);
      if (result.status >= 400) {
        throw new AxiosError('failed', 'ERR_BAD_REQUEST', config, null, { ...result, config });
      }
      return { statusText: 'OK', headers: {}, config, ...result };
    };
  }

  const unauthorized = { status: 401, data: { error: { code: 'UNAUTHENTICATED' } } };

  it('calls the handler for a 401 on an ordinary API call', async () => {
    fakeNetwork(() => unauthorized);
    const handler = vi.fn();
    const stop = onSessionExpired(handler);
    await expect(apiClient.get('/tickets')).rejects.toBeTruthy();
    expect(handler).toHaveBeenCalledTimes(1);
    stop();
  });

  it.each(['/auth/login', '/auth/me', '/auth/logout'])(
    'ignores a 401 on %s, which is an expected answer',
    async (url) => {
      fakeNetwork(() => unauthorized);
      const handler = vi.fn();
      const stop = onSessionExpired(handler);
      await expect(apiClient.post(url)).rejects.toBeTruthy();
      expect(handler).not.toHaveBeenCalled();
      stop();
    },
  );

  it('ignores errors that are not 401', async () => {
    fakeNetwork(() => ({ status: 403, data: {} }));
    const handler = vi.fn();
    const stop = onSessionExpired(handler);
    await expect(apiClient.get('/users')).rejects.toBeTruthy();
    expect(handler).not.toHaveBeenCalled();
    stop();
  });

  it('sends a staff page to /login when an API call comes back 401', async () => {
    fakeNetwork((config) => {
      if (config.url === '/auth/me') return { status: 200, data: { data: ADMIN_USER } };
      if (config.url === '/health') return { status: 200, data: { data: { status: 'ok' } } };
      return unauthorized;
    });
    renderAt('/admin');
    expect(await screen.findByTestId('staff-shell')).toBeInTheDocument();
    expect(here()).toBe('/admin');

    // A later request finds the session has ended (expired or the account was deactivated).
    await expect(apiClient.get('/tickets')).rejects.toBeTruthy();

    await waitFor(() => expect(here()).toBe('/login'));
    expect(screen.queryByTestId('staff-shell')).not.toBeInTheDocument();
  });

  it('leaves a public page where it is when an API call comes back 401', async () => {
    fakeNetwork((config) => {
      if (config.url === '/auth/me') return { status: 401, data: axios401().response.data };
      if (config.url === '/health') return { status: 200, data: { data: { status: 'ok' } } };
      return unauthorized;
    });
    renderAt('/find');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Find an asset' }),
    ).toBeInTheDocument();
    await expect(apiClient.get('/something')).rejects.toBeTruthy();
    expect(here()).toBe('/find');
  });
});

describe('safeInternalPath', () => {
  it('follows only plain same-site paths', () => {
    expect(safeInternalPath('/admin/tickets?x=1')).toBe('/admin/tickets?x=1');
    for (const bad of [
      '//evil.test',
      '/\\evil.test',
      'https://evil.test',
      'admin',
      '',
      null,
      undefined,
    ]) {
      expect(safeInternalPath(bad)).toBeNull();
    }
  });
});
