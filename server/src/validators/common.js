import { z } from 'zod';

export const idSchema = z.coerce.number().int().positive().max(2147483647);

export const idParamsSchema = z.object({ id: idSchema });

// Query strings are not strict: unknown parameters (cache busters and so on) are dropped.
export function listQuerySchema(filters = {}) {
  return z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    ...filters,
  });
}

export const nameSchema = z.string().trim().min(1).max(100);

// Codes used inside asset codes (block code, room number) must not contain the "-" separator.
export const shortCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.string().regex(/^[A-Z0-9]{1,10}$/, 'Use 1–10 letters or digits.'));

// PATCH bodies must change something.
export function patchSchema(shape) {
  return z.strictObject(shape).refine((body) => Object.keys(body).length > 0, {
    message: 'Send at least one field to change.',
  });
}
