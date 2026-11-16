import BuildOutlined from '@mui/icons-material/BuildOutlined';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import { Box, Button, Card, CardContent, Link, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { errorMessage } from '../../api/auth.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import DueCell from '../../components/DueCell.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import PriorityChip from '../../components/PriorityChip.jsx';
import { CardSkeleton } from '../../components/Skeletons.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import Toast from '../../components/Toast.jsx';
import { useTicketAction, useTicketList } from '../../hooks/useTickets.js';
import { formatDateTimeIst } from '../../lib/dates.js';
import AddLogDialog from '../tickets/AddLogDialog.jsx';
import { isOverdue, sortJobs } from './jobs.js';

// The server returns at most this many tickets per page. Active jobs come first in its order
// (decision 0014 §5), so 100 covers every active job a technician realistically has.
const PAGE_SIZE = 100;

const BIG_BUTTON = { minHeight: 48, fontWeight: 700 };

// /tech (SDLC §17 #10): the signed-in technician's open jobs. The server returns only tickets
// assigned to the caller and never reporter details (decisions 0014, 0017).
export default function TechJobsPage() {
  const query = useTicketList({ pageSize: PAGE_SIZE });
  const [starting, setStarting] = useState(null);
  const [logging, setLogging] = useState(null);
  const [toast, setToast] = useState(null);

  const rows = Array.isArray(query.data?.data) ? query.data.data : [];
  const jobs = useMemo(() => sortJobs([...rows]), [rows]);
  const overdueCount = jobs.filter((job) => isOverdue(job)).length;

  let body;
  if (query.isPending) {
    body = <CardSkeleton count={2} />;
  } else if (query.isError) {
    body = (
      <ErrorState
        title="Couldn't load your jobs"
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  } else if (jobs.length === 0) {
    body = (
      <EmptyState
        title="No jobs assigned to you"
        description="When an admin assigns you a ticket it shows up here."
        illustration="construction"
      />
    );
  } else {
    body = (
      <Box
        component="ul"
        aria-label="Your jobs"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        {jobs.map((job) => (
          <Box component="li" key={job.id} sx={{ minWidth: 0 }}>
            <JobCard job={job} onStart={() => setStarting(job)} onLog={() => setLogging(job)} />
          </Box>
        ))}
      </Box>
    );
  }

  return (
    <>
      <PageHeader
        title="My jobs"
        subtitle={
          jobs.length > 0
            ? `${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'}${
                overdueCount > 0 ? `, ${overdueCount} overdue` : ''
              }. Overdue first, then by due time.`
            : 'Jobs assigned to you, overdue first, then by due time.'
        }
      />
      {body}

      {starting && (
        <StartJobDialog
          job={starting}
          onClose={() => setStarting(null)}
          onDone={() => {
            setStarting(null);
            setToast({ message: 'Job started.' });
          }}
        />
      )}
      {logging && (
        <AddLogDialog
          ticket={logging}
          onClose={() => setLogging(null)}
          onDone={(updated) => {
            setLogging(null);
            setToast({ message: updated?.status === 'RESOLVED' ? 'Job resolved.' : 'Log added.' });
          }}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

function JobCard({ job, onStart, onLog }) {
  const overdue = isOverdue(job);
  const room = job.asset?.room;
  const place = [job.asset?.assetCode, room && `Room ${room.number}`, room?.block?.name]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card
      sx={(theme) => ({
        height: '100%',
        borderLeft: overdue ? `4px solid ${theme.palette.tone.danger.main}` : undefined,
      })}
    >
      <CardContent>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <StatusChip status={job.status} />
            <PriorityChip priority={job.priority} />
          </Stack>
          <Box>
            <Typography variant="overline" color="text.secondary" component="p">
              {job.reference}
            </Typography>
            <Link
              component={RouterLink}
              to={`/tickets/${job.id}`}
              underline="hover"
              color="text.primary"
              sx={{ fontSize: '1.125rem', fontWeight: 700, overflowWrap: 'anywhere' }}
            >
              {job.title}
            </Link>
            {place && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {place}
              </Typography>
            )}
          </Box>
          <Box>
            <DueCell ticket={job} ist />
            <Typography variant="caption" color="text.secondary">
              Due {formatDateTimeIst(job.dueAt)}
            </Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            {job.status === 'ASSIGNED' ? (
              <Button
                variant="contained"
                size="large"
                fullWidth
                startIcon={<PlayArrowRounded />}
                onClick={onStart}
                sx={BIG_BUTTON}
              >
                Start job
              </Button>
            ) : (
              <Button
                variant="contained"
                size="large"
                fullWidth
                startIcon={<BuildOutlined />}
                onClick={onLog}
                sx={BIG_BUTTON}
              >
                Add log
              </Button>
            )}
            <Button
              component={RouterLink}
              to={`/tickets/${job.id}`}
              variant="outlined"
              size="large"
              fullWidth
              startIcon={<OpenInNewRounded />}
              aria-label={`View ticket ${job.reference}`}
              sx={BIG_BUTTON}
            >
              View ticket
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

// Same confirmation as on the ticket page; a 409 ("changed meanwhile") shows inside it.
function StartJobDialog({ job, onClose, onDone }) {
  const mutation = useTicketAction(job.id);
  return (
    <ConfirmDialog
      open
      title={`Start work on ${job.reference}?`}
      message="The ticket moves to In progress and the asset shows as under maintenance."
      confirmLabel="Start job"
      loading={mutation.isPending}
      error={mutation.isError ? errorMessage(mutation.error) : undefined}
      onConfirm={() => mutation.mutate({ action: 'start' }, { onSuccess: onDone })}
      onCancel={() => {
        if (!mutation.isPending) onClose();
      }}
    />
  );
}
