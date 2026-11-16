import { IssueType } from '@prisma/client';
import { z } from 'zod';
import { QR_TOKEN_PATTERN } from '../lib/qrToken.js';
import { TRACKING_CODE_PATTERN } from '../lib/trackingCode.js';
import { TEXT_LIMITS } from '../config/rules.js';
import { idSchema } from './common.js';

export const qrTokenParamsSchema = z.object({
  qrToken: z.string().regex(QR_TOKEN_PATTERN, 'Not a valid QR code.'),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Type something to search for.').max(50),
});

export const duplicateCheckQuerySchema = z.object({
  assetId: idSchema,
  issueType: z.enum(Object.values(IssueType)),
});

const bodyIdSchema = z.number().int().positive().max(2147483647);

// An optional text field from the form: "" or only spaces counts as not sent.
const blankToUndefined = (value) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

// POST /api/public/reports (SDLC §15). Strict: unknown keys are a 400.
// `website` is the honeypot (decision 0012): people never see it, so it must be empty.
export const reportBodySchema = z.strictObject({
  assetId: bodyIdSchema,
  issueType: z.enum(Object.values(IssueType)),
  description: z
    .string()
    .trim()
    .min(TEXT_LIMITS.descriptionMin, `Write at least ${TEXT_LIMITS.descriptionMin} characters.`)
    .max(TEXT_LIMITS.descriptionMax, `Use at most ${TEXT_LIMITS.descriptionMax} characters.`),
  reporterName: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  reporterEmail: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email('Enter a valid email address.').max(254))
      .optional(),
  ),
  linkToTicketId: bodyIdSchema.optional(),
  website: z.string().max(0, 'Leave this field empty.').optional(),
});

// Tracking codes are typed from a phone or a screenshot, so case and spaces are forgiven.
export const trackingCodeParamsSchema = z.object({
  trackingCode: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.string().regex(TRACKING_CODE_PATTERN, 'Not a valid tracking code.')),
});

// POST /api/public/track/:trackingCode/feedback (SDLC §15). Strict: unknown keys are a 400.
export const feedbackBodySchema = z.strictObject({
  outcome: z.enum(['FIXED', 'STILL_BROKEN']),
  comment: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .max(TEXT_LIMITS.descriptionMax, `Use at most ${TEXT_LIMITS.descriptionMax} characters.`)
      .optional(),
  ),
});
