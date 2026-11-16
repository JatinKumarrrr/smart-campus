import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import BoltRounded from '@mui/icons-material/BoltRounded';
import QrCodeScannerRounded from '@mui/icons-material/QrCodeScannerRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SendRounded from '@mui/icons-material/SendRounded';
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Skeleton,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { errorKind, friendlyMessage, submitReport } from '../../api/public.js';
import { formErrors } from '../../api/masterData.js';
import { AssetStatusChip } from '../../components/AssetChips.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PublicPage from '../../components/PublicPage.jsx';
import { useAsset, useDuplicateCheck } from '../../hooks/usePublic.js';
import { issueLabel, REPORT_LIMITS } from '../../lib/issueTypes.js';
import DuplicatePanel from './report/DuplicatePanel.jsx';
import Honeypot from './report/Honeypot.jsx';
import IssueTypeTiles from './report/IssueTypeTiles.jsx';
import { AssetTypeIcon, IconBadge } from './RoomPage.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Fields the API can report an error on (decision 0012). `linkToTicketId` is shown on the
// duplicate panel under the key `choice`.
const API_FIELDS = [
  'issueType',
  'description',
  'reporterName',
  'reporterEmail',
  'website',
  'linkToTicketId',
];

// Which fields belong to each mobile section (one section at a time).
const STEPS = [
  { title: "What's wrong?", fields: ['issueType', 'choice'] },
  { title: 'Tell us more', fields: ['description'] },
  { title: 'Your details', fields: ['reporterName', 'reporterEmail'] },
];

// Browser checks for the fields a section holds. Returns { field: message } (empty = fine).
// The server checks everything again; its messages are shown on the same fields.
export function validateReport(values, { needsChoice }) {
  const problems = {};
  if (!values.issueType) problems.issueType = 'Choose what kind of problem it is.';
  if (values.issueType && needsChoice && !values.choice) {
    problems.choice = 'Choose one of the two options to continue.';
  }
  const description = values.description.trim();
  if (description.length < REPORT_LIMITS.descriptionMin) {
    problems.description = `Please write at least ${REPORT_LIMITS.descriptionMin} characters so staff know what to look for.`;
  } else if (description.length > REPORT_LIMITS.descriptionMax) {
    problems.description = `Please keep it under ${REPORT_LIMITS.descriptionMax} characters.`;
  }
  const email = values.reporterEmail.trim();
  if (email && (!EMAIL_PATTERN.test(email) || email.length > REPORT_LIMITS.emailMax)) {
    problems.reporterEmail = 'Enter a valid email address, or leave it empty.';
  }
  if (values.reporterName.trim().length > REPORT_LIMITS.nameMax) {
    problems.reporterName = `Please keep your name under ${REPORT_LIMITS.nameMax} characters.`;
  }
  return problems;
}

function HazardNotice() {
  return (
    <Alert severity="warning" icon={<BoltRounded />} role="alert">
      <strong>Electrical hazard.</strong> Keep away from it and do not touch it. Please also tell a
      member of staff in person, right now. A report alone may take time to reach someone.
    </Alert>
  );
}

function AssetHeader({ asset, room, block }) {
  return (
    <Stack
      direction="row"
      spacing={2}
      sx={(theme) => ({
        p: 2,
        mb: 3,
        alignItems: 'center',
        borderRadius: `${theme.app.radius.card}px`,
        border: `1px solid ${theme.palette.divider}`,
        backgroundColor: 'background.paper',
      })}
    >
      <IconBadge>
        <AssetTypeIcon name={asset.assetType?.name} />
      </IconBadge>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="overline" color="primary" component="p" sx={{ lineHeight: 1.6 }}>
          Report a problem
        </Typography>
        <Typography component="h1" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
          {asset.name}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {asset.assetCode} · {block.name} · Room {room.number}
        </Typography>
        {asset.status !== 'OPERATIONAL' && (
          <Box sx={{ mt: 0.75 }}>
            <AssetStatusChip status={asset.status} />
          </Box>
        )}
      </Box>
    </Stack>
  );
}

