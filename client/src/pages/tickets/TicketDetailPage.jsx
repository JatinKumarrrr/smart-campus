import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import BlockRounded from '@mui/icons-material/BlockRounded';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import CallMergeRounded from '@mui/icons-material/CallMergeRounded';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import LinkRounded from '@mui/icons-material/LinkRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import ThumbsUpDownOutlined from '@mui/icons-material/ThumbsUpDownOutlined';
import { Alert, Box, Button, Card, Divider, Link, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/auth.js';
import { AssetStatusChip, CriticalityChip } from '../../components/AssetChips.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import DueCell from '../../components/DueCell.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import PriorityChip from '../../components/PriorityChip.jsx';
import SectionCard from '../../components/SectionCard.jsx';
import { CardSkeleton, ListSkeleton } from '../../components/Skeletons.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import Timeline from '../../components/Timeline.jsx';
import Toast from '../../components/Toast.jsx';
import ToneChip from '../../components/ToneChip.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTicket, useTicketAction } from '../../hooks/useTickets.js';
import { formatDate, formatDateTime } from '../../lib/dates.js';
import { issueLabel } from '../../lib/issueTypes.js';
import { ADMIN } from '../../lib/roles.js';
import AddLogDialog from './AddLogDialog.jsx';
import AssignDialog from './AssignDialog.jsx';
import CommentBox from './CommentBox.jsx';
import MergeDialog from './MergeDialog.jsx';
import RejectDialog from './RejectDialog.jsx';
import ReopenDialog from './ReopenDialog.jsx';
import { availableActions, canComment } from './ticketActions.js';

const ACTION_BUTTONS = {
  assign: { label: 'Assign', Icon: AssignmentIndOutlined, variant: 'contained' },
  reassign: { label: 'Reassign', Icon: SwapHorizRounded, variant: 'outlined' },
  start: { label: 'Start job', Icon: PlayArrowRounded, variant: 'contained' },
  log: { label: 'Add log', Icon: BuildOutlined, variant: 'contained' },
  merge: { label: 'Merge', Icon: CallMergeRounded, variant: 'outlined' },
  reject: { label: 'Reject', Icon: BlockRounded, variant: 'outlined', color: 'error' },
  close: { label: 'Close ticket', Icon: LockOutlined, variant: 'contained' },
  reopen: { label: 'Reopen', Icon: ReplayRounded, variant: 'outlined' },
};

const SUCCESS = {
  assign: 'Technician assigned.',
  reassign: 'Ticket reassigned.',
  reject: 'Ticket rejected.',
  merge: 'Ticket merged.',
  start: 'Job started.',
  close: 'Ticket closed.',
  reopen: 'Ticket reopened.',
  comments: 'Comment posted.',
};

const LINK_TYPE_LABELS = {
  NEW_TICKET: 'Opened this ticket',
  LINKED_BY_REPORTER: 'Added by the reporter',
  MERGED_BY_ADMIN: 'Merged by an admin',
};

const OUTCOME_LABELS = {
  REPAIRED: 'Repaired',
  PART_REPLACED: 'Part replaced',
  ASSET_REPLACED: 'Asset replaced',
  NOT_FIXED: 'Not fixed',
  NO_FAULT_FOUND: 'No fault found',
};

const EVENT_META = {
  CREATED: { title: 'Ticket created', Icon: FlagOutlined, tone: 'info' },
  REPORT_LINKED: { title: 'Report linked', Icon: LinkRounded, tone: 'accent' },
  ASSIGNED: { title: 'Assigned', Icon: AssignmentIndOutlined, tone: 'primary' },
  STATUS_CHANGED: { title: 'Status changed', Icon: SwapHorizRounded, tone: 'primary' },
  PRIORITY_CHANGED: { title: 'Priority changed', Icon: FlagOutlined, tone: 'warning' },
  COMMENT: { title: 'Comment', Icon: ChatBubbleOutlineRounded, tone: 'neutral' },
  LOG_ADDED: { title: 'Maintenance log', Icon: BuildOutlined, tone: 'neutral' },
  REOPENED: { title: 'Reopened', Icon: ReplayRounded, tone: 'warning' },
  FEEDBACK: { title: 'Reporter feedback', Icon: ThumbsUpDownOutlined, tone: 'success' },
  MERGED: { title: 'Merged', Icon: CallMergeRounded, tone: 'accent' },
};

const ACTOR_LABELS = { PUBLIC: 'Reporter', SYSTEM: 'System', STAFF: 'Staff' };

const rupees = (value) =>
  value === null || value === undefined
    ? '—'
    : `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// /tickets/:id (SDLC §17 #9) for Admin and the assigned Technician.
export default function TicketDetailPage() {
  const { id } = useParams();
  const validId = /^\d+$/.test(id ?? '') && Number(id) > 0 && Number(id) <= 2147483647;
  const ticketQuery = useTicket(validId ? Number(id) : null, { enabled: validId });
  const { user } = useAuth();
  const [toast, setToast] = useState(null);

  if (!validId) return <NotFound />;
  if (ticketQuery.isPending) return <DetailSkeleton />;
  if (ticketQuery.isError) {
    const status = ticketQuery.error?.response?.status;
    if (status === 404 || status === 400) return <NotFound />;
    if (status === 403) {
      return (
        <StateCard>
          <EmptyState
            title="This ticket isn't assigned to you"
            description="You can only open tickets assigned to you. Your jobs are on My jobs."
            illustration="lost"
            action={
              <Button component={RouterLink} to="/tech" variant="outlined">
                Go to My jobs
              </Button>
            }
          />
        </StateCard>
      );
    }
    return (
      <StateCard>
        <ErrorState
          title="Couldn't load this ticket"
          message={errorMessage(ticketQuery.error)}
          onRetry={() => ticketQuery.refetch()}
        />
      </StateCard>
    );
  }

  return (
    <TicketView
      ticket={ticketQuery.data}
      user={user}
      onToast={setToast}
      toast={<Toast toast={toast} onClose={() => setToast(null)} />}
    />
  );
}

function TicketView({ ticket, user, onToast, toast }) {
  const isAdmin = user?.role === ADMIN;
  const actions = availableActions(ticket, user);
  const [open, setOpen] = useState(null); // the action whose dialog is open
  const confirm = useTicketAction(ticket.id);

  const done = (action) => () => {
    setOpen(null);
    onToast({ message: SUCCESS[action] });
  };
  const closeDialog = () => {
    if (!confirm.isPending) {
      confirm.reset();
      setOpen(null);
    }
  };
  const runConfirm = (action) => confirm.mutate({ action }, { onSuccess: () => done(action)() });

  const isFinal = ticket.status === 'CLOSED' || ticket.status === 'REJECTED';

  return (
    <>
      <Box sx={{ mb: 1 }}>
        <Button
          component={RouterLink}
          to={isAdmin ? '/admin/tickets' : '/tech'}
          startIcon={<ArrowBackRounded />}
          color="inherit"
          size="small"
        >
          {isAdmin ? 'Ticket queue' : 'My jobs'}
        </Button>
      </Box>
      <PageHeader eyebrow={`Ticket ${ticket.reference}`} title={ticket.title} />
      <Stack
        direction="row"
        spacing={1}
        sx={{ flexWrap: 'wrap', rowGap: 1, alignItems: 'center', mt: -1.5, mb: 3 }}
      >
        <StatusChip status={ticket.status} />
        <PriorityChip priority={ticket.priority} />
        <DueCell ticket={ticket} />
        {ticket.reopenCount > 0 && (
          <ToneChip
            tone="warning"
            icon={<ReplayRounded />}
            label={`Reopened ${ticket.reopenCount}×`}
          />
        )}
      </Stack>

      <Stack spacing={2} sx={{ mb: 3 }}>
        {ticket.possibleDuplicateOf && ticket.status === 'SUBMITTED' && (
          <Alert
            severity="info"
            action={
              isAdmin && actions.includes('merge') ? (
                <Button color="inherit" size="small" onClick={() => setOpen('merge')}>
                  Merge
                </Button>
              ) : undefined
            }
          >
            Possible duplicate of{' '}
            <Link component={RouterLink} to={`/tickets/${ticket.possibleDuplicateOf.id}`}>
              {ticket.possibleDuplicateOf.reference}
            </Link>
            . The reporter chose to open a new ticket although that one was open.
          </Alert>
        )}
        {ticket.status === 'REJECTED' && ticket.rejectionReason && (
          <Alert severity="warning">Rejected: {ticket.rejectionReason}</Alert>
        )}
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 2fr) minmax(0, 1fr)' },
          alignItems: 'start',
        }}
      >
        <Stack spacing={3} sx={{ minWidth: 0, order: { xs: 2, md: 1 } }}>
          <ReportsCard ticket={ticket} isAdmin={isAdmin} />
          <LogsCard logs={ticket.logs} />
          <SectionCard title="Timeline" subtitle="Every change, oldest first.">
            <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5 }}>
              <Timeline aria-label="Ticket timeline" items={timelineItems(ticket.events)} />
            </Box>
          </SectionCard>
          {canComment(ticket, user) && (
            <SectionCard title="Comment">
              <CommentBox ticketId={ticket.id} isAdmin={isAdmin} onDone={done('comments')} />
            </SectionCard>
          )}
        </Stack>

        <Stack spacing={3} sx={{ minWidth: 0, order: { xs: 1, md: 2 } }}>
          <SectionCard title="Actions">
            <Stack spacing={1.25} sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5 }}>
              {actions.map((action) => {
                const meta = ACTION_BUTTONS[action];
                const { Icon } = meta;
                return (
                  <Button
                    key={action}
                    variant={meta.variant}
                    color={meta.color ?? 'primary'}
                    startIcon={<Icon />}
                    size="large"
                    onClick={() => setOpen(action)}
                    fullWidth
                  >
                    {meta.label}
                  </Button>
                );
              })}
              {actions.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  {isFinal
                    ? `This ticket is ${ticket.status === 'CLOSED' ? 'closed' : 'rejected'}. Nothing more can be done.`
                    : 'No actions for you in this state.'}
                </Typography>
              )}
            </Stack>
          </SectionCard>
          <AssetCard asset={ticket.asset} />
          <DetailsCard ticket={ticket} />
        </Stack>
      </Box>

      {(open === 'assign' || open === 'reassign') && (
        <AssignDialog ticket={ticket} onClose={() => setOpen(null)} onDone={done(open)} />
      )}
      {open === 'reject' && (
        <RejectDialog ticket={ticket} onClose={() => setOpen(null)} onDone={done('reject')} />
      )}
      {open === 'merge' && (
        <MergeDialog ticket={ticket} onClose={() => setOpen(null)} onDone={done('merge')} />
      )}
      {open === 'log' && (
        <AddLogDialog
          ticket={ticket}
          onClose={() => setOpen(null)}
          onDone={(updated) => {
            setOpen(null);
            onToast({ message: updated?.status === 'RESOLVED' ? 'Job resolved.' : 'Log added.' });
          }}
        />
      )}
      {open === 'reopen' && (
        <ReopenDialog ticket={ticket} onClose={() => setOpen(null)} onDone={done('reopen')} />
      )}
      <ConfirmDialog
        open={open === 'start'}
        title={`Start work on ${ticket.reference}?`}
        message="The ticket moves to In progress and the asset shows as under maintenance."
        confirmLabel="Start job"
        loading={confirm.isPending}
        error={confirm.isError ? errorMessage(confirm.error) : undefined}
        onConfirm={() => runConfirm('start')}
        onCancel={closeDialog}
      />
      <ConfirmDialog
        open={open === 'close'}
        title={`Close ${ticket.reference}?`}
        message="Closing is final. Use it when the fix is confirmed. To send it back instead, use Reopen."
        confirmLabel="Close ticket"
        loading={confirm.isPending}
        error={confirm.isError ? errorMessage(confirm.error) : undefined}
        onConfirm={() => runConfirm('close')}
        onCancel={closeDialog}
      />
      {toast}
    </>
  );
}

function timelineItems(events) {
  return events.map((event) => {
    const meta = EVENT_META[event.type] ?? {
      title: event.type,
      Icon: FlagOutlined,
      tone: 'neutral',
    };
    const { Icon } = meta;
    const who = event.actorUser?.name ?? ACTOR_LABELS[event.actorType] ?? '';
    return {
      id: event.id,
      title: meta.title,
      description: event.message,
      time: formatDateTime(event.createdAt),
      dateTime: event.createdAt,
      actor: [who, event.isPublic ? 'Public' : 'Staff only'].filter(Boolean).join(' · '),
      icon: <Icon />,
      tone: meta.tone,
    };
  });
}

function ReportsCard({ ticket, isAdmin }) {
  const { reports } = ticket;
  return (
    <SectionCard
      title={`Reports (${reports.length})`}
      subtitle="What people said. Reports are never edited."
    >
      {reports.length === 0 ? (
        <EmptyState title="No reports" description="Its reports were merged elsewhere." />
      ) : (
        <Stack divider={<Divider />} component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {reports.map((report) => (
            <Box component="li" key={report.id} sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
              <Stack
                direction="row"
                spacing={1}
                sx={{ flexWrap: 'wrap', rowGap: 0.5, alignItems: 'baseline', mb: 0.75 }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {issueLabel(report.issueType)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatDateTime(report.createdAt)} ·{' '}
                  {LINK_TYPE_LABELS[report.linkType] ?? report.linkType}
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {report.description}
              </Typography>
              {/* Reporter details are for admins only (SDLC §7, §16). The server leaves them
                  out for technicians; the page checks the role too. */}
              {isAdmin && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  component="p"
                  sx={{ mt: 0.75 }}
                  data-testid="reporter-details"
                >
                  Reporter: {report.reporterName || 'Not given'} ·{' '}
                  {report.reporterEmail || 'No email'} · Tracking code {report.trackingCode ?? '—'}
                </Typography>
              )}
            </Box>
          ))}
        </Stack>
      )}
    </SectionCard>
  );
}

function LogsCard({ logs }) {
  return (
    <SectionCard title="Maintenance logs" subtitle="Each repair attempt. Logs are never edited.">
      {logs.length === 0 ? (
        <EmptyState
          title="No maintenance logs yet"
          description="The technician adds a log for each repair attempt."
          illustration="construction"
        />
      ) : (
        <Stack divider={<Divider />} component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {logs.map((log) => (
            <Box component="li" key={log.id} sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
              <Stack
                direction="row"
                spacing={1}
                sx={{ flexWrap: 'wrap', rowGap: 0.5, alignItems: 'center', mb: 0.75 }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {OUTCOME_LABELS[log.outcome] ?? log.outcome}
                </Typography>
                {log.resolvesTicket && (
                  <ToneChip
                    tone="success"
                    icon={<CheckCircleOutlineRounded />}
                    label="Resolved the ticket"
                  />
                )}
                <Typography variant="caption" color="text.secondary">
                  {formatDateTime(log.createdAt)} · {log.technician?.name ?? '—'}
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                <strong>Diagnosis:</strong> {log.diagnosis}
              </Typography>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                <strong>Work:</strong> {log.workPerformed}
              </Typography>
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
                Parts {rupees(log.partsCost)} · Labour {rupees(log.labourCost)} · Downtime{' '}
                {log.downtimeHours ?? '—'} h
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
    </SectionCard>
  );
}

function Field({ label, children }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="dt">
        {label}
      </Typography>
      <Typography variant="body2" component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

function AssetCard({ asset }) {
  return (
    <SectionCard title="Asset">
      <Stack component="dl" spacing={1.25} sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5, m: 0 }}>
        <Field label="Code">
          <Link
            component={RouterLink}
            to={`/assets/${asset.id}`}
            underline="hover"
            sx={{ fontWeight: 700 }}
          >
            {asset.assetCode}
          </Link>
        </Field>
        <Field label="Name">{asset.name}</Field>
        <Field label="Type">{asset.assetType?.name ?? '—'}</Field>
        <Field label="Location">
          Block {asset.room.block.code} · Room {asset.room.number} · {asset.room.label}
        </Field>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          <AssetStatusChip status={asset.status} />
          {asset.criticality && <CriticalityChip criticality={asset.criticality} />}
        </Stack>
        <Field label="Last serviced">{formatDate(asset.lastServicedAt)}</Field>
      </Stack>
    </SectionCard>
  );
}

function DetailsCard({ ticket }) {
  return (
    <SectionCard title="Details">
      <Stack component="dl" spacing={1.25} sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5, m: 0 }}>
        <Field label="Department">{ticket.department?.name ?? '—'}</Field>
        <Field label="Technician">{ticket.assignedTo?.name ?? 'Unassigned'}</Field>
        <Field label="Created">{formatDateTime(ticket.createdAt)}</Field>
        <Field label="Due">{formatDateTime(ticket.dueAt)}</Field>
        <Field label="Assigned">{formatDateTime(ticket.assignedAt)}</Field>
        <Field label="Started">{formatDateTime(ticket.startedAt)}</Field>
        <Field label="Resolved">{formatDateTime(ticket.resolvedAt)}</Field>
        <Field label="Closed">{formatDateTime(ticket.closedAt)}</Field>
      </Stack>
    </SectionCard>
  );
}

function StateCard({ children }) {
  return <Card sx={{ mt: 2 }}>{children}</Card>;
}

function NotFound() {
  const { user } = useAuth();
  return (
    <StateCard>
      <EmptyState
        title="Ticket not found"
        description="It may have a wrong number in the link."
        illustration="lost"
        action={
          <Button
            component={RouterLink}
            to={user?.role === ADMIN ? '/admin/tickets' : '/tech'}
            variant="outlined"
          >
            {user?.role === ADMIN ? 'Go to the ticket queue' : 'Go to My jobs'}
          </Button>
        }
      />
    </StateCard>
  );
}

function DetailSkeleton() {
  return (
    <Box role="status" aria-label="Loading ticket">
      <CardSkeleton count={1} />
      <Box sx={{ mt: 3 }}>
        <ListSkeleton rows={4} />
      </Box>
    </Box>
  );
}
