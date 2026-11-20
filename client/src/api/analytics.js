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

// --- Dashboard (P4-T2, decision 0022). Admin only. ---

// Only sends `from` and `to` when both are set; with neither, the server uses the last 30 days.
function rangeParams({ from, to } = {}) {
  return from && to ? { from, to } : {};
}

// { period: { from, to, start, end }, asOf, kpis }
export async function fetchOverview(range) {
  const response = await apiClient.get('/analytics/overview', { params: rangeParams(range) });
  return response.data.data;
}

// { weeks: [{ weekStart, created, resolved }] }, oldest week first.
export async function fetchTrend(weeks = 12) {
  const response = await apiClient.get('/analytics/trend', { params: { weeks } });
  return response.data.data;
}

// { block, period, rooms: [{ id, number, floor, label, isActive, count }] }
export async function fetchHeatmap({ blockId, ...range }) {
  const response = await apiClient.get('/analytics/heatmap', {
    params: { blockId, ...rangeParams(range) },
  });
  return response.data.data;
}

// [{ asset, score, band, factors, reasons }], highest score first.
export async function fetchAtRisk(limit = 5) {
  const response = await apiClient.get('/analytics/at-risk', { params: { limit } });
  return response.data.data;
}

// [{ asset, flagged, frequency, quickRecurrence, reasons }], flagged assets only.
export async function fetchRepeatFailures() {
  const response = await apiClient.get('/analytics/repeat-failures');
  return response.data.data;
}
