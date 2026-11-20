import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import PublicShell from './components/PublicShell.jsx';
import StaffShell from './components/StaffShell.jsx';
import { ADMIN, TECHNICIAN } from './lib/roles.js';
import LocationsPage from './pages/admin/LocationsPage.jsx';
import QrSheetPage from './pages/admin/QrSheetPage.jsx';
import SettingsPage from './pages/admin/settings/SettingsPage.jsx';
import DashboardPage from './pages/admin/DashboardPage.jsx';
import AssetDetailPage from './pages/assets/AssetDetailPage.jsx';
import AssetsPage from './pages/assets/AssetsPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import FindPage from './pages/public/FindPage.jsx';
import ReportPage from './pages/public/ReportPage.jsx';
import RoomPage from './pages/public/RoomPage.jsx';
import SubmittedPage from './pages/public/SubmittedPage.jsx';
import TrackPage from './pages/public/TrackPage.jsx';
import StyleguidePage from './pages/StyleguidePage.jsx';
import TechJobsPage from './pages/tech/TechJobsPage.jsx';
import TicketDetailPage from './pages/tickets/TicketDetailPage.jsx';
import TicketQueuePage from './pages/tickets/TicketQueuePage.jsx';

// Screens from SDLC report section 17, plus the home page and /styleguide (P0-T5).
export const publicRoutes = [
  { path: '/', element: <HomePage /> },
  { path: '/r/:roomToken', title: 'Room page', element: <RoomPage /> },
  { path: '/a/:assetToken', title: 'Report form', element: <ReportPage /> },
  { path: '/report/:assetId', title: 'Report form', element: <ReportPage /> },
  { path: '/find', title: 'Find asset', element: <FindPage /> },
  { path: '/submitted/:code', title: 'Confirmation', element: <SubmittedPage /> },
  { path: '/track', title: 'Tracking', element: <TrackPage /> },
  { path: '/track/:code', title: 'Tracking', element: <TrackPage /> },
  { path: '/login', title: 'Staff login', element: <LoginPage /> },
];

const ADMIN_ONLY = [ADMIN];
const ANY_STAFF = [ADMIN, TECHNICIAN];

// `roles` is who may open the page (SDLC sections 7 and 17; decision 0007). Routes without
// `roles` are open to everyone.
export const staffRoutes = [
  { path: '/admin', title: 'Dashboard', roles: ADMIN_ONLY, element: <DashboardPage /> },
  {
    path: '/admin/tickets',
    title: 'Ticket queue',
    roles: ADMIN_ONLY,
    element: <TicketQueuePage />,
  },
  {
    path: '/tickets/:id',
    title: 'Ticket detail',
    roles: ANY_STAFF,
    element: <TicketDetailPage />,
  },
  { path: '/tech', title: 'My jobs', roles: ANY_STAFF, element: <TechJobsPage /> },
  { path: '/assets', title: 'Assets', roles: ANY_STAFF, element: <AssetsPage /> },
  {
    path: '/assets/:id',
    title: 'Asset detail',
    roles: ANY_STAFF,
    element: <AssetDetailPage />,
  },
  {
    path: '/admin/locations',
    title: 'Blocks and rooms',
    roles: ADMIN_ONLY,
    element: <LocationsPage />,
  },
  {
    path: '/admin/settings',
    title: 'Settings',
    roles: ADMIN_ONLY,
    element: <SettingsPage />,
  },
  {
    path: '/admin/qr-sheet/:blockId',
    title: 'Print QR sheet',
    roles: ADMIN_ONLY,
    element: <QrSheetPage />,
  },
  // Design system preview. Open, and deliberately not in the sidebar (decision 0003).
  { path: '/styleguide', title: 'Styleguide', element: <StyleguidePage /> },
];

function renderRoute({ path, title, element, roles }, contained) {
  const page = element ?? <PlaceholderPage title={title} contained={contained} />;
  return (
    <Route
      key={path}
      path={path}
      element={roles ? <ProtectedRoute roles={roles}>{page}</ProtectedRoute> : page}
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
