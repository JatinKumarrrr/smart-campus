import { MenuItem, TextField } from '@mui/material';
import FormDialog from '../../../components/FormDialog.jsx';
import { useEntityForm } from '../../../hooks/useEntityForm.js';
import { ADMIN, TECHNICIAN } from '../../../lib/roles.js';

const FIELDS = ['name', 'email', 'password', 'role', 'departmentId'];
const MIN_PASSWORD = 8;

export const ROLE_LABELS = { [ADMIN]: 'Admin', [TECHNICIAN]: 'Technician' };

function toBody(values, { isEdit }) {
  const body = {
    name: values.name.trim(),
    email: values.email.trim(),
    role: values.role,
    departmentId: values.departmentId === '' ? null : Number(values.departmentId),
  };
  // On edit, an empty password keeps the current one.
  if (values.password !== '' || !isEdit) body.password = values.password;
  return body;
}

function check(values, { isEdit }) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Enter a name.';
  if (!values.email.trim()) errors.email = 'Enter an email.';
  if (!isEdit && values.password === '') errors.password = 'Enter a password.';
  else if (values.password !== '' && values.password.length < MIN_PASSWORD) {
    errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  }
  return errors;
}

// Create or edit a staff user (FR-06). The server checks that a technician has a department;
// its message shows on the Department field. An admin cannot change their own role.
export default function UserDialog({ item, isSelf, departments, onClose, onSaved }) {
  const form = useEntityForm({
    resource: 'users',
    item,
    initialValues: {
      name: item?.name ?? '',
      email: item?.email ?? '',
      password: '',
      role: item?.role ?? TECHNICIAN,
      departmentId: item?.department ? String(item.department.id) : '',
    },
    toBody,
    check,
    fields: FIELDS,
    onSaved,
  });

  const roleProps = form.fieldProps('role', isSelf ? "You can't change your own role." : undefined);

  return (
    <FormDialog
      title={item ? `Edit ${item.name}` : 'Add user'}
      message={form.message}
      saving={form.saving}
      dirty={form.dirty}
      submitLabel={item ? 'Save changes' : 'Add user'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        label="Name"
        required
        autoFocus
        fullWidth
        autoComplete="off"
        {...form.fieldProps('name')}
      />
      <TextField
        label="Email"
        type="email"
        required
        fullWidth
        autoComplete="off"
        {...form.fieldProps('email', 'Used to log in.')}
      />
      <TextField
        label={item ? 'New password' : 'Password'}
        type="password"
        required={!item}
        fullWidth
        autoComplete="new-password"
        {...form.fieldProps(
          'password',
          item
            ? `Leave empty to keep the current password. At least ${MIN_PASSWORD} characters.`
            : `At least ${MIN_PASSWORD} characters. Share it with the person privately.`,
        )}
      />
      <TextField
        select
        label="Role"
        required
        fullWidth
        {...roleProps}
        disabled={form.saving || isSelf}
      >
        {Object.entries(ROLE_LABELS).map(([value, label]) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        label="Department"
        required={form.values.role === TECHNICIAN}
        fullWidth
        {...form.fieldProps(
          'departmentId',
          form.values.role === TECHNICIAN
            ? 'Technicians get the tickets of their department.'
            : 'Optional for admins.',
        )}
      >
        <MenuItem value="">
          <em>No department</em>
        </MenuItem>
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
