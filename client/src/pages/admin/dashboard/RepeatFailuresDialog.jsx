import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  List,
  ListItem,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { errorMessage } from '../../../api/auth.js';
import EmptyState from '../../../components/EmptyState.jsx';
import ErrorState from '../../../components/ErrorState.jsx';
import { ListSkeleton } from '../../../components/Skeletons.jsx';
import { useRepeatFailures } from '../../../hooks/useDashboard.js';

// The assets behind the "Repeat-failure assets" card (GET /api/analytics/repeat-failures),
// each linking to its asset page. Loads only while open.
export default function RepeatFailuresDialog({ open, onClose }) {
  const query = useRepeatFailures({ enabled: open });

  let body;
  if (query.isPending) body = <ListSkeleton rows={3} />;
  else if (query.isError)
    body = (
      <ErrorState
        title="Couldn't load the assets"
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  else if (query.data.length === 0)
    body = (
      <EmptyState
        title="No repeat failures"
        description="No asset is flagged by the 90-day rule right now."
      />
    );
  else
    body = (
      <List disablePadding>
        {query.data.map((item) => (
          <ListItem key={item.asset.id} disableGutters divider sx={{ display: 'block', py: 1.5 }}>
            <Link
              component={RouterLink}
              to={`/assets/${item.asset.id}`}
              underline="hover"
              sx={{ fontWeight: 700 }}
            >
              {item.asset.assetCode}
            </Link>
            <Typography variant="body2" color="text.secondary">
              {item.asset.name} · Block {item.asset.room.block.code} · Room {item.asset.room.number}
            </Typography>
            {item.reasons.map((reason) => (
              <Typography key={reason} variant="body2" sx={{ mt: 0.5 }}>
                {reason}
              </Typography>
            ))}
          </ListItem>
        ))}
      </List>
    );

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Repeat-failure assets</DialogTitle>
      <DialogContent>{body}</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
