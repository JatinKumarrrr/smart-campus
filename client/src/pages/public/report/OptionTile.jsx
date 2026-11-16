import { Box } from '@mui/material';

// A large tappable choice that is a real radio button underneath (keyboard arrows and screen
// readers work). The radio itself is visually hidden; the tile shows the selected state with a
// border, a tint and the check ring, never colour alone (the ring is a shape).
export default function OptionTile({ name, value, checked, onChange, children, minHeight = 72 }) {
  return (
    <Box
      component="label"
      sx={(theme) => ({
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        minHeight,
        p: 1.5,
        cursor: 'pointer',
        borderRadius: `${theme.app.radius.card}px`,
        border: `2px solid ${checked ? theme.palette.primary.main : theme.palette.divider}`,
        backgroundColor: checked ? theme.palette.tone.primary.bg : theme.palette.background.paper,
        boxShadow: checked ? theme.app.shadow.card : 'none',
        transition: 'border-color 150ms, background-color 150ms, transform 100ms',
        '&:active': { transform: 'scale(0.985)' },
        '&:has(input:focus-visible)': {
          outline: `3px solid ${theme.palette.primary.main}`,
          outlineOffset: 2,
        },
      })}
    >
      <Box
        component="input"
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        sx={{
          position: 'absolute',
          opacity: 0,
          width: 1,
          height: 1,
          m: 0,
          pointerEvents: 'none',
        }}
      />
      {children}
      <Box
        aria-hidden
        sx={(theme) => ({
          ml: 'auto',
          flexShrink: 0,
          width: 20,
          height: 20,
          borderRadius: '50%',
          border: `2px solid ${checked ? theme.palette.primary.main : theme.palette.text.secondary}`,
          display: 'grid',
          placeItems: 'center',
          '&::after': {
            content: '""',
            width: 10,
            height: 10,
            borderRadius: '50%',
            backgroundColor: theme.palette.primary.main,
            transform: checked ? 'scale(1)' : 'scale(0)',
            transition: 'transform 150ms',
          },
        })}
      />
    </Box>
  );
}
