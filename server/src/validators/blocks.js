import { z } from 'zod';
import { listQuerySchema, nameSchema, patchSchema, shortCodeSchema } from './common.js';

export const listBlocksQuery = listQuerySchema();

export const createBlockSchema = z.strictObject({ code: shortCodeSchema, name: nameSchema });

export const updateBlockSchema = patchSchema({
  code: shortCodeSchema.optional(),
  name: nameSchema.optional(),
  isActive: z.boolean().optional(),
});
