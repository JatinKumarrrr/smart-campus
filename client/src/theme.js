import { alpha, createTheme, getContrastRatio } from '@mui/material/styles';

// The design system from docs/DESIGN.md. This is the ONLY file allowed to contain colour
// values (ESLint blocks hex/rgb/hsl strings everywhere else in client/src).
//
// Three colour variants exist only while the project owner compares them on /styleguide.
// Once one is chosen, the other two are deleted (see decision 0003).

const FONT_FAMILY =
  '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// Status colours are shared by every variant so chips mean the same thing everywhere.
// `main` fills buttons and icons; `fg` is the text colour used on tinted backgrounds.
const STATUS = {
  light: {
    info: { main: '#0EA5E9', fg: '#0369A1' },
    success: { main: '#16A34A', fg: '#166534' },
    warning: { main: '#F59E0B', fg: '#92400E' },
    danger: { main: '#DC2626', fg: '#B91C1C' },
  },
  dark: {
    info: { main: '#38BDF8', fg: '#7DD3FC' },
    success: { main: '#22C55E', fg: '#4ADE80' },
    warning: { main: '#F59E0B', fg: '#FBBF24' },
    danger: { main: '#F87171', fg: '#FCA5A5' },
  },
};

const INK = { light: '#FFFFFF', dark: '#0B0F1A' };

export const variants = {
  indigoTeal: {
    label: 'Indigo + Teal',
    description: 'The current DESIGN.md palette: friendly, modern SaaS.',
    radius: { card: 12, control: 10 },
    light: {
      primary: '#4F46E5',
      accent: '#14B8A6',
      accentFg: '#0F766E',
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceAlt: '#F1F5F9',
      border: '#E2E8F0',
      text: '#0F172A',
      textSecondary: '#475569',
      textDisabled: '#94A3B8',
      shadow: {
        card: '0 1px 2px rgba(15,23,42,.06), 0 8px 24px rgba(15,23,42,.06)',
        cardHover: '0 2px 4px rgba(15,23,42,.06), 0 16px 32px rgba(15,23,42,.10)',
        popover: '0 4px 8px rgba(15,23,42,.08), 0 24px 48px rgba(15,23,42,.16)',
      },
    },
    dark: {
      primary: '#818CF8',
      accent: '#2DD4BF',
      accentFg: '#5EEAD4',
      bg: '#0B1120',
      surface: '#111827',
      surfaceAlt: '#162033',
      border: '#1F2937',
      text: '#F1F5F9',
      textSecondary: '#94A3B8',
      textDisabled: '#64748B',
      shadow: {
        card: '0 1px 2px rgba(0,0,0,.40), 0 8px 24px rgba(0,0,0,.30)',
        cardHover: '0 2px 4px rgba(0,0,0,.45), 0 16px 32px rgba(0,0,0,.45)',
        popover: '0 4px 8px rgba(0,0,0,.50), 0 24px 48px rgba(0,0,0,.55)',
      },
    },
  },
  midnight: {
    label: 'Midnight',
    description: 'Dark premium: near-black navy surfaces and one vivid violet accent.',
    radius: { card: 14, control: 10 },
    light: {
      primary: '#6D28D9',
      accent: '#8B5CF6',
      accentFg: '#6D28D9',
      bg: '#F5F6FA',
      surface: '#FFFFFF',
      surfaceAlt: '#EEF0F6',
      border: '#E1E4EE',
      text: '#0A0F1F',
      textSecondary: '#4A5168',
      textDisabled: '#9AA0B4',
      shadow: {
        card: '0 1px 2px rgba(10,15,31,.06), 0 8px 24px rgba(10,15,31,.07)',
        cardHover: '0 2px 4px rgba(10,15,31,.06), 0 16px 36px rgba(109,40,217,.14)',
        popover: '0 4px 8px rgba(10,15,31,.08), 0 24px 48px rgba(10,15,31,.18)',
      },
    },
    dark: {
      primary: '#A78BFA',
      accent: '#A78BFA',
      accentFg: '#C4B5FD',
      bg: '#05070D',
      surface: '#0C111D',
      surfaceAlt: '#121829',
      border: '#1B2233',
      text: '#EEF0F7',
      textSecondary: '#8E96AD',
      textDisabled: '#596179',
      shadow: {
        card: '0 0 0 1px rgba(255,255,255,.02), 0 8px 24px rgba(0,0,0,.55)',
        cardHover: '0 0 0 1px rgba(167,139,250,.35), 0 16px 40px rgba(0,0,0,.65)',
        popover: '0 0 0 1px rgba(255,255,255,.04), 0 24px 56px rgba(0,0,0,.70)',
      },
    },
  },
  cobaltGraphite: {
    label: 'Cobalt + Graphite',
    description: 'Sober enterprise: cobalt blue on cool zinc greys, tighter corners, flat depth.',
    radius: { card: 8, control: 6 },
    light: {
      primary: '#1D4ED8',
      accent: '#3F3F46',
      accentFg: '#3F3F46',
      bg: '#F4F4F5',
      surface: '#FFFFFF',
      surfaceAlt: '#F4F4F5',
      border: '#E4E4E7',
      text: '#18181B',
      textSecondary: '#52525B',
      textDisabled: '#A1A1AA',
      shadow: {
        card: '0 1px 2px rgba(24,24,27,.05)',
        cardHover: '0 1px 2px rgba(24,24,27,.05), 0 6px 16px rgba(24,24,27,.08)',
        popover: '0 2px 4px rgba(24,24,27,.06), 0 16px 32px rgba(24,24,27,.14)',
      },
    },
    dark: {
      primary: '#60A5FA',
      accent: '#D4D4D8',
      accentFg: '#D4D4D8',
      bg: '#09090B',
      surface: '#18181B',
      surfaceAlt: '#1F1F23',
      border: '#27272A',
      text: '#FAFAFA',
      textSecondary: '#A1A1AA',
      textDisabled: '#71717A',
      shadow: {
        card: '0 1px 2px rgba(0,0,0,.40)',
        cardHover: '0 1px 2px rgba(0,0,0,.40), 0 6px 16px rgba(0,0,0,.40)',
        popover: '0 2px 4px rgba(0,0,0,.50), 0 16px 32px rgba(0,0,0,.55)',
      },
    },
  },
};

