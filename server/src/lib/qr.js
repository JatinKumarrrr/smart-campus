import QRCode from 'qrcode';
import { env } from '../config/env.js';

// Builds what a QR sticker encodes (SDLC FR-07) and draws it. No database access here.
// The base URL is read when called, so it always matches PUBLIC_APP_URL (SDLC §19.2).
function baseUrl() {
  return env.PUBLIC_APP_URL.replace(/\/+$/, '');
}

export function roomUrl(token) {
  return `${baseUrl()}/r/${token}`;
}

export function assetUrl(token) {
  return `${baseUrl()}/a/${token}`;
}

// Same size, margin and error correction for every code, so printed stickers look alike.
export function toPngDataUrl(url) {
  return QRCode.toDataURL(url, {
    type: 'image/png',
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 300,
  });
}

export async function roomQr(token) {
  const url = roomUrl(token);
  return { url, pngDataUrl: await toPngDataUrl(url) };
}

export async function assetQr(token) {
  const url = assetUrl(token);
  return { url, pngDataUrl: await toPngDataUrl(url) };
}
