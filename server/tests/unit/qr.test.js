import { afterEach, describe, expect, test } from '@jest/globals';
import { env } from '../../src/config/env.js';
import { assetQr, assetUrl, roomQr, roomUrl, toPngDataUrl } from '../../src/lib/qr.js';

const ORIGINAL_URL = env.PUBLIC_APP_URL;
const PNG_SIGNATURE = '89504e470d0a1a0a';

afterEach(() => {
  env.PUBLIC_APP_URL = ORIGINAL_URL;
});

describe('lib/qr', () => {
  test('room URL is PUBLIC_APP_URL + /r/ + token', () => {
    expect(roomUrl('abc23def45')).toBe(`${ORIGINAL_URL}/r/abc23def45`);
  });

  test('asset URL is PUBLIC_APP_URL + /a/ + token', () => {
    expect(assetUrl('abc23def45')).toBe(`${ORIGINAL_URL}/a/abc23def45`);
  });

  test('URLs follow PUBLIC_APP_URL when it changes', () => {
    env.PUBLIC_APP_URL = 'https://smart-campus.example.com';
    expect(roomUrl('tok')).toBe('https://smart-campus.example.com/r/tok');
    expect(assetUrl('tok')).toBe('https://smart-campus.example.com/a/tok');
  });

  test('a trailing slash on PUBLIC_APP_URL does not double the slash', () => {
    env.PUBLIC_APP_URL = 'https://smart-campus.example.com/';
    expect(roomUrl('tok')).toBe('https://smart-campus.example.com/r/tok');
  });

  test('the PNG data URL starts with data:image/png;base64, and decodes to a real PNG', async () => {
    const dataUrl = await toPngDataUrl(roomUrl('tok'));
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
    expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
  });

  test('roomQr and assetQr return { url, pngDataUrl }', async () => {
    const room = await roomQr('tok');
    const asset = await assetQr('tok');
    expect(room.url).toBe(`${ORIGINAL_URL}/r/tok`);
    expect(asset.url).toBe(`${ORIGINAL_URL}/a/tok`);
    expect(room.pngDataUrl).not.toBe(asset.pngDataUrl);
  });
});
