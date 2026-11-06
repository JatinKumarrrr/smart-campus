import { Box, Stack, Typography, useTheme } from '@mui/material';

// Simple line illustrations drawn with theme colours, so they follow light/dark and variant.
function Illustration({ name }) {
  const { palette } = useTheme();
  const soft = palette.tone.primary.bg;
  const line = palette.tone.primary.border;
  const strong = palette.primary.main;
  const paper = palette.background.paper;
  const muted = palette.divider;

  const common = { width: 160, height: 120, viewBox: '0 0 160 120', 'aria-hidden': true };

  if (name === 'search') {
    return (
      <svg {...common}>
        <ellipse cx="80" cy="108" rx="52" ry="6" fill={muted} />
        <rect
          x="30"
          y="18"
          width="84"
          height="72"
          rx="10"
          fill={paper}
          stroke={line}
          strokeWidth="2"
        />
        <rect x="42" y="32" width="44" height="6" rx="3" fill={soft} />
        <rect x="42" y="46" width="60" height="6" rx="3" fill={soft} />
        <rect x="42" y="60" width="36" height="6" rx="3" fill={soft} />
        <circle cx="106" cy="70" r="18" fill={paper} stroke={strong} strokeWidth="4" />
        <path d="M119 83 l14 14" stroke={strong} strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === 'lost') {
    return (
      <svg {...common}>
        <ellipse cx="80" cy="108" rx="52" ry="6" fill={muted} />
        <rect x="76" y="30" width="8" height="76" rx="3" fill={line} />
        <path d="M40 30 h62 l12 11 l-12 11 h-62 z" fill={soft} stroke={strong} strokeWidth="2" />
        <path d="M120 60 h-62 l-12 11 l12 11 h62 z" fill={paper} stroke={line} strokeWidth="2" />
        <text x="66" y="46" fontSize="14" fontWeight="800" fill={strong} fontFamily="inherit">
          404
        </text>
        <circle cx="92" cy="71" r="3" fill={line} />
        <circle cx="80" cy="71" r="3" fill={line} />
        <circle cx="68" cy="71" r="3" fill={line} />
      </svg>
    );
  }

  if (name === 'construction') {
    return (
      <svg {...common}>
        <ellipse cx="80" cy="108" rx="52" ry="6" fill={muted} />
        <path
          d="M80 22 l40 76 h-80 z"
          fill={soft}
          stroke={strong}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect
          x="60"
          y="62"
          width="40"
          height="8"
          rx="2"
          fill={paper}
          stroke={line}
          strokeWidth="2"
        />
        <rect
          x="52"
          y="80"
          width="56"
          height="8"
          rx="2"
          fill={paper}
          stroke={line}
          strokeWidth="2"
        />
        <circle cx="80" cy="44" r="4" fill={strong} />
      </svg>
    );
  }

  // 'inbox' — an empty tray.
  return (
    <svg {...common}>
      <ellipse cx="80" cy="108" rx="52" ry="6" fill={muted} />
      <rect
        x="44"
        y="14"
        width="72"
        height="50"
        rx="8"
        fill={paper}
        stroke={line}
        strokeWidth="2"
      />
      <rect x="56" y="28" width="40" height="6" rx="3" fill={soft} />
      <rect x="56" y="42" width="28" height="6" rx="3" fill={soft} />
      <path
        d="M26 62 l14 -14 h80 l14 14 v30 a8 8 0 0 1 -8 8 h-92 a8 8 0 0 1 -8 -8 z"
        fill={soft}
        stroke={strong}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M26 64 h34 a20 20 0 0 0 40 0 h34" fill="none" stroke={strong} strokeWidth="2.5" />
    </svg>
  );
}

// Shown whenever a list has nothing in it. `illustration`: inbox | search | lost | construction.
export default function EmptyState({
  title,
  description,
  action,
  illustration = 'inbox',
  titleComponent = 'h2',
}) {
  return (
    <Stack
      spacing={1.5}
      sx={{ alignItems: 'center', textAlign: 'center', py: { xs: 4, md: 6 }, px: 2 }}
    >
      <Box sx={{ mb: 1 }}>
        <Illustration name={illustration} />
      </Box>
      <Typography variant="h6" component={titleComponent}>
        {title}
      </Typography>
      {description && (
        <Typography color="text.secondary" sx={{ maxWidth: 420 }}>
          {description}
        </Typography>
      )}
      {action && (
        <Stack
          direction="row"
          spacing={1}
          sx={{ pt: 1, flexWrap: 'wrap', justifyContent: 'center', rowGap: 1 }}
        >
          {action}
        </Stack>
      )}
    </Stack>
  );
}
