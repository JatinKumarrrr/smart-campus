import LockOutlined from '@mui/icons-material/LockOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  IconButton,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { errorMessage } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { homePathFor, safeInternalPath } from '../lib/roles.js';

function SessionCheckSkeleton() {
  return (
    <Stack spacing={2} role="status" aria-busy="true" aria-label="Checking your session">
      <Skeleton variant="rounded" height={56} />
      <Skeleton variant="rounded" height={56} />
      <Skeleton variant="rounded" height={48} />
    </Stack>
  );
}

// Staff login (SDLC section 17, screen 6). Wrong passwords show the server's own message.
export default function LoginPage() {
  const { user, status, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [touched, setTouched] = useState(false);

  // Already signed in: go to the page they were heading for, or their home page.
  if (user) {
    return <Navigate to={safeInternalPath(location.state?.from) ?? homePathFor(user)} replace />;
  }

  const emailMissing = touched && email.trim() === '';
  const passwordMissing = touched && password === '';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched(true);
    setServerError('');
    if (email.trim() === '' || password === '') return;
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      // On success `user` is set and the redirect above runs on the next render.
    } catch (error) {
      setServerError(errorMessage(error));
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={(theme) => ({
        display: 'grid',
        placeItems: 'center',
        minHeight: { xs: 'calc(100dvh - 120px)', md: 'calc(100dvh - 160px)' },
        px: 2,
        py: { xs: 4, md: 6 },
        backgroundImage: theme.app.mesh,
      })}
    >
      <Card
        sx={(theme) => ({
          width: '100%',
          maxWidth: 440,
          p: { xs: 3, sm: 4 },
          boxShadow: theme.app.shadow.card,
        })}
      >
        <Stack spacing={3}>
          <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
            <Box
              aria-hidden
              sx={(theme) => ({
                width: 48,
                height: 48,
                borderRadius: `${theme.app.radius.control}px`,
                display: 'grid',
                placeItems: 'center',
                bgcolor: theme.palette.tone.primary.bg,
                color: theme.palette.tone.primary.fg,
              })}
            >
              <LockOutlined />
            </Box>
            <Box>
              <Typography component="h1" variant="h4" sx={{ fontWeight: 800 }}>
                Staff login
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                Sign in to manage assets and work on tickets.
              </Typography>
            </Box>
          </Stack>

          {status === 'loading' ? (
            <SessionCheckSkeleton />
          ) : (
            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Stack spacing={2.5}>
                {serverError && (
                  <Alert severity="error" role="alert">
                    {serverError}
                  </Alert>
                )}
                <TextField
                  label="Email"
                  type="email"
                  name="email"
                  autoComplete="username"
                  autoFocus
                  fullWidth
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={submitting}
                  error={emailMissing}
                  helperText={emailMissing ? 'Enter your email.' : ' '}
                />
                <TextField
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  fullWidth
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={submitting}
                  error={passwordMissing}
                  helperText={passwordMissing ? 'Enter your password.' : ' '}
                  slotProps={{
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            edge="end"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            onClick={() => setShowPassword((value) => !value)}
                            disabled={submitting}
                          >
                            {showPassword ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  disabled={submitting}
                  startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : null}
                  sx={{ minHeight: 48 }}
                >
                  {submitting ? 'Signing in…' : 'Sign in'}
                </Button>
              </Stack>
            </Box>
          )}
        </Stack>
      </Card>
    </Box>
  );
}
