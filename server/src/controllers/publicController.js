import * as publicService from '../services/publicService.js';
import * as reportService from '../services/reportService.js';
import * as trackingService from '../services/trackingService.js';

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

export async function track(req, res) {
  res.json({ data: await trackingService.getTracking(req.validatedParams.trackingCode) });
}

export async function submitFeedback(req, res) {
  res.json({
    data: await trackingService.submitFeedback(req.validatedParams.trackingCode, req.validated),
  });
}

export async function submitReport(req, res) {
  res.status(201).json({ data: await reportService.submitReport(req.validated) });
}
