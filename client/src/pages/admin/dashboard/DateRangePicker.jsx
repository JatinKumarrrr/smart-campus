import { Button, Stack, TextField } from '@mui/material';
import { useEffect, useState } from 'react';
import { lastDays, rangeError } from './range.js';

const PRESETS = [7, 30, 90];

// Two IST dates (both included) plus quick presets. A valid change calls onChange(range);
// an invalid one shows a message and sends nothing. The 30-day preset is the default (onReset).
export default function DateRangePicker({ value, onChange, onReset }) {
  const [draft, setDraft] = useState(value);
  const error = rangeError(draft);

  // Follow outside changes (a preset, Back, a shared link).
  useEffect(() => {
    setDraft({ from: value.from, to: value.to });
  }, [value.from, value.to]);

  const change = (field) => (event) => {
    const next = { ...draft, [field]: event.target.value };
    setDraft(next);
    if (!rangeError(next)) onChange(next);
  };

  const presetActive = (days) => {
    const preset = lastDays(days);
    return preset.from === value.from && preset.to === value.to;
  };

  const pickPreset = (days) => {
    if (days === 30) onReset();
    else onChange(lastDays(days));
  };

  const dateField = (field, label) => (
    <TextField
      type="date"
      size="small"
      label={label}
      value={draft[field]}
      onChange={change(field)}
      error={error?.field === field}
      helperText={error?.field === field ? error.message : ' '}
      slotProps={{ inputLabel: { shrink: true } }}
      sx={{ minWidth: 150, flex: { xs: 1, sm: '0 0 auto' } }}
    />
  );

  return (
    <Stack
      component="fieldset"
      direction={{ xs: 'column', md: 'row' }}
      spacing={1.5}
      sx={{ border: 0, m: 0, p: 0, minWidth: 0, alignItems: { md: 'flex-start' } }}
    >
      <legend style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
        Date range for the period numbers (IST)
      </legend>
      <Stack direction="row" spacing={1}>
        {dateField('from', 'From')}
        {dateField('to', 'To')}
      </Stack>
      <Stack direction="row" spacing={1} sx={{ pt: { md: 0.5 } }}>
        {PRESETS.map((days) => {
          const active = presetActive(days);
          return (
            <Button
              key={days}
              size="small"
              variant={active ? 'contained' : 'outlined'}
              aria-pressed={active}
              onClick={() => pickPreset(days)}
              sx={{ flex: { xs: 1, md: '0 0 auto' }, whiteSpace: 'nowrap' }}
            >
              {days} days
            </Button>
          );
        })}
      </Stack>
    </Stack>
  );
}
