import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

// Field names of a violated unique constraint. Prisma gives an array of fields, or sometimes
// the constraint name as a string.
function uniqueFields(err) {
  const target = err.meta?.target;
  if (Array.isArray(target)) return target;
  return typeof target === 'string' ? [target] : [];
}

function toErrorBody(err, exposeStack) {
  if (err instanceof AppError) {
    return { status: err.status, code: err.code, message: err.message, details: err.details };
  }

  // P2002: a unique value is already taken (asset code, email, block code...). Covers races
  // too, so services do not check uniqueness themselves.
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    const fields = uniqueFields(err);
    return {
      status: 409,
      code: 'CONFLICT',
      message: fields.length
        ? `A record with this ${fields.join(' and ')} already exists.`
        : 'A record with these values already exists.',
      details: fields.map((field) => ({ field, message: 'Already in use.' })),
    };
  }

  // P2025: the row to update disappeared between the check and the write.
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
    return {
      status: 404,
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      details: [],
    };
  }

  if (err instanceof ZodError) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'The request is not valid.',
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    };
  }

  // Thrown by express.json() for a malformed or oversized body, or an unsupported charset or
  // Content-Encoding header. All are the client's mistake, so 400 rather than body-parser's 415.
  if (
    err.type === 'entity.parse.failed' ||
    err.type === 'entity.too.large' ||
    err.type === 'charset.unsupported' ||
    err.type === 'encoding.unsupported'
  ) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'The request body could not be read.',
      details: [],
    };
  }

  return {
    status: 500,
    code: 'INTERNAL',
    message: 'Something went wrong.',
    details: exposeStack && err.stack ? [err.stack] : [],
  };
}

export function notFoundHandler(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found.'));
}

export function createErrorHandler({ exposeStack }) {
  return function errorHandler(err, req, res, next) {
    if (res.headersSent) {
      return next(err);
    }

    const { status, code, message, details } = toErrorBody(err, exposeStack);
    if (status === 500) {
      console.error(err);
    }
    return res.status(status).json({ error: { code, message, details } });
  };
}
