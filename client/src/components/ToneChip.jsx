import { Chip } from '@mui/material';

// Base for every coloured chip. Colours come from theme.palette.tone, and the chip always
// carries an icon and text, so colour is never the only signal.
export default function ToneChip({ tone = 'neutral', icon, label, size = 'small', sx, ...rest }) {
  return (
    <Chip
      size={size}
      icon={icon}
      label={label}
      sx={[
        (theme) => ({
          color: theme.palette.tone[tone].fg,
          backgroundColor: theme.palette.tone[tone].bg,
          border: `1px solid ${theme.palette.tone[tone].border}`,
          '& .MuiChip-icon': { color: 'inherit', fontSize: size === 'small' ? 16 : 18, ml: 0.75 },
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...rest}
    />
  );
}
