import { MenuItem, TextField } from '@mui/material';
import FormDialog from '../../../components/FormDialog.jsx';
import { useEntityForm } from '../../../hooks/useEntityForm.js';

const FIELDS = ['name', 'codePrefix', 'departmentId'];

function toBody(values) {
  return {
    name: values.name.trim(),
    codePrefix: values.codePrefix.trim(),
    departmentId: values.departmentId === '' ? undefined : Number(values.departmentId),
  };
}

function check(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Enter a name.';
  if (!values.codePrefix.trim()) errors.codePrefix = 'Enter a code prefix.';
  if (values.departmentId === '') errors.departmentId = 'Choose a department.';
  return errors;
}

// Each asset type routes its tickets to one department (FR-04).
export default function AssetTypeDialog({ item, departments, onClose, onSaved }) {
  const form = useEntityForm({
    resource: 'asset-types',
    item,
    initialValues: {
      name: item?.name ?? '',
      codePrefix: item?.codePrefix ?? '',
      departmentId: item ? String(item.department.id) : '',
    },
    toBody,
    check,
    fields: FIELDS,
    onSaved,
  });

  return (
    <FormDialog
      title={item ? `Edit ${item.name}` : 'Add asset type'}
      message={form.message}
      saving={form.saving}
      dirty={form.dirty}
      submitLabel={item ? 'Save changes' : 'Add asset type'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField label="Name" required autoFocus fullWidth {...form.fieldProps('name')} />
      <TextField
        label="Code prefix"
        required
        fullWidth
        slotProps={{ htmlInput: { maxLength: 5 } }}
        {...form.fieldProps('codePrefix', '2–5 letters. Starts every asset code, e.g. AC.')}
      />
      <TextField
        select
        label="Department"
        required
        fullWidth
        {...form.fieldProps('departmentId', 'New tickets for this type go to this department.')}
      >
        {departments.map((department) => (
          <MenuItem key={department.id} value={String(department.id)}>
            {department.name}
            {department.isActive ? '' : ' · inactive'}
          </MenuItem>
        ))}
      </TextField>
    </FormDialog>
  );
}
