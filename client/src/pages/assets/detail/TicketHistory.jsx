import { Box, Stack, Typography } from '@mui/material';
import EmptyState from '../../../components/EmptyState.jsx';
import PriorityChip from '../../../components/PriorityChip.jsx';
import SectionCard from '../../../components/SectionCard.jsx';
import StatusChip from '../../../components/StatusChip.jsx';
import { formatDate } from '../../../lib/dates.js';
import { issueLabel } from '../../../lib/issueTypes.js';
import { formatRupees, plural } from './format.js';
import { TicketRef } from './TicketRefs.jsx';

// Every ticket on the asset, newest first, from the server. A list of rows (not a table) so it
// fits a 360 px screen without sideways scrolling.
export default function TicketHistory({ tickets, canOpen }) {
  return (
    <SectionCard title="Ticket history" subtitle={plural(tickets.length, 'ticket')}>
      {tickets.length === 0 ? (
        <EmptyState
          title="No tickets yet"
          description="Reports on this asset will appear here."
          illustration="inbox"
          titleComponent="h3"
        />
      ) : (
        <Box component="ul" aria-label="Ticket history" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {tickets.map((ticket) => (
            <Box
              component="li"
              key={ticket.id}
              data-testid={`history-${ticket.id}`}
              sx={{
                px: { xs: 2, sm: 2.5 },
                py: 1.5,
                borderTop: 1,
                borderColor: 'divider',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                columnGap: 2,
                rowGap: 1,
              }}
            >
              <Box sx={{ minWidth: 0, flex: '1 1 200px' }}>
                <TicketRef ticket={ticket} canOpen={canOpen} />
                <Typography variant="body2" color="text.secondary">
                  {issueLabel(ticket.issueType)}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
                <StatusChip status={ticket.status} />
                <PriorityChip priority={ticket.priority} />
              </Stack>
              <Box sx={{ flex: '1 1 160px', minWidth: 0 }}>
                <Typography variant="body2">Created {formatDate(ticket.createdAt)}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {ticket.resolvedAt ? `Resolved ${formatDate(ticket.resolvedAt)}` : 'Not resolved'}
                </Typography>
              </Box>
              <Box sx={{ textAlign: { sm: 'right' }, minWidth: 96 }}>
                <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatRupees(ticket.cost)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {plural(ticket.logCount, 'log')}
                  {ticket.logsMissingCost > 0 ? `, ${ticket.logsMissingCost} without cost` : ''}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </SectionCard>
  );
}
