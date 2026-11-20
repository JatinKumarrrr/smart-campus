import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import { Box, Button, Card, Stack } from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { errorMessage } from '../../api/auth.js';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import SectionCard from '../../components/SectionCard.jsx';
import { CardSkeleton, StatCardSkeleton } from '../../components/Skeletons.jsx';
import { useAtRisk, useHeatmap, useOverview, useTrend } from '../../hooks/useDashboard.js';
import { useResourceOptions } from '../../hooks/useMasterData.js';
import { useSearchState } from '../../hooks/useSearchState.js';
import { useTicketList } from '../../hooks/useTickets.js';
import { AtRiskList, OverdueList } from './dashboard/DashboardLists.jsx';
import DateRangePicker from './dashboard/DateRangePicker.jsx';
import KpiGrid, { OPEN_SPLIT } from './dashboard/KpiGrid.jsx';
import { lastDays, rangeError } from './dashboard/range.js';
import RepeatFailuresDialog from './dashboard/RepeatFailuresDialog.jsx';
import RoomHeatmap, { BlockSelect } from './dashboard/RoomHeatmap.jsx';
import TrendChart from './dashboard/TrendChart.jsx';

// The range and block live in the URL, so a refresh or shared link keeps them. No range in
// the URL means the server's default, the last 30 days (decision 0022).
const DEFAULTS = { from: '', to: '', block: '' };

// One small request per open status, reading meta.total (decision 0023).
function useOpenSplit() {
  const submitted = useTicketList({ status: 'SUBMITTED', page: 1, pageSize: 1 });
  const assigned = useTicketList({ status: 'ASSIGNED', page: 1, pageSize: 1 });
  const inProgress = useTicketList({ status: 'IN_PROGRESS', page: 1, pageSize: 1 });
  const queries = [submitted, assigned, inProgress];
  return Object.fromEntries(OPEN_SPLIT.map(({ status }, i) => [status, queries[i]]));
}

function Kpis({ range }) {
  const overview = useOverview(range);
  const openSplit = useOpenSplit();
  const [repeatOpen, setRepeatOpen] = useState(false);

  if (overview.isPending) return <StatCardSkeleton count={4} />;
  if (overview.isError) {
    return (
      <Card>
        <ErrorState
          title="Couldn't load the numbers"
          message={errorMessage(overview.error)}
          onRetry={() => overview.refetch()}
        />
      </Card>
    );
  }
  return (
    <>
      <KpiGrid
        data={overview.data}
        openSplit={openSplit}
        onShowRepeatFailures={() => setRepeatOpen(true)}
      />
      <RepeatFailuresDialog open={repeatOpen} onClose={() => setRepeatOpen(false)} />
    </>
  );
}

function TrendCard() {
  const trend = useTrend(12);
  let body;
  let subtitle = 'Last 12 weeks, Monday to Sunday (IST). This week is still running.';
  if (trend.isPending) body = <CardSkeleton count={1} />;
  else if (trend.isError)
    body = (
      <ErrorState
        title="Couldn't load the trend"
        message={errorMessage(trend.error)}
        onRetry={() => trend.refetch()}
      />
    );
  else {
    const { weeks } = trend.data;
    const created = weeks.reduce((sum, week) => sum + week.created, 0);
    const resolved = weeks.reduce((sum, week) => sum + week.resolved, 0);
    subtitle = `Last 12 weeks: ${created} created, ${resolved} resolved. Monday to Sunday (IST); this week is still running.`;
    body =
      created + resolved === 0 ? (
        <EmptyState
          title="No tickets yet"
          description="Nothing was created or resolved in the last 12 weeks."
        />
      ) : (
        <TrendChart weeks={weeks} />
      );
  }
  return (
    <SectionCard title="Tickets per week" subtitle={subtitle}>
      <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5 }}>{body}</Box>
    </SectionCard>
  );
}

function HeatmapCard({ range, blockParam, onBlockChange }) {
  const blocks = useResourceOptions('blocks');
  const items = blocks.items;
  const fallback = items.find((block) => block.isActive) ?? items[0];
  const blockId = items.some((block) => String(block.id) === blockParam)
    ? blockParam
    : fallback
      ? String(fallback.id)
      : '';
  const heatmap = useHeatmap({ blockId, ...range });

  let body;
  if (blocks.isPending) body = <CardSkeleton count={2} />;
  else if (blocks.isError)
    body = (
      <ErrorState
        title="Couldn't load the blocks"
        message={errorMessage(blocks.error)}
        onRetry={() => blocks.refetch()}
      />
    );
  else if (items.length === 0)
    body = <EmptyState title="No blocks yet" description="Add blocks and rooms under Locations." />;
  else body = <RoomHeatmap query={heatmap} />;

  return (
    <SectionCard
      title="Tickets per room"
      subtitle="Tickets created in the selected period, by the asset's current room."
      actions={
        items.length > 0 && <BlockSelect blocks={items} value={blockId} onChange={onBlockChange} />
      }
    >
      <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5 }}>{body}</Box>
    </SectionCard>
  );
}

// /admin (SDLC §17 #7, §18.3). Every number comes from the server; the page only shows it.
export default function DashboardPage() {
  const [state, setState] = useSearchState(DEFAULTS);
  // A range from the URL is used only when valid; otherwise the server default applies.
  const urlRange =
    state.from && state.to && !rangeError(state) ? { from: state.from, to: state.to } : {};
  const [defaultRange, setDefaultRange] = useState(() => lastDays());
  useEffect(() => {
    if (!urlRange.from) setDefaultRange(lastDays());
  }, [urlRange.from]);
  const shownRange = urlRange.from ? urlRange : defaultRange;

  const overdue = useTicketList({ overdue: 'true', page: 1, pageSize: 5 });
  const atRisk = useAtRisk(5);
  const overdueTotal = overdue.data?.meta?.total;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="How maintenance is going across campus."
        actions={
          <DateRangePicker
            value={shownRange}
            onChange={(range) => setState(range)}
            onReset={() => setState({ from: '', to: '' })}
          />
        }
      />
      <Stack spacing={3}>
        <Kpis range={urlRange} />
        <TrendCard />
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
            alignItems: 'start',
          }}
        >
          <SectionCard
            title="Overdue tickets"
            subtitle={
              overdueTotal ? `Showing ${Math.min(5, overdueTotal)} of ${overdueTotal}` : undefined
            }
            actions={
              <Button
                component={RouterLink}
                to="/admin/tickets?overdue=true"
                size="small"
                endIcon={<ArrowForwardRounded />}
              >
                View all
              </Button>
            }
          >
            <OverdueList query={overdue} />
          </SectionCard>
          <SectionCard
            title="Top 5 at-risk assets"
            subtitle="Risk score 0–100 from the last 90 days"
            actions={
              <Button
                component={RouterLink}
                to="/assets"
                size="small"
                endIcon={<ArrowForwardRounded />}
              >
                All assets
              </Button>
            }
          >
            <AtRiskList query={atRisk} />
          </SectionCard>
        </Box>
        <HeatmapCard
          range={urlRange}
          blockParam={state.block}
          onBlockChange={(block) => setState({ block }, { keepPage: true })}
        />
      </Stack>
    </>
  );
}
