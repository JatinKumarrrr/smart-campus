import { TextField } from '@mui/material';
import FormDialog from '../../components/FormDialog.jsx';
import { useTicketForm } from './useTicketForm.js';

const REASON_MIN = 5;
const REASON_MAX = 500;

// Reject a SUBMITTED ticket (SDLC §9). The reason is public: the reporter sees
// "Rejected: <reason>" on the tracking page (decision 0014 §4.5), so the field says so.
export default function RejectDialog({ ticket, onClose, onDone }) {
  const form = useTicketForm({
    ticketId: ticket.id,
    action: 'reject',
    initialValues: { reason: '' },
    toBody: (values) => ({ reason: values.reason.trim() }),
    check: (values) => {
      const reason = values.reason.trim();
      if (!reason) return { reason: 'Add a reason.' };
      if (reason.length < REASON_MIN) return { reason: `Use at least ${REASON_MIN} characters.` };
      return {};
    },
    fields: ['reason'],
    onDone,
  });

  return (
    <FormDialog
      title={`Reject ${ticket.reference}`}
      message={form.message}
      saving={form.saving}
      submitLabel="Reject ticket"
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        required
        multiline
        minRows={3}
        label="Reason (visible to the reporter)"
        {...form.fieldProps(
          'reason',
          `The reporter sees this on their tracking page. ${REASON_MIN}–${REASON_MAX} characters.`,
        )}
        slotProps={{ htmlInput: { maxLength: REASON_MAX } }}
      />
    </FormDialog>
  );
}
