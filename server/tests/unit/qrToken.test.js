import { describe, expect, test } from '@jest/globals';
import { seededQrToken } from '../../prisma/seed.js';
import { newQrToken, QR_TOKEN_ALPHABET, QR_TOKEN_PATTERN } from '../../src/lib/qrToken.js';

describe('qrToken', () => {
  test('alphabet has no look-alike characters', () => {
    expect(QR_TOKEN_ALPHABET).not.toMatch(/[01ilo]/);
    expect(new Set(QR_TOKEN_ALPHABET).size).toBe(QR_TOKEN_ALPHABET.length);
  });

  test('API tokens are 10 characters from the alphabet and do not repeat', () => {
    const tokens = Array.from({ length: 1000 }, () => newQrToken());
    for (const token of tokens) expect(token).toMatch(QR_TOKEN_PATTERN);
    expect(new Set(tokens).size).toBe(1000);
  });

  test('seeded tokens are fixed per key and differ between keys', () => {
    expect(seededQrToken('room:32-204')).toBe(seededQrToken('room:32-204'));
    expect(seededQrToken('room:32-204')).not.toBe(seededQrToken('room:32-203'));
    expect(seededQrToken('room:32-204')).toMatch(QR_TOKEN_PATTERN);
  });
});
