import ContentPasteSearchOutlined from '@mui/icons-material/ContentPasteSearchOutlined';
import { Alert, Box, FormHelperText, Skeleton, Stack, Typography } from '@mui/material';
import StatusChip from '../../../components/StatusChip.jsx';
import { timeAgo } from '../../../lib/dates.js';
import { issueLabel } from '../../../lib/issueTypes.js';
import OptionTile from './OptionTile.jsx';

// What the reporter sees after choosing an issue type (SDLC §8.1 step 4): an existing open
// ticket for the same problem with two choices, plus any other open issues on the asset.
// `check` is the useDuplicateCheck result; `choice` is 'link', 'new' or null.
export default function DuplicatePanel({ check, choice, onChoice, error }) {
  if (check.isFetching) {
    return (
      <Box role="status" aria-busy="true" aria-label="Checking for existing reports">
        <Skeleton variant="rounded" height={96} />
      </Box>
    );
  }
  if (check.isError) {
    return (
      <Alert severity="info">
        We couldn&apos;t check for existing reports just now. You can still send yours.
      </Alert>
    );
  }
  const suggested = check.data?.suggestedTicket;
  const others = check.data?.otherOpenIssues ?? [];
  if (!suggested && others.length === 0) return null;

  return (
    <Stack spacing={2}>
      {suggested && (
        <Box
          component="section"
          aria-labelledby="duplicate-heading"
          sx={(theme) => ({
            p: 2,
            borderRadius: `${theme.app.radius.card}px`,
            border: `1px solid ${theme.palette.tone.warning.border}`,
            backgroundColor: theme.palette.tone.warning.bg,
          })}
        >
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
            <ContentPasteSearchOutlined
              aria-hidden
              sx={(theme) => ({ color: theme.palette.tone.warning.fg, mt: 0.25 })}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography id="duplicate-heading" component="h3" sx={{ fontWeight: 700 }}>
                This may already be reported
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                <strong>{suggested.reference}</strong> · {issueLabel(suggested.issueType)}
              </Typography>
              <Stack
                direction="row"
                spacing={1}
                sx={{ mt: 1, alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}
              >
                <StatusChip status={suggested.status} />
                <Typography variant="caption">Reported {timeAgo(suggested.createdAt)}</Typography>
              </Stack>
            </Box>
          </Stack>
          <Stack
            component="fieldset"
            spacing={1}
            sx={{ border: 0, p: 0, m: 0, mt: 2, minWidth: 0 }}
          >
            <Box component="legend" sx={{ position: 'absolute', left: -10000 }}>
              What would you like to do?
            </Box>
            <OptionTile
              name="duplicateChoice"
              value="link"
              checked={choice === 'link'}
              onChange={onChoice}
              minHeight={56}
            >
              <Typography sx={{ fontWeight: 600, pr: 3 }}>Add my report to this ticket</Typography>
            </OptionTile>
            <OptionTile
              name="duplicateChoice"
              value="new"
              checked={choice === 'new'}
              onChange={onChoice}
              minHeight={56}
            >
              <Typography sx={{ fontWeight: 600, pr: 3 }}>Report as a new problem</Typography>
            </OptionTile>
            {error && (
              <FormHelperText error role="alert" sx={{ fontSize: '0.875rem' }}>
                {error}
              </FormHelperText>
            )}
          </Stack>
        </Box>
      )}
      {others.length > 0 && (
        <Box component="section" aria-label="Other open issues on this asset">
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            Other open issues on this asset:
          </Typography>
          <Stack component="ul" spacing={0.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {others.map((ticket) => (
              <Typography component="li" variant="body2" key={ticket.id}>
                {ticket.reference} · {issueLabel(ticket.issueType)} · {timeAgo(ticket.createdAt)}
              </Typography>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
