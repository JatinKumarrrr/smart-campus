import { Route, Routes } from 'react-router-dom';
import PublicShell from './components/PublicShell.jsx';
import StaffShell from './components/StaffShell.jsx';
import HomePage from './pages/HomePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import StyleguidePage from './pages/StyleguidePage.jsx';

// Screens from SDLC report section 17, plus the home page and /styleguide (P0-T5).
// Staff routes are open until P1-T4 adds login protection.
export const publicRoutes = [
  { path: '/', element: <HomePage /> },
  { path: '/r/:roomToken', title: 'Room page' },
  { path: '/a/:assetToken', title: 'Report form' },
  { path: '/report/:assetId', title: 'Report form' },
  { path: '/find', title: 'Find asset' },
  { path: '/submitted/:code', title: 'Confirmation' },
  { path: '/track', title: 'Tracking' },
  { path: '/track/:code', title: 'Tracking' },
  { path: '/login', title: 'Staff login' },
];

export const staffRoutes = [
  { path: '/admin', title: 'Dashboard' },
  { path: '/admin/tickets', title: 'Ticket queue' },
  { path: '/tickets/:id', title: 'Ticket detail' },
  { path: '/tech', title: 'My jobs' },
  { path: '/assets', title: 'Assets list' },
  { path: '/assets/:id', title: 'Asset detail' },
  { path: '/admin/locations', title: 'Blocks and rooms' },
  { path: '/admin/settings', title: 'Departments, asset types, users' },
  { path: '/admin/qr-sheet/:blockId', title: 'Print QR sheet' },
  // Design system preview. Open, and deliberately not in the sidebar (decision 0003).
  { path: '/styleguide', title: 'Styleguide', element: <StyleguidePage /> },
];

function renderRoute({ path, title, element }, contained) {
  return (
    <Route
      key={path}
      path={path}
      element={element ?? <PlaceholderPage title={title} contained={contained} />}
    />
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicShell />}>
        {publicRoutes.map((route) => renderRoute(route, true))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<StaffShell routes={staffRoutes} />}>
        {staffRoutes.map((route) => renderRoute(route, false))}
      </Route>
    </Routes>
  );
}
