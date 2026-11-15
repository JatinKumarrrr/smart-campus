import { z } from 'zod';
import { idSchema, listQuerySchema, nameSchema, patchSchema } from './common.js';

const ROLES = ['ADMIN', 'TECHNICIAN'];

const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(200));
const passwordSchema = z.string().min(8).max(200);
const departmentIdSchema = z.number().int().positive().max(2147483647);

export const listUsersQuery = listQuerySchema({
  role: z.enum(ROLES).optional(),
  departmentId: idSchema.optional(),
});

// A technician must have a department; the service checks that on the merged result.
export const createUserSchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(ROLES),
  departmentId: departmentIdSchema.nullable().optional(),
});

export const updateUserSchema = patchSchema({
  name: nameSchema.optional(),
  email: emailSchema.optional(),
  password: passwordSchema.optional(),
  role: z.enum(ROLES).optional(),
  departmentId: departmentIdSchema.nullable().optional(),
  isActive: z.boolean().optional(),
});
