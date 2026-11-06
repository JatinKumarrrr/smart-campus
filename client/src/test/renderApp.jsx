import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeSettingsProvider } from '../context/ThemeSettings.jsx';
import { AppRoutes } from '../routes.jsx';

// Renders the real routes at `url` with the real theme provider.
export function renderAt(url) {
  // A new client per test, with no retries, so results stay separate and failures show at once.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeSettingsProvider>
        <MemoryRouter initialEntries={[url]}>
          <AppRoutes />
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
