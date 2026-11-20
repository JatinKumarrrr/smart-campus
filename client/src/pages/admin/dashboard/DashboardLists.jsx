import { Box, Link, Stack, Typography } from '@mui/material';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import { errorMessage } from '../../../api/auth.js';
import DueCell from '../../../components/DueCell.jsx';
import EmptyState from '../../../components/EmptyState.jsx';
import ErrorState from '../../../components/ErrorState.jsx';
import PriorityChip from '../../../components/PriorityChip.jsx';
import { BAND_META } from '../../../components/RiskGauge.jsx';
import { ListSkeleton } from '../../../components/Skeletons.jsx';
import ToneChip from '../../../components/ToneChip.jsx';
import { issueLabel } from '../../../lib/issueTypes.js';

// Rows come in with a small stagger (DESIGN.md). Motion turns the slide off for reduced motion.
function Row({ index, children }) {
  return (
    <Box
      component={motion.li}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: index * 0.04 }}
      sx={{
        listStyle: 'none',
        px: { xs: 2, sm: 2.5 },
        py: 1.5,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      {children}
    </Box>
  );
}

function ListBody({ query, empty, children }) {
  if (query.isPending) {
    return (
      <Box sx={{ px: 2.5, pb: 2.5 }}>
        <ListSkeleton rows={4} />
      </Box>
    );
  }
  if (query.isError) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  }
  return children || empty;
}

// Open tickets past their due time (GET /api/tickets?overdue=true), in the queue's order.
export function OverdueList({ query }) {
  const rows = query.data?.data ?? [];
  return (
    <ListBody
      query={query}
      empty={
        <EmptyState
          title="Nothing overdue"
          description="Every open ticket is within its due time."
        />
      }
    >
      {rows.length > 0 && (
        <Box component="ul" sx={{ m: 0, p: 0 }} aria-label="Overdue tickets">
          {rows.map((ticket, index) => (
            <Row key={ticket.id} index={index}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={{ xs: 0.75, sm: 2 }}
                sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Link
                    component={RouterLink}
                    to={`/tickets/${ticket.id}`}
                    underline="hover"
                    sx={{ fontWeight: 700 }}
                  >
                    {ticket.reference}
                  </Link>
                  <Typography variant="body2" color="text.secondary">
                    {ticket.asset.assetCode} · {issueLabel(ticket.issueType)} · Block{' '}
                    {ticket.asset.room.block.code} · Room {ticket.asset.room.number}
                  </Typography>
                </Box>
                <Stack
                  direction="row"
                  spacing={1.5}
                  sx={{ alignItems: 'center', flexShrink: 0, flexWrap: 'wrap', rowGap: 0.5 }}
                >
                  <PriorityChip priority={ticket.priority} />
                  <DueCell ticket={ticket} />
                </Stack>
              </Stack>
            </Row>
          ))}
        </Box>
      )}
    </ListBody>
  );
}

// Top assets by risk score (GET /api/analytics/at-risk?limit=5), with band and reasons.
export function AtRiskList({ query }) {
  const rows = query.data ?? [];
  return (
    <ListBody
      query={query}
      empty={<EmptyState title="No assets yet" description="Add assets to see their risk." />}
    >
      {rows.length > 0 && (
        <Box component="ul" sx={{ m: 0, p: 0 }} aria-label="At-risk assets">
          {rows.map((item, index) => {
            const band = BAND_META[item.band] ?? BAND_META.Low;
            const { Icon } = band;
            return (
              <Row key={item.asset.id} index={index}>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
                  <Box
                    sx={(theme) => ({
                      minWidth: 48,
                      textAlign: 'center',
                      borderRadius: `${theme.app.radius.control}px`,
                      bgcolor: theme.palette.tone[band.tone].bg,
                      color: theme.palette.tone[band.tone].fg,
                      py: 0.75,
                    })}
                  >
                    <Typography
                      sx={{
                        fontWeight: 800,
                        fontSize: '1.25rem',
                        lineHeight: 1.1,
                        color: 'inherit',
                      }}
                    >
                      {item.score}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'inherit' }}>
                      score
                    </Typography>
                  </Box>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}
                    >
                      <Link
                        component={RouterLink}
                        to={`/assets/${item.asset.id}`}
                        underline="hover"
                        sx={{ fontWeight: 700 }}
                      >
                        {item.asset.assetCode}
                      </Link>
                      <ToneChip tone={band.tone} icon={<Icon />} label={`${band.label} risk`} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {item.asset.name} · Block {item.asset.room.block.code} · Room{' '}
                      {item.asset.room.number}
                    </Typography>
                    {item.reasons.length > 0 && (
                      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                        {item.reasons.map((reason) => (
                          <Typography component="li" variant="body2" key={reason.factor}>
                            {reason.text}
                          </Typography>
                        ))}
                      </Box>
                    )}
                  </Box>
                </Stack>
              </Row>
            );
          })}
        </Box>
      )}
    </ListBody>
  );
}
