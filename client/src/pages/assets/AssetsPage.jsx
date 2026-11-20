import AddRounded from '@mui/icons-material/AddRounded';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import FilterAltOffOutlined from '@mui/icons-material/FilterAltOffOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import {
  Box,
  Button,
  InputAdornment,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  ASSET_STATUS_META,
  AssetStatusChip,
  CriticalityChip,
} from '../../components/AssetChips.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import ResourceTable from '../../components/ResourceTable.jsx';
import RowAction from '../../components/RowAction.jsx';
import SectionCard from '../../components/SectionCard.jsx';
import Toast from '../../components/Toast.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import { useResourceList, useResourceOptions } from '../../hooks/useMasterData.js';
import { useSearchState } from '../../hooks/useSearchState.js';
import { useStatusAction } from '../../hooks/useStatusAction.jsx';
import { formatDate } from '../../lib/dates.js';
import { ADMIN } from '../../lib/roles.js';
import AssetDialog from './AssetDialog.jsx';

const DEFAULTS = { q: '', block: '', room: '', type: '', status: '', page: 1, pageSize: 20 };

// /assets (SDLC §17 #11, FR-05). Admins create, edit and retire assets. Technicians see the
// same list read-only, with search and status filters only (decision 0008).
export default function AssetsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === ADMIN;
  const navigate = useNavigate();
  const [state, setState] = useSearchState(DEFAULTS);
  const [search, setSearch] = useState(state.q);
  const debouncedSearch = useDebouncedValue(search);
  const [dialog, setDialog] = useState(null); // { item } while the create/edit dialog is open
  const [toast, setToast] = useState(null);

  // Technicians cannot read blocks, rooms or asset types (Admin-only endpoints), so their
  // filters are search and status only, and those lists are not loaded for them.
  const blocks = useResourceOptions('blocks', {}, { enabled: isAdmin });
  const assetTypes = useResourceOptions('asset-types', {}, { enabled: isAdmin });
  const rooms = useResourceOptions(
    'rooms',
    { blockId: state.block },
    { enabled: isAdmin && state.block !== '' },
  );

  const filters = isAdmin
    ? {
        q: state.q,
        blockId: state.block,
        roomId: state.room,
        assetTypeId: state.type,
        status: state.status,
      }
    : { q: state.q, status: state.status };
  const assets = useResourceList('assets', {
    ...filters,
    page: state.page,
    pageSize: state.pageSize,
  });
  const retire = useStatusAction('assets', setToast);

  // Search waits until typing stops, then goes into the URL (which loads the list). It runs
  // only when the typed text settles, so "Clear filters" is not undone by the old text.
  const urlQuery = useRef(state.q);
  urlQuery.current = state.q;
  const pushedQuery = useRef(state.q);
  useEffect(() => {
    const q = debouncedSearch.trim();
    if (q !== urlQuery.current) {
      pushedQuery.current = q;
      setState({ q });
    }
  }, [debouncedSearch, setState]);
  // The URL changed from outside (the sidebar link, Back): show its search in the box.
  useEffect(() => {
    if (state.q !== pushedQuery.current) {
      pushedQuery.current = state.q;
      setSearch(state.q);
    }
  }, [state.q]);

  const hasFilters = Object.entries(filters).some(([, value]) => value !== '');
  const clearFilters = () => {
    pushedQuery.current = '';
    setSearch('');
    setState({ q: '', block: '', room: '', type: '', status: '' });
  };

  const columns = [
    {
      key: 'asset',
      label: 'Asset',
      render: (asset) => (
        <>
          <Link
            component={RouterLink}
            to={`/assets/${asset.id}`}
            underline="hover"
            sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
          >
            {asset.assetCode}
          </Link>
          <Typography variant="body2" color="text.secondary">
            {asset.name}
          </Typography>
        </>
      ),
    },
    { key: 'type', label: 'Type', render: (asset) => asset.assetType.name },
    {
      key: 'location',
      label: 'Location',
      render: (asset) => (
        <>
          <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
            Block {asset.room.block.code} · Room {asset.room.number}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {asset.room.label}
          </Typography>
        </>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (asset) => <AssetStatusChip status={asset.status} />,
    },
    {
      key: 'criticality',
      label: 'Criticality',
      render: (asset) => <CriticalityChip criticality={asset.criticality} />,
    },
    {
      key: 'nextService',
      label: 'Next service',
      sx: { whiteSpace: 'nowrap' },
      render: (asset) => formatDate(asset.nextServiceDue),
    },
  ];

  if (isAdmin) {
    columns.push({
      key: 'actions',
      label: 'Actions',
      align: 'right',
      sx: { whiteSpace: 'nowrap' },
      render: (asset) => (
        <>
          <RowAction
            label={`Edit ${asset.assetCode}`}
            icon={<EditOutlined fontSize="small" />}
            onClick={() => setDialog({ item: asset })}
          />
          <RowAction
            label={`Retire ${asset.assetCode}`}
            icon={<ArchiveOutlined fontSize="small" />}
            disabled={asset.status === 'RETIRED' || retire.isBusy(asset.id)}
            disabledReason={
              asset.status === 'RETIRED'
                ? 'Already retired. Change its status to bring it back.'
                : undefined
            }
            onClick={() =>
              retire.confirm({
                id: asset.id,
                body: { status: 'RETIRED' },
                title: `Retire ${asset.assetCode}?`,
                message:
                  'Retired assets stay in the list and keep their history, but leave the QR sheets. You can bring it back by changing its status.',
                confirmLabel: 'Retire',
                success: `${asset.assetCode} retired.`,
              })
            }
          />
        </>
      ),
    });
  }

  // Filters show "All …" when empty, with the label above, like the search box.
  const selectProps = {
    select: true,
    size: 'small',
    sx: { minWidth: { md: 160 } },
    slotProps: { inputLabel: { shrink: true }, select: { displayEmpty: true } },
  };

  return (
    <>
      <PageHeader
        eyebrow={isAdmin ? 'Admin' : 'Read-only'}
        title="Assets"
        subtitle={
          isAdmin
            ? 'Every asset on campus, where it is and its condition.'
            : 'Look up any asset on campus. Only admins can add or change assets.'
        }
        actions={
          isAdmin && (
            <Button
              variant="contained"
              startIcon={<AddRounded />}
              onClick={() => setDialog({ item: null })}
            >
              Add asset
            </Button>
          )
        }
      />

      <SectionCard
        title="All assets"
        subtitle={assets.data ? `${assets.data.meta.total} found` : undefined}
      >
        <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            sx={{ flexWrap: 'wrap', rowGap: 1.5 }}
            role="search"
            aria-label="Filter assets"
          >
            <TextField
              label="Search assets"
              placeholder="Code or name"
              size="small"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              sx={{ minWidth: { md: 240 }, flex: { md: 1 } }}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { maxLength: 100 },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            {isAdmin && (
              <>
                <TextField
                  label="Block"
                  {...selectProps}
                  value={state.block}
                  onChange={(event) => setState({ block: event.target.value, room: '' })}
                >
                  <MenuItem value="">All blocks</MenuItem>
                  {blocks.items.map((block) => (
                    <MenuItem key={block.id} value={String(block.id)}>
                      {block.name}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Room"
                  {...selectProps}
                  value={state.room}
                  disabled={state.block === ''}
                  onChange={(event) => setState({ room: event.target.value })}
                >
                  <MenuItem value="">All rooms</MenuItem>
                  {rooms.items.map((room) => (
                    <MenuItem key={room.id} value={String(room.id)}>
                      {room.number} · {room.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Type"
                  {...selectProps}
                  value={state.type}
                  onChange={(event) => setState({ type: event.target.value })}
                >
                  <MenuItem value="">All types</MenuItem>
                  {assetTypes.items.map((type) => (
                    <MenuItem key={type.id} value={String(type.id)}>
                      {type.name}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
            <TextField
              label="Status"
              {...selectProps}
              value={state.status}
              onChange={(event) => setState({ status: event.target.value })}
            >
              <MenuItem value="">All statuses</MenuItem>
              {Object.entries(ASSET_STATUS_META).map(([value, meta]) => (
                <MenuItem key={value} value={value}>
                  {meta.label}
                </MenuItem>
              ))}
            </TextField>
            {hasFilters && (
              <Button color="inherit" startIcon={<FilterAltOffOutlined />} onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </Stack>
        </Box>

        <ResourceTable
          label="Assets"
          query={assets}
          columns={columns}
          // The whole row opens /assets/:id (P3-T4). The asset code stays a real link for the
          // keyboard and screen readers; clicks on buttons and links keep their own action.
          rowProps={(asset) => ({
            onClick: (event) => {
              if (event.target.closest('a, button, input, [role="button"]')) return;
              navigate(`/assets/${asset.id}`);
            },
            sx: { cursor: 'pointer' },
          })}
          errorTitle="Couldn't load assets"
          empty={
            hasFilters
              ? {
                  title: 'No assets match these filters',
                  description: 'Try a different search or clear the filters.',
                  illustration: 'search',
                  action: (
                    <Button variant="outlined" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ),
                }
              : {
                  title: 'No assets yet',
                  description: isAdmin
                    ? 'Add the first asset. You need a block, a room and an asset type first.'
                    : 'Assets appear here once an admin adds them.',
                  illustration: 'inbox',
                }
          }
          onPageChange={(page) => setState({ page })}
          onPageSizeChange={(size) => setState({ pageSize: size })}
        />
      </SectionCard>

      {dialog && (
        <AssetDialog
          item={dialog.item}
          blocks={blocks.items}
          assetTypes={assetTypes.items}
          onClose={() => setDialog(null)}
          onSaved={(asset) => {
            setDialog(null);
            setToast({ message: `${asset.assetCode} saved.` });
          }}
        />
      )}
      {retire.dialog}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
