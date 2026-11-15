import { TextField } from '@mui/material';
import FormDialog from '../../../components/FormDialog.jsx';
import { useEntityForm } from '../../../hooks/useEntityForm.js';

const FIELDS = ['code', 'name'];

function toBody(values) {
  return { code: values.code.trim(), name: values.name.trim() };
}

function check(values) {
  const errors = {};
  if (!values.code.trim()) errors.code = 'Enter a code.';
  if (!values.name.trim()) errors.name = 'Enter a name.';
  return errors;
}

export default function DepartmentDialog({ item, onClose, onSaved }) {
  const form = useEntityForm({
    resource: 'departments',
    item,
    initialValues: { code: item?.code ?? '', name: item?.name ?? '' },
    toBody,
    check,
    fields: FIELDS,
    onSaved,
  });

  return (
    <FormDialog
      title={item ? `Edit ${item.name}` : 'Add department'}
      message={form.message}
      saving={form.saving}
      dirty={form.dirty}
      submitLabel={item ? 'Save changes' : 'Add department'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        label="Code"
        required
        autoFocus
        fullWidth
        slotProps={{ htmlInput: { maxLength: 10 } }}
        {...form.fieldProps('code', 'Short and unique, e.g. HVAC.')}
      />
      <TextField label="Name" required fullWidth {...form.fieldProps('name')} />
    </FormDialog>
  );
}
