import { z } from 'zod';
import { listQuerySchema, nameSchema, patchSchema } from './common.js';

// The prefix starts every asset code (AC-32-204-01), so letters only.
const codePrefixSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.string().regex(/^[A-Z]{2,5}$/, 'Use 2–5 letters.'));

const departmentIdSchema = z.number().int().positive().max(2147483647);

export const listAssetTypesQuery = listQuerySchema();

export const createAssetTypeSchema = z.strictObject({
  name: nameSchema,
  codePrefix: codePrefixSchema,
  departmentId: departmentIdSchema,
});

// Asset types have no isActive column in the locked schema, so there is no deactivate.
export const updateAssetTypeSchema = patchSchema({
  name: nameSchema.optional(),
  codePrefix: codePrefixSchema.optional(),
  departmentId: departmentIdSchema.optional(),
});
