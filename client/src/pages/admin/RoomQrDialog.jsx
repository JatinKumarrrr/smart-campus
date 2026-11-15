import DownloadRounded from '@mui/icons-material/DownloadRounded';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { errorMessage } from '../../api/auth.js';
import { fetchRoomQr } from '../../api/masterData.js';
import ErrorState from '../../components/ErrorState.jsx';

// The QR code for one room (SDLC §17 #12 "QR per room"), from GET /api/rooms/:id/qr.
export default function RoomQrDialog({ room, onClose }) {
  const titleId = useId();
  const name = `${room.block.code}-${room.number}`;
  const query = useQuery({ queryKey: ['room-qr', room.id], queryFn: () => fetchRoomQr(room.id) });

  return (
    <Dialog open onClose={onClose} aria-labelledby={titleId} fullWidth maxWidth="xs">
      <DialogTitle id={titleId} sx={{ fontWeight: 700 }}>
        QR code · room {name}
      </DialogTitle>
      <DialogContent>
        {query.isPending && (
          <Stack spacing={2} role="status" aria-busy="true" aria-label="Loading QR code">
            <Skeleton variant="rounded" width={240} height={240} sx={{ mx: 'auto' }} />
            <Skeleton width="80%" sx={{ mx: 'auto' }} />
          </Stack>
        )}
        {query.isError && (
          <ErrorState
            title="Couldn't load the QR code"
            message={errorMessage(query.error)}
            onRetry={() => query.refetch()}
          />
        )}
        {query.data && (
          <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center' }}>
            {/* QR codes stay black on white in both themes, so phones can scan them. */}
            <Box
              component="img"
              src={query.data.pngDataUrl}
              alt={`QR code for room ${name}`}
              sx={{ width: 240, height: 240, borderRadius: 2, bgcolor: 'common.white', p: 1 }}
            />
            <Typography variant="body2" color="text.secondary">
              {room.label}
            </Typography>
            <Link
              href={query.data.url}
              target="_blank"
              rel="noopener noreferrer"
              variant="body2"
              sx={{ overflowWrap: 'anywhere' }}
            >
              {query.data.url}
            </Link>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button onClick={onClose} color="inherit">
          Close
        </Button>
        {query.data && (
          <Button
            variant="contained"
            startIcon={<DownloadRounded />}
            href={query.data.pngDataUrl}
            download={`room-${name}-qr.png`}
          >
            Download PNG
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
