import { CardContent, Typography } from '@mui/material';
import RiskGauge from '../../../components/RiskGauge.jsx';
import SectionCard from '../../../components/SectionCard.jsx';
import { CRITICALITY_META } from '../../../components/AssetChips.jsx';
import { plural } from './format.js';
import TicketRefs from './TicketRefs.jsx';

const LABELS = {
  F: 'Failure frequency',
  S: 'Criticality',
  P: 'Recurrence after repair',
  D: 'Downtime',
};

// Risk score (SDLC §14.5) as the server computed it, with the tickets behind each factor.
export default function RiskCard({ risk, criticality, ticketsById, canOpen }) {
  const { factors, weights, details } = risk;
  const windowNote = (text) => (
    <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.25 }}>
      {text}
    </Typography>
  );

  const detailFor = {
    F: (
      <>
        {windowNote(`${plural(details.ticketCount, 'ticket')} counted`)}
        <TicketRefs
          label="Tickets behind failure frequency"
          items={details.ticketIds.map((id) => ({ id }))}
          ticketsById={ticketsById}
          canOpen={canOpen}
        />
      </>
    ),
    S: windowNote(
      `From the asset's criticality (${CRITICALITY_META[criticality]?.label ?? criticality}), not from tickets`,
    ),
    P: (
      <>
        {windowNote(
          details.quickReturns.length
            ? `${plural(details.quickReturns.length, 'return')} within the quick-return window`
            : 'No ticket returned soon after a repair',
        )}
        {details.quickReturns.length > 0 && (
          <TicketRefs
            label="Tickets behind recurrence after repair"
            items={details.quickReturns.flatMap((r) => [
              { id: r.earlierTicketId, suffix: 'repaired' },
              { id: r.ticketId, suffix: `returned after ${plural(r.days, 'day')}` },
            ])}
            ticketsById={ticketsById}
            canOpen={canOpen}
          />
        )}
      </>
    ),
    D: (
      <>
        {windowNote(`${details.openDays.toFixed(1)} open days in total`)}
        <TicketRefs
          label="Tickets behind downtime"
          items={details.openDaysByTicket.map((t) => ({
            id: t.ticketId,
            suffix: `${t.openDays.toFixed(1)} d`,
          }))}
          ticketsById={ticketsById}
          canOpen={canOpen}
        />
      </>
    ),
  };

  const factorRows = ['F', 'S', 'P', 'D'].map((key) => ({
    key,
    label: LABELS[key],
    weight: weights?.[key],
    value: factors[key],
    detail: detailFor[key],
  }));

  return (
    <SectionCard title="Risk score" subtitle="Computed on request from the last 90 days">
      <CardContent sx={{ pt: 0 }}>
        <RiskGauge
          score={risk.score}
          band={risk.band}
          factors={factorRows}
          reasons={risk.reasons}
        />
      </CardContent>
    </SectionCard>
  );
}
