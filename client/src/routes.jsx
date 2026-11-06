import { Route, Routes } from 'react-router-dom';
import PublicLayout from './components/PublicLayout.jsx';
import StaffLayout from './components/StaffLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';

// Screens from SDLC report section 17, plus the home page.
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
];

function renderRoute({ path, title, element }) {
  return <Route key={path} path={path} element={element ?? <PlaceholderPage title={title} />} />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>{publicRoutes.map(renderRoute)}</Route>
      <Route element={<StaffLayout />}>{staffRoutes.map(renderRoute)}</Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
