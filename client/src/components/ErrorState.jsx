import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import { Box, Button, Stack, Typography } from '@mui/material';

// Shown when a list could not load: what failed, the reason, and Try again.
export default function ErrorState({ title = "Couldn't load this list", message, onRetry }) {
  return (
    <Stack
      role="alert"
      spacing={1.5}
      sx={{ alignItems: 'center', textAlign: 'center', py: { xs: 4, md: 6 }, px: 2 }}
    >
      <Box
        aria-hidden
        sx={(theme) => ({
          width: 56,
          height: 56,
          borderRadius: `${theme.app.radius.card}px`,
          display: 'grid',
          placeItems: 'center',
          bgcolor: theme.palette.tone.danger.bg,
          color: theme.palette.tone.danger.fg,
          border: `1px solid ${theme.palette.tone.danger.border}`,
        })}
      >
        <ErrorOutlineRounded />
      </Box>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {message && (
        <Typography color="text.secondary" sx={{ maxWidth: 420 }}>
          {message}
        </Typography>
      )}
      {onRetry && (
        <Button variant="outlined" startIcon={<RefreshRounded />} onClick={onRetry} sx={{ mt: 1 }}>
          Try again
        </Button>
      )}
    </Stack>
  );
}
