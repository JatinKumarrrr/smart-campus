import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import HandymanOutlined from '@mui/icons-material/HandymanOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import LoginRounded from '@mui/icons-material/LoginRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import {
  AppBar,
  Avatar,
  Box,
  Container,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ADMIN, homePathFor, TECHNICIAN } from '../lib/roles.js';
import { readStored, writeStored } from '../lib/storage.js';
import AppFooter from './AppFooter.jsx';
import BrandMark from './BrandMark.jsx';
import PageTransition from './PageTransition.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const COLLAPSED_KEY = 'sc.sidebarCollapsed';

// Sidebar links. Pages that need an id (ticket detail, QR sheet) and /styleguide are
// reached from other pages, not from here.
// `roles` hides a link from people who cannot open the page (the server still checks).
// With nobody signed in (/styleguide), every link shows, as before.
export const STAFF_NAV = [
  { to: '/admin', label: 'Dashboard', Icon: DashboardOutlined, end: true, roles: [ADMIN] },
  { to: '/admin/tickets', label: 'Tickets', Icon: ConfirmationNumberOutlined, roles: [ADMIN] },
  { to: '/tech', label: 'My jobs', Icon: HandymanOutlined, roles: [ADMIN, TECHNICIAN] },
  { to: '/assets', label: 'Assets', Icon: Inventory2Outlined, roles: [ADMIN, TECHNICIAN] },
  { to: '/admin/locations', label: 'Locations', Icon: ApartmentOutlined, roles: [ADMIN] },
  { to: '/admin/settings', label: 'Settings', Icon: SettingsOutlined, roles: [ADMIN] },
];

function isActive(item, pathname) {
  return item.end
    ? pathname === item.to
    : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function SidebarContent({ collapsed, onNavigate, onToggleCollapsed }) {
  const { pathname } = useLocation();
  const { user, status } = useAuth();
  // Everyone sees every link only when nobody is signed in (/styleguide). While the session
  // is still being checked, or if that failed, no links show, so a technician never sees
  // admin links flash up.
  const items =
    status === 'guest'
      ? STAFF_NAV
      : STAFF_NAV.filter((item) => user && item.roles.includes(user.role));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ px: 2.5 }}>
        <BrandMark to={user ? homePathFor(user) : '/admin'} tag="Staff" compact={collapsed} />
      </Toolbar>
      <List component="nav" aria-label="Staff navigation" sx={{ px: 1.5, py: 1, flex: 1 }}>
        {items.map((item) => {
          const active = isActive(item, pathname);
          const { Icon } = item;
          return (
            <ListItem key={item.to} disablePadding sx={{ mb: 0.5 }}>
              <Tooltip title={collapsed ? item.label : ''} placement="right">
                <ListItemButton
                  component={RouterLink}
                  to={item.to}
                  selected={active}
                  aria-current={active ? 'page' : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  onClick={onNavigate}
                  sx={{
                    minHeight: 44,
                    px: 1.5,
                    justifyContent: collapsed ? 'center' : 'flex-start',
                  }}
                >
                  <ListItemIcon sx={{ minWidth: collapsed ? 0 : 40, color: 'text.secondary' }}>
                    <Icon />
                  </ListItemIcon>
                  {!collapsed && (
                    <ListItemText
                      primary={item.label}
                      slotProps={{ primary: { sx: { fontWeight: 600, fontSize: '0.9375rem' } } }}
                    />
                  )}
                </ListItemButton>
              </Tooltip>
            </ListItem>
          );
        })}
      </List>
      {onToggleCollapsed && (
        <>
          <Divider />
          <Box sx={{ p: 1.5, display: 'flex', justifyContent: collapsed ? 'center' : 'flex-end' }}>
            <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
              <IconButton
                onClick={onToggleCollapsed}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                size="small"
              >
                {collapsed ? <ChevronRightRounded /> : <ChevronLeftRounded />}
              </IconButton>
            </Tooltip>
          </Box>
        </>
      )}
    </Box>
  );
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

const ROLE_LABEL = { ADMIN: 'Admin', TECHNICIAN: 'Technician' };

