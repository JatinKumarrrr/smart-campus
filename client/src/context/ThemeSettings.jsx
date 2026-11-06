import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { MotionConfig } from 'motion/react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { readStored, writeStored } from '../lib/storage.js';
import { createAppTheme } from '../theme.js';

export const MODE_KEY = 'sc.themeMode';
const MODE_PREFERENCES = ['system', 'light', 'dark'];

const ThemeSettingsContext = createContext(null);

// Holds the colour mode (system / light / dark), remembers it per browser, and provides the
// MUI theme plus Motion's reduced-motion setting to the app.
export function ThemeSettingsProvider({ children }) {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
  const [modePreference, setModePreferenceState] = useState(() =>
    readStored(MODE_KEY, 'system', MODE_PREFERENCES),
  );

  const mode = modePreference === 'system' ? (prefersDark ? 'dark' : 'light') : modePreference;

  const setModePreference = useCallback((value) => {
    setModePreferenceState(value);
    writeStored(MODE_KEY, value);
  }, []);

  const theme = useMemo(() => createAppTheme({ mode }), [mode]);

  const value = useMemo(
    () => ({ mode, modePreference, setModePreference }),
    [mode, modePreference, setModePreference],
  );

  return (
    <ThemeSettingsContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </ThemeProvider>
    </ThemeSettingsContext.Provider>
  );
}

export function useThemeSettings() {
  const context = useContext(ThemeSettingsContext);
  if (!context) {
    throw new Error('useThemeSettings must be used inside <ThemeSettingsProvider>');
  }
  return context;
}
