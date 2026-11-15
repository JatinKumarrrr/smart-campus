import { z } from 'zod';
import { idSchema, listQuerySchema, nameSchema, patchSchema } from './common.js';

const CRITICALITY = ['LOW', 'MEDIUM', 'HIGH'];
const ASSET_STATUS = ['OPERATIONAL', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED'];

const bodyIdSchema = z.number().int().positive().max(2147483647);

// Format <prefix>-<block>-<room>-<nn> when suggested; a code typed by the admin only needs
// letters and digits in dash-separated groups.
const assetCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(
    z
      .string()
      .max(40)
      .regex(/^[A-Z0-9]+(-[A-Z0-9]+)*$/, 'Use letters and digits separated by dashes.'),
  );

// "YYYY-MM-DD" for the date-only columns.
const dateOnly = z.iso.date().transform((value) => new Date(`${value}T00:00:00.000Z`));
const dateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

// Decimal(10,2): up to 99,999,999.99 with at most 2 decimal places.
const moneySchema = z
  .number()
  .nonnegative()
  .max(99999999.99)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: 'Use at most 2 decimal places.',
  });

const optionalFields = {
  criticality: z.enum(CRITICALITY).optional(),
  status: z.enum(ASSET_STATUS).optional(),
  installedOn: dateOnly.nullable().optional(),
  warrantyUntil: dateOnly.nullable().optional(),
  replacementCost: moneySchema.nullable().optional(),
  serviceIntervalDays: z.number().int().min(1).max(3650).nullable().optional(),
  lastServicedAt: dateTime.nullable().optional(),
};

export const listAssetsQuery = listQuerySchema({
  blockId: idSchema.optional(),
  roomId: idSchema.optional(),
  assetTypeId: idSchema.optional(),
  status: z.enum(ASSET_STATUS).optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

// assetCode is optional: when missing, the server suggests one.
export const createAssetSchema = z.strictObject({
  assetCode: assetCodeSchema.optional(),
  name: nameSchema,
  assetTypeId: bodyIdSchema,
  roomId: bodyIdSchema,
  ...optionalFields,
});

// Retire an asset with { status: "RETIRED" }; assets are never deleted.
export const updateAssetSchema = patchSchema({
  assetCode: assetCodeSchema.optional(),
  name: nameSchema.optional(),
  assetTypeId: bodyIdSchema.optional(),
  roomId: bodyIdSchema.optional(),
  ...optionalFields,
});
