import { Box } from '@mui/material';

// Spam trap (decision 0012): a field real people never see or reach. Bots that fill every
// input will fill this one, and the server rejects the report. It is moved off-screen rather
// than display:none, because some bots skip fields that are hidden that way. aria-hidden and
// tabIndex -1 keep it away from screen readers and the keyboard.
export default function Honeypot({ value, onChange }) {
  return (
    <Box
      aria-hidden="true"
      data-testid="honeypot"
      sx={{
        position: 'absolute',
        left: -10000,
        top: 'auto',
        width: 1,
        height: 1,
        overflow: 'hidden',
      }}
    >
      <label>
        Website
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </Box>
  );
}
