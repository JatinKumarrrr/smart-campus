import * as publicService from '../services/publicService.js';

// Reads the validated input, calls the public service, and sends { data }.
export async function room(req, res) {
  res.json({ data: await publicService.getRoomByToken(req.validatedParams.qrToken) });
}

export async function asset(req, res) {
  res.json({ data: await publicService.getAssetByToken(req.validatedParams.qrToken) });
}

export async function search(req, res) {
  res.json({ data: await publicService.searchAssets(req.validatedQuery.q) });
}

export async function duplicateCheck(req, res) {
  res.json({ data: await publicService.duplicateCheck(req.validatedQuery) });
}
