import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PlayCircleOutlineRounded from '@mui/icons-material/PlayCircleOutlineRounded';
import RemoveCircleOutlineRounded from '@mui/icons-material/RemoveCircleOutlineRounded';
import { Button, Typography } from '@mui/material';
import { useState } from 'react';
import ActiveChip from '../../../components/ActiveChip.jsx';
import ResourceTable from '../../../components/ResourceTable.jsx';
import RowAction from '../../../components/RowAction.jsx';
import SectionCard from '../../../components/SectionCard.jsx';
import { useResourceList } from '../../../hooks/useMasterData.js';
import { useStatusAction } from '../../../hooks/useStatusAction.jsx';
import DepartmentDialog from './DepartmentDialog.jsx';

export default function DepartmentsTab({ state, setState, showToast }) {
  const [dialog, setDialog] = useState(null);
  const departments = useResourceList('departments', {
    page: state.page,
    pageSize: state.pageSize,
  });
  const action = useStatusAction('departments', showToast);

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (department) => <Typography sx={{ fontWeight: 700 }}>{department.code}</Typography>,
    },
    { key: 'name', label: 'Name', render: (department) => department.name },
    {
      key: 'status',
      label: 'Status',
      render: (department) => <ActiveChip active={department.isActive} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      sx: { whiteSpace: 'nowrap' },
      render: (department) => (
        <>
          <RowAction
            label={`Edit ${department.name}`}
            icon={<EditOutlined fontSize="small" />}
            onClick={() => setDialog({ item: department })}
          />
          {department.isActive ? (
            <RowAction
              label={`Deactivate ${department.name}`}
              icon={<RemoveCircleOutlineRounded fontSize="small" />}
              disabled={action.isBusy(department.id)}
              onClick={() =>
                action.confirm({
                  id: department.id,
                  body: { isActive: false },
                  title: `Deactivate ${department.name}?`,
                  message:
                    'It stays in the list as Inactive and can be reactivated. Its asset types and staff are not changed.',
                  confirmLabel: 'Deactivate',
                  success: `${department.name} deactivated.`,
                })
              }
            />
          ) : (
            <RowAction
              label={`Reactivate ${department.name}`}
              icon={<PlayCircleOutlineRounded fontSize="small" />}
              disabled={action.isBusy(department.id)}
              onClick={() =>
                action.runNow({
                  id: department.id,
                  body: { isActive: true },
                  success: `${department.name} reactivated.`,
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
      title="Departments"
      subtitle="Teams that receive tickets. Each asset type routes to one of them."
      actions={
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={() => setDialog({ item: null })}
        >
          Add department
        </Button>
      }
    >
      <ResourceTable
        label="Departments"
        query={departments}
        columns={columns}
        errorTitle="Couldn't load departments"
        empty={{
          title: 'No departments yet',
          description: 'Add a department before adding asset types and technicians.',
        }}
        onPageChange={(page) => setState({ page })}
        onPageSizeChange={(size) => setState({ pageSize: size })}
      />
      {dialog && (
        <DepartmentDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={(department) => {
            setDialog(null);
            showToast({ message: `${department.name} saved.` });
          }}
        />
      )}
      {action.dialog}
    </SectionCard>
  );
}
