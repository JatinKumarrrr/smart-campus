import { IssueType } from '@prisma/client';
import { z } from 'zod';
import { QR_TOKEN_PATTERN } from '../lib/qrToken.js';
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
