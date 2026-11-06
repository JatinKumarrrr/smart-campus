import QrCode2Rounded from '@mui/icons-material/QrCode2Rounded';
import { Box, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

// Logo tile plus the product name. `compact` hides the name (collapsed sidebar).
export default function BrandMark({ to = '/', label = 'Smart Campus', tag, compact = false }) {
  return (
    <Stack
      component={RouterLink}
      to={to}
      direction="row"
      spacing={1.25}
      aria-label={compact ? label : undefined}
      sx={{ alignItems: 'center', color: 'text.primary', textDecoration: 'none', minWidth: 0 }}
    >
      <Box
        aria-hidden
        sx={(theme) => ({
          width: 34,
          height: 34,
          borderRadius: `${theme.app.radius.control}px`,
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          boxShadow: theme.app.shadow.card,
        })}
      >
        <QrCode2Rounded sx={{ fontSize: 22 }} />
      </Box>
      {!compact && (
        <Typography
          component="span"
          sx={{
            fontWeight: 800,
            fontSize: '1.0625rem',
            letterSpacing: '-0.02em',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
          {tag && (
            <Typography
              component="span"
              sx={{ ml: 0.75, fontWeight: 700, fontSize: '0.75rem', color: 'text.secondary' }}
            >
              {tag}
            </Typography>
          )}
        </Typography>
      )}
    </Stack>
  );
}
