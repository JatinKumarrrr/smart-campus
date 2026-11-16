import SendRounded from '@mui/icons-material/SendRounded';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { useTicketForm } from './useTicketForm.js';

const MESSAGE_MAX = 500;

// Comment on a ticket (SDLC §15). Admins may make a comment public (the reporter sees it on
// the tracking page). Technicians' comments are always staff-only (decision 0014 §7.2), so
// they get no switch and always send isPublic: false.
export default function CommentBox({ ticketId, isAdmin, onDone }) {
  const form = useTicketForm({
    ticketId,
    action: 'comments',
    initialValues: { message: '', isPublic: false },
    toBody: (values) => ({ message: values.message.trim(), isPublic: isAdmin && values.isPublic }),
    check: (values) => (values.message.trim() ? {} : { message: 'Add a message.' }),
    fields: ['message', 'isPublic'],
    onDone,
  });

  return (
    <Box
      component="form"
      onSubmit={form.submit}
      noValidate
      sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5 }}
    >
      <Stack spacing={1.5}>
        {form.message && (
          <Alert severity="error" role="alert">
            {form.message}
          </Alert>
        )}
        <TextField
          multiline
          minRows={2}
          label="Add a comment"
          {...form.fieldProps(
            'message',
            isAdmin && form.values.isPublic
              ? 'Public: the reporter will see this.'
              : 'Staff only. The reporter does not see it.',
          )}
          slotProps={{ htmlInput: { maxLength: MESSAGE_MAX } }}
        />
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          {isAdmin ? (
            <FormControlLabel
              control={
                <Switch
                  checked={form.values.isPublic}
                  onChange={(event) => form.setValue('isPublic', event.target.checked)}
                  disabled={form.saving}
                />
              }
              label="Visible to the reporter"
            />
          ) : (
            <Box />
          )}
          <Button
            type="submit"
            variant="contained"
            disabled={form.saving}
            startIcon={
              form.saving ? <CircularProgress size={16} color="inherit" /> : <SendRounded />
            }
          >
            {form.saving ? 'Sending…' : 'Post comment'}
          </Button>
        </Stack>
        {form.errors.isPublic && (
          <Alert severity="error" role="alert">
            {form.errors.isPublic}
          </Alert>
        )}
      </Stack>
    </Box>
  );
}
