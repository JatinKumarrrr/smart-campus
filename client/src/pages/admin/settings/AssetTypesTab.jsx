import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Button, Typography } from '@mui/material';
import { useState } from 'react';
import ResourceTable from '../../../components/ResourceTable.jsx';
import RowAction from '../../../components/RowAction.jsx';
import SectionCard from '../../../components/SectionCard.jsx';
import { useResourceList, useResourceOptions } from '../../../hooks/useMasterData.js';
import AssetTypeDialog from './AssetTypeDialog.jsx';

// Asset types have no deactivate: the locked schema has no isActive column (decision 0005).
export default function AssetTypesTab({ state, setState, showToast }) {
  const [dialog, setDialog] = useState(null);
  const assetTypes = useResourceList('asset-types', {
    page: state.page,
    pageSize: state.pageSize,
  });
  const departments = useResourceOptions('departments');

  const columns = [
    {
      key: 'prefix',
      label: 'Prefix',
      render: (type) => <Typography sx={{ fontWeight: 700 }}>{type.codePrefix}</Typography>,
    },
    { key: 'name', label: 'Name', render: (type) => type.name },
    { key: 'department', label: 'Routes to', render: (type) => type.department.name },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (type) => (
        <RowAction
          label={`Edit ${type.name}`}
          icon={<EditOutlined fontSize="small" />}
          onClick={() => setDialog({ item: type })}
        />
      ),
    },
  ];

  return (
    <SectionCard
      title="Asset types"
      subtitle="Kinds of equipment. The prefix starts each asset code; the department gets its tickets."
      actions={
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={() => setDialog({ item: null })}
        >
          Add asset type
        </Button>
      }
    >
      <ResourceTable
        label="Asset types"
        query={assetTypes}
        columns={columns}
        errorTitle="Couldn't load asset types"
        empty={{
          title: 'No asset types yet',
          description: 'Add a type such as Air conditioner (AC) and choose its department.',
        }}
        onPageChange={(page) => setState({ page })}
        onPageSizeChange={(size) => setState({ pageSize: size })}
      />
      {dialog && (
        <AssetTypeDialog
          item={dialog.item}
          departments={departments.items}
          onClose={() => setDialog(null)}
          onSaved={(type) => {
            setDialog(null);
            showToast({ message: `${type.name} saved.` });
          }}
        />
      )}
    </SectionCard>
  );
}
