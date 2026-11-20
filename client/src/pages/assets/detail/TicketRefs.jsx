import { Link, Stack, Tooltip, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

// One ticket reference: a link to /tickets/:id when this user may open it, plain text with a
// hint otherwise (a technician opens only tickets assigned to them; decision 0021).
export function TicketRef({ ticket, canOpen, suffix }) {
  if (!ticket) return null;
  const text = suffix ? `${ticket.reference} · ${suffix}` : ticket.reference;
  if (canOpen(ticket)) {
    return (
      <Link
        component={RouterLink}
        to={`/tickets/${ticket.id}`}
        underline="hover"
        variant="body2"
        sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}
      >
        {text}
      </Link>
    );
  }
  return (
    <Tooltip title="Not assigned to you">
      <Typography
        component="span"
        variant="body2"
        color="text.secondary"
        sx={{ whiteSpace: 'nowrap' }}
        aria-label={`${text} (not assigned to you)`}
      >
        {text}
      </Typography>
    </Tooltip>
  );
}

// The tickets behind a number, as a labelled list of references.
// `items`: [{ id, suffix? }]. Ids not in the history are skipped.
export default function TicketRefs({ label, items, ticketsById, canOpen, empty = 'No tickets' }) {
  const known = items.filter((item) => ticketsById.has(item.id));
  return (
    <Stack
      component="ul"
      aria-label={label}
      direction="row"
      sx={{ listStyle: 'none', p: 0, m: 0, flexWrap: 'wrap', columnGap: 1.5, rowGap: 0.5 }}
    >
      {known.length === 0 && (
        <Typography component="li" variant="body2" color="text.secondary">
          {empty}
        </Typography>
      )}
      {known.map((item) => (
        <li key={`${item.id}-${item.suffix ?? ''}`}>
          <TicketRef ticket={ticketsById.get(item.id)} canOpen={canOpen} suffix={item.suffix} />
        </li>
      ))}
    </Stack>
  );
}
