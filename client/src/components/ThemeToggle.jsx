import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import { IconButton, Tooltip } from '@mui/material';
import { useThemeSettings } from '../context/ThemeSettings.jsx';

// Switches between light and dark. The choice is remembered per browser; until the user
// picks, the app follows the operating system setting.
export default function ThemeToggle() {
  const { mode, setModePreference } = useThemeSettings();
  const next = mode === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${next} mode`;

  return (
    <Tooltip title={label}>
      <IconButton aria-label={label} onClick={() => setModePreference(next)} color="inherit">
        {mode === 'dark' ? <LightModeOutlined /> : <DarkModeOutlined />}
      </IconButton>
    </Tooltip>
  );
}
