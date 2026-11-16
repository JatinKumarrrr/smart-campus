import {
  Alert,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect } from 'react';
import { errorMessage } from '../../api/auth.js';
import { OPEN_STATUSES } from '../../api/tickets.js';
import FormDialog from '../../components/FormDialog.jsx';
import { ListSkeleton } from '../../components/Skeletons.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import { useTicketList } from '../../hooks/useTickets.js';
import { issueLabel } from '../../lib/issueTypes.js';
import { useTicketForm } from './useTicketForm.js';

// Merge a SUBMITTED ticket into another open ticket on the SAME asset (SDLC §9, §14.3).
// Candidates come from GET /api/tickets?q=<asset code> (list rows carry asset.id), filtered
// here to the same asset and an open status, without this ticket (decision 0016).
export default function MergeDialog({ ticket, onClose, onDone }) {
  const list = useTicketList({ q: ticket.asset.assetCode, page: 1, pageSize: 100 });
  const candidates = (list.data?.data ?? []).filter(
    (row) =>
      row.id !== ticket.id &&
      row.asset?.id === ticket.asset.id &&
      OPEN_STATUSES.includes(row.status),
  );

  const form = useTicketForm({
    ticketId: ticket.id,
    action: 'merge',
    initialValues: { targetTicketId: '' },
    toBody: (values) => ({ targetTicketId: Number(values.targetTicketId) }),
    check: (values) => (values.targetTicketId ? {} : { targetTicketId: 'Choose a ticket.' }),
    fields: ['targetTicketId'],
    onDone,
  });

  // The "possible duplicate" ticket is chosen first when it is a candidate.
  const suggestedId = ticket.possibleDuplicateOf?.id;
  const suggestedIsCandidate = candidates.some((row) => row.id === suggestedId);
  const { setValue } = form;
  const chosen = form.values.targetTicketId;
  useEffect(() => {
    if (chosen === '' && suggestedIsCandidate) setValue('targetTicketId', String(suggestedId));
  }, [chosen, suggestedIsCandidate, suggestedId, setValue]);

  const reports = ticket.reports?.length ?? 0;
  let body;
  if (list.isPending) {
    body = <ListSkeleton rows={2} />;
  } else if (list.isError) {
    body = <Alert severity="error">{errorMessage(list.error)}</Alert>;
  } else if (candidates.length === 0) {
    body = (
      <Alert severity="info">
        No other open ticket on {ticket.asset.assetCode}. Only open tickets on the same asset can be
        merge targets.
      </Alert>
    );
  } else {
    body = (
      <FormControl error={Boolean(form.errors.targetTicketId)} disabled={form.saving}>
        <FormLabel id="merge-target-label">Merge into</FormLabel>
        <RadioGroup
          aria-labelledby="merge-target-label"
          name="targetTicketId"
          value={chosen}
          onChange={(event) => setValue('targetTicketId', event.target.value)}
        >
          {candidates.map((row) => (
            <FormControlLabel
              key={row.id}
              value={String(row.id)}
              control={<Radio />}
              label={
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {row.reference}
                  </Typography>
                  <Typography variant="body2">{issueLabel(row.issueType)}</Typography>
                  <StatusChip status={row.status} />
                  {row.id === suggestedId && (
                    <Typography variant="caption" color="text.secondary">
                      Possible duplicate
                    </Typography>
                  )}
                </Stack>
              }
            />
          ))}
        </RadioGroup>
        {form.errors.targetTicketId && (
          <FormHelperText>{form.errors.targetTicketId}</FormHelperText>
        )}
      </FormControl>
    );
  }

  return (
    <FormDialog
      title={`Merge ${ticket.reference}`}
      message={form.message}
      saving={form.saving}
      dirty={candidates.length > 0}
      submitLabel="Merge"
      onSubmit={form.submit}
      onClose={onClose}
    >
      <Typography color="text.secondary">
        {reports === 1 ? 'Its report moves' : `All ${reports} reports move`} to the chosen ticket.
        This ticket becomes Rejected as a duplicate. No report is deleted.
      </Typography>
      {body}
    </FormDialog>
  );
}
