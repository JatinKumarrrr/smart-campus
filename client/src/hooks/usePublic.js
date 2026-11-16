import { useQuery } from '@tanstack/react-query';
import {
  checkDuplicate,
  fetchAsset,
  fetchRoom,
  fetchTracking,
  searchAssets,
} from '../api/public.js';

// A 4xx answer will not change if we ask again, so only network and server errors are retried,
// once, after a short wait.
const retry = (count, error) => {
  const status = error?.response?.status;
  return !(status >= 400 && status < 500) && count < 1;
};
const retryDelay = 300;

export function useRoom(qrToken) {
  return useQuery({
    queryKey: ['public', 'room', qrToken],
    queryFn: () => fetchRoom(qrToken),
    retry,
    retryDelay,
  });
}

export function useAsset(qrToken) {
  return useQuery({
    queryKey: ['public', 'asset', qrToken],
    queryFn: () => fetchAsset(qrToken),
    enabled: Boolean(qrToken),
    retry,
    retryDelay,
  });
}

export function useAssetSearch(q) {
  return useQuery({
    queryKey: ['public', 'search', q],
    queryFn: () => searchAssets(q),
    enabled: q.length > 0,
    retry,
    retryDelay,
  });
}

export function useDuplicateCheck(assetId, issueType) {
  return useQuery({
    queryKey: ['public', 'duplicate', assetId, issueType],
    queryFn: () => checkDuplicate({ assetId, issueType }),
    enabled: Boolean(assetId && issueType),
    retry,
    retryDelay,
    // Always ask the server: a ticket may have been resolved since the last look.
    staleTime: 0,
    gcTime: 0,
  });
}

export function useTracking(code, enabled = true) {
  return useQuery({
    queryKey: ['public', 'track', code],
    queryFn: () => fetchTracking(code),
    enabled: Boolean(code) && enabled,
    retry,
    retryDelay,
  });
}
