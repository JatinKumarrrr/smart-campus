import { InputAdornment, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { ASSET_STATUS_META, CRITICALITY_META } from '../../components/AssetChips.jsx';
import FormDialog from '../../components/FormDialog.jsx';
import { useEntityForm } from '../../hooks/useEntityForm.js';
import { useResourceOptions } from '../../hooks/useMasterData.js';
import { fromDateInput, toDateInput } from '../../lib/dates.js';

const FIELDS = [
  'assetCode',
  'name',
  'assetTypeId',
  'roomId',
  'criticality',
  'status',
  'installedOn',
  'warrantyUntil',
  'replacementCost',
  'serviceIntervalDays',
  'lastServicedAt',
];

// Optional fields: empty means "leave out" when creating and "clear" (null) when editing.
function optional(value, convert, isEdit) {
  if (String(value).trim() === '') return isEdit ? null : undefined;
  return convert(String(value).trim());
}

function toBody(values, { isEdit }) {
  const body = {
    // Empty on create: the server suggests <prefix>-<block>-<room>-<nn>.
    assetCode: values.assetCode.trim() === '' ? undefined : values.assetCode.trim(),
    name: values.name.trim(),
    assetTypeId: values.assetTypeId === '' ? undefined : Number(values.assetTypeId),
    roomId: values.roomId === '' ? undefined : Number(values.roomId),
    criticality: values.criticality,
    status: values.status,
    installedOn: optional(values.installedOn, (v) => v, isEdit),
    warrantyUntil: optional(values.warrantyUntil, (v) => v, isEdit),
    replacementCost: optional(values.replacementCost, Number, isEdit),
    serviceIntervalDays: optional(values.serviceIntervalDays, Number, isEdit),
    lastServicedAt: optional(values.lastServicedAt, fromDateInput, isEdit),
  };
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

function check(values, { isEdit }) {
  const errors = {};
  if (isEdit && !values.assetCode.trim()) errors.assetCode = 'Enter an asset code.';
  if (!values.name.trim()) errors.name = 'Enter a name.';
  if (values.assetTypeId === '') errors.assetTypeId = 'Choose a type.';
  if (values.blockId === '') errors.blockId = 'Choose a block.';
  if (values.roomId === '') errors.roomId = 'Choose a room.';
  return errors;
}

function initialValues(item) {
  return {
    assetCode: item?.assetCode ?? '',
    name: item?.name ?? '',
    assetTypeId: item ? String(item.assetType.id) : '',
    blockId: item ? String(item.room.block.id) : '',
    roomId: item ? String(item.room.id) : '',
    criticality: item?.criticality ?? 'MEDIUM',
    status: item?.status ?? 'OPERATIONAL',
    installedOn: item?.installedOn ?? '',
    warrantyUntil: item?.warrantyUntil ?? '',
    replacementCost: item?.replacementCost == null ? '' : String(item.replacementCost),
    serviceIntervalDays: item?.serviceIntervalDays == null ? '' : String(item.serviceIntervalDays),
    lastServicedAt: toDateInput(item?.lastServicedAt),
  };
}

const dateSlot = { inputLabel: { shrink: true } };

// Create or edit an asset (FR-05). Block only narrows the Room list; the room is what is saved.
export default function AssetDialog({ item, blocks, assetTypes, onClose, onSaved }) {
  const form = useEntityForm({
    resource: 'assets',
    item,
    initialValues: initialValues(item),
    toBody,
    check,
    fields: FIELDS,
    onSaved,
  });
  const rooms = useResourceOptions(
    'rooms',
    { blockId: form.values.blockId },
    { enabled: form.values.blockId !== '' },
  );

  const blockProps = form.fieldProps('blockId');
  blockProps.onChange = (event) => {
    form.setValue('blockId', event.target.value);
    form.setValue('roomId', '');
  };

  return (
    <FormDialog
      title={item ? `Edit ${item.assetCode}` : 'Add asset'}
      message={form.message}
      saving={form.saving}
      dirty={form.dirty}
      submitLabel={item ? 'Save changes' : 'Add asset'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <TextField
          label="Asset code"
          fullWidth
          required={Boolean(item)}
          slotProps={{ htmlInput: { maxLength: 40 } }}
          {...form.fieldProps(
            'assetCode',
            item ? 'Must be unique.' : 'Leave empty to get one like AC-32-204-01.',
          )}
        />
        <TextField label="Name" required fullWidth {...form.fieldProps('name')} />
      </Stack>
      <TextField select label="Type" required fullWidth {...form.fieldProps('assetTypeId')}>
        {assetTypes.map((type) => (
          <MenuItem key={type.id} value={String(type.id)}>
            {type.name} ({type.codePrefix})
          </MenuItem>
        ))}
      </TextField>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <TextField select label="Block" required fullWidth {...blockProps}>
          {blocks.map((block) => (
            <MenuItem key={block.id} value={String(block.id)}>
              {block.name} ({block.code}){block.isActive ? '' : ' · inactive'}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Room"
          required
          fullWidth
          {...form.fieldProps(
            'roomId',
            form.values.blockId === '' ? 'Choose a block first.' : undefined,
          )}
          disabled={form.saving || form.values.blockId === '' || rooms.isPending}
        >
          {rooms.items.map((room) => (
            <MenuItem key={room.id} value={String(room.id)}>
              {room.number} · {room.label}
              {room.isActive ? '' : ' · inactive'}
            </MenuItem>
          ))}
          {/* Keep the saved room choosable while the list loads, or when it is not in the
              first 100 rooms of the block. */}
          {item &&
            form.values.blockId === String(item.room.block.id) &&
            !rooms.items.some((room) => room.id === item.room.id) && (
              <MenuItem value={String(item.room.id)}>
                {item.room.number} · {item.room.label}
              </MenuItem>
            )}
        </TextField>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <TextField select label="Criticality" fullWidth {...form.fieldProps('criticality')}>
          {Object.entries(CRITICALITY_META).map(([value, meta]) => (
            <MenuItem key={value} value={value}>
              {meta.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField select label="Status" fullWidth {...form.fieldProps('status')}>
          {Object.entries(ASSET_STATUS_META).map(([value, meta]) => (
            <MenuItem key={value} value={value}>
              {meta.label}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <Typography variant="subtitle2" component="h3" color="text.secondary" sx={{ pt: 1 }}>
        Lifecycle (optional)
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <TextField
          label="Installed on"
          type="date"
          fullWidth
          slotProps={dateSlot}
          {...form.fieldProps('installedOn')}
        />
        <TextField
          label="Warranty until"
          type="date"
          fullWidth
          slotProps={dateSlot}
          {...form.fieldProps('warrantyUntil')}
        />
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <TextField
          label="Replacement cost"
          type="number"
          fullWidth
          slotProps={{
            htmlInput: { min: 0, step: '0.01' },
            input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> },
          }}
          {...form.fieldProps('replacementCost', 'Estimated cost to replace it.')}
        />
        <TextField
          label="Service interval"
          type="number"
          fullWidth
          slotProps={{
            htmlInput: { min: 1, max: 3650, step: 1 },
            input: { endAdornment: <InputAdornment position="end">days</InputAdornment> },
          }}
          {...form.fieldProps('serviceIntervalDays')}
        />
      </Stack>
      <TextField
        label="Last serviced on"
        type="date"
        fullWidth
        slotProps={dateSlot}
        {...form.fieldProps('lastServicedAt', 'Used to work out the next service date.')}
      />
    </FormDialog>
  );
}
