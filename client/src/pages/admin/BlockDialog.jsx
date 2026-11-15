import { TextField } from '@mui/material';
import FormDialog from '../../components/FormDialog.jsx';
import { useEntityForm } from '../../hooks/useEntityForm.js';

const FIELDS = ['code', 'name'];

function toBody(values) {
  return { code: values.code.trim(), name: values.name.trim() };
}

function check(values) {
  const errors = {};
  if (!values.code.trim()) errors.code = 'Enter a block code.';
  if (!values.name.trim()) errors.name = 'Enter a name.';
  return errors;
}

// Create or edit a block (code and name). Deactivating is a separate action in the list.
export default function BlockDialog({ item, onClose, onSaved }) {
  const form = useEntityForm({
    resource: 'blocks',
    item,
    initialValues: { code: item?.code ?? '', name: item?.name ?? '' },
    toBody,
    check,
    fields: FIELDS,
    onSaved,
  });

  return (
    <FormDialog
      title={item ? `Edit block ${item.code}` : 'Add block'}
      message={form.message}
      saving={form.saving}
      dirty={form.dirty}
      submitLabel={item ? 'Save changes' : 'Add block'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        label="Block code"
        required
        autoFocus
        fullWidth
        slotProps={{ htmlInput: { maxLength: 10 } }}
        {...form.fieldProps('code', 'Letters and digits only, used in asset codes (e.g. 32).')}
      />
      <TextField label="Name" required fullWidth {...form.fieldProps('name', 'e.g. Block 32')} />
    </FormDialog>
  );
}
