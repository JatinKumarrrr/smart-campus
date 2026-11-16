import { describe, expect, test } from '@jest/globals';
import {
  TRACKING_CODE_MAX_ATTEMPTS,
  TRACKING_CODE_PATTERN,
  newTrackingCode,
  uniqueTrackingCode,
} from '../../src/lib/trackingCode.js';

// A fake db with only what uniqueTrackingCode uses. `taken` holds codes already in use.
function fakeDb(taken) {
  const lookups = [];
  return {
    lookups,
    report: {
      findUnique: async ({ where }) => {
        lookups.push(where.trackingCode);
        return taken.has(where.trackingCode) ? { id: 1 } : null;
      },
    },
  };
}

// Returns the given codes in order.
const sequence = (...codes) => {
  let i = 0;
  return () => codes[i++];
};

describe('newTrackingCode', () => {
  test('is TRK- plus 6 characters from the unambiguous alphabet', () => {
    for (let i = 0; i < 500; i += 1) {
      expect(newTrackingCode()).toMatch(TRACKING_CODE_PATTERN);
    }
  });

  test('never uses look-alike characters 0, O, 1, I or L', () => {
    const suffixes = Array.from({ length: 500 }, () => newTrackingCode().slice(4)).join('');
    expect(suffixes).not.toMatch(/[01OIL]/);
  });

  test('the pattern rejects lower case, look-alikes and the wrong length', () => {
    for (const bad of ['TRK-7k3p9q', 'TRK-7K3P9O', 'TRK-7K3P91', 'TRK-7K3P9', 'TRX-7K3P9Q']) {
      expect(bad).not.toMatch(TRACKING_CODE_PATTERN);
    }
    expect('TRK-7K3P9Q').toMatch(TRACKING_CODE_PATTERN);
  });
});

describe('uniqueTrackingCode', () => {
  test('returns the first code when it is free', async () => {
    const db = fakeDb(new Set());
    await expect(uniqueTrackingCode(db, sequence('TRK-AAAAAA'))).resolves.toBe('TRK-AAAAAA');
    expect(db.lookups).toEqual(['TRK-AAAAAA']);
  });

  test('retries after a collision', async () => {
    const db = fakeDb(new Set(['TRK-AAAAAA', 'TRK-BBBBBB']));
    const code = await uniqueTrackingCode(db, sequence('TRK-AAAAAA', 'TRK-BBBBBB', 'TRK-CCCCCC'));
    expect(code).toBe('TRK-CCCCCC');
    expect(db.lookups).toEqual(['TRK-AAAAAA', 'TRK-BBBBBB', 'TRK-CCCCCC']);
  });

  test(`gives up after ${TRACKING_CODE_MAX_ATTEMPTS} collisions`, async () => {
    const db = fakeDb(new Set(['TRK-AAAAAA']));
    await expect(uniqueTrackingCode(db, () => 'TRK-AAAAAA')).rejects.toThrow(
      /no free code after 5 attempts/,
    );
    expect(db.lookups).toHaveLength(TRACKING_CODE_MAX_ATTEMPTS);
  });
});
