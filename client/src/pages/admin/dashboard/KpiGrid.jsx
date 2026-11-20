import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import AutorenewRounded from '@mui/icons-material/AutorenewRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import CurrencyRupeeRounded from '@mui/icons-material/CurrencyRupeeRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import TimerOutlined from '@mui/icons-material/TimerOutlined';
import VerifiedOutlined from '@mui/icons-material/VerifiedOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Box, Link, Stack, Typography } from '@mui/material';
import { Fragment } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import StatCard from '../../../components/StatCard.jsx';
import ToneChip from '../../../components/ToneChip.jsx';
import { plural } from '../../assets/detail/format.js';
import { formatDay } from './range.js';

const GRID = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))',
};

// The open count split by status; each count opens the queue filtered to that status.
export const OPEN_SPLIT = [
  { status: 'SUBMITTED', label: 'Submitted' },
  { status: 'ASSIGNED', label: 'Assigned' },
  { status: 'IN_PROGRESS', label: 'In progress' },
];

function NowChip() {
  return <ToneChip tone="info" icon={<AccessTimeRounded />} label="Now" />;
}

function GroupHeading({ id, title, subtitle }) {
  return (
    <Box sx={{ mb: 1.5 }}>
      <Typography id={id} variant="h6" component="h2">
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {subtitle}
      </Typography>
    </Box>
  );
}

// "Submitted 8 · Assigned 9 · In progress 8", each a link to /admin/tickets?status=…
// `split` is { SUBMITTED: query, … } with each query's data.meta.total.
function OpenSplit({ split }) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', columnGap: 1, rowGap: 0.25 }}>
      {OPEN_SPLIT.map(({ status, label }, index) => {
        const query = split[status];
        let count = '…';
        if (query?.isError) count = '?';
        else if (query?.data) count = query.data.meta.total;
        return (
          <Fragment key={status}>
            {index > 0 && <span aria-hidden>·</span>}
            <Link
              component={RouterLink}
              to={`/admin/tickets?status=${status}`}
              underline="hover"
              sx={{ fontWeight: 600 }}
            >
              {label} {count}
            </Link>
          </Fragment>
        );
      })}
    </Stack>
  );
}

// Two labelled groups (decision 0022): "Right now" values ignore the date range; the others
// count what happened in the period. Null values show "—", never 0.
export default function KpiGrid({ data, openSplit, onShowRepeatFailures }) {
  const { kpis, period } = data;
  const { slaMetRate, reopenRate, maintenanceSpend: spend } = kpis;
  const resolvedText = plural(slaMetRate.resolved, 'resolved ticket');
  const percent = (rate) => (rate === null ? null : rate * 100);

  return (
    <Stack spacing={3}>
      <section aria-labelledby="kpi-now">
        <GroupHeading
          id="kpi-now"
          title="Right now"
          subtitle="Current values. They do not change with the date range."
        />
        <Box sx={GRID}>
          <StatCard
            icon={<AssignmentOutlined />}
            label="Open tickets"
            badge={<NowChip />}
            value={kpis.openTickets}
            caption={<OpenSplit split={openSplit} />}
          />
          <StatCard
            icon={<WarningAmberRounded />}
            tone="danger"
            label="Overdue tickets"
            badge={<NowChip />}
            value={kpis.overdueTickets}
            caption="Open and past their due time. Open the list."
            to="/admin/tickets?overdue=true"
          />
          <StatCard
            icon={<AutorenewRounded />}
            tone="warning"
            label="Repeat-failure assets"
            badge={<NowChip />}
            value={kpis.repeatFailureAssets}
            caption="Flagged by the 90-day rule. Show the assets."
            onClick={onShowRepeatFailures}
          />
        </Box>
      </section>

      <section aria-labelledby="kpi-period">
        <GroupHeading
          id="kpi-period"
          title="In selected period"
          subtitle={`${formatDay(period.from)} – ${formatDay(period.to)} (IST, both days included)`}
        />
        <Box sx={GRID}>
          <StatCard
            icon={<TimerOutlined />}
            label="Mean time to resolve"
            value={kpis.meanTimeToResolveHours}
            decimals={1}
            suffix=" h"
            caption={`Over ${resolvedText}`}
          />
          <StatCard
            icon={<VerifiedOutlined />}
            tone="success"
            label="SLA met"
            value={percent(slaMetRate.rate)}
            decimals={1}
            suffix="%"
            caption={`${slaMetRate.met} of ${resolvedText} on time`}
          />
          <StatCard
            icon={<HistoryRounded />}
            tone="warning"
            label="Reopen rate"
            value={percent(reopenRate.rate)}
            decimals={1}
            suffix="%"
            caption={`${reopenRate.reopened} of ${plural(reopenRate.resolved, 'resolved ticket')} reopened`}
          />
          <StatCard
            icon={<ContentCopyRounded />}
            tone="accent"
            label="Duplicate reports linked"
            value={kpis.duplicateReportsLinked}
            caption="Reports added to an existing ticket"
          />
          <StatCard
            icon={<CurrencyRupeeRounded />}
            tone="info"
            label="Maintenance spend"
            value={spend.total}
            prefix="₹"
            decimals={2}
            caption={`${plural(spend.logCount, 'log')} · ${spend.logsMissingCost} missing cost`}
          />
        </Box>
      </section>
    </Stack>
  );
}
