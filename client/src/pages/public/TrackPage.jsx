import CheckRounded from '@mui/icons-material/CheckRounded';
import ReportGmailerrorredRounded from '@mui/icons-material/ReportGmailerrorredRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import ThumbDownAltOutlined from '@mui/icons-material/ThumbDownAltOutlined';
import ThumbUpAltOutlined from '@mui/icons-material/ThumbUpAltOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { errorKind, friendlyMessage, sendFeedback } from '../../api/public.js';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import PriorityChip from '../../components/PriorityChip.jsx';
import PublicPage from '../../components/PublicPage.jsx';
import StatusChip, { STATUS_META } from '../../components/StatusChip.jsx';
import Timeline from '../../components/Timeline.jsx';
import Toast from '../../components/Toast.jsx';
import { useTracking } from '../../hooks/usePublic.js';
import { formatDateTimeIst } from '../../lib/dates.js';
import { REPORT_LIMITS, TRACKING_CODE_PATTERN } from '../../lib/issueTypes.js';

const normalise = (text) => text.trim().toUpperCase();
const CODE_HELP = 'Enter a code like TRK-7K3P9Q. It has TRK-, then 6 letters and digits.';

// The normal path of a ticket. REJECTED is not on it; see Stepper.
const STEPS = ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

// Horizontal stepper with an icon for each step (DESIGN.md). Done steps show a tick, the
// current step is outlined and marked aria-current, so state is never colour alone.
function Stepper({ status }) {
  const current = STEPS.indexOf(status);
  return (
    <Box
      component="ol"
      aria-label="Progress"
      sx={{ display: 'flex', listStyle: 'none', p: 0, m: 0, width: '100%' }}
    >
      {STEPS.map((step, index) => {
        const { label, Icon } = STATUS_META[step];
        const done = index < current;
        const active = index === current;
        return (
          <Box
            component="li"
            key={step}
            aria-current={active ? 'step' : undefined}
            sx={{ flex: 1, minWidth: 0, textAlign: 'center', position: 'relative' }}
          >
            {index > 0 && (
              <Box
                aria-hidden
                sx={{
                  position: 'absolute',
                  top: 19,
                  right: '50%',
                  width: '100%',
                  height: 2,
                  bgcolor: index <= current ? 'primary.main' : 'divider',
                }}
              />
            )}
            <Box
              aria-hidden
              sx={(theme) => ({
                position: 'relative',
                mx: 'auto',
                width: 40,
                height: 40,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                color:
                  done || active ? theme.palette.tone.primary.fg : theme.palette.text.secondary,
                backgroundColor: done
                  ? theme.palette.tone.primary.bg
                  : theme.palette.background.paper,
                border: `2px solid ${
                  done || active ? theme.palette.primary.main : theme.palette.divider
                }`,
                boxShadow: active ? `0 0 0 4px ${theme.palette.tone.primary.bg}` : 'none',
                '& svg': { fontSize: 20 },
              })}
            >
              {done ? <CheckRounded /> : <Icon />}
            </Box>
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                mt: 0.75,
                px: 0.25,
                fontSize: '0.7rem',
                lineHeight: 1.2,
                fontWeight: active ? 700 : 500,
                color: done || active ? 'text.primary' : 'text.secondary',
              }}
            >
              {label}
              {active && (
                <Box component="span" sx={{ position: 'absolute', left: -10000 }}>
                  {' '}
                  (current step)
                </Box>
              )}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}

function RejectedNotice() {
  return (
    <Alert severity="error" icon={<ReportGmailerrorredRounded />}>
      This report was not taken forward. The reason is in the history below.
    </Alert>
  );
}

// "Is it fixed?" buttons. Only rendered when the server says feedbackAllowed (status RESOLVED).
// The comment is read by staff only (decision 0013).
function FeedbackCard({ code, onDone }) {
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState(null);
  const send = useMutation({
    mutationFn: (outcome) =>
      sendFeedback(code, { outcome, ...(comment.trim() && { comment: comment.trim() }) }),
    onSuccess: (view, outcome) => onDone(view, outcome),
    onError: (error) => {
      setMessage({
        kind: errorKind(error),
        text:
          errorKind(error) === 'conflict'
            ? 'This ticket was just updated, so we reloaded it. Here is the latest.'
            : friendlyMessage(error),
      });
      if (errorKind(error) === 'conflict') onDone(null, null);
    },
  });
  const tooLong = comment.trim().length > REPORT_LIMITS.descriptionMax;

  return (
    <Card component="section" aria-labelledby="feedback-heading">
      <CardContent>
        <Typography id="feedback-heading" variant="h6" component="h2">
          Is it fixed now?
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
          Staff marked this as resolved. Please tell us if it works.
        </Typography>
        <TextField
          label="Add a comment (optional)"
          fullWidth
          multiline
          minRows={2}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          disabled={send.isPending}
          error={tooLong}
          helperText={
            tooLong
              ? `Please keep it under ${REPORT_LIMITS.descriptionMax} characters.`
              : 'Only staff can read this.'
          }
        />
        {message && (
          <Alert
            severity={message.kind === 'conflict' ? 'info' : 'error'}
            role="alert"
            sx={{ mt: 2 }}
          >
            {message.text}
          </Alert>
        )}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 2 }}>
          <Button
            variant="contained"
            size="large"
            color="success"
            startIcon={<ThumbUpAltOutlined />}
            disabled={send.isPending || tooLong}
            onClick={() => send.mutate('FIXED')}
            sx={{ minHeight: 48, flex: 1 }}
          >
            Yes, it&apos;s fixed
          </Button>
          <Button
            variant="outlined"
            size="large"
            color="error"
            startIcon={<ThumbDownAltOutlined />}
            disabled={send.isPending || tooLong}
            onClick={() => send.mutate('STILL_BROKEN')}
            sx={{ minHeight: 48, flex: 1 }}
          >
            Still broken
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

function eventItems(events) {
  return events.map((event, index) => {
    const meta = STATUS_META[event.toStatus];
    const Icon = meta?.Icon;
    return {
      id: `${index}-${event.createdAt}`,
      title: event.message,
      time: formatDateTimeIst(event.createdAt),
      dateTime: event.createdAt,
      tone: meta?.tone ?? 'neutral',
      icon: Icon ? <Icon /> : undefined,
    };
  });
}

function TrackSkeleton() {
  return (
    <Box role="status" aria-busy="true" aria-label="Loading your report">
      <Skeleton width="30%" height={20} />
      <Skeleton width="60%" height={40} />
      <Skeleton variant="rounded" height={72} sx={{ my: 3 }} />
      <Skeleton variant="rounded" height={160} />
    </Box>
  );
}

// The code entry form shown at /track, and under errors at /track/:code.
function CodeForm({ initial = '' }) {
  const navigate = useNavigate();
  const [text, setText] = useState(initial);
  const [error, setError] = useState(null);
  const submit = (event) => {
    event.preventDefault();
    const code = normalise(text);
    if (!TRACKING_CODE_PATTERN.test(code)) {
      setError(CODE_HELP);
      return;
    }
    navigate(`/track/${code}`);
  };
  return (
    <Box component="form" noValidate onSubmit={submit} aria-label="Find your report">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { sm: 'flex-start' } }}
      >
        <TextField
          label="Tracking code"
          placeholder="TRK-7K3P9Q"
          fullWidth
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          error={Boolean(error)}
          helperText={error ?? 'You were given this code after sending your report.'}
          slotProps={{
            htmlInput: { maxLength: 20, autoCapitalize: 'characters', autoComplete: 'off' },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          startIcon={<SearchRounded />}
          sx={{ minHeight: 56, flexShrink: 0 }}
        >
          Track
        </Button>
      </Stack>
    </Box>
  );
}

function TrackView({ code }) {
  const queryClient = useQueryClient();
  const valid = TRACKING_CODE_PATTERN.test(code);
  const { data, isPending, isError, error, refetch } = useTracking(code, valid);
  const [toast, setToast] = useState(null);

  if (!valid) {
    return (
      <>
        <PageHeader title="Track a report" subtitle={CODE_HELP} />
        <CodeForm initial={code} />
      </>
    );
  }
  if (isPending) return <TrackSkeleton />;
  if (isError) {
    return error?.response?.status === 404 ? (
      <>
        <EmptyState
          illustration="search"
          titleComponent="h1"
          title="We can't find that code"
          description="Check it for typing mistakes. Letters like O and I are never used, and codes start with TRK-."
        />
        <CodeForm initial={code} />
      </>
    ) : (
      <ErrorState
        title="Couldn't load your report"
        message={friendlyMessage(error)}
        onRetry={refetch}
      />
    );
  }

  const onFeedbackDone = (view, outcome) => {
    if (view) {
      queryClient.setQueryData(['public', 'track', code], view);
      setToast({
        message:
          outcome === 'FIXED'
            ? 'Thank you. The ticket is closed.'
            : 'Thanks for telling us. We have reopened it.',
      });
    } else {
      refetch();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={data.reference}
        title={`${data.asset.name}`}
        subtitle={`${data.asset.assetCode} · ${data.block.name} · Room ${data.room.number}`}
      />
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack
            direction="row"
            spacing={1}
            sx={{ mb: 3, flexWrap: 'wrap', rowGap: 1, alignItems: 'center' }}
          >
            <StatusChip status={data.status} size="medium" />
            <PriorityChip priority={data.priority} size="medium" />
            {data.dueAt && data.status !== 'CLOSED' && data.status !== 'REJECTED' && (
              <Typography variant="body2" color="text.secondary">
                Target: {formatDateTimeIst(data.dueAt)}
              </Typography>
            )}
          </Stack>
          {data.status === 'REJECTED' ? <RejectedNotice /> : <Stepper status={data.status} />}
        </CardContent>
      </Card>

      {data.feedbackAllowed && (
        <Box sx={{ mb: 3 }}>
          <FeedbackCard code={code} onDone={onFeedbackDone} />
        </Box>
      )}

      <Typography variant="h6" component="h2" sx={{ mb: 2 }}>
        What has happened
      </Typography>
      {data.events.length === 0 ? (
        <Typography color="text.secondary">Nothing to show yet.</Typography>
      ) : (
        <Timeline items={eventItems(data.events)} aria-label="History of your report" />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

// Screen 5 (SDLC §17): `/track` asks for the code, `/track/:code` shows the report.
export default function TrackPage() {
  const { code } = useParams();
  return (
    <PublicPage>
      {code ? (
        <TrackView key={code} code={normalise(code)} />
      ) : (
        <>
          <PageHeader title="Track a report" subtitle="See where your report has got to." />
          <CodeForm />
        </>
      )}
    </PublicPage>
  );
}
