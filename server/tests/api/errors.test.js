import { afterEach, describe, expect, jest, test } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import app from '../../src/app.js';
import { asyncHandler } from '../../src/lib/asyncHandler.js';
import { AppError } from '../../src/lib/errors.js';
import { createErrorHandler, notFoundHandler } from '../../src/middleware/errorHandler.js';

function appThatThrows(error, { exposeStack = false } = {}) {
  const testApp = express();
  testApp.get(
    '/boom',
    asyncHandler(async () => {
      throw error;
    }),
  );
  testApp.use(notFoundHandler);
  testApp.use(createErrorHandler({ exposeStack }));
  return testApp;
}

describe('error response shape', () => {
  afterEach(() => jest.restoreAllMocks());

  test.each([
    ['GET', '/api/does-not-exist'],
    ['POST', '/api/does-not-exist'],
    ['GET', '/not-under-api'],
  ])('%s %s returns 404 NOT_FOUND', async (method, path) => {
    const res = await request(app)[method.toLowerCase()](path);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.',
        details: [],
      },
    });
  });

  test('malformed JSON returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{ not json');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([]);
  });

  test('an unsupported charset error returns 400 VALIDATION_ERROR, not 415', async () => {
    // express.json() ignores charset, so throw the error body-parser would raise for other parsers.
    const error = Object.assign(new Error('unsupported charset "UTF-7"'), {
      type: 'charset.unsupported',
      status: 415,
    });

    const res = await request(appThatThrows(error)).get('/boom');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([]);
  });

  test('an unsupported Content-Encoding returns 400 VALIDATION_ERROR, not 415', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'bogus')
      .send('{}');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('AppError keeps its status, code, message and details', async () => {
    const details = [{ field: 'status', message: 'Not allowed' }];
    const res = await request(
      appThatThrows(new AppError(409, 'INVALID_TRANSITION', 'Cannot do that.', details)),
    ).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'INVALID_TRANSITION', message: 'Cannot do that.', details },
    });
  });

  test('ZodError returns 400 VALIDATION_ERROR with one detail per field', async () => {
    const { error } = z.object({ email: z.email() }).safeParse({ email: 'nope' });

    const res = await request(appThatThrows(error)).get('/boom');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ field: 'email', message: expect.any(String) }]);
  });

  test('unknown errors in production return 500 INTERNAL with no stack or original message', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(appThatThrows(new Error('secret internal detail'))).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL', message: 'Something went wrong.', details: [] },
    });
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
  });

  test('the real app in production never puts a stack in a 500', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.resetModules();
    jest.unstable_mockModule('../../src/lib/prisma.js', () => ({
      prisma: {
        $queryRaw: async () => {
          throw new Error('secret internal detail');
        },
      },
    }));
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const { default: productionApp } = await import('../../src/app.js');

      const res = await request(productionApp).get('/api/health');

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: { code: 'INTERNAL', message: 'Something went wrong.', details: [] },
      });
      expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
    } finally {
      process.env.NODE_ENV = original;
      jest.resetModules();
      jest.unmock('../../src/lib/prisma.js');
    }
  });

  test('unknown errors outside production include the stack to help debugging', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(appThatThrows(new Error('debug me'), { exposeStack: true })).get(
      '/boom',
    );

    expect(res.status).toBe(500);
    expect(res.body.error.details[0]).toContain('debug me');
  });
});
