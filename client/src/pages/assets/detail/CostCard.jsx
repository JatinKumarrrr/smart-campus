import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Box, CardContent, Divider, Stack, Typography } from '@mui/material';
import SectionCard from '../../../components/SectionCard.jsx';
import { formatPercent, formatRupees, plural } from './format.js';
import TicketRefs from './TicketRefs.jsx';

// How each server flag looks (SDLC §14.6). The message text itself comes from the server.
const FLAG_LOOK = {
  REVIEW: { tone: 'danger', Icon: ReportProblemOutlined },
  WATCH: { tone: 'warning', Icon: VisibilityOutlined },
  NONE: { tone: 'success', Icon: CheckCircleOutlineRounded },
  NO_ESTIMATE: { tone: 'neutral', Icon: EditNoteRounded },
};

function Figure({ label, value, children }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography
        variant="h6"
        component="p"
        sx={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
      >
        {value}
      </Typography>
      {children && <Box sx={{ mt: 0.5 }}>{children}</Box>}
    </Box>
  );
}

// Cost summary and the repair-vs-replace prompt with its caveat.
export default function CostCard({ costs, ticketsById, canOpen }) {
  const look = FLAG_LOOK[costs.flag] ?? FLAG_LOOK.NO_ESTIMATE;
  const { Icon } = look;
  const costItems = costs.byTicket.map((t) => ({ id: t.ticketId, suffix: formatRupees(t.cost) }));
  const sourceNote = `${plural(costs.logCount, 'log')} on ${plural(costs.byTicket.length, 'ticket')}`;

  return (
    <SectionCard title="Cost summary" subtitle="Lifetime repair cost from maintenance logs">
      <CardContent sx={{ pt: 0 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 2.5,
          }}
        >
          <Figure label="Lifetime cost" value={formatRupees(costs.lifetimeCost)}>
            <Typography variant="caption" color="text.secondary" component="p">
              {sourceNote}
            </Typography>
            <TicketRefs
              label="Tickets behind the lifetime cost"
              items={costItems}
              ticketsById={ticketsById}
              canOpen={canOpen}
              empty="No logged costs yet"
            />
          </Figure>
          <Figure label="Replacement cost" value={formatRupees(costs.replacementCost)}>
            <Typography variant="caption" color="text.secondary">
              From the asset record, not from tickets
            </Typography>
          </Figure>
          <Figure label="Ratio" value={formatPercent(costs.ratio)}>
            <Typography variant="caption" color="text.secondary">
              {costs.ratio === null
                ? 'Needs a replacement estimate'
                : 'Lifetime cost ÷ replacement cost; same tickets as the lifetime cost'}
            </Typography>
          </Figure>
          <Figure label="Logs missing cost" value={costs.logsMissingCost}>
            <TicketRefs
              label="Tickets with logs missing cost"
              items={costs.missingCostTicketIds.map((id) => ({ id }))}
              ticketsById={ticketsById}
              canOpen={canOpen}
              empty="Every log has cost data"
            />
          </Figure>
        </Box>

        <Divider sx={{ my: 2.5 }} />

        <Box
          role="note"
          aria-label="Repair or replace"
          data-flag={costs.flag}
          sx={(theme) => ({
            p: 2,
            borderRadius: `${theme.app.radius.control}px`,
            bgcolor: theme.palette.tone[look.tone].bg,
            border: `1px solid ${theme.palette.tone[look.tone].border}`,
          })}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
            <Box
              aria-hidden
              sx={(theme) => ({
                color: theme.palette.tone[look.tone].fg,
                display: 'flex',
                mt: '1px',
              })}
            >
              <Icon fontSize="small" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle2"
                component="p"
                sx={(theme) => ({ color: theme.palette.tone[look.tone].fg })}
              >
                {costs.message}
              </Typography>
              {costs.reasons.map((reason) => (
                <Typography key={reason} variant="body2" sx={{ mt: 0.5 }}>
                  {reason}
                </Typography>
              ))}
            </Box>
          </Stack>
        </Box>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, alignItems: 'flex-start' }}>
          <InfoOutlined aria-hidden sx={{ fontSize: 18, mt: '2px', color: 'text.secondary' }} />
          <Typography variant="body2" color="text.secondary">
            {costs.caveat}
          </Typography>
        </Stack>
      </CardContent>
    </SectionCard>
  );
}
