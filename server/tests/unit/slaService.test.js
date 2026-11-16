import { describe, expect, test } from '@jest/globals';
import { dueAt } from '../../src/services/slaService.js';

const FROM = new Date('2026-11-16T10:00:00.000Z');

describe('dueAt (SDLC §14.2)', () => {
  // Expected values written by hand from §14.2: 4 h, 24 h, 72 h, 168 h.
  test.each([
    ['URGENT', '2026-11-16T14:00:00.000Z'],
    ['HIGH', '2026-11-17T10:00:00.000Z'],
    ['MEDIUM', '2026-11-19T10:00:00.000Z'],
    ['LOW', '2026-11-23T10:00:00.000Z'],
  ])('%s → due at %s', (priority, expected) => {
    expect(dueAt(priority, FROM).toISOString()).toBe(expected);
  });

  test('returns a new Date and does not change "from"', () => {
    const from = new Date(FROM);
    const result = dueAt('HIGH', from);
    expect(result).not.toBe(from);
    expect(from.toISOString()).toBe(FROM.toISOString());
  });

  test('unknown priority throws', () => {
    expect(() => dueAt('CRITICAL', FROM)).toThrow(/unknown priority/);
  });

  test('"from" must be a valid Date', () => {
    expect(() => dueAt('LOW', '2026-11-16')).toThrow(/valid Date/);
    expect(() => dueAt('LOW', new Date('not a date'))).toThrow(/valid Date/);
    expect(() => dueAt('LOW')).toThrow(/valid Date/);
  });
});
