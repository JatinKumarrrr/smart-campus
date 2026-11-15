import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import apiClient from './api/client.js';
import { publicRoutes, staffRoutes } from './routes.jsx';
import { ADMIN_USER, listPage, mockApi, renderAt } from './test/renderApp.jsx';

const PUBLIC = 'public-shell';
const STAFF = 'staff-shell';

// Written out by hand, not read from routes.jsx, so a wrong route table fails these tests.
const expectedRoutes = [
  { path: '/', url: '/', heading: 'Smart Campus', layout: PUBLIC },
  {
    path: '/r/:roomToken',
    url: '/r/abc123',
    heading: 'Room page',
    layout: PUBLIC,
    param: 'roomToken: abc123',
  },
  {
    path: '/a/:assetToken',
    url: '/a/def456',
    heading: 'Report form',
    layout: PUBLIC,
    param: 'assetToken: def456',
  },
  {
    path: '/report/:assetId',
    url: '/report/7',
    heading: 'Report form',
    layout: PUBLIC,
    param: 'assetId: 7',
  },
  { path: '/find', url: '/find', heading: 'Find asset', layout: PUBLIC },
  {
    path: '/submitted/:code',
    url: '/submitted/SC-1',
    heading: 'Confirmation',
    layout: PUBLIC,
    param: 'code: SC-1',
  },
  { path: '/track', url: '/track', heading: 'Tracking', layout: PUBLIC },
  {
    path: '/track/:code',
    url: '/track/SC-2',
    heading: 'Tracking',
    layout: PUBLIC,
    param: 'code: SC-2',
  },
  { path: '/login', url: '/login', heading: 'Staff login', layout: PUBLIC },
  { path: '/admin', url: '/admin', heading: 'Dashboard', layout: STAFF },
  { path: '/admin/tickets', url: '/admin/tickets', heading: 'Ticket queue', layout: STAFF },
  {
    path: '/tickets/:id',
    url: '/tickets/42',
    heading: 'Ticket detail',
    layout: STAFF,
    param: 'id: 42',
  },
  { path: '/tech', url: '/tech', heading: 'My jobs', layout: STAFF },
  { path: '/assets', url: '/assets', heading: 'Assets', layout: STAFF },
  { path: '/assets/:id', url: '/assets/9', heading: 'Asset detail', layout: STAFF, param: 'id: 9' },
  { path: '/admin/locations', url: '/admin/locations', heading: 'Blocks and rooms', layout: STAFF },
  { path: '/admin/settings', url: '/admin/settings', heading: 'Settings', layout: STAFF },
  {
    path: '/admin/qr-sheet/:blockId',
    url: '/admin/qr-sheet/32',
    heading: 'Print QR sheet',
    layout: STAFF,
  },
  { path: '/styleguide', url: '/styleguide', heading: 'Styleguide', layout: STAFF },
];

describe('routes', () => {
  it('defines exactly the 19 expected routes', () => {
    const defined = [...publicRoutes, ...staffRoutes].map((route) => route.path).sort();
    expect(defined).toEqual(expectedRoutes.map((route) => route.path).sort());
    expect(defined).toHaveLength(19);
  });

  it.each(expectedRoutes)('$url renders "$heading"', async ({ url, heading, layout, param }) => {
    // Staff pages need a signed-in admin. /login is a guest page (a signed-in user is sent away).
    // Master-data screens (P1-T5) load lists; an empty page of each is enough here.
    const lists = Object.fromEntries(
      ['/blocks', '/rooms', '/assets', '/asset-types', '/departments', '/users'].map((list) => [
        list,
        listPage([]),
      ]),
    );
    // The QR sheet (P1-T6) loads one block's codes; a block with no rooms is enough here.
    const qrSheet = { data: { block: { id: 32, code: '32', name: 'Block 32' }, rooms: [] } };
    mockApi({
      user: layout === STAFF ? ADMIN_USER : null,
      routes: { ...lists, '/blocks/32/qr-sheet': qrSheet },
    });
    renderAt(url);

    // Staff pages appear once the session check ("who am I?") has finished.
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByTestId(layout)).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    // Every page has the "Demo data" label in its footer (SDLC section 17).
    expect(within(screen.getByRole('contentinfo')).getByText('Demo data')).toBeInTheDocument();
    if (layout === STAFF) {
      expect(screen.getByTestId('staff-page-title')).toHaveTextContent(heading);
    }
    if (param) {
      expect(screen.getByText(param)).toBeInTheDocument();
    }
    // Let the health request finish inside the test, so React records its state update.
    // (/styleguide shows the chip twice: in the footer and in its showcase.)
    expect(await screen.findAllByText('API OK')).not.toHaveLength(0);
  });
});

describe('unknown URLs', () => {
  it('show the styled "Page not found" page inside the public shell', async () => {
    mockApi();
    renderAt('/no/such/page');

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByTestId(PUBLIC)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
    expect(await screen.findByText('API OK')).toBeInTheDocument();
  });
});

describe('API status in the footer', () => {
  it('shows a loading skeleton, then "API OK" from /api/health on the home page', async () => {
    const { get } = mockApi();

    renderAt('/');

    expect(screen.getByTestId('api-status-loading')).toBeInTheDocument();
    expect(await screen.findByText('API OK')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/health');
    expect(screen.queryByTestId('api-status-loading')).not.toBeInTheDocument();
  });

  it('shows an error when the API call fails', async () => {
    mockApi().get.mockImplementation(async (url) => {
      if (url === '/auth/me') throw Object.assign(new Error('401'), { response: { status: 401 } });
      throw new Error('Network Error');
    });

    renderAt('/');

    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
    expect(screen.queryByText('API OK')).not.toBeInTheDocument();
  });

  it('shows an error when the response is not ok', async () => {
    mockApi().get.mockImplementation(async (url) => {
      if (url === '/auth/me') throw Object.assign(new Error('401'), { response: { status: 401 } });
      return { data: { data: { status: 'down' } } };
    });

    renderAt('/');

    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
  });
});

describe('API client', () => {
  it('uses /api as its base URL and sends cookies', () => {
    expect(apiClient.defaults.baseURL).toBe('/api');
    expect(apiClient.defaults.withCredentials).toBe(true);
  });
});

describe('landing page', () => {
  it('shows the hero, the three steps and the main actions', async () => {
    mockApi();
    renderAt('/');

    expect(screen.getByText('Scan. Report. Fixed.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'How it works' })).toBeInTheDocument();
    for (const step of ['Scan', 'Report', 'Track']) {
      expect(screen.getByRole('heading', { level: 3, name: step })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: /Find an asset/ })).toHaveAttribute('href', '/find');
    const trackLinks = screen.getAllByRole('link', { name: /Track a report/ });
    expect(trackLinks.every((link) => link.getAttribute('href') === '/track')).toBe(true);
    expect(screen.getByRole('link', { name: /Staff login/ })).toHaveAttribute('href', '/login');
    expect(await screen.findByText('API OK')).toBeInTheDocument();
  });
});
