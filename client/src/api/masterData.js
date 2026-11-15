import { errorMessage } from './auth.js';
import apiClient from './client.js';

// Calls for the master-data endpoints (SDLC §15, decision 0005). Resource names are the URL
// segments: departments, asset-types, blocks, rooms, assets, users.

// Leaves out empty filters, so the request only carries what is set.
export function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== '' && value !== null && value !== undefined,
    ),
  );
}

// Returns the whole answer: { data: [...], meta: { page, pageSize, total } }.
export async function listResource(resource, params) {
  const response = await apiClient.get(`/${resource}`, { params: cleanParams(params) });
  return response.data;
}

export async function createResource(resource, body) {
  const response = await apiClient.post(`/${resource}`, body);
  return response.data.data;
}

export async function updateResource(resource, id, body) {
  const response = await apiClient.patch(`/${resource}/${id}`, body);
  return response.data.data;
}

// { url, pngDataUrl } for one room (decision 0006).
export async function fetchRoomQr(id) {
  const response = await apiClient.get(`/rooms/${id}/qr`);
  return response.data.data;
}

// { block, rooms: [{ ..., url, pngDataUrl, assets: [...] }] } for the print sheet (decision 0006).
export async function fetchBlockQrSheet(id) {
  const response = await apiClient.get(`/blocks/${id}/qr-sheet`);
  return response.data.data;
}

export const CONFLICT_TEXT = 'Already exists.';

// Turns an API error into messages for a form:
// - `fields`: { fieldName: message } for the fields this form shows. A 400 keeps the server's
//   message; a 409 (unique value taken) says "Already exists." on that field.
// - `message`: text for the top of the form when something cannot be shown on a field (for
//   example the self-lockout 409, which has no field), or null when every detail found a field.
// `conflictAliases` moves a 409 from one field to another, e.g. a room's { blockId, number }
// pair is shown on Number only.
export function formErrors(error, { fields = [], conflictAliases = {} } = {}) {
  const status = error?.response?.status;
  const details = error?.response?.data?.error?.details;
  const result = {};
  let unmatched = false;

  if (status === 400 || status === 409) {
    for (const detail of Array.isArray(details) ? details : []) {
      let field = typeof detail?.field === 'string' ? detail.field.split('.')[0] : '';
      if (status === 409) field = conflictAliases[field] ?? field;
      if (field && fields.includes(field)) {
        result[field] ??= status === 409 ? CONFLICT_TEXT : detail.message;
      } else {
        unmatched = true;
      }
    }
  }

  const matched = Object.keys(result).length > 0;
  return { fields: result, message: matched && !unmatched ? null : errorMessage(error) };
}
