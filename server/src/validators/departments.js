import { z } from 'zod';
import { listQuerySchema, nameSchema, patchSchema } from './common.js';

const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.string().regex(/^[A-Z0-9_]{2,10}$/, 'Use 2–10 letters, digits or underscores.'));

export const listDepartmentsQuery = listQuerySchema();

export const createDepartmentSchema = z.strictObject({ code: codeSchema, name: nameSchema });

export const updateDepartmentSchema = patchSchema({
  code: codeSchema.optional(),
  name: nameSchema.optional(),
  isActive: z.boolean().optional(),
});
