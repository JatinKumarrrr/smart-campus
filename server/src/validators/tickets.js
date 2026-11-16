import { Priority, TicketStatus } from '@prisma/client';
import { z } from 'zod';
import { idSchema, listQuerySchema } from './common.js';

const bodyIdSchema = z.number().int().positive().max(2147483647);

// GET /api/tickets (SDLC §15). Query strings are not strict (see listQuerySchema).
// overdue is "true" or "false" in the URL.
export const listTicketsQuery = listQuerySchema({
  status: z.enum(Object.values(TicketStatus)).optional(),
  priority: z.enum(Object.values(Priority)).optional(),
  departmentId: idSchema.optional(),
  assignedToId: idSchema.optional(),
  blockId: idSchema.optional(),
  overdue: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

// Bodies are strict: unknown keys are a 400. The rules themselves (reason length, merge into
// itself, reassign to the same technician) are checked by assertTransition, so they are
// reported in one place with the same messages.
export const assignBodySchema = z.strictObject({
  technicianId: bodyIdSchema,
  priority: z.enum(Object.values(Priority)).optional(),
});

export const rejectBodySchema = z.strictObject({
  reason: z.string().trim().max(500, 'Use at most 500 characters.'),
});

export const mergeBodySchema = z.strictObject({
  targetTicketId: bodyIdSchema,
});