// The sticky bar is fixed to the bottom of the screen on phones and an ordinary row from the
// `sm` breakpoint up.
function ActionBar({ children }) {
  return (
    <Box
      sx={(theme) => ({
        position: { xs: 'fixed', sm: 'static' },
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: theme.zIndex.appBar - 1,
        px: { xs: 2, sm: 0 },
        pt: { xs: 1.5, sm: 0 },
        pb: { xs: 'calc(12px + env(safe-area-inset-bottom))', sm: 0 },
        backgroundColor: { xs: theme.app.glass.background, sm: 'transparent' },
        backdropFilter: { xs: 'saturate(180%) blur(12px)', sm: 'none' },
        WebkitBackdropFilter: { xs: 'saturate(180%) blur(12px)', sm: 'none' },
        borderTop: { xs: `1px solid ${theme.app.glass.border}`, sm: 'none' },
      })}
    >
      {children}
    </Box>
  );
}

function ReportForm({ data }) {
  const { asset, room, block, openTickets } = data;
  const navigate = useNavigate();
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('sm'), { noSsr: true });

  const [values, setValues] = useState({
    issueType: '',
    description: '',
    reporterName: '',
    reporterEmail: '',
    website: '', // honeypot
  });
  // { mode: 'link' | 'new', forId } so a choice made for one ticket is never applied to another.
  const [choiceState, setChoiceState] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [step, setStep] = useState(0);

  const dup = useDuplicateCheck(asset.id, values.issueType);
  const checking = Boolean(values.issueType) && dup.isFetching;
  const suggested = dup.data?.suggestedTicket ?? null;
  const choice =
    choiceState && suggested && choiceState.forId === suggested.id ? choiceState.mode : null;
  const needsChoice = Boolean(suggested);
  const allValues = { ...values, choice };

  const clearError = (...names) =>
    setErrors((previous) => {
      if (!names.some((name) => previous[name])) return previous;
      const next = { ...previous };
      for (const name of names) delete next[name];
      return next;
    });

  const setField = (name) => (event) => {
    setValues((previous) => ({ ...previous, [name]: event.target.value }));
    clearError(name);
  };
  const chooseIssue = (issueType) => {
    setValues((previous) => ({ ...previous, issueType }));
    setChoiceState(null); // a different issue type means a different duplicate check
    setMessage(null);
    clearError('issueType', 'choice');
  };
  const chooseDuplicate = (mode) => {
    setChoiceState({ mode, forId: suggested?.id });
    clearError('choice');
  };

  const send = useMutation({
    mutationFn: submitReport,
    onSuccess: (result) =>
      navigate(`/submitted/${result.trackingCode}`, {
        state: { reference: result.reference, linkType: result.linkType },
      }),
    onError: (error) => {
      const kind = errorKind(error);
      const result = formErrors(error, { fields: API_FIELDS });
      const fieldErrors = { ...result.fields };
      if (fieldErrors.linkToTicketId) {
        // The ticket we showed is no longer a match. Ask again and let the reporter choose.
        fieldErrors.choice = 'That ticket changed. Please check the option again.';
        delete fieldErrors.linkToTicketId;
        setChoiceState(null);
        dup.refetch();
      }
      setErrors(fieldErrors);
      setMessage(
        kind === 'notFound'
          ? 'This asset is no longer available for reports. Please find it again.'
          : kind === 'rateLimited'
            ? 'You have sent several reports in a short time. Please wait a few minutes before sending another.'
            : result.message,
      );
      const firstBad = STEPS.findIndex((s) => s.fields.some((f) => fieldErrors[f]));
      if (isMobile && firstBad >= 0) setStep(firstBad);
    },
  });

  const lastStep = STEPS.length - 1;
  const stepProblems = (index) => {
    const all = validateReport(allValues, { needsChoice });
    return Object.fromEntries(Object.entries(all).filter(([k]) => STEPS[index].fields.includes(k)));
  };

  const goNext = () => {
    const problems = stepProblems(step);
    setErrors(problems);
    if (Object.keys(problems).length === 0) {
      setStep(step + 1);
      window.scrollTo?.({ top: 0 });
    }
  };

  const submit = () => {
    if (send.isPending || checking) return;
    setMessage(null);
    const problems = validateReport(allValues, { needsChoice });
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      const firstBad = STEPS.findIndex((s) => s.fields.some((f) => problems[f]));
      if (isMobile && firstBad >= 0) setStep(firstBad);
      return;
    }
    const body = {
      assetId: asset.id,
      issueType: values.issueType,
      description: values.description.trim(),
      website: values.website,
    };
    if (values.reporterName.trim()) body.reporterName = values.reporterName.trim();
    if (values.reporterEmail.trim()) body.reporterEmail = values.reporterEmail.trim();
    if (choice === 'link') body.linkToTicketId = suggested.id;
    send.mutate(body);
  };

  const onSubmit = (event) => {
    event.preventDefault();
    if (isMobile && step < lastStep) goNext();
    else submit();
  };

  const show = (index) => !isMobile || step === index;
  const onLastSection = !isMobile || step === lastStep;
  const hazard = values.issueType === 'ELECTRICAL_HAZARD';
  const description = values.description;

  return (
    <PublicPage>
      <AssetHeader asset={asset} room={room} block={block} />
      {openTickets.length > 0 && step === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {openTickets.length === 1
            ? '1 problem is already open on this asset.'
            : `${openTickets.length} problems are already open on this asset.`}
        </Typography>
      )}

      <Box
        component="form"
        noValidate
        onSubmit={onSubmit}
        sx={{ position: 'relative' }}
        aria-label="Report a problem"
      >
        <Honeypot
          value={values.website}
          onChange={(website) => setValues((p) => ({ ...p, website }))}
        />

        {isMobile && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="caption" color="text.secondary">
              Step {step + 1} of {STEPS.length}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={((step + 1) / STEPS.length) * 100}
              aria-label={`Step ${step + 1} of ${STEPS.length}`}
              sx={{ mt: 0.5, borderRadius: 999, height: 6 }}
            />
          </Box>
        )}

        {show(0) && (
          <Stack component="section" aria-labelledby="sec-type" spacing={2} sx={{ mb: 4 }}>
            <Typography id="sec-type" variant="h6" component="h2">
              {STEPS[0].title}
            </Typography>
            <IssueTypeTiles
              value={values.issueType}
              onChange={chooseIssue}
              error={errors.issueType}
            />
            {hazard && <HazardNotice />}
            {values.issueType && (
              <DuplicatePanel
                check={dup}
                choice={choice}
                onChoice={chooseDuplicate}
                error={errors.choice}
              />
            )}
          </Stack>
        )}

        {show(1) && (
          <Stack component="section" aria-labelledby="sec-describe" spacing={2} sx={{ mb: 4 }}>
            <Typography id="sec-describe" variant="h6" component="h2">
              {STEPS[1].title}
            </Typography>
            <TextField
              label="What is the problem?"
              name="description"
              multiline
              minRows={4}
              fullWidth
              required
              value={description}
              onChange={setField('description')}
              disabled={send.isPending}
              error={Boolean(errors.description)}
              helperText={
                errors.description ??
                `${description.trim().length}/${REPORT_LIMITS.descriptionMax} characters. Say what you saw or heard.`
              }
            />
          </Stack>
        )}

        {show(2) && (
          <Stack component="section" aria-labelledby="sec-contact" spacing={2} sx={{ mb: 4 }}>
            <Typography id="sec-contact" variant="h6" component="h2">
              {STEPS[2].title}{' '}
              <Typography component="span" color="text.secondary">
                (optional)
              </Typography>
            </Typography>
            <TextField
              label="Your name"
              name="reporterName"
              autoComplete="name"
              fullWidth
              value={values.reporterName}
              onChange={setField('reporterName')}
              disabled={send.isPending}
              error={Boolean(errors.reporterName)}
              helperText={errors.reporterName ?? 'Only the maintenance admin can see this.'}
            />
            <TextField
              label="Your email"
              name="reporterEmail"
              type="email"
              autoComplete="email"
              fullWidth
              value={values.reporterEmail}
              onChange={setField('reporterEmail')}
              disabled={send.isPending}
              error={Boolean(errors.reporterEmail)}
              helperText={errors.reporterEmail ?? 'In case staff need to ask you something.'}
            />
            {values.issueType && (
              <Typography variant="body2" color="text.secondary">
                You are reporting: <strong>{issueLabel(values.issueType)}</strong> on {asset.name}
                {choice === 'link' && suggested ? `, added to ${suggested.reference}` : ''}.
              </Typography>
            )}
            {hazard && onLastSection && <HazardNotice />}
          </Stack>
        )}

        {message && (
          <Alert severity="error" role="alert" sx={{ mb: 3 }}>
            {message}
          </Alert>
        )}

        <ActionBar>
          <Stack direction="row" spacing={1.5}>
            {isMobile && step > 0 && (
              <Button
                type="button"
                variant="outlined"
                color="inherit"
                size="large"
                startIcon={<ArrowBackRounded />}
                onClick={() => {
                  setStep(step - 1);
                  setMessage(null);
                }}
                disabled={send.isPending}
                sx={{ minHeight: 48 }}
              >
                Back
              </Button>
            )}
            {onLastSection ? (
              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={send.isPending || checking}
                endIcon={<SendRounded />}
                sx={{ minHeight: 48 }}
              >
                {send.isPending ? 'Sending…' : 'Submit report'}
              </Button>
            ) : (
              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={checking}
                sx={{ minHeight: 48 }}
              >
                Next
              </Button>
            )}
          </Stack>
        </ActionBar>
        {/* Room so the fixed bar never covers the last field on a phone. */}
        <Box aria-hidden sx={{ height: { xs: 88, sm: 0 } }} />
      </Box>
    </PublicPage>
  );
}

