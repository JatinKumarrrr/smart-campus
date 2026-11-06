import { AppBar, Box, Button, Container, Toolbar } from '@mui/material';
import { Link as RouterLink, Outlet } from 'react-router-dom';
import AppFooter from './AppFooter.jsx';
import BrandMark from './BrandMark.jsx';
import PageTransition from './PageTransition.jsx';
import ThemeToggle from './ThemeToggle.jsx';

// Layout for public, mobile-first pages: glass sticky header, page, footer.
// Pages control their own width (the landing hero is full-bleed).
export default function PublicShell() {
  return (
    <Box
      data-testid="public-shell"
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
      }}
    >
      <AppBar
        position="sticky"
        sx={(theme) => ({
          backgroundColor: theme.app.glass.background,
          backdropFilter: 'saturate(180%) blur(12px)',
          WebkitBackdropFilter: 'saturate(180%) blur(12px)',
          borderBottom: `1px solid ${theme.app.glass.border}`,
          color: 'text.primary',
        })}
      >
        <Container maxWidth="lg" disableGutters>
          <Toolbar sx={{ gap: 1, px: { xs: 2, sm: 3 } }}>
            <BrandMark />
            <Box sx={{ flex: 1 }} />
            <Button
              component={RouterLink}
              to="/track"
              color="inherit"
              size="small"
              sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
            >
              Track a report
            </Button>
            <ThemeToggle />
          </Toolbar>
        </Container>
      </AppBar>
      <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
        <PageTransition>
          <Outlet />
        </PageTransition>
      </Box>
      <AppFooter />
    </Box>
  );
}
