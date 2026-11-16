import {
  FormControlLabel,
  FormHelperText,
  InputAdornment,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import FormDialog from '../../components/FormDialog.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  checkAmount,
  COST_MAX,
  HOURS_MAX,
  LOG_OUTCOMES,
  resolveRule,
  TEXT_MAX,
} from './logRules.js';
import { useTicketForm } from './useTicketForm.js';

const INITIAL = {
  diagnosis: '',
  workPerformed: '',
  outcome: '',
  partsCost: '',
  labourCost: '',
  downtimeHours: '',
  resolve: false,
};

const FIELDS = [
  'diagnosis',
  'workPerformed',
  'outcome',
  'partsCost',
  'labourCost',
  'downtimeHours',
  'resolve',
];

function check(values) {
  const problems = {};
  if (!values.diagnosis.trim()) problems.diagnosis = 'Required.';
  if (!values.workPerformed.trim()) problems.workPerformed = 'Required.';
  if (!values.outcome) problems.outcome = 'Choose an outcome.';
  const parts = checkAmount(values.partsCost, COST_MAX);
  if (parts) problems.partsCost = parts;
  const labour = checkAmount(values.labourCost, COST_MAX);
  if (labour) problems.labourCost = labour;
  const hours = checkAmount(values.downtimeHours, HOURS_MAX);
  if (hours) problems.downtimeHours = hours;
  return problems;
}

// Blank optional numbers are left out of the request.
const optionalNumber = (value) => (String(value).trim() === '' ? undefined : Number(value));

function toBody(values) {
  const body = {
    diagnosis: values.diagnosis.trim(),
    workPerformed: values.workPerformed.trim(),
    outcome: values.outcome,
    resolve: values.resolve,
  };
  const partsCost = optionalNumber(values.partsCost);
  const labourCost = optionalNumber(values.labourCost);
  const downtimeHours = optionalNumber(values.downtimeHours);
  if (partsCost !== undefined) body.partsCost = partsCost;
  if (labourCost !== undefined) body.labourCost = labourCost;
  if (downtimeHours !== undefined) body.downtimeHours = downtimeHours;
  return body;
}

const rupee = {
  input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> },
  htmlInput: { inputMode: 'decimal' },
};

// Add a maintenance log (SDLC §8.3 step 3 and 4), used on /tech and /tickets/:id. A log is
// append-only. "Mark as resolved" follows resolveRule: never with Not fixed, and with No fault
// found only for an admin. `onDone(ticket)` gets the ticket the server answers with.
export default function AddLogDialog({ ticket, onClose, onDone }) {
  const { user } = useAuth();
  const form = useTicketForm({
    ticketId: ticket.id,
    action: 'logs',
    initialValues: INITIAL,
    toBody,
    check,
    fields: FIELDS,
    onDone,
  });
  const rule = resolveRule(form.values.outcome, user?.role);
  const resolving = form.values.resolve && !rule.disabled;

  const changeOutcome = (event) => {
    const outcome = event.target.value;
    form.setValue('outcome', outcome);
    // A switch that was on must not stay on once the new outcome cannot resolve.
    if (resolveRule(outcome, user?.role).disabled) form.setValue('resolve', false);
  };

  return (
    <FormDialog
      title={`Add log · ${ticket.reference}`}
      message={form.message}
      saving={form.saving}
      submitLabel={resolving ? 'Save and resolve' : 'Save log'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        required
        multiline
        minRows={2}
        label="Diagnosis"
        {...form.fieldProps('diagnosis', 'What was wrong?')}
        slotProps={{ htmlInput: { maxLength: TEXT_MAX } }}
      />
      <TextField
        required
        multiline
        minRows={2}
        label="Work performed"
        {...form.fieldProps('workPerformed', 'What did you do?')}
        slotProps={{ htmlInput: { maxLength: TEXT_MAX } }}
      />
      <TextField
        select
        required
        label="Outcome"
        {...form.fieldProps('outcome')}
        onChange={changeOutcome}
      >
        {LOG_OUTCOMES.map((outcome) => (
          <MenuItem key={outcome.value} value={outcome.value} sx={{ minHeight: 48 }}>
            {outcome.label}
          </MenuItem>
        ))}
      </TextField>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <TextField
          fullWidth
          label="Parts cost (₹)"
          {...form.fieldProps('partsCost')}
          slotProps={rupee}
        />
        <TextField
          fullWidth
          label="Labour cost (₹)"
          {...form.fieldProps('labourCost')}
          slotProps={rupee}
        />
      </Stack>
      <TextField
        label="Downtime (hours)"
        {...form.fieldProps('downtimeHours', 'How long the asset was out of use.')}
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
      />
      <div>
        <FormControlLabel
          control={
            <Switch
              checked={resolving}
              onChange={(event) => form.setValue('resolve', event.target.checked)}
              disabled={rule.disabled || form.saving}
            />
          }
          label="Mark as resolved"
        />
        <FormHelperText error={Boolean(form.errors.resolve)} sx={{ mx: 0 }}>
          {form.errors.resolve ?? rule.note}
        </FormHelperText>
      </div>
    </FormDialog>
  );
}
