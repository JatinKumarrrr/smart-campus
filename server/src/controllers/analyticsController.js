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

// Dashboard (P4-T1).
export async function overview(req, res) {
  res.json({ data: await analyticsService.getOverview(req.validatedQuery) });
}

export async function trend(req, res) {
  res.json({ data: await analyticsService.getTrend(req.validatedQuery.weeks) });
}

export async function heatmap(req, res) {
  res.json({ data: await analyticsService.getHeatmap(req.validatedQuery) });
}
