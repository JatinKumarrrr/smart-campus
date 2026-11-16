import { ListSubheader, MenuItem, TextField } from '@mui/material';
import FormDialog from '../../components/FormDialog.jsx';
import { PRIORITY_META } from '../../components/PriorityChip.jsx';
import { useResourceOptions } from '../../hooks/useMasterData.js';
import { useTicketForm } from './useTicketForm.js';

// Assign (SUBMITTED) or reassign (ASSIGNED) a ticket (SDLC §9, decision 0014 §4).
// Technicians of the ticket's routed department are listed first. The priority override is
// offered only at the first assignment; it is sent only when it changed.
export default function AssignDialog({ ticket, onClose, onDone }) {
  const isReassign = ticket.status === 'ASSIGNED';
  const technicians = useResourceOptions('users', { role: 'TECHNICIAN' });
  const active = technicians.items.filter((user) => user.isActive !== false);
  const routed = active.filter((user) => user.department?.id === ticket.department?.id);
  const others = active.filter((user) => user.department?.id !== ticket.department?.id);

  const form = useTicketForm({
    ticketId: ticket.id,
    action: 'assign',
    initialValues: { technicianId: '', priority: ticket.priority },
    toBody: (values) => ({
      technicianId: Number(values.technicianId),
      ...(!isReassign && values.priority !== ticket.priority && { priority: values.priority }),
    }),
    check: (values) => (values.technicianId ? {} : { technicianId: 'Choose a technician.' }),
    fields: ['technicianId', 'priority'],
    onDone,
  });

  const option = (user) => (
    <MenuItem
      key={user.id}
      value={String(user.id)}
      disabled={isReassign && user.id === ticket.assignedToId}
    >
      {user.name}
      {user.department ? ` · ${user.department.name}` : ''}
      {isReassign && user.id === ticket.assignedToId ? ' (current)' : ''}
    </MenuItem>
  );

  const departmentName = ticket.department?.name ?? 'Routed department';
  let helper = 'Only active technicians are listed.';
  if (technicians.isPending) helper = 'Loading technicians…';
  else if (technicians.isError) helper = "Couldn't load technicians. Close and try again.";
  else if (active.length === 0) helper = 'No active technicians. Add one in Settings.';

  return (
    <FormDialog
      title={`${isReassign ? 'Reassign' : 'Assign'} ${ticket.reference}`}
      message={form.message}
      saving={form.saving}
      submitLabel={isReassign ? 'Reassign' : 'Assign'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        select
        required
        label="Technician"
        {...form.fieldProps('technicianId', helper)}
        disabled={form.saving || technicians.isPending}
      >
        {routed.length > 0 && (
          <ListSubheader>{`${departmentName} (routed department)`}</ListSubheader>
        )}
        {routed.map(option)}
        {others.length > 0 && <ListSubheader>Other departments</ListSubheader>}
        {others.map(option)}
      </TextField>
      {!isReassign && (
        <TextField
          select
          label="Priority"
          {...form.fieldProps(
            'priority',
            'Change it only if the computed priority is wrong. The due time is recalculated.',
          )}
        >
          {Object.entries(PRIORITY_META).map(([value, meta]) => (
            <MenuItem key={value} value={value}>
              {meta.label}
              {value === ticket.priority ? ' (current)' : ''}
            </MenuItem>
          ))}
        </TextField>
      )}
    </FormDialog>
  );
}
