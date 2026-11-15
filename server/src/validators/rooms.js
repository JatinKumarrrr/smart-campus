import { z } from 'zod';
import { idSchema, listQuerySchema, nameSchema, patchSchema, shortCodeSchema } from './common.js';

const bodyIdSchema = z.number().int().positive().max(2147483647);
const floorSchema = z.number().int().min(-5).max(100);

export const listRoomsQuery = listQuerySchema({ blockId: idSchema.optional() });

export const createRoomSchema = z.strictObject({
  blockId: bodyIdSchema,
  floor: floorSchema,
  number: shortCodeSchema,
  label: nameSchema,
});

// qrToken is set by the server and is not accepted here.
export const updateRoomSchema = patchSchema({
  blockId: bodyIdSchema.optional(),
  floor: floorSchema.optional(),
  number: shortCodeSchema.optional(),
  label: nameSchema.optional(),
  isActive: z.boolean().optional(),
});
