import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PlayCircleOutlineRounded from '@mui/icons-material/PlayCircleOutlineRounded';
import PrintOutlined from '@mui/icons-material/PrintOutlined';
import QrCode2Rounded from '@mui/icons-material/QrCode2Rounded';
import RemoveCircleOutlineRounded from '@mui/icons-material/RemoveCircleOutlineRounded';
import { Box, Button, Link, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import ActiveChip from '../../components/ActiveChip.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import ResourceTable from '../../components/ResourceTable.jsx';
import RowAction from '../../components/RowAction.jsx';
import SectionCard from '../../components/SectionCard.jsx';
import Toast from '../../components/Toast.jsx';
import { useResourceList, useResourceOptions } from '../../hooks/useMasterData.js';
import { useSearchState } from '../../hooks/useSearchState.js';
import { useStatusAction } from '../../hooks/useStatusAction.jsx';
import BlockDialog from './BlockDialog.jsx';
import RoomDialog from './RoomDialog.jsx';
import RoomQrDialog from './RoomQrDialog.jsx';

const DEFAULTS = { block: '', blocksPage: 1, blocksPageSize: 20, page: 1, pageSize: 20 };

// /admin/locations (SDLC §17 #12, FR-03): blocks on the left, the selected block's rooms on
// the right. Create, edit, deactivate/reactivate both, and show a room's QR code.
export default function LocationsPage() {
  const [state, setState] = useSearchState(DEFAULTS);
  const [dialog, setDialog] = useState(null); // { kind: 'block' | 'room' | 'qr', item }
  const [toast, setToast] = useState(null);

  const blocks = useResourceList('blocks', {
    page: state.blocksPage,
    pageSize: state.blocksPageSize,
  });
  const blockOptions = useResourceOptions('blocks');
  const blockRows = blocks.data?.data ?? [];

  // With no block chosen, the first block on the page is shown.
  const selectedId = state.block || (blockRows[0] ? String(blockRows[0].id) : '');
  const selected =
    blockRows.find((block) => String(block.id) === selectedId) ??
    blockOptions.items.find((block) => String(block.id) === selectedId);

  const rooms = useResourceList(
    'rooms',
    { blockId: selectedId, page: state.page, pageSize: state.pageSize },
    { enabled: Boolean(selectedId) },
  );

  const blockAction = useStatusAction('blocks', setToast);
  const roomAction = useStatusAction('rooms', setToast);

  // A block id in the URL that does not exist (old bookmark) falls back to the first one. Only
  // decided when the options list holds every block (it loads at most 100).
  const allBlocksLoaded =
    blockOptions.isSuccess && blockOptions.items.length >= (blockOptions.data?.meta?.total ?? 0);
  useEffect(() => {
    if (state.block && allBlocksLoaded && !selected) setState({ block: '' });
  }, [state.block, allBlocksLoaded, selected, setState]);

  const closeDialog = () => setDialog(null);
  const saved = (message) => {
    setDialog(null);
    setToast({ message });
  };

  const blockColumns = [
    {
      key: 'block',
      label: 'Block',
      render: (block) => (
        <Link
          component="button"
          type="button"
          underline="hover"
          color="inherit"
          onClick={() => setState({ block: block.id })}
          aria-pressed={String(block.id) === selectedId}
          aria-label={`Show rooms in ${block.name}`}
          sx={{ textAlign: 'left', display: 'block' }}
        >
          <Typography component="span" sx={{ fontWeight: 700, display: 'block' }}>
            {block.code}
          </Typography>
          <Typography component="span" variant="body2" color="text.secondary">
            {block.name}
          </Typography>
        </Link>
      ),
    },
    { key: 'status', label: 'Status', render: (block) => <ActiveChip active={block.isActive} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      sx: { whiteSpace: 'nowrap' },
      render: (block) => (
        <>
          <RowAction
            label={`Print QR sheet for ${block.name}`}
            icon={<PrintOutlined fontSize="small" />}
            to={`/admin/qr-sheet/${block.id}`}
          />
          <RowAction
            label={`Edit ${block.name}`}
            icon={<EditOutlined fontSize="small" />}
            onClick={() => setDialog({ kind: 'block', item: block })}
          />
          {block.isActive ? (
            <RowAction
              label={`Deactivate ${block.name}`}
              icon={<RemoveCircleOutlineRounded fontSize="small" />}
              disabled={blockAction.isBusy(block.id)}
              onClick={() =>
                blockAction.confirm({
                  id: block.id,
                  body: { isActive: false },
                  title: `Deactivate ${block.name}?`,
                  message:
                    'The block stays in the list as Inactive and can be reactivated. Its rooms and assets are not changed.',
                  confirmLabel: 'Deactivate',
                  success: `${block.name} deactivated.`,
                })
              }
            />
          ) : (
            <RowAction
              label={`Reactivate ${block.name}`}
              icon={<PlayCircleOutlineRounded fontSize="small" />}
              disabled={blockAction.isBusy(block.id)}
              onClick={() =>
                blockAction.runNow({
                  id: block.id,
                  body: { isActive: true },
                  success: `${block.name} reactivated.`,
                })
              }
            />
          )}
        </>
      ),
    },
  ];

  const roomName = (room) => `room ${room.block.code}-${room.number}`;
  const roomColumns = [
    {
      key: 'room',
      label: 'Room',
      render: (room) => (
        <>
          <Typography sx={{ fontWeight: 700 }}>{room.number}</Typography>
          <Typography variant="body2" color="text.secondary">
            {room.label}
          </Typography>
        </>
      ),
    },
    { key: 'floor', label: 'Floor', align: 'right', render: (room) => room.floor },
    { key: 'status', label: 'Status', render: (room) => <ActiveChip active={room.isActive} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      sx: { whiteSpace: 'nowrap' },
      render: (room) => (
        <>
          <RowAction
            label={`Show QR code for ${roomName(room)}`}
            icon={<QrCode2Rounded fontSize="small" />}
            onClick={() => setDialog({ kind: 'qr', item: room })}
          />
          <RowAction
            label={`Edit ${roomName(room)}`}
            icon={<EditOutlined fontSize="small" />}
            onClick={() => setDialog({ kind: 'room', item: room })}
          />
          {room.isActive ? (
            <RowAction
              label={`Deactivate ${roomName(room)}`}
              icon={<RemoveCircleOutlineRounded fontSize="small" />}
              disabled={roomAction.isBusy(room.id)}
              onClick={() =>
                roomAction.confirm({
                  id: room.id,
                  body: { isActive: false },
                  title: `Deactivate ${roomName(room)}?`,
                  message:
                    'The room stays in the list as Inactive and can be reactivated. Its assets are not changed.',
                  confirmLabel: 'Deactivate',
                  success: `Room ${room.block.code}-${room.number} deactivated.`,
                })
              }
            />
          ) : (
            <RowAction
              label={`Reactivate ${roomName(room)}`}
              icon={<PlayCircleOutlineRounded fontSize="small" />}
              disabled={roomAction.isBusy(room.id)}
              onClick={() =>
                roomAction.runNow({
                  id: room.id,
                  body: { isActive: true },
                  success: `Room ${room.block.code}-${room.number} reactivated.`,
                })
              }
            />
          )}
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Blocks and rooms"
        subtitle="Add the buildings and rooms where assets live. Each room gets its own QR code."
      />

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 5fr) minmax(0, 7fr)' },
          alignItems: 'start',
        }}
      >
        <SectionCard
          title="Blocks"
          actions={
            <Button
              variant="contained"
              startIcon={<AddRounded />}
              onClick={() => setDialog({ kind: 'block', item: null })}
            >
              Add block
            </Button>
          }
        >
          <ResourceTable
            label="Blocks"
            query={blocks}
            columns={blockColumns}
            errorTitle="Couldn't load blocks"
            empty={{
              title: 'No blocks yet',
              description: 'Add your first block, then add its rooms.',
              illustration: 'inbox',
            }}
            rowProps={(block) => ({ selected: String(block.id) === selectedId })}
            // With no block chosen, the shown block follows the blocks page, so the rooms
            // list starts again at page 1.
            onPageChange={(page) =>
              setState({ blocksPage: page }, { keepPage: Boolean(state.block) })
            }
            onPageSizeChange={(size) =>
              setState({ blocksPageSize: size, blocksPage: 1 }, { keepPage: Boolean(state.block) })
            }
          />
        </SectionCard>

        <SectionCard
          title={selected ? `Rooms in ${selected.name}` : 'Rooms'}
          subtitle={selected && !selected.isActive ? 'This block is inactive.' : undefined}
          actions={
            selected && (
              <Button
                variant="contained"
                startIcon={<AddRounded />}
                onClick={() => setDialog({ kind: 'room', item: null })}
              >
                Add room
              </Button>
            )
          }
        >
          {selectedId ? (
            <ResourceTable
              label={selected ? `Rooms in ${selected.name}` : 'Rooms'}
              query={rooms}
              columns={roomColumns}
              errorTitle="Couldn't load rooms"
              empty={{
                title: 'No rooms in this block yet',
                description: 'Add a room to start placing assets and printing QR codes.',
                illustration: 'inbox',
              }}
              onPageChange={(page) => setState({ page })}
              onPageSizeChange={(size) => setState({ pageSize: size })}
            />
          ) : (
            <Stack sx={{ px: 2.5, pb: 3 }}>
              <Typography color="text.secondary">
                {blocks.isPending ? 'Loading blocks…' : 'Add a block first, then add its rooms.'}
              </Typography>
            </Stack>
          )}
        </SectionCard>
      </Box>

      {dialog?.kind === 'block' && (
        <BlockDialog
          item={dialog.item}
          onClose={closeDialog}
          onSaved={(block) => saved(`${block.name} saved.`)}
        />
      )}
      {dialog?.kind === 'room' && (
        <RoomDialog
          item={dialog.item}
          blocks={blockOptions.items}
          extraBlock={selected}
          defaultBlockId={selectedId}
          onClose={closeDialog}
          onSaved={(room) => saved(`Room ${room.block.code}-${room.number} saved.`)}
        />
      )}
      {dialog?.kind === 'qr' && <RoomQrDialog room={dialog.item} onClose={closeDialog} />}

      {blockAction.dialog}
      {roomAction.dialog}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
