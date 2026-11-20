import { Box, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { errorMessage } from '../../../api/auth.js';
import EmptyState from '../../../components/EmptyState.jsx';
import ErrorState from '../../../components/ErrorState.jsx';
import { CardSkeleton } from '../../../components/Skeletons.jsx';
import { plural } from '../../assets/detail/format.js';

// Heat step for a room: 0 for no tickets, then 1–4 relative to the busiest room in the block.
export function heatStep(count, max) {
  if (!count || !max) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

// The counts each step covers for this block, e.g. [{ step: 1, text: '1–2' }, …].
export function legendSteps(max) {
  const steps = [{ step: 0, text: '0' }];
  for (let step = 1; step <= 4; step += 1) {
    const low = Math.floor((max * (step - 1)) / 4) + 1;
    const high = Math.floor((max * step) / 4);
    if (max > 0 && low <= high) {
      steps.push({ step, text: low === high ? String(low) : `${low}–${high}` });
    }
  }
  return steps;
}

function Swatch({ step }) {
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        width: 18,
        height: 18,
        borderRadius: 1,
        bgcolor: theme.app.heatmap[step].bg,
        border: `1px solid ${theme.app.heatmap[step].border}`,
      })}
    />
  );
}

function RoomCell({ room, max }) {
  const step = heatStep(room.count, max);
  return (
    <Box
      component="li"
      title={room.label ? `${room.number} · ${room.label}` : undefined}
      sx={(theme) => ({
        listStyle: 'none',
        p: 1,
        minHeight: 64,
        borderRadius: `${theme.app.radius.control}px`,
        bgcolor: theme.app.heatmap[step].bg,
        color: theme.app.heatmap[step].fg,
        border: `1px ${room.isActive ? 'solid' : 'dashed'} ${theme.app.heatmap[step].border}`,
      })}
    >
      <Typography variant="body2" sx={{ fontWeight: 800, color: 'inherit' }}>
        {room.number}
      </Typography>
      <Typography variant="body2" sx={{ color: 'inherit', fontVariantNumeric: 'tabular-nums' }}>
        {plural(room.count, 'ticket')}
      </Typography>
      {!room.isActive && (
        <Typography variant="caption" sx={{ color: 'inherit', fontWeight: 600 }}>
          Inactive
        </Typography>
      )}
    </Box>
  );
}

// Block selector for the heatmap card header.
export function BlockSelect({ blocks, value, onChange }) {
  return (
    <TextField
      select
      size="small"
      label="Block"
      value={blocks.some((block) => String(block.id) === String(value)) ? String(value) : ''}
      onChange={(event) => onChange(event.target.value)}
      sx={{ minWidth: 180 }}
    >
      {blocks.map((block) => (
        <MenuItem key={block.id} value={String(block.id)}>
          {block.code} · {block.name}
        </MenuItem>
      ))}
    </TextField>
  );
}

// Tickets created in the period per room of one block (GET /api/analytics/heatmap), grouped
// by floor. Every cell prints its count, so colour is never the only signal.
export default function RoomHeatmap({ query }) {
  if (query.isPending) return <CardSkeleton count={2} />;
  if (query.isError) {
    return (
      <ErrorState
        title="Couldn't load the heatmap"
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  }

  const { rooms } = query.data;
  if (rooms.length === 0) {
    return <EmptyState title="No rooms in this block" description="Add rooms under Locations." />;
  }

  const max = Math.max(0, ...rooms.map((room) => room.count));
  const floors = [];
  for (const room of rooms) {
    const last = floors[floors.length - 1];
    if (last && last.floor === room.floor) last.rooms.push(room);
    else floors.push({ floor: room.floor, rooms: [room] });
  }

  return (
    <Stack spacing={2}>
      {max === 0 && (
        <Typography color="text.secondary">No tickets in this block in the period.</Typography>
      )}
      {floors.map(({ floor, rooms: floorRooms }) => (
        <Box key={floor}>
          <Typography
            variant="overline"
            component="h3"
            color="text.secondary"
            id={`heat-floor-${floor}`}
          >
            Floor {floor}
          </Typography>
          <Box
            component="ul"
            aria-labelledby={`heat-floor-${floor}`}
            sx={{
              m: 0,
              p: 0,
              display: 'grid',
              gap: 1,
              gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))',
            }}
          >
            {floorRooms.map((room) => (
              <RoomCell key={room.id} room={room} max={max} />
            ))}
          </Box>
        </Box>
      ))}
      <Stack
        direction="row"
        spacing={1.5}
        sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
        role="group"
        aria-label="Colour scale"
      >
        <Typography variant="body2" color="text.secondary">
          Tickets per room:
        </Typography>
        {legendSteps(max).map(({ step, text }) => (
          <Stack key={step} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Swatch step={step} />
            <Typography variant="body2">{text}</Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
