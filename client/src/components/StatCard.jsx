import TrendingDownRounded from '@mui/icons-material/TrendingDownRounded';
import TrendingFlatRounded from '@mui/icons-material/TrendingFlatRounded';
import TrendingUpRounded from '@mui/icons-material/TrendingUpRounded';
import { Box, Card, CardActionArea, CardContent, Stack, Typography } from '@mui/material';
import { animate, useReducedMotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';

// Counts from 0 up to `target`. With reduced motion it shows the final value straight away.
export function useCountUp(target, duration = 0.9) {
  const reduce = useReducedMotionConfig();
  const [value, setValue] = useState(reduce ? target : 0);

  useEffect(() => {
    if (reduce) {
      setValue(target);
      return undefined;
    }
    const controls = animate(0, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: setValue,
    });
    return () => controls.stop();
  }, [target, duration, reduce]);

  return value;
}

const TREND_ICON = { up: TrendingUpRounded, down: TrendingDownRounded, flat: TrendingFlatRounded };

// KPI card: tinted icon badge, label, counting number and an optional trend line.
// `trend.goodWhen` says which direction is good, so "overdue went down" shows as green.
// `value` null shows "—" (no data, never a misleading 0). `badge` sits next to the label
// (e.g. a "Now" chip), `caption` under the number (e.g. "25 of 39 resolved").
// `to` makes the whole card a link, `onClick` a button. Keep links out of `caption` then.
export default function StatCard({
  icon,
  label,
  value,
  tone = 'primary',
  decimals = 0,
  prefix = '',
  suffix = '',
  trend,
  badge,
  caption,
  to,
  onClick,
}) {
  const empty = value === null || value === undefined;
  const shown = useCountUp(empty ? 0 : value);
  const formatted = shown.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  let trendTone = 'neutral';
  if (trend && trend.direction !== 'flat') {
    trendTone = trend.direction === (trend.goodWhen ?? 'up') ? 'success' : 'danger';
  }
  const TrendIcon = trend ? TREND_ICON[trend.direction] : null;

  const content = (
    <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box
          aria-hidden
          sx={(theme) => ({
            width: 40,
            height: 40,
            borderRadius: `${theme.app.radius.control}px`,
            display: 'grid',
            placeItems: 'center',
            color: theme.palette.tone[tone].fg,
            backgroundColor: theme.palette.tone[tone].bg,
            flexShrink: 0,
            '& svg': { fontSize: 22 },
          })}
        >
          {icon}
        </Box>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontWeight: 600, flexGrow: 1, minWidth: 0 }}
        >
          {label}
        </Typography>
        {badge}
      </Stack>
      <Typography
        component="p"
        sx={{
          mt: 1.5,
          fontSize: '2rem',
          fontWeight: 800,
          lineHeight: 1.15,
          letterSpacing: '-0.02em',
          fontVariantNumeric: 'tabular-nums',
          overflowWrap: 'anywhere',
        }}
      >
        {empty ? (
          <>
            <span aria-hidden>—</span>
            <Box component="span" sx={visuallyHidden}>
              No data
            </Box>
          </>
        ) : (
          `${prefix}${formatted}${suffix}`
        )}
      </Typography>
      {caption && (
        <Box sx={{ mt: 0.75, color: 'text.secondary', typography: 'body2' }}>{caption}</Box>
      )}
      {trend && (
        <Stack
          direction="row"
          spacing={0.5}
          sx={(theme) => ({
            mt: 0.75,
            alignItems: 'center',
            color: theme.palette.tone[trendTone].fg,
          })}
        >
          <TrendIcon sx={{ fontSize: 18 }} aria-hidden />
          <Typography variant="body2" sx={{ fontWeight: 700, color: 'inherit' }}>
            {trend.value}
          </Typography>
          {trend.label && (
            <Typography variant="body2" color="text.secondary">
              {trend.label}
            </Typography>
          )}
        </Stack>
      )}
    </CardContent>
  );

  let body = content;
  if (to) {
    body = (
      <CardActionArea component={RouterLink} to={to} sx={{ height: '100%' }}>
        {content}
      </CardActionArea>
    );
  } else if (onClick) {
    body = (
      <CardActionArea onClick={onClick} sx={{ height: '100%' }}>
        {content}
      </CardActionArea>
    );
  }

  return (
    <Card variant="lift" sx={{ height: '100%' }}>
      {body}
    </Card>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};
