import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchAtRisk,
  fetchHeatmap,
  fetchOverview,
  fetchRepeatFailures,
  fetchTrend,
} from '../api/analytics.js';

// TanStack Query wrappers for /admin (P4-T2). Keys start with 'analytics' and hold every
// parameter, so a new date range or block sends a new request. While it loads, the previous
// numbers stay on screen.

export function useOverview(range) {
  return useQuery({
    queryKey: ['analytics', 'overview', range.from ?? '', range.to ?? ''],
    queryFn: () => fetchOverview(range),
    placeholderData: keepPreviousData,
  });
}

export function useTrend(weeks = 12) {
  return useQuery({ queryKey: ['analytics', 'trend', weeks], queryFn: () => fetchTrend(weeks) });
}

export function useHeatmap({ blockId, from, to }) {
  return useQuery({
    queryKey: ['analytics', 'heatmap', blockId, from ?? '', to ?? ''],
    queryFn: () => fetchHeatmap({ blockId, from, to }),
    enabled: Boolean(blockId),
    placeholderData: keepPreviousData,
  });
}

export function useAtRisk(limit = 5) {
  return useQuery({ queryKey: ['analytics', 'at-risk', limit], queryFn: () => fetchAtRisk(limit) });
}

export function useRepeatFailures({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['analytics', 'repeat-failures'],
    queryFn: fetchRepeatFailures,
    enabled,
  });
}
