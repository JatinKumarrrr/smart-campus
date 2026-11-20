import { getContrastRatio } from '@mui/material/styles';
import { describe, expect, it } from 'vitest';
import { createAppTheme, mix, MODES, PRINT } from './theme.js';

const AA_TEXT = 4.5;

const combos = MODES.map((mode) => ({ mode, theme: createAppTheme({ mode }) }));

describe('theme', () => {
  it('defaults to light mode with the Midnight light tokens', () => {
    const theme = createAppTheme();
    expect(theme.palette.mode).toBe('light');
    expect(theme.palette.primary.main).toBe('#6D28D9');
    expect(theme.palette.background.default).toBe('#F5F6FA');
    expect(theme.palette.background.paper).toBe('#FFFFFF');
  });

  it('uses the Midnight dark tokens', () => {
    const theme = createAppTheme({ mode: 'dark' });
    expect(theme.palette.primary.main).toBe('#A78BFA');
    expect(theme.palette.background.default).toBe('#05070D');
    expect(theme.palette.background.paper).toBe('#0C111D');
    expect(theme.palette.divider).toBe('#1B2233');
  });

  it('uses the DESIGN.md radius: 14px cards, 10px controls, 999px chips', () => {
    const theme = createAppTheme();
    expect(theme.app.radius).toEqual({ card: 14, control: 10, chip: 999 });
  });

  it('uses Plus Jakarta Sans', () => {
    expect(createAppTheme().typography.fontFamily).toMatch(/^"Plus Jakarta Sans"/);
  });

  it('prints black on white in both modes, with readable small print (P1-T6)', () => {
    for (const mode of MODES) {
      expect(createAppTheme({ mode }).app.print).toEqual(PRINT);
    }
    expect(PRINT.paper).toBe('#FFFFFF');
    expect(PRINT.ink).toBe('#000000');
    expect(getContrastRatio(PRINT.muted, PRINT.paper)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('mixes colours as solid hex', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix('#4F46E5', '#FFFFFF', 0)).toBe('#FFFFFF');
  });
});

// WCAG 2.1 AA: normal text needs a contrast ratio of at least 4.5:1.
describe.each(combos)('contrast: $mode mode', ({ theme }) => {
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

  // P4-T2: the room heatmap prints the room number and count on every step.
  it.each([0, 1, 2, 3, 4])('heatmap step %i text is readable', (step) => {
    const cell = theme.app.heatmap[step];
    expect(getContrastRatio(cell.fg, cell.bg)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('heatmap steps get stronger from 0 to 4', () => {
    const paper = palette.background.paper;
    const contrasts = theme.app.heatmap.slice(1).map((cell) => getContrastRatio(cell.bg, paper));
    expect(contrasts).toEqual([...contrasts].sort((a, b) => a - b));
  });

  // WCAG 1.4.11: chart lines (non-text) need at least 3:1 against the card.
  it('trend chart lines stand out from the card', () => {
    const paper = palette.background.paper;
    expect(getContrastRatio(theme.app.chart.created, paper)).toBeGreaterThanOrEqual(3);
    expect(getContrastRatio(theme.app.chart.resolved, paper)).toBeGreaterThanOrEqual(3);
    expect(getContrastRatio(theme.app.chart.axis, paper)).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
