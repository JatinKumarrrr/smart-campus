import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PlayCircleOutlineRounded from '@mui/icons-material/PlayCircleOutlineRounded';
import RemoveCircleOutlineRounded from '@mui/icons-material/RemoveCircleOutlineRounded';
import { Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import ActiveChip from '../../../components/ActiveChip.jsx';
import ResourceTable from '../../../components/ResourceTable.jsx';
import RowAction from '../../../components/RowAction.jsx';
import SectionCard from '../../../components/SectionCard.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useResourceList, useResourceOptions } from '../../../hooks/useMasterData.js';
import { useStatusAction } from '../../../hooks/useStatusAction.jsx';
import UserDialog, { ROLE_LABELS } from './UserDialog.jsx';

const SELF_DEACTIVATE = "You can't deactivate your own account.";

export default function UsersTab({ state, setState, showToast }) {
  const { user: me } = useAuth();
  const [dialog, setDialog] = useState(null);
  const users = useResourceList('users', {
    role: state.role,
    departmentId: state.department,
    page: state.page,
    pageSize: state.pageSize,
  });
  const departments = useResourceOptions('departments');
  const action = useStatusAction('users', showToast);
  const isSelf = (user) => user.id === me?.id;
  const hasFilters = state.role !== '' || state.department !== '';

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (user) => (
        <>
          <Typography sx={{ fontWeight: 700 }}>
            {user.name}
            {isSelf(user) && (
              <Typography component="span" variant="body2" color="text.secondary">
                {' '}
                (you)
              </Typography>
            )}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {user.email}
          </Typography>
        </>
      ),
    },
    { key: 'role', label: 'Role', render: (user) => ROLE_LABELS[user.role] ?? user.role },
    { key: 'department', label: 'Department', render: (user) => user.department?.name ?? '—' },
    { key: 'status', label: 'Status', render: (user) => <ActiveChip active={user.isActive} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      sx: { whiteSpace: 'nowrap' },
      render: (user) => (
        <>
          <RowAction
            label={`Edit ${user.name}`}
            icon={<EditOutlined fontSize="small" />}
            onClick={() => setDialog({ item: user })}
          />
          {user.isActive ? (
            <RowAction
              label={`Deactivate ${user.name}`}
              icon={<RemoveCircleOutlineRounded fontSize="small" />}
              disabled={isSelf(user) || action.isBusy(user.id)}
              disabledReason={isSelf(user) ? SELF_DEACTIVATE : undefined}
              onClick={() =>
                action.confirm({
                  id: user.id,
                  body: { isActive: false },
                  title: `Deactivate ${user.name}?`,
                  message:
                    'They are signed out on their next request and cannot log in until reactivated.',
                  confirmLabel: 'Deactivate',
                  success: `${user.name} deactivated.`,
                })
              }
            />
          ) : (
            <RowAction
              label={`Reactivate ${user.name}`}
              icon={<PlayCircleOutlineRounded fontSize="small" />}
              disabled={action.isBusy(user.id)}
              onClick={() =>
                action.runNow({
                  id: user.id,
                  body: { isActive: true },
                  success: `${user.name} reactivated.`,
                })
              }
            />
          )}
        </>
      ),
    },
  ];

  return (
    <SectionCard
      title="Users"
      subtitle="Staff accounts. Technicians belong to one department."
      actions={
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={() => setDialog({ item: null })}
        >
          Add user
        </Button>
      }
    >
      <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          role="search"
          aria-label="Filter users"
        >
          <TextField
            select
            size="small"
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            label="Role"
            value={state.role}
            onChange={(event) => setState({ role: event.target.value })}
            sx={{ minWidth: { sm: 180 } }}
          >
            <MenuItem value="">All roles</MenuItem>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            label="Department"
            value={state.department}
            onChange={(event) => setState({ department: event.target.value })}
            sx={{ minWidth: { sm: 220 } }}
          >
            <MenuItem value="">All departments</MenuItem>
            {departments.items.map((department) => (
              <MenuItem key={department.id} value={String(department.id)}>
                {department.name}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </Box>
      <ResourceTable
        label="Users"
        query={users}
        columns={columns}
        errorTitle="Couldn't load users"
        empty={
          hasFilters
            ? {
                title: 'No users match these filters',
                illustration: 'search',
                action: (
                  <Button variant="outlined" onClick={() => setState({ role: '', department: '' })}>
                    Clear filters
                  </Button>
                ),
              }
            : { title: 'No users yet', description: 'Add the first staff account.' }
        }
        onPageChange={(page) => setState({ page })}
        onPageSizeChange={(size) => setState({ pageSize: size })}
      />
      {dialog && (
        <UserDialog
          item={dialog.item}
          isSelf={Boolean(dialog.item) && isSelf(dialog.item)}
          departments={departments.items}
          onClose={() => setDialog(null)}
          onSaved={(user) => {
            setDialog(null);
            showToast({ message: `${user.name} saved.` });
          }}
        />
      )}
      {action.dialog}
    </SectionCard>
  );
}
