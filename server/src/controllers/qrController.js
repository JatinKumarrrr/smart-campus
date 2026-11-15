import * as qrService from '../services/qrService.js';

// Reads the validated id, calls the QR service, and sends { data }.
export async function roomQr(req, res) {
  res.json({ data: await qrService.getRoomQr(req.validatedParams.id) });
}

export async function assetQr(req, res) {
  res.json({ data: await qrService.getAssetQr(req.validatedParams.id) });
}

export async function blockQrSheet(req, res) {
  res.json({ data: await qrService.getBlockQrSheet(req.validatedParams.id) });
}
