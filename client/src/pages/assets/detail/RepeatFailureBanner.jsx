import RepeatRounded from '@mui/icons-material/RepeatRounded';
import { Alert, AlertTitle, Box, Stack, Typography } from '@mui/material';
import { plural } from './format.js';
import TicketRefs from './TicketRefs.jsx';

// Repeat-failure flag (SDLC §14.4), shown only when the server flagged the asset.
export default function RepeatFailureBanner({ recurrence, ticketsById, canOpen }) {
  if (!recurrence?.flagged) return null;
  const { frequency, quickRecurrence } = recurrence;

  return (
    <Alert
      severity="warning"
      icon={<RepeatRounded />}
      role="region"
      aria-label="Repeat failure"
      sx={{ '& .MuiAlert-message': { width: '100%', minWidth: 0 } }}
    >
      <AlertTitle>Repeat failure</AlertTitle>
      <Stack component="ul" spacing={0.5} sx={{ pl: 2.5, m: 0, mb: 1.5 }}>
        {recurrence.reasons.map((reason) => (
          <li key={reason}>
            <Typography variant="body2">{reason}</Typography>
          </li>
        ))}
      </Stack>
      <Stack spacing={1}>
        {frequency.fired && (
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600 }} component="p">
              {plural(frequency.count, 'ticket')} in the last {frequency.windowDays} days
            </Typography>
            <TicketRefs
              label="Tickets behind the frequency flag"
              items={(frequency.ticketIds ?? []).map((id) => ({ id }))}
              ticketsById={ticketsById}
              canOpen={canOpen}
            />
          </Box>
        )}
        {quickRecurrence.fired && (
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600 }} component="p">
              Returned soon after a repair
            </Typography>
            <TicketRefs
              label="Tickets behind the quick-recurrence flag"
              items={quickRecurrence.returns.flatMap((r) => [
                { id: r.earlierTicketId, suffix: 'repaired' },
                { id: r.ticketId, suffix: `returned after ${plural(r.days, 'day')}` },
              ])}
              ticketsById={ticketsById}
              canOpen={canOpen}
            />
          </Box>
        )}
      </Stack>
    </Alert>
  );
}
