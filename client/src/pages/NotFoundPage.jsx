import HomeRounded from '@mui/icons-material/HomeRounded';
import ManageSearchRounded from '@mui/icons-material/ManageSearchRounded';
import { Button, Container } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';

// Catch-all for unknown URLs, shown inside PublicShell.
export default function NotFoundPage() {
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, md: 8 } }}>
      <EmptyState
        illustration="lost"
        titleComponent="h1"
        title="Page not found"
        description="This link may be old or mistyped. If you scanned a QR code, try scanning it again."
        action={
          <>
            <Button component={RouterLink} to="/" variant="contained" startIcon={<HomeRounded />}>
              Go to the home page
            </Button>
            <Button
              component={RouterLink}
              to="/track"
              variant="outlined"
              color="inherit"
              startIcon={<ManageSearchRounded />}
            >
              Track a report
            </Button>
          </>
        }
      />
    </Container>
  );
}
