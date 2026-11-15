import { Button, Card, Container } from '@mui/material';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homePathFor } from '../lib/roles.js';
import EmptyState from './EmptyState.jsx';
import { CardSkeleton } from './Skeletons.jsx';

// Wraps staff pages. `roles` lists who may see them (all signed-in staff when left out).
// - checking the session: skeleton, never a flash of the login page
// - not signed in: to /login, remembering where they were going
// - wrong role: to their own home page (a technician on /admin lands on /tech)
// The server still checks every request; this only decides what the screen shows.
export default function ProtectedRoute({ roles, children }) {
  const { user, status, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <Container maxWidth="xl" sx={{ py: 4 }} data-testid="auth-loading">
        <CardSkeleton />
      </Container>
    );
  }

  if (status === 'error') {
    return (
      <Container maxWidth="sm" sx={{ py: 6 }}>
        <Card>
          <EmptyState
            illustration="lost"
            title="Can't check your session"
            description="The server did not answer. Check your connection and try again."
            action={<Button onClick={() => retry()}>Try again</Button>}
          />
        </Card>
      </Container>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homePathFor(user)} replace />;
  }

  return children;
}
