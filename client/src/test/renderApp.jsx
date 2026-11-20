import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import apiClient from '../api/client.js';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ThemeSettingsProvider } from '../context/ThemeSettings.jsx';
import { AppRoutes } from '../routes.jsx';

export const ADMIN_USER = {
  id: 1,
  name: 'Asha Admin',
  email: 'admin@campus.test',
  role: 'ADMIN',
  department: null,
};

export const TECH_USER = {
  id: 2,
  name: 'Tara Tech',
  email: 'tech@campus.test',
  role: 'TECHNICIAN',
  department: { id: 3, code: 'HVAC', name: 'HVAC' },
};

export function axios401(message = 'Authentication is required.') {
  return Object.assign(new Error('Request failed with status code 401'), {
    response: { status: 401, data: { error: { code: 'UNAUTHENTICATED', message, details: [] } } },
  });
}

// Fakes the API calls the app makes on every page: the health chip and "who am I?".
// `user` is who /auth/me returns (null: nobody is signed in, so it answers 401).
// `routes` answers other GET calls by URL: a response body ({ data, meta }), or a function
// (params) => body that may throw (to fake an error) or return a promise (to stay loading).
// Returns the spies so a test can add behaviour for POST/PATCH calls or check calls.
// Empty but well-formed answers for the calls /admin makes (P4-T2), so tests that only pass
// through the dashboard (login redirects, the sidebar) render it without faking each call.
export const DASHBOARD_DEFAULTS = {
  '/analytics/overview': {
    data: {
      period: { from: '2026-10-22', to: '2026-11-20' },
      asOf: '2026-11-20T06:30:00.000Z',
      kpis: {
        openTickets: 0,
        overdueTickets: 0,
        repeatFailureAssets: 0,
        meanTimeToResolveHours: null,
        slaMetRate: { met: 0, resolved: 0, rate: null },
        reopenRate: { reopened: 0, resolved: 0, rate: null },
        duplicateReportsLinked: 0,
        maintenanceSpend: { total: 0, logCount: 0, logsMissingCost: 0 },
      },
    },
  },
  '/analytics/trend': { data: { weeks: [] } },
  '/analytics/at-risk': { data: [] },
  '/analytics/repeat-failures': { data: [] },
  '/tickets': { data: [], meta: { page: 1, pageSize: 20, total: 0 } },
  '/blocks': { data: [], meta: { page: 1, pageSize: 100, total: 0 } },
};

export function mockApi({ user = null, routes = {} } = {}) {
  const allRoutes = { ...DASHBOARD_DEFAULTS, ...routes };
  const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url, config) => {
    if (url === '/auth/me') {
      if (user) return { data: { data: user } };
      throw axios401();
    }
    if (Object.hasOwn(allRoutes, url)) {
      const route = allRoutes[url];
      const body = typeof route === 'function' ? await route(config?.params ?? {}) : route;
      return { data: body };
    }
    return { data: { data: { status: 'ok' } } };
  });
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: {} } });
  const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: { data: {} } });
  return { get, post, patch };
}

// An API error as Axios throws it: { response: { status, data: { error } } }.
export function apiError(
  status,
  { code = 'ERROR', message = 'Request failed.', details = [] } = {},
) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data: { error: { code, message, details } } },
  });
}

// One page of a list, as the API returns it.
export function listPage(rows, { page = 1, pageSize = 20, total = rows.length } = {}) {
  return { data: rows, meta: { page, pageSize, total } };
}

// Shows the current URL, so tests can check where a redirect ended up.
function LocationProbe() {
  const location = useLocation();
  return (
    <>
      <div data-testid="location">{location.pathname}</div>
      <div data-testid="location-search">{location.search}</div>
    </>
  );
}

// Renders the real routes at `url` with the real theme and auth providers.
export function renderAt(url) {
  // A new client per test, with no retries, so results stay separate and failures show at once.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeSettingsProvider>
        <MemoryRouter initialEntries={[url]}>
          <AuthProvider>
            <AppRoutes />
            <LocationProbe />
          </AuthProvider>
        </MemoryRouter>
      </ThemeSettingsProvider>
    </QueryClientProvider>,
  );
}

// Renders a single component inside the theme provider (and a router, for links).
export function renderWithTheme(ui) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeSettingsProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ThemeSettingsProvider>
    </QueryClientProvider>,
  );
}
