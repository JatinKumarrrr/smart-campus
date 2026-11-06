import { describe, expect, test } from '@jest/globals';
import { parseEnv } from '../../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
  PUBLIC_APP_URL: 'http://localhost:5173',
};

describe('parseEnv', () => {
  test('accepts a valid config and applies defaults', () => {
    expect(parseEnv(valid)).toEqual({ ...valid, PORT: 4000, NODE_ENV: 'development' });
  });

  test('turns PORT into a number', () => {
    expect(parseEnv({ ...valid, PORT: '5000' }).PORT).toBe(5000);
  });

  test('rejects a missing DATABASE_URL', () => {
    expect(() => parseEnv({ ...valid, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  test.each([
    ['the CHANGE_ME placeholder', 'CHANGE_ME'],
    ['31 characters', 'x'.repeat(31)],
  ])('rejects a JWT_SECRET of %s', (_label, secret) => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: secret })).toThrow(/JWT_SECRET/);
  });

  test('rejects an unknown NODE_ENV', () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  test('never prints a rejected value in the error', () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: 'short-secret-value' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('short-secret-value') }),
    );
  });
});
