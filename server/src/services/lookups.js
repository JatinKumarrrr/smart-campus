import { AppError } from '../lib/errors.js';

// Loads a row by id or answers 404 (the id in the URL does not exist).
export async function findOr404(delegate, id, { select, label }) {
  const row = await delegate.findUnique({ where: { id }, select });
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', `${label} not found.`);
  }
  return row;
}

// Checks that an id sent in the body points at a real row, or answers 400 on that field.
export async function requireReference(delegate, id, { field, label, select = { id: true } }) {
  const row = await delegate.findUnique({ where: { id }, select });
  if (!row) {
    throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [
      { field, message: `${label} not found.` },
    ]);
  }
  return row;
}
