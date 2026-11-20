import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Prisma } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import app from '../../src/app.js';
import { asyncHandler } from '../../src/lib/asyncHandler.js';
import { prisma } from '../../src/lib/prisma.js';
import { createErrorHandler } from '../../src/middleware/errorHandler.js';
import { PUBLIC_READ_RATE_LIMIT, publicReadStore } from '../../src/middleware/rateLimits.js';

// P5-T1 security sweep (SDLC §16): helmet headers, the light limit on public reads, production
// error bodies, and static checks on how the server reads input and talks to the database.
// The login, reports and feedback limits are tested in auth.test.js, reports.test.js and
// tracking.test.js; the permission and privacy sweeps are in securityRoutes and securityPrivacy.

afterAll(() => prisma.$disconnect());

describe('helmet headers (SDLC §16 "Information leakage")', () => {
  test.each([
    ['a normal response', '/api/public/search?q='],
    ['a 404', '/api/does-not-exist'],
  ])('%s carries helmet headers and no X-Powered-By', async (label, path) => {
    publicReadStore.resetAll();
    const res = await request(app).get(path);

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['content-security-policy']).toContain("object-src 'none'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'self'");
  });

  // The local demo fallback is plain http on a LAN IP; this directive would break it (0024).
  test('the CSP leaves out upgrade-insecure-requests', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
  });

  // What the client needs once Express serves it (P5-T3): Google Fonts, MUI's inline styles,
  // QR codes as data: URLs.
  test('the CSP allows what the client loads', async () => {
    const res = await request(app).get('/api/health');
    const csp = res.headers['content-security-policy'];
    expect(csp).toMatch(/style-src 'self' https: 'unsafe-inline'/);
    expect(csp).toMatch(/font-src 'self' https: data:/);
    expect(csp).toMatch(/img-src 'self' data:/);
  });
});

describe('light rate limit on public reads (decision 0024)', () => {
  // Invalid requests (400, no database) are enough: every request counts, valid or not.
  const LIMITED = [
    ['GET /api/public/search', '/api/public/search'],
    ['GET /api/public/duplicate-check', '/api/public/duplicate-check'],
    ['GET /api/public/track/:trackingCode', '/api/public/track/not-a-code'],
  ];

  beforeEach(() => publicReadStore.resetAll());
  afterEach(() => publicReadStore.resetAll());

  test('the limit is 60 requests per minute', () => {
    expect(PUBLIC_READ_RATE_LIMIT).toEqual({ windowMs: 60 * 1000, max: 60 });
  });

  test.each(LIMITED)(
    '%s: the first 60 requests pass, the 61st gets 429 RATE_LIMITED',
    async (label, path) => {
      for (let i = 0; i < PUBLIC_READ_RATE_LIMIT.max; i += 1) {
        const res = await request(app).get(path);
        expect(res.status).toBe(400);
      }
      const res = await request(app).get(path);
      expect(res.status).toBe(429);
      expect(res.body.error).toEqual({
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        details: [],
      });
      expect(res.headers.ratelimit).toBeDefined();
    },
  );

  test('the three routes share one counter per IP', async () => {
    for (let i = 0; i < PUBLIC_READ_RATE_LIMIT.max / 3; i += 1) {
      for (const [, path] of LIMITED) {
        expect((await request(app).get(path)).status).toBe(400);
      }
    }
    for (const [, path] of LIMITED) {
      expect((await request(app).get(path)).status).toBe(429);
    }
  });

  test('the room and asset pages stay unlimited (a QR scan must always work)', async () => {
    for (let i = 0; i < PUBLIC_READ_RATE_LIMIT.max; i += 1) {
      await request(app).get('/api/public/search');
    }
    expect((await request(app).get('/api/public/rooms/2222222222')).status).toBe(404);
    expect((await request(app).get('/api/public/assets/2222222222')).status).toBe(404);
  });
});

describe('production error bodies (SDLC §16 "Information leakage")', () => {
  afterEach(() => jest.restoreAllMocks());

  // A Prisma error message names tables, columns and constraints. In production it must
  // become the generic 500 (P2002 and P2025 have their own safe messages).
  test.each([
    [
      'a Prisma foreign-key error',
      new Prisma.PrismaClientKnownRequestError(
        'Foreign key constraint violated on the constraint: `tickets_assetId_fkey`',
        { code: 'P2003', clientVersion: Prisma.prismaVersion.client },
      ),
    ],
    [
      'a Prisma validation error',
      new Prisma.PrismaClientValidationError('Unknown argument `secretColumn` on model tickets', {
        clientVersion: Prisma.prismaVersion.client,
      }),
    ],
  ])('%s returns the generic 500 with no message or stack', async (label, error) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const testApp = express();
    testApp.get(
      '/boom',
      asyncHandler(async () => {
        throw error;
      }),
    );
    testApp.use(createErrorHandler({ exposeStack: false }));

    const res = await request(testApp).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL', message: 'Something went wrong.', details: [] },
    });
    expect(res.text).not.toMatch(/tickets|secretColumn|fkey|at /);
  });
});

describe('static checks on server code', () => {
  const srcDir = new URL('../../src/', import.meta.url);

  function sourceFiles(folder) {
    const dir = new URL(`${folder}/`, srcDir);
    return readdirSync(dir)
      .filter((name) => name.endsWith('.js'))
      .map((name) => ({
        name: `${folder}/${name}`,
        text: readFileSync(new URL(name, dir), 'utf8'),
      }));
  }

  const FOLDERS = [
    'controllers',
    'services',
    'routes',
    'middleware',
    'lib',
    'validators',
    'config',
  ];
  const ALL_FILES = FOLDERS.flatMap(sourceFiles);

  // SDLC §16 "Bad input": controllers and services use only what validate() parsed
  // (req.validated, req.validatedQuery, req.validatedParams), never the raw input.
  test('no controller or service reads req.body, req.query or req.params', () => {
    const offenders = [...sourceFiles('controllers'), ...sourceFiles('services')]
      .filter(({ text }) => /\breq\.(body|query|params)\b/.test(text))
      .map(({ name }) => name);
    expect(offenders).toEqual([]);
  });

  // SDLC §16 "Injection": Prisma parameterised queries only.
  test('no unsafe raw SQL and no interpolated raw SQL in the server code', () => {
    const offenders = ALL_FILES.filter(
      ({ text }) =>
        /\$(queryRawUnsafe|executeRawUnsafe)\b/.test(text) ||
        /\$(queryRaw|executeRaw)`[^`]*\$\{/.test(text),
    ).map(({ name }) => name);
    expect(offenders).toEqual([]);
  });
});