function FormSkeleton() {
  return (
    <PublicPage>
      <Box role="status" aria-busy="true" aria-label="Loading asset">
        <Skeleton variant="rounded" height={88} sx={{ mb: 3 }} />
        <Skeleton width="45%" height={32} />
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(2, 1fr)', mt: 1 }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rounded" height={104} />
          ))}
        </Box>
      </Box>
    </PublicPage>
  );
}

function ReportFlow({ assetToken }) {
  const { data, isPending, isError, error, refetch } = useAsset(assetToken);
  if (isPending) return <FormSkeleton />;
  if (isError) {
    return (
      <PublicPage>
        {error?.response?.status === 404 ? (
          <EmptyState
            illustration="lost"
            titleComponent="h1"
            title="We can't find this asset"
            description="The QR code may be old, or the asset may have been retired. Try finding it by its code instead."
            action={
              <Button
                component={RouterLink}
                to="/find"
                variant="contained"
                startIcon={<SearchRounded />}
              >
                Find an asset
              </Button>
            }
          />
        ) : (
          <ErrorState
            title="Couldn't load this asset"
            message={friendlyMessage(error)}
            onRetry={refetch}
          />
        )}
      </PublicPage>
    );
  }
  return <ReportForm data={data} />;
}

// /report/:assetId has only a number, and no public endpoint looks an asset up by number, so
// it cannot show a form (decision 0015). It explains how to get to one.
function WhichAsset() {
  return (
    <PublicPage>
      <EmptyState
        illustration="search"
        titleComponent="h1"
        title="We need to know which asset this is"
        description="Scan the QR code on the asset or its room, or search for the asset by its code."
        action={
          <>
            <Button
              component={RouterLink}
              to="/find"
              variant="contained"
              startIcon={<SearchRounded />}
            >
              Find an asset
            </Button>
            <Button
              component={RouterLink}
              to="/track"
              variant="outlined"
              color="inherit"
              startIcon={<QrCodeScannerRounded />}
            >
              Track a report
            </Button>
          </>
        }
      />
    </PublicPage>
  );
}

// Screen 2 (SDLC §17). `/a/:assetToken` is the real form; `/report/:assetId` is a fallback.
export default function ReportPage() {
  const { assetToken } = useParams();
  return assetToken ? <ReportFlow assetToken={assetToken} /> : <WhichAsset />;
}
