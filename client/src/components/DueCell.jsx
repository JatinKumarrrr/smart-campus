import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Stack, Typography } from '@mui/material';
import { OPEN_STATUSES } from '../api/tickets.js';
import { durationText, formatDateTime, formatDateTimeIst } from '../lib/dates.js';

// Due time of a ticket (SDLC §14.2). `ist` shows the tooltip time in IST (the /tech page). Overdue shows a warning icon and the words "Overdue by",
// so colour is never the only signal (DESIGN.md). Closed, resolved and rejected tickets have
// no due time to show.
export default function DueCell({ ticket, now = Date.now(), ist = false }) {
  if (!OPEN_STATUSES.includes(ticket.status) || !ticket.dueAt) {
    return (
      <Typography variant="body2" color="text.secondary">
        —
      </Typography>
    );
  }
  const left = new Date(ticket.dueAt).getTime() - now;
  const overdue = ticket.overdue ?? left < 0;
  const Icon = overdue ? WarningAmberRounded : ScheduleRounded;
  return (
    <Stack
      direction="row"
      spacing={0.75}
      sx={{ alignItems: 'center', whiteSpace: 'nowrap' }}
      title={ist ? formatDateTimeIst(ticket.dueAt) : formatDateTime(ticket.dueAt)}
    >
      <Icon
        aria-hidden
        fontSize="small"
        sx={(theme) => ({
          color: overdue ? theme.palette.tone.danger.fg : theme.palette.text.secondary,
        })}
      />
      <Typography
        variant="body2"
        sx={(theme) => ({
          fontWeight: overdue ? 700 : 400,
          color: overdue ? theme.palette.tone.danger.fg : theme.palette.text.primary,
        })}
      >
        {overdue ? `Overdue by ${durationText(left)}` : `Due in ${durationText(left)}`}
      </Typography>
    </Stack>
  );
}
