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
// Returns the spies so a test can add behaviour for POST calls or check calls.
export function mockApi({ user = null } = {}) {
  const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
    if (url === '/auth/me') {
      if (user) return { data: { data: user } };
      throw axios401();
    }
    return { data: { data: { status: 'ok' } } };
  });
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: {} } });
  return { get, post };
}

// Shows the current URL, so tests can check where a redirect ended up.
function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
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
