import { useQuery } from '@tanstack/react-query';
import { fetchAsset, fetchAssetQr, fetchAssetRisk } from '../api/analytics.js';

// TanStack Query wrappers for /assets/:id. The asset key starts with 'master', so saving the
// asset (AssetDialog) refreshes it with every other master-data list (decision 0008).

// A 4xx (bad id, not found) cannot change by asking again.
const retryServerErrors = (count, error) => {
  const status = error?.response?.status;
  return count < 1 && !(status >= 400 && status < 500);
};

const common = { retry: retryServerErrors, retryDelay: 300 };

export const assetRiskKey = (id) => ['analytics', 'asset', id];

export function useAsset(id, options = {}) {
  return useQuery({
    queryKey: ['master', 'assets', 'detail', id],
    queryFn: () => fetchAsset(id),
    ...common,
    ...options,
  });
}

export function useAssetRisk(id, options = {}) {
  return useQuery({
    queryKey: assetRiskKey(id),
    queryFn: () => fetchAssetRisk(id),
    ...common,
    ...options,
  });
}

export function useAssetQr(id, options = {}) {
  return useQuery({
    queryKey: ['master', 'assets', 'qr', id],
    queryFn: () => fetchAssetQr(id),
    ...common,
    ...options,
  });
}
