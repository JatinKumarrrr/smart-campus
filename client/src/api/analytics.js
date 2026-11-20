import apiClient from './client.js';

// Calls for the asset detail page (P3-T4, decision 0021).

// One asset with its type, room, block and nextServiceDue (computed by the server).
export async function fetchAsset(id) {
  const response = await apiClient.get(`/assets/${id}`);
  return response.data.data;
}

// { asset, risk, recurrence, repairVsReplace, tickets }. Every score, flag and cost is worked
// out by the server (SDLC §14.4–14.6); the page only shows it.
export async function fetchAssetRisk(id) {
  const response = await apiClient.get(`/analytics/assets/${id}/risk`);
  return response.data.data;
}

// { url, pngDataUrl }. Admin only (decision 0006).
export async function fetchAssetQr(id) {
  const response = await apiClient.get(`/assets/${id}/qr`);
  return response.data.data;
}
