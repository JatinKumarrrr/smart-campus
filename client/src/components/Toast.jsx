import { Alert, Snackbar } from '@mui/material';

// A short message at the bottom of the screen after an action ("Block 32 saved.").
// `toast` is { message, severity } or null.
export default function Toast({ toast, onClose }) {
  return (
    <Snackbar
      open={Boolean(toast)}
      autoHideDuration={4000}
      onClose={(event, reason) => reason !== 'clickaway' && onClose()}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      {toast ? (
        <Alert
          severity={toast.severity ?? 'success'}
          variant="filled"
          onClose={onClose}
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      ) : undefined}
    </Snackbar>
  );
}
