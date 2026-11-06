import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ThemeSettingsProvider } from './context/ThemeSettings.jsx';
import { AppRoutes } from './routes.jsx';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSettingsProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ThemeSettingsProvider>
    </QueryClientProvider>
  );
}
