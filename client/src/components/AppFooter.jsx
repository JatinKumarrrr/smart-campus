import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import { Box, Container, Skeleton, Stack, Tooltip, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../api/health.js';
import ToneChip from './ToneChip.jsx';

// "Demo data" label required by SDLC report section 17.
export function DemoDataLabel() {
  return (
    <Tooltip title="Every name, room and ticket in this app is made-up demo data.">
      <ToneChip tone="accent" icon={<ScienceOutlined />} label="Demo data" tabIndex={0} />
    </Tooltip>
  );
}

// Small API connection check from GET /api/health.
export function ApiStatusChip() {
  const { data, isPending } = useQuery({ queryKey: ['health'], queryFn: fetchHealth });

  if (isPending) {
    return (
      <Skeleton
        data-testid="api-status-loading"
        variant="rounded"
        width={84}
        height={24}
        sx={{ borderRadius: 999 }}
      />
    );
  }
  if (data?.status === 'ok') {
    return <ToneChip tone="success" icon={<CheckCircleRounded />} label="API OK" />;
  }
  return <ToneChip tone="danger" icon={<ErrorOutlineRounded />} label="API unavailable" />;
}

export default function AppFooter({ maxWidth = 'lg' }) {
  return (
    <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider', py: 2.5, mt: 'auto' }}>
      <Container maxWidth={maxWidth}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between' }}
        >
          <Typography variant="body2" color="text.secondary">
            Smart Campus · Maintenance reporting for campus facilities
          </Typography>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <DemoDataLabel />
            <ApiStatusChip />
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
