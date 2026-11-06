import { getContrastRatio } from '@mui/material/styles';
import { describe, expect, it } from 'vitest';
import { createAppTheme, DEFAULT_VARIANT, mix, MODES, variants } from './theme.js';

const AA_TEXT = 4.5;

const combos = Object.keys(variants).flatMap((variant) =>
  MODES.map((mode) => ({ variant, mode, theme: createAppTheme({ variant, mode }) })),
);

describe('theme', () => {
  it('defaults to light mode with the Indigo + Teal variant', () => {
    const theme = createAppTheme();
    expect(theme.palette.mode).toBe('light');
    expect(theme.app.variant).toBe(DEFAULT_VARIANT);
    expect(theme.palette.primary.main).toBe('#4F46E5');
    expect(theme.palette.background.default).toBe('#F8FAFC');
  });

  it('uses the DESIGN.md dark tokens for Indigo + Teal', () => {
    const theme = createAppTheme({ mode: 'dark', variant: 'indigoTeal' });
    expect(theme.palette.primary.main).toBe('#818CF8');
    expect(theme.palette.background.default).toBe('#0B1120');
    expect(theme.palette.background.paper).toBe('#111827');
    expect(theme.palette.divider).toBe('#1F2937');
  });

  it('uses Plus Jakarta Sans', () => {
    expect(createAppTheme().typography.fontFamily).toMatch(/^"Plus Jakarta Sans"/);
  });

  it('falls back to the default variant for an unknown name', () => {
    expect(createAppTheme({ variant: 'nope' }).palette.primary.main).toBe('#4F46E5');
  });

  it('mixes colours as solid hex', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix('#4F46E5', '#FFFFFF', 0)).toBe('#FFFFFF');
  });
});

// WCAG 2.1 AA: normal text needs a contrast ratio of at least 4.5:1.
describe.each(combos)('contrast: $variant / $mode', ({ theme }) => {
  const { palette } = theme;
  const surfaces = {
    background: palette.background.default,
    surface: palette.background.paper,
  };

  it.each(Object.entries(surfaces))('text is readable on %s', (_, surface) => {
    expect(getContrastRatio(palette.text.primary, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(getContrastRatio(palette.text.secondary, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    // Primary is used for links and selected nav text.
    expect(getContrastRatio(palette.primary.main, surface)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(['primary', 'secondary', 'success', 'warning', 'error', 'info'])(
    'button text is readable on %s',
    (key) => {
      expect(getContrastRatio(palette[key].contrastText, palette[key].main)).toBeGreaterThanOrEqual(
        AA_TEXT,
      );
    },
  );

  it.each(Object.keys(palette.tone))('%s chip text is readable', (key) => {
    const tone = palette.tone[key];
    // On the chip's own tint, and on a plain surface (e.g. trend text, overdue labels).
    expect(getContrastRatio(tone.fg, tone.bg)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(getContrastRatio(tone.fg, palette.background.paper)).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