export const DEFAULT_VARIANT = 'indigoTeal';
export const MODES = ['light', 'dark'];

// --- small colour helpers (kept here so components never handle raw colours) ---

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map((c) => c + c)
          .join('')
      : value;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

// Blend `color` onto `base` with the given weight (0 = base, 1 = color). Returns a solid hex,
// so contrast can be measured exactly.
export function mix(color, base, weight) {
  const a = hexToRgb(color);
  const b = hexToRgb(base);
  const out = a.map((c, i) => Math.round(c * weight + b[i] * (1 - weight)));
  return `#${out.map((c) => c.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

// Pick whichever ink (white or near-black) reads best on a filled background.
function inkOn(background) {
  return getContrastRatio(INK.light, background) >= getContrastRatio(INK.dark, background)
    ? INK.light
    : INK.dark;
}

function tone(main, fg, surface, mode) {
  return {
    main,
    fg,
    bg: mix(main, surface, mode === 'dark' ? 0.18 : 0.12),
    border: mix(main, surface, mode === 'dark' ? 0.4 : 0.32),
  };
}

export function createAppTheme({ mode = 'light', variant = DEFAULT_VARIANT } = {}) {
  const v = variants[variant] ?? variants[DEFAULT_VARIANT];
  const t = v[mode] ?? v.light;
  const s = STATUS[mode] ?? STATUS.light;
  const { card: cardRadius, control: controlRadius } = v.radius;

  const tones = {
    neutral: tone(t.textSecondary, t.textSecondary, t.surface, mode),
    primary: tone(t.primary, t.primary, t.surface, mode),
    accent: tone(t.accent, t.accentFg, t.surface, mode),
    info: tone(s.info.main, s.info.fg, t.surface, mode),
    success: tone(s.success.main, s.success.fg, t.surface, mode),
    warning: tone(s.warning.main, s.warning.fg, t.surface, mode),
    danger: tone(s.danger.main, s.danger.fg, t.surface, mode),
  };

  const shadows = [
    'none',
    t.shadow.card,
    t.shadow.card,
    t.shadow.cardHover,
    t.shadow.cardHover,
    ...Array(20).fill(t.shadow.popover),
  ];

  return createTheme({
    palette: {
      mode,
      primary: { main: t.primary, contrastText: inkOn(t.primary) },
      secondary: { main: t.accent, contrastText: inkOn(t.accent) },
      info: { main: s.info.main, contrastText: inkOn(s.info.main) },
      success: { main: s.success.main, contrastText: inkOn(s.success.main) },
      warning: { main: s.warning.main, contrastText: inkOn(s.warning.main) },
      error: { main: s.danger.main, contrastText: inkOn(s.danger.main) },
      background: { default: t.bg, paper: t.surface },
      text: { primary: t.text, secondary: t.textSecondary, disabled: t.textDisabled },
      divider: t.border,
      action: {
        hover: alpha(t.text, 0.05),
        selected: alpha(t.primary, mode === 'dark' ? 0.18 : 0.1),
        focus: alpha(t.primary, 0.16),
      },
      surfaceAlt: t.surfaceAlt,
      tone: tones,
      ink: INK,
    },
    shape: { borderRadius: controlRadius },
    shadows,
    typography: {
      fontFamily: FONT_FAMILY,
      h1: { fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 },
      h2: { fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.15 },
      h3: { fontSize: '1.625rem', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2 },
      h4: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.25 },
      h5: { fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.01em' },
      h6: { fontSize: '1.0625rem', fontWeight: 700, letterSpacing: '-0.01em' },
      subtitle1: { fontWeight: 600 },
      subtitle2: { fontWeight: 600 },
      overline: { fontWeight: 700, letterSpacing: '0.08em' },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
    },
    // Values that are not part of MUI's palette but still come from the theme.
    app: {
      variant,
      radius: { card: cardRadius, control: controlRadius, chip: 999 },
      shadow: t.shadow,
      glass: {
        background: alpha(t.surface, mode === 'dark' ? 0.7 : 0.75),
        border: alpha(t.border, 0.8),
      },
      mesh: [
        `radial-gradient(60% 60% at 12% 8%, ${alpha(t.primary, mode === 'dark' ? 0.22 : 0.16)} 0%, transparent 70%)`,
        `radial-gradient(50% 55% at 90% 4%, ${alpha(t.accent, mode === 'dark' ? 0.16 : 0.14)} 0%, transparent 70%)`,
        `radial-gradient(60% 50% at 50% 110%, ${alpha(s.info.main, 0.08)} 0%, transparent 70%)`,
      ].join(', '),
      sidebar: { expanded: 248, collapsed: 76 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
          },
          '::selection': { backgroundColor: alpha(t.primary, 0.25) },
          ':focus-visible': { outline: `2px solid ${t.primary}`, outlineOffset: 2 },
          // Respect the operating system's "reduce motion" setting for every CSS animation,
          // including MUI's own transitions. Motion animations follow <MotionConfig>.
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': {
              animationDuration: '0.01ms !important',
              animationIterationCount: '1 !important',
              transitionDuration: '0.01ms !important',
              scrollBehavior: 'auto !important',
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: { root: { backgroundImage: 'none' } },
      },
      MuiCard: {
        defaultProps: { elevation: 1 },
        styleOverrides: {
          root: {
            borderRadius: cardRadius,
            border: `1px solid ${t.border}`,
            transition: 'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
          },
        },
        variants: [
          {
            // <Card variant="lift"> — used for clickable / showcase cards.
            props: { variant: 'lift' },
            style: {
              boxShadow: t.shadow.card,
              '&:hover': { transform: 'translateY(-2px)', boxShadow: t.shadow.cardHover },
            },
          },
        ],
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: controlRadius,
            minHeight: 40,
            paddingInline: 16,
            transition:
              'transform 120ms ease, background-color 150ms ease, box-shadow 150ms ease, border-color 150ms ease',
            '&:active': { transform: 'scale(0.97)' },
          },
          sizeLarge: { minHeight: 48, paddingInline: 22, fontSize: '1rem' },
          sizeSmall: { minHeight: 32, paddingInline: 12 },
          outlined: { borderColor: t.border },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: controlRadius,
            transition: 'transform 120ms ease, background-color 150ms ease',
            '&:active': { transform: 'scale(0.92)' },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600, borderColor: t.border },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 999, fontWeight: 600 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: controlRadius,
            backgroundColor: t.surface,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: t.border },
          },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'inherit' },
      },
      MuiDialog: {
        styleOverrides: { paper: { borderRadius: cardRadius, border: `1px solid ${t.border}` } },
      },
      MuiMenu: {
        styleOverrides: { paper: { borderRadius: controlRadius, border: `1px solid ${t.border}` } },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: t.text,
            color: t.surface,
            fontSize: '0.75rem',
            fontWeight: 600,
            borderRadius: 6,
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: t.border },
          head: {
            fontWeight: 700,
            color: t.textSecondary,
            backgroundColor: t.surfaceAlt,
            fontSize: '0.8125rem',
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: { '&.MuiTableRow-hover:hover': { backgroundColor: alpha(t.primary, 0.05) } },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: { borderRadius: 999, height: 8, backgroundColor: t.surfaceAlt },
          bar: { borderRadius: 999 },
        },
      },
      MuiSkeleton: {
        defaultProps: { animation: 'wave' },
        styleOverrides: { root: { backgroundColor: alpha(t.text, mode === 'dark' ? 0.1 : 0.07) } },
      },
      MuiDrawer: {
        styleOverrides: { paper: { backgroundImage: 'none', borderColor: t.border } },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: controlRadius,
            '&.Mui-selected': {
              backgroundColor: alpha(t.primary, mode === 'dark' ? 0.18 : 0.1),
              color: t.primary,
              '& .MuiListItemIcon-root': { color: t.primary },
            },
          },
        },
      },
      MuiLink: {
        defaultProps: { underline: 'hover' },
        styleOverrides: { root: { fontWeight: 600 } },
      },
    },
  });
}

// Light theme with the default variant, for code that only needs a static theme.
const theme = createAppTheme();
export default theme;
