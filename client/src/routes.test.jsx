import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from './api/client.js';
import { AppRoutes, publicRoutes, staffRoutes } from './routes.jsx';
import theme from './theme.js';

const PUBLIC = 'Smart Campus';
const STAFF = 'Smart Campus Staff';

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
  { path: '/assets', url: '/assets', heading: 'Assets list', layout: STAFF },
  { path: '/assets/:id', url: '/assets/9', heading: 'Asset detail', layout: STAFF, param: 'id: 9' },
  { path: '/admin/locations', url: '/admin/locations', heading: 'Blocks and rooms', layout: STAFF },
  {
    path: '/admin/settings',
    url: '/admin/settings',
    heading: 'Departments, asset types, users',
    layout: STAFF,
  },
  {
    path: '/admin/qr-sheet/:blockId',
    url: '/admin/qr-sheet/32',
    heading: 'Print QR sheet',
    layout: STAFF,
    param: 'blockId: 32',
  },
];

function renderAt(url) {
  // A new client per test, with no retries, so results stay separate and failures show at once.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[url]}>
          <AppRoutes />
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('routes', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { status: 'ok' } } });
  });

  it('defines exactly the 18 expected routes', () => {
    const defined = [...publicRoutes, ...staffRoutes].map((route) => route.path).sort();
    expect(defined).toEqual(expectedRoutes.map((route) => route.path).sort());
    expect(defined).toHaveLength(18);
  });

  it.each(expectedRoutes)('$url renders "$heading"', async ({ url, heading, layout, param }) => {
    renderAt(url);

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText(layout)).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    if (param) {
      expect(screen.getByText(param)).toBeInTheDocument();
    }
    if (url === '/') {
      // Let the health request finish inside the test, so React records its state update.
      expect(await screen.findByText('API OK')).toBeInTheDocument();
    }
  });
});

describe('unknown URLs', () => {
  it('show the plain "Page not found" page', () => {
    renderAt('/no/such/page');

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('home page API status', () => {
  it('shows a loading skeleton, then "API OK" from /api/health', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { status: 'ok' } } });

    renderAt('/');

    expect(screen.getByTestId('api-status-loading')).toBeInTheDocument();
    expect(await screen.findByText('API OK')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/health');
    expect(screen.queryByTestId('api-status-loading')).not.toBeInTheDocument();
  });

  it('shows an error when the API call fails', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('Network Error'));

    renderAt('/');

    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
    expect(screen.queryByText('API OK')).not.toBeInTheDocument();
  });

  it('shows an error when the response is not ok', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { status: 'down' } } });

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
