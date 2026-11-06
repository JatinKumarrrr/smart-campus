import { Box, Card, CardContent, Skeleton, Stack } from '@mui/material';

// Loading placeholders. Pages show these while data loads, never a blank screen.
// Each one is announced once as "Loading" to screen readers.

function Busy({ label = 'Loading', children, ...rest }) {
  return (
    <Box role="status" aria-busy="true" aria-label={label} {...rest}>
      {children}
    </Box>
  );
}

export function StatCardSkeleton({ count = 4 }) {
  return (
    <Busy
      label="Loading statistics"
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: `repeat(${count}, 1fr)` },
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <CardContent>
            <Skeleton variant="rounded" width={40} height={40} />
            <Skeleton width="50%" sx={{ mt: 2 }} />
            <Skeleton width="35%" height={40} />
          </CardContent>
        </Card>
      ))}
    </Busy>
  );
}

export function CardSkeleton({ count = 3 }) {
  return (
    <Busy
      label="Loading cards"
      sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}
    >
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <CardContent>
            <Skeleton width="60%" height={28} />
            <Skeleton width="90%" />
            <Skeleton width="75%" />
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
              <Skeleton variant="rounded" width={72} height={24} sx={{ borderRadius: 999 }} />
              <Skeleton variant="rounded" width={56} height={24} sx={{ borderRadius: 999 }} />
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Busy>
  );
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <Busy label="Loading list">
      <Stack spacing={2}>
        {Array.from({ length: rows }, (_, i) => (
          <Stack key={i} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Skeleton variant="circular" width={36} height={36} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width="45%" />
              <Skeleton width="70%" />
            </Box>
          </Stack>
        ))}
      </Stack>
    </Busy>
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }) {
  return (
    <Busy label="Loading table">
      <Card>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gap: 2,
            px: 2,
            py: 1.5,
            bgcolor: 'surfaceAlt',
          }}
        >
          {Array.from({ length: columns }, (_, i) => (
            <Skeleton key={i} width="60%" />
          ))}
        </Box>
        {Array.from({ length: rows }, (_, r) => (
          <Box
            key={r}
            sx={{
              display: 'grid',
              gridTemplateColumns: `repeat(${columns}, 1fr)`,
              gap: 2,
              px: 2,
              py: 1.5,
              borderTop: 1,
              borderColor: 'divider',
            }}
          >
            {Array.from({ length: columns }, (_, c) => (
              <Skeleton key={c} width={c === 0 ? '80%' : '55%'} />
            ))}
          </Box>
        ))}
      </Card>
    </Busy>
  );
}
