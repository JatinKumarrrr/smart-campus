import { errorMessage } from './auth.js';
import apiClient from './client.js';

// Calls for the public endpoints (SDLC §15, decisions 0011, 0012 and 0013). No login.

export async function fetchRoom(qrToken) {
  const response = await apiClient.get(`/public/rooms/${qrToken}`);
  return response.data.data;
}

export async function fetchAsset(qrToken) {
  const response = await apiClient.get(`/public/assets/${qrToken}`);
  return response.data.data;
}

export async function searchAssets(q) {
  const response = await apiClient.get('/public/search', { params: { q } });
  return response.data.data;
}

export async function checkDuplicate({ assetId, issueType }) {
  const response = await apiClient.get('/public/duplicate-check', {
    params: { assetId, issueType },
  });
  return response.data.data;
}

export async function submitReport(body) {
  const response = await apiClient.post('/public/reports', body);
  return response.data.data;
}

export async function fetchTracking(code) {
  const response = await apiClient.get(`/public/track/${code}`);
  return response.data.data;
}

export async function sendFeedback(code, body) {
  const response = await apiClient.post(`/public/track/${code}/feedback`, body);
  return response.data.data;
}

// 'notFound' | 'rateLimited' | 'invalid' | 'conflict' | 'network' | 'other'
export function errorKind(error) {
  if (!error?.response) return 'network';
  const status = error.response.status;
  if (status === 404) return 'notFound';
  if (status === 429) return 'rateLimited';
  if (status === 400) return 'invalid';
  if (status === 409) return 'conflict';
  return 'other';
}

// A friendly sentence for a failed public call. `notFound` is the text for a 404.
export function friendlyMessage(error, notFound = "We can't find that.") {
  switch (errorKind(error)) {
    case 'notFound':
      return notFound;
    case 'rateLimited':
      return 'Too many tries in a short time. Please wait a few minutes and try again.';
    default:
      return errorMessage(error);
  }
}
