import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

function toErrorBody(err, exposeStack) {
  if (err instanceof AppError) {
    return { status: err.status, code: err.code, message: err.message, details: err.details };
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
