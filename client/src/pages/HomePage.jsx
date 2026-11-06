import { Alert, Box, Skeleton, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../api/health.js';

function ApiStatus() {
  const { data, isPending } = useQuery({ queryKey: ['health'], queryFn: fetchHealth });

  if (isPending) {
    return <Skeleton data-testid="api-status-loading" width={160} height={48} />;
  }
  if (data?.status === 'ok') {
    return <Alert severity="success">API OK</Alert>;
  }
  return <Alert severity="error">API unavailable</Alert>;
}

export default function HomePage() {
  return (
    <Box sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Smart Campus
      </Typography>
      <ApiStatus />
    </Box>
  );
}
