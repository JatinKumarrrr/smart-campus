import { Box, Stack, Typography } from '@mui/material';

// Title block at the top of a page: optional eyebrow, title (an h1 by default), subtitle and
// actions. Actions wrap under the title on small screens.
export default function PageHeader({ eyebrow, title, subtitle, actions, component = 'h1' }) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={{ alignItems: { xs: 'stretch', sm: 'flex-end' }, justifyContent: 'space-between', mb: 3 }}
    >
      <Box sx={{ minWidth: 0 }}>
        {eyebrow && (
          <Typography variant="overline" color="primary" component="p" sx={{ lineHeight: 2 }}>
            {eyebrow}
          </Typography>
        )}
        <Typography
          variant="h4"
          component={component}
          sx={{ fontSize: { xs: '1.5rem', md: '1.75rem' }, overflowWrap: 'anywhere' }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: 720 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: 'wrap', rowGap: 1 }}>
          {actions}
        </Stack>
      )}
    </Stack>
  );
}
