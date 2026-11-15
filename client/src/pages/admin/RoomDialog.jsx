import { MenuItem, Stack, TextField } from '@mui/material';
import FormDialog from '../../components/FormDialog.jsx';
import { useEntityForm } from '../../hooks/useEntityForm.js';

const FIELDS = ['blockId', 'floor', 'number', 'label'];

// The room's unique pair is (block, number); a 409 lists both, and it is shown on Number.
const CONFLICT_ALIASES = { blockId: 'number' };

function toBody(values) {
  return {
    blockId: values.blockId === '' ? undefined : Number(values.blockId),
    floor: values.floor === '' ? undefined : Number(values.floor),
    number: values.number.trim(),
    label: values.label.trim(),
  };
}

function check(values) {
  const errors = {};
  if (values.blockId === '') errors.blockId = 'Choose a block.';
  if (String(values.floor).trim() === '') errors.floor = 'Enter a floor.';
  if (!values.number.trim()) errors.number = 'Enter a room number.';
  if (!values.label.trim()) errors.label = 'Enter a label.';
  return errors;
}

// Create or edit a room. `blocks` fills the Block list; `defaultBlockId` pre-selects one and
// `extraBlock` (the block shown on the page) is added if the list does not hold it.
export default function RoomDialog({ item, blocks, extraBlock, defaultBlockId, onClose, onSaved }) {
  const form = useEntityForm({
    resource: 'rooms',
    item,
    initialValues: {
      blockId: String(item?.block.id ?? defaultBlockId ?? ''),
      floor: item ? String(item.floor) : '',
      number: item?.number ?? '',
      label: item?.label ?? '',
    },
    toBody,
    check,
    fields: FIELDS,
    conflictAliases: CONFLICT_ALIASES,
    onSaved,
  });

  // The list holds at most 100 blocks; keep the room's own block and the selected one choosable.
  const choices = [...blocks];
  for (const block of [item?.block, extraBlock]) {
    if (block && !choices.some((choice) => choice.id === block.id)) {
      choices.push({ isActive: true, ...block });
    }
  }

  return (
    <FormDialog
      title={item ? `Edit room ${item.block.code}-${item.number}` : 'Add room'}
      message={form.message}
      saving={form.saving}
      dirty={form.dirty}
      submitLabel={item ? 'Save changes' : 'Add room'}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField select label="Block" required fullWidth {...form.fieldProps('blockId')}>
        {choices.map((block) => (
          <MenuItem key={block.id} value={String(block.id)}>
            {block.name} ({block.code}){block.isActive ? '' : ' · inactive'}
          </MenuItem>
        ))}
      </TextField>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <TextField
          label="Floor"
          type="number"
          required
          fullWidth
          slotProps={{ htmlInput: { step: 1, min: -5, max: 100 } }}
          {...form.fieldProps('floor', '0 for the ground floor.')}
        />
        <TextField
          label="Number"
          required
          fullWidth
          slotProps={{ htmlInput: { maxLength: 10 } }}
          {...form.fieldProps('number', 'Unique in the block, e.g. 204.')}
        />
      </Stack>
      <TextField
        label="Label"
        required
        fullWidth
        {...form.fieldProps('label', 'What people call it, e.g. Computer lab.')}
      />
    </FormDialog>
  );
}
