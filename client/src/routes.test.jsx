import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import apiClient from './api/client.js';
import { publicRoutes, staffRoutes } from './routes.jsx';
import { ADMIN_USER, listPage, mockApi, renderAt } from './test/renderApp.jsx';
import { ASSETS } from './test/masterDataFixtures.js';
import { ticketDetail } from './test/ticketFixtures.js';

// The smallest answer the asset page (P3-T4) can show.
function assetRiskFixture() {
  return {
    risk: {
      score: 30,
      band: 'Moderate',
      factors: { F: 0, S: 100, P: 0, D: 0 },
      weights: { F: 0.35, S: 0.25, P: 0.2, D: 0.2 },
      details: {
        ticketCount: 0,
        openDays: 0,
        quickReturns: [],
        ticketIds: [],
        openDaysByTicket: [],
      },
      reasons: [{ factor: 'S', text: 'Criticality HIGH' }],
    },
    recurrence: {
      flagged: false,
      frequency: { fired: false, count: 0, threshold: 3, windowDays: 90, ticketIds: [] },
      quickRecurrence: { fired: false, returns: [] },
      reasons: [],
    },
    repairVsReplace: {
      lifetimeCost: 0,
      replacementCost: null,
      ratio: null,
      flag: 'NO_ESTIMATE',
      message: 'Add a replacement estimate to enable this check',
      logCount: 0,
      logsMissingCost: 0,
      reasons: ['Lifetime repair cost ₹0.00'],
      caveat: 'Caveat.',
      byTicket: [],
      missingCostTicketIds: [],
    },
    tickets: [],
  };
}

const PUBLIC = 'public-shell';
const STAFF = 'staff-shell';

// Written out by hand, not read from routes.jsx, so a wrong route table fails these tests.
const expectedRoutes = [
  { path: '/', url: '/', heading: 'Smart Campus', layout: PUBLIC },
  {
    path: '/r/:roomToken',
    url: '/r/abc123',
    heading: 'Room 204 · Staff room',
    layout: PUBLIC,
  },
  {
    path: '/a/:assetToken',
    url: '/a/def456',
    heading: 'Split air conditioner',
    layout: PUBLIC,
  },
  {
    path: '/report/:assetId',
    url: '/report/7',
    heading: 'We need to know which asset this is',
    layout: PUBLIC,
  },
  { path: '/find', url: '/find', heading: 'Find an asset', layout: PUBLIC },
  {
    path: '/submitted/:code',
    url: '/submitted/TRK-7K3P9Q',
    heading: 'Thank you. Your report is in.',
    layout: PUBLIC,
  },
  { path: '/track', url: '/track', heading: 'Track a report', layout: PUBLIC },
  {
    // A code that is not a real tracking code shows the entry form without asking the server.
    path: '/track/:code',
    url: '/track/SC-2',
    heading: 'Track a report',
    layout: PUBLIC,
  },
  { path: '/login', url: '/login', heading: 'Staff login', layout: PUBLIC },
  { path: '/admin', url: '/admin', heading: 'Dashboard', layout: STAFF },
  { path: '/admin/tickets', url: '/admin/tickets', heading: 'Ticket queue', layout: STAFF },
  {
    // The page heading is the ticket's title; the top bar keeps the route title.
    path: '/tickets/:id',
    url: '/tickets/42',
    heading: 'Air conditioner – Not working',
    pageTitle: 'Ticket detail',
    layout: STAFF,
  },
  { path: '/tech', url: '/tech', heading: 'My jobs', layout: STAFF },
  { path: '/assets', url: '/assets', heading: 'Assets', layout: STAFF },
  {
    // The page heading is the asset's name; the top bar keeps the route title.
    path: '/assets/:id',
    url: '/assets/9',
    heading: 'Split air conditioner',
    pageTitle: 'Asset detail',
    layout: STAFF,
  },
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

  it.each(expectedRoutes)(
    '$url renders "$heading"',
    async ({ url, heading, pageTitle, layout, param }) => {
      // Staff pages need a signed-in admin. /login is a guest page (a signed-in user is sent away).
      // Master-data screens (P1-T5) load lists; an empty page of each is enough here.
      const lists = Object.fromEntries(
        ['/blocks', '/rooms', '/assets', '/asset-types', '/departments', '/users', '/tickets'].map(
          (list) => [list, listPage([])],
        ),
      );
      // The QR sheet (P1-T6) loads one block's codes; a block with no rooms is enough here.
      const qrSheet = { data: { block: { id: 32, code: '32', name: 'Block 32' }, rooms: [] } };
      // The public pages (P2-T6) load their own data; the shape is all they need here.
      const place = {
        room: { id: 1, floor: 2, number: '204', label: 'Staff room' },
        block: { id: 1, code: '32', name: 'Block 32' },
      };
      const assetType = { id: 1, name: 'Air conditioner' };
      const asset = {
        id: 7,
        assetCode: 'AC-32-204-01',
        name: 'Split air conditioner',
        status: 'OPERATIONAL',
        qrToken: 'def4567890',
        assetType,
      };
      mockApi({
        user: layout === STAFF ? ADMIN_USER : null,
        routes: {
          ...lists,
          '/blocks/32/qr-sheet': qrSheet,
          '/public/rooms/abc123': { data: { ...place, assets: [{ ...asset, openIssueCount: 0 }] } },
          '/public/assets/def456': { data: { ...place, asset, openTickets: [] } },
          '/tickets/42': { data: ticketDetail({ id: 42 }) },
          // The asset page (P3-T4) loads the asset and its analytics.
          '/assets/9': { data: ASSETS[0] },
          '/assets/9/qr': { data: { url: 'http://x/a/1', pngDataUrl: 'data:image/png;base64,AA' } },
          '/analytics/assets/9/risk': { data: assetRiskFixture() },
        },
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
        expect(screen.getByTestId('staff-page-title')).toHaveTextContent(pageTitle ?? heading);
      }
      if (param) {
        expect(screen.getByText(param)).toBeInTheDocument();
      }
      // Let the health request finish inside the test, so React records its state update.
      // (/styleguide shows the chip twice: in the footer and in its showcase.)
      expect(await screen.findAllByText('API OK')).not.toHaveLength(0);
    },
  );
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
