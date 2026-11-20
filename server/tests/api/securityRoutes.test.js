import { afterAll, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import { prisma } from '../../src/lib/prisma.js';
import {
  feedbackStore,
  loginStore,
  publicReadStore,
  reportsStore,
} from '../../src/middleware/rateLimits.js';
import { resetDb } from '../helpers/resetDb.js';
import { ROUTE_ACCESS, samplePath } from '../helpers/routeAccess.js';
import { app, listRoutes } from '../helpers/routeList.js';
import { createSecurityWorld, worldQuery, worldValues } from '../helpers/securityWorld.js';

// P5-T1 permission sweep (SDLC §16 "Privilege escalation", §7). Every route is read from the
// app itself and checked against the hand-written ROUTE_ACCESS table, for no login,
// a technician and the admin. A new route fails here until its access is written down.

const ROUTES = listRoutes();
const byAccess = (...levels) =>
  ROUTES.filter((route) => levels.includes(ROUTE_ACCESS[route.key])).map((route) => [
    route.key,
    route,
  ]);

const PROTECTED = byAccess('auth', 'staff', 'admin');
const ADMIN_ONLY = byAccess('admin');
const TECHNICIAN_ALLOWED = byAccess('auth', 'staff');
const PUBLIC = byAccess('public');
const ALL = ROUTES.map((route) => [route.key, route]);

let world;

function send(route, cookie, { values, query = {} } = {}) {
  const url = samplePath(route.path, values);
  const req = request(app)[route.method.toLowerCase()](url).query(query);
  if (cookie) req.set('Cookie', cookie);
  return route.method === 'GET' ? req : req.send({});
}

function resetLimiters() {
  loginStore.resetAll();
  reportsStore.resetAll();
  feedbackStore.resetAll();
  publicReadStore.resetAll();
}

// Allowed means the access checks let the request through: whatever comes after (400 for an
// empty body, 404 for an id that matches nothing) is fine, but never 401, 403 or a crash.
function expectAllowed(res) {
  expect(res.status).not.toBe(401);
  expect(res.status).not.toBe(403);
  expect(res.status).toBeLessThan(500);
}

beforeAll(async () => {
  await resetDb();
  world = await createSecurityWorld();
});

beforeEach(resetLimiters);

afterAll(() => prisma.$disconnect());

describe('route list', () => {
  test('the app has the expected number of routes and the walker found them all', () => {
    expect(ROUTES.length).toBe(49);
  });

  test('every route in the app has an access level in ROUTE_ACCESS', () => {
    const missing = ROUTES.map((route) => route.key).filter((key) => !(key in ROUTE_ACCESS));
    expect(missing).toEqual([]);
  });

  test('every ROUTE_ACCESS entry is a real route in the app', () => {
    const keys = new Set(ROUTES.map((route) => route.key));
    const stale = Object.keys(ROUTE_ACCESS).filter((key) => !keys.has(key));
    expect(stale).toEqual([]);
  });

  test('no route is listed twice', () => {
    const keys = ROUTES.map((route) => route.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('state changes use POST or PATCH only; no PUT or DELETE (SDLC §16 CSRF)', () => {
    const methods = new Set(ROUTES.map((route) => route.method));
    expect([...methods].sort()).toEqual(['GET', 'PATCH', 'POST']);
  });

  test('every route with URL params validates them with Zod', () => {
    const unvalidated = ROUTES.filter(
      (route) =>
        route.path.includes(':') &&
        !route.handlers.some((handler) => handler.validates === 'params'),
    ).map((route) => route.key);
    expect(unvalidated).toEqual([]);
  });

  // logout reads no body; every other POST/PATCH validates its body.
  test('every POST and PATCH validates its body with Zod (logout reads none)', () => {
    const unvalidated = ROUTES.filter(
      (route) =>
        route.method !== 'GET' &&
        route.key !== 'POST /api/auth/logout' &&
        !route.handlers.some((handler) => handler.validates === 'body'),
    ).map((route) => route.key);
    expect(unvalidated).toEqual([]);
  });
});

describe('permission sweep', () => {
  test.each(PROTECTED)('%s without login → 401', async (key, route) => {
    const res = await send(route);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test.each(ADMIN_ONLY)('%s as a technician → 403', async (key, route) => {
    const res = await send(route, world.technicianCookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test.each(TECHNICIAN_ALLOWED)('%s as a technician → allowed', async (key, route) => {
    expectAllowed(await send(route, world.technicianCookie));
  });

  test.each(ALL)('%s as the admin → allowed', async (key, route) => {
    expectAllowed(await send(route, world.adminCookie));
  });

  test.each(PUBLIC)('%s without login → allowed', async (key, route) => {
    expectAllowed(await send(route));
  });
});

// SDLC §16 CSRF: only POST and PATCH change data. Every GET is called with real ids, tokens
// and queries, as the admin, the technician and with no login, and no row may change.
describe('GET routes only read', () => {
  async function snapshot() {
    const counts = await Promise.all([
      prisma.department.count(),
      prisma.assetType.count(),
      prisma.block.count(),
      prisma.room.count(),
      prisma.user.count(),
      prisma.asset.count(),
      prisma.ticket.count(),
      prisma.report.count(),
      prisma.maintenanceLog.count(),
      prisma.ticketEvent.count(),
    ]);
    const tickets = await prisma.ticket.findMany({ orderBy: { id: 'asc' } });
    const assets = await prisma.asset.findMany({ orderBy: { id: 'asc' } });
    const users = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    return JSON.stringify({ counts, tickets, assets, users });
  }

  test('no GET route writes to the database', async () => {
    const before = await snapshot();
    const gets = ROUTES.filter((route) => route.method === 'GET');
    for (const route of gets) {
      const options = {
        values: worldValues(route.path, world),
        query: worldQuery(route.path, world),
      };
      // The admin may call every GET, so a 200 proves the route really ran (not a 400).
      const asAdmin = await send(route, world.adminCookie, options);
      expect(`${route.key} → ${asAdmin.status}`).toBe(`${route.key} → 200`);
      for (const cookie of [world.technicianCookie, undefined]) {
        const res = await send(route, cookie, options);
        expect(res.status).toBeLessThan(500);
      }
    }
    expect(await snapshot()).toBe(before);
  });
});
