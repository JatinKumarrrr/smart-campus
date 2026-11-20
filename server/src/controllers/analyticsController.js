import * as analyticsService from '../services/analyticsService.js';

// Reads the validated input, calls the analytics service, and sends { data }.
export async function assetRisk(req, res) {
  res.json({ data: await analyticsService.getAssetRisk(req.validatedParams.id) });
}

export async function atRisk(req, res) {
  res.json({ data: await analyticsService.getAtRisk(req.validatedQuery.limit) });
}

export async function repeatFailures(req, res) {
  res.json({ data: await analyticsService.getRepeatFailures() });
}
