import { Box, Paper, Stack, Typography, useTheme } from '@mui/material';
import { useReducedMotionConfig } from 'motion/react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDay, formatShortDay } from './range.js';

const HEIGHT = 280;

export const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

// Resolved points are squares, created points circles, so the lines differ by more than colour.
function SquareDot({ cx, cy, stroke, fill, size = 7 }) {
  if (cx === undefined || cy === undefined) return null;
  return (
    <rect
      x={cx - size / 2}
      y={cy - size / 2}
      width={size}
      height={size}
      fill={fill}
      stroke={stroke}
      strokeWidth={2}
    />
  );
}

function LegendItem({ color, dashed, square, label }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <svg width="28" height="10" aria-hidden>
        <line
          x1="0"
          y1="5"
          x2="28"
          y2="5"
          stroke={color}
          strokeWidth="2.5"
          strokeDasharray={dashed ? '6 4' : undefined}
        />
        {square ? (
          <rect x="10.5" y="1.5" width="7" height="7" fill={color} />
        ) : (
          <circle cx="14" cy="5" r="3.5" fill={color} />
        )}
      </svg>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
    </Stack>
  );
}

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const week = payload[0].payload;
  return (
    <Paper elevation={6} sx={{ px: 1.5, py: 1, minWidth: 160 }}>
      <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
        Week of {formatDay(week.weekStart)}
      </Typography>
      <Typography variant="body2">Created: {week.created}</Typography>
      <Typography variant="body2">Resolved: {week.resolved}</Typography>
    </Paper>
  );
}

// Tickets created vs resolved per IST week (Monday–Sunday), oldest first; the last week is
// the current, partial one. A hidden table carries the same numbers for screen readers.
export default function TrendChart({ weeks }) {
  const theme = useTheme();
  const reduce = useReducedMotionConfig();
  const colors = theme.app.chart;
  const tick = { fill: colors.axis, fontSize: 12 };
  const data = weeks.map((week) => ({ ...week, label: formatShortDay(week.weekStart) }));

  return (
    <Box>
      <Stack direction="row" spacing={2.5} sx={{ mb: 1.5, flexWrap: 'wrap', rowGap: 1 }}>
        <LegendItem color={colors.created} label="Created" />
        <LegendItem color={colors.resolved} dashed square label="Resolved" />
      </Stack>
      {/* Recharts' keyboard layer stays on: arrow keys move the tooltip week by week. */}
      <Box
        data-testid="trend-chart"
        role="group"
        aria-label="Line chart of tickets created and resolved per week"
        sx={{ width: '100%', height: HEIGHT }}
      >
        <ResponsiveContainer
          width="100%"
          height={HEIGHT}
          initialDimension={{ width: 640, height: HEIGHT }}
        >
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={tick}
              tickLine={false}
              axisLine={{ stroke: colors.grid }}
              minTickGap={16}
              interval="preserveStartEnd"
            />
            <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={40} />
            <Tooltip
              content={<TrendTooltip />}
              cursor={{ stroke: colors.cursor, strokeWidth: 1.5 }}
            />
            <Line
              type="monotone"
              dataKey="created"
              name="Created"
              stroke={colors.created}
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: colors.created, strokeWidth: 0 }}
              activeDot={{ r: 5.5 }}
              isAnimationActive={!reduce}
            />
            <Line
              type="monotone"
              dataKey="resolved"
              name="Resolved"
              stroke={colors.resolved}
              strokeWidth={2.5}
              strokeDasharray="6 4"
              dot={<SquareDot fill={colors.resolved} stroke={colors.resolved} />}
              activeDot={<SquareDot fill={colors.resolved} stroke={colors.resolved} size={10} />}
              isAnimationActive={!reduce}
            />
          </LineChart>
        </ResponsiveContainer>
      </Box>
      <Box component="table" sx={visuallyHidden}>
        <caption>Tickets created and resolved per week (Monday to Sunday, IST)</caption>
        <thead>
          <tr>
            <th scope="col">Week of</th>
            <th scope="col">Created</th>
            <th scope="col">Resolved</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.weekStart}>
              <th scope="row">{formatDay(week.weekStart)}</th>
              <td>{week.created}</td>
              <td>{week.resolved}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}
