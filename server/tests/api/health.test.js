import { afterAll, afterEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';

describe('GET /api/health', () => {
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => prisma.$disconnect());

  test('returns 200 when the real test database answers', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { status: 'ok' } });
  });

  test('returns 500 INTERNAL in the error shape when the database fails', async () => {
    jest.spyOn(prisma, '$queryRaw').mockRejectedValue(new Error('database is down'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(res.body.error.message).toBe('Something went wrong.');
    expect(res.body.data).toBeUndefined();
  });
});
