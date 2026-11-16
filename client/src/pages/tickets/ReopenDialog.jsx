import { TextField } from '@mui/material';
import FormDialog from '../../components/FormDialog.jsx';
import { useTicketForm } from './useTicketForm.js';

// Reopen a RESOLVED ticket (SDLC §9). The comment is required and stored as a staff-only
// comment (decision 0014 §6); the ticket goes back to the same technician.
export default function ReopenDialog({ ticket, onClose, onDone }) {
  const form = useTicketForm({
    ticketId: ticket.id,
    action: 'reopen',
    initialValues: { comment: '' },
    toBody: (values) => ({ comment: values.comment.trim() }),
    check: (values) => (values.comment.trim() ? {} : { comment: 'Add a comment.' }),
    fields: ['comment'],
    onDone,
  });

  return (
    <FormDialog
      title={`Reopen ${ticket.reference}`}
      message={form.message}
      saving={form.saving}
      submitLabel="Reopen ticket"
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        required
        multiline
        minRows={3}
        label="Why is it being reopened?"
        {...form.fieldProps(
          'comment',
          `Staff only. It goes back to ${ticket.assignedTo?.name ?? 'the same technician'} with a new due time.`,
        )}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
    </FormDialog>
  );
}
