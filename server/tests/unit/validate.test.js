import { describe, expect, jest, test } from '@jest/globals';
import { z } from 'zod';
import { validate } from '../../src/middleware/validate.js';

describe('validate middleware', () => {
  const schema = z.object({ id: z.coerce.number() });

  test.each([
    ['body', 'validated'],
    ['query', 'validatedQuery'],
    ['params', 'validatedParams'],
  ])('%s is parsed into req.%s', (source, target) => {
    const req = { [source]: { id: '7' } };
    const next = jest.fn();
    validate(schema, source)(req, {}, next);
    expect(req[target]).toEqual({ id: 7 });
    expect(next).toHaveBeenCalledWith();
  });

  test('an unknown source is a programming error', () => {
    expect(() => validate(schema, 'headers')).toThrow(/unknown source/);
  });
});