// Shows who is signed in, with Log out. On /styleguide nobody may be signed in, so it offers
// the login link instead.
function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
    } catch (error) {
      // The session is still active on the server, so stay signed in and say so.
      setLogoutError(`${errorMessage(error)} You are still signed in.`);
      setLoggingOut(false);
      return;
    }
    setAnchor(null);
    setLoggingOut(false);
    navigate('/login', { replace: true });
  };

  return (
    <>
      <Tooltip title="Account">
        <IconButton
          aria-label="Account menu"
          aria-haspopup="menu"
          aria-expanded={anchor ? 'true' : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          <Avatar
            sx={(theme) => ({
              width: 32,
              height: 32,
              fontSize: '0.8125rem',
              fontWeight: 700,
              bgcolor: theme.palette.tone.primary.bg,
              color: theme.palette.tone.primary.fg,
            })}
          >
            {user ? initials(user.name) : <PersonOutlineRounded fontSize="small" />}
          </Avatar>
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Box sx={{ px: 2, py: 1, maxWidth: 280 }}>
          {user ? (
            <>
              <Typography variant="subtitle2" noWrap>
                {user.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" component="div" noWrap>
                {user.email}
              </Typography>
              <Typography variant="caption" color="text.secondary" component="div">
                {ROLE_LABEL[user.role] ?? user.role}
                {user.department ? ` · ${user.department.name}` : ''}
              </Typography>
            </>
          ) : (
            <Typography variant="subtitle2">Not signed in</Typography>
          )}
        </Box>
        <Divider />
        {user ? (
          <MenuItem onClick={handleLogout} disabled={loggingOut}>
            <ListItemIcon>
              <LogoutRounded fontSize="small" />
            </ListItemIcon>
            {loggingOut ? 'Logging out…' : 'Log out'}
          </MenuItem>
        ) : (
          <MenuItem component={RouterLink} to="/login" onClick={() => setAnchor(null)}>
            <ListItemIcon>
              <LoginRounded fontSize="small" />
            </ListItemIcon>
            Staff login
          </MenuItem>
        )}
        {logoutError && (
          <Typography
            role="alert"
            variant="caption"
            color="error"
            component="div"
            sx={{ px: 2, pb: 1, maxWidth: 280 }}
          >
            {logoutError}
          </Typography>
        )}
      </Menu>
    </>
  );
}

// Layout for staff pages: collapsible sidebar (a drawer on phones), glass top bar with page
// title, search, theme toggle and user menu. `routes` gives the page titles for the top bar.
// When a page is printed, only the page itself is printed: the sidebar, top bar and footer are
// hidden and the page loses its padding (decision 0009, used by the QR sheet).
export default function StaffShell({ routes = [] }) {
  const desktop = useMediaQuery((theme) => theme.breakpoints.up('md'), { noSsr: true });
  const [collapsed, setCollapsed] = useState(() => readStored(COLLAPSED_KEY, 'false') === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  const current = routes.find((route) => matchPath({ path: route.path, end: true }, pathname));
  const title = current?.title ?? 'Smart Campus';

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      writeStored(COLLAPSED_KEY, String(!value));
      return !value;
    });
  };

  return (
    <Box
      data-testid="staff-shell"
      sx={(theme) => ({
        display: 'flex',
        minHeight: '100dvh',
        bgcolor: 'background.default',
        '@media print': { display: 'block', minHeight: 0, bgcolor: theme.app.print.paper },
      })}
    >
      {desktop ? (
        <Drawer
          variant="permanent"
          sx={(theme) => {
            const width = collapsed ? theme.app.sidebar.collapsed : theme.app.sidebar.expanded;
            return {
              width,
              flexShrink: 0,
              displayPrint: 'none',
              transition: 'width 200ms ease',
              '& .MuiDrawer-paper': {
                width,
                overflowX: 'hidden',
                transition: 'width 200ms ease',
                boxSizing: 'border-box',
              },
            };
          }}
        >
          <SidebarContent collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
        </Drawer>
      ) : (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          sx={(theme) => ({ '& .MuiDrawer-paper': { width: theme.app.sidebar.expanded } })}
        >
          <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </Drawer>
      )}

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar
          position="sticky"
          sx={(theme) => ({
            backgroundColor: theme.app.glass.background,
            backdropFilter: 'saturate(180%) blur(12px)',
            WebkitBackdropFilter: 'saturate(180%) blur(12px)',
            borderBottom: `1px solid ${theme.app.glass.border}`,
            color: 'text.primary',
            displayPrint: 'none',
          })}
        >
          <Toolbar sx={{ gap: 1, px: { xs: 1.5, sm: 3 } }}>
            {!desktop && (
              <IconButton
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
                edge="start"
              >
                <MenuRounded />
              </IconButton>
            )}
            <Typography
              component="div"
              variant="h6"
              noWrap
              sx={{ flex: 1, minWidth: 0 }}
              data-testid="staff-page-title"
            >
              {title}
            </Typography>
            <TextField
              size="small"
              placeholder="Search (coming soon)"
              disabled
              sx={{ display: { xs: 'none', md: 'flex' }, width: 280 }}
              slotProps={{
                htmlInput: { 'aria-label': 'Search' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <ThemeToggle />
            <UserMenu />
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
          <Container
            maxWidth="xl"
            sx={{
              py: { xs: 3, md: 4 },
              px: { xs: 2, sm: 3 },
              '@media print': { p: 0, maxWidth: 'none' },
            }}
          >
            <PageTransition>
              <Outlet />
            </PageTransition>
          </Container>
        </Box>
        <Box sx={{ mt: 'auto', displayPrint: 'none' }}>
          <AppFooter maxWidth="xl" />
        </Box>
      </Box>
    </Box>
  );
}
