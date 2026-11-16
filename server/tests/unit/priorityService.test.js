import { describe, expect, test } from '@jest/globals';
import { computePriority } from '../../src/services/priorityService.js';

// Expected values written by hand from SDLC §14.1, not computed from rules.js.
const EXPECTED = [
  // issueType, criticality LOW, MEDIUM, HIGH
  ['ELECTRICAL_HAZARD', 'URGENT', 'URGENT', 'URGENT'],
  ['NOT_WORKING', 'MEDIUM', 'HIGH', 'URGENT'],
  ['WATER_LEAK', 'MEDIUM', 'HIGH', 'URGENT'],
  ['POOR_PERFORMANCE', 'LOW', 'MEDIUM', 'HIGH'],
  ['PHYSICAL_DAMAGE', 'LOW', 'MEDIUM', 'HIGH'],
  ['NOISE_OR_SMELL', 'LOW', 'LOW', 'MEDIUM'],
  ['OTHER', 'LOW', 'LOW', 'MEDIUM'],
];

const CASES = EXPECTED.flatMap(([issueType, low, medium, high]) => [
  [issueType, 'LOW', low],
  [issueType, 'MEDIUM', medium],
  [issueType, 'HIGH', high],
]);

describe('computePriority (SDLC §14.1)', () => {
  test.each(CASES)('%s with criticality %s → %s', (issueType, criticality, expected) => {
    expect(computePriority(issueType, criticality)).toBe(expected);
  });

  test('covers all 7 issue types × 3 criticalities', () => {
    expect(CASES).toHaveLength(21);
  });

  test('ELECTRICAL_HAZARD is never lowered, even for a LOW-criticality asset', () => {
    expect(computePriority('ELECTRICAL_HAZARD', 'LOW')).toBe('URGENT');
  });

  test('HIGH criticality never goes above URGENT', () => {
    expect(computePriority('ELECTRICAL_HAZARD', 'HIGH')).toBe('URGENT');
  });

  test('LOW criticality never goes below LOW', () => {
    expect(computePriority('OTHER', 'LOW')).toBe('LOW');
  });

  test('unknown issue type throws', () => {
    expect(() => computePriority('BROKEN', 'LOW')).toThrow(/unknown issue type/);
  });

  test('unknown criticality throws', () => {
    expect(() => computePriority('OTHER', 'EXTREME')).toThrow(/unknown criticality/);
    expect(() => computePriority('OTHER', undefined)).toThrow(/unknown criticality/);
  });
});
