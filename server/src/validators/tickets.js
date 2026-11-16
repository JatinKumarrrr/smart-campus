import { LogOutcome, Priority, TicketStatus } from '@prisma/client';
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

// --- P2-T5b: start, logs, close, reopen, comments (decision 0014 section 6) ---

// start and close take no body.
export const emptyBodySchema = z.strictObject({});

// At most 2 decimal places, for the Decimal(10,2) and Decimal(6,2) columns.
const decimal = (max) =>
  z
    .number()
    .nonnegative()
    .max(max)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
      message: 'Use at most 2 decimal places.',
    });

const logText = z.string().trim().min(1, 'Required.').max(1000, 'Use at most 1000 characters.');

// NOT_FIXED with resolve and NO_FAULT_FOUND by a technician are checked by assertTransition.
export const logBodySchema = z.strictObject({
  diagnosis: logText,
  workPerformed: logText,
  outcome: z.enum(Object.values(LogOutcome)),
  partsCost: decimal(99999999.99).optional(),
  labourCost: decimal(99999999.99).optional(),
  downtimeHours: decimal(9999.99).optional(),
  resolve: z.boolean().default(false),
});

// A blank comment is reported by assertTransition ("Add a comment.").
export const reopenBodySchema = z.strictObject({
  comment: z.string().trim().max(500, 'Use at most 500 characters.'),
});

// Technicians may not send isPublic: true; that is checked in the service (needs the actor).
export const commentBodySchema = z.strictObject({
  message: z.string().trim().min(1, 'Add a message.').max(500, 'Use at most 500 characters.'),
  isPublic: z.boolean().default(false),
});
