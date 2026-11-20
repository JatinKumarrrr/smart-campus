import { afterAll, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import { prisma } from '../../src/lib/prisma.js';
import {
  feedbackStore,
  loginStore,
  publicReadStore,
  reportsStore,
} from '../../src/middleware/rateLimits.js';
import { TEST_PASSWORD } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';
import { ROUTE_ACCESS, samplePath } from '../helpers/routeAccess.js';
import { app, listRoutes } from '../helpers/routeList.js';
import {
  createSecurityWorld,
  REPORTERS,
  worldQuery,
  worldValues,
} from '../helpers/securityWorld.js';

// P5-T1 privacy sweep (SDLC §16 "Privacy", NFR-09): reporter name, email and tracking code
// never appear in any response a technician or the public can get. Every route open to them
// is read from the app; each needs a recipe below that makes it succeed with real data, so
// a new technician or public route fails here until it is swept too.

const NEW_REPORTER = {
  reporterName: 'New Reporter Foxtrot',
  reporterEmail: 'foxtrot@privacy.test',
};

// as: who calls it. values/query/body: extra request data from the world (on top of
// worldValues and worldQuery). Run in route order, so start comes before logs and comments.
const RECIPES = {
  'GET /api/health': { as: 'public' },
  'POST /api/auth/login': {
    as: 'public',
    body: () => ({ email: 'tech@campus.test', password: TEST_PASSWORD }),
  },
  'POST /api/auth/logout': { as: 'public' },
  'GET /api/auth/me': { as: 'technician' },

  'GET /api/public/rooms/:qrToken': { as: 'public' },
  'GET /api/public/assets/:qrToken': { as: 'public' },
  'GET /api/public/search': { as: 'public' },
  'GET /api/public/duplicate-check': { as: 'public' },
  'GET /api/public/track/:trackingCode': { as: 'public' },
  'POST /api/public/track/:trackingCode/feedback': {
    as: 'public',
    values: (world) => ({ trackingCode: world.reports.caller2.trackingCode }),
    body: () => ({ outcome: 'FIXED', comment: 'Works again, thanks.' }),
  },
  'POST /api/public/reports': {
    as: 'public',
    body: (world) => ({
      assetId: world.asset.id,
      issueType: 'OTHER',
      description: 'The remote control is missing.',
      ...NEW_REPORTER,
    }),
  },

  'GET /api/tickets': { as: 'technician' },
  'GET /api/tickets/:id': { as: 'technician' },
  'POST /api/tickets/:id/start': { as: 'technician', body: () => ({}) },
  'POST /api/tickets/:id/logs': {
    as: 'technician',
    body: () => ({ diagnosis: 'Fan motor', workPerformed: 'Checked wiring', outcome: 'NOT_FIXED' }),
  },
  'POST /api/tickets/:id/comments': {
    as: 'technician',
    body: () => ({ message: 'Waiting for a part.' }),
  },

  'GET /api/analytics/assets/:id/risk': { as: 'technician' },
  'GET /api/assets': { as: 'technician' },
  'GET /api/assets/:id': { as: 'technician' },
};

const SWEPT = listRoutes().filter((route) =>
  ['public', 'auth', 'staff'].includes(ROUTE_ACCESS[route.key]),
);

let world;

function allTrackingCodes() {
  return Object.values(world.reports).map((report) => report.trackingCode);
}

function reporterDetails() {
  return [...Object.values(REPORTERS), NEW_REPORTER].flatMap((reporter) => [
    reporter.reporterName,
    reporter.reporterEmail,
  ]);
}

function callRecipe(route, recipe) {
  const values = { ...worldValues(route.path, world), ...recipe.values?.(world) };
  const req = request(app)
    [route.method.toLowerCase()](samplePath(route.path, values))
    .query(worldQuery(route.path, world));
  if (recipe.as === 'technician') req.set('Cookie', world.technicianCookie);
  const result = route.method === 'GET' ? req : req.send(recipe.body?.(world) ?? {});
  return { result, values };
}

beforeAll(async () => {
  await resetDb();
  world = await createSecurityWorld();
});

beforeEach(() => {
  loginStore.resetAll();
  reportsStore.resetAll();
  feedbackStore.resetAll();
  publicReadStore.resetAll();
});

afterAll(() => prisma.$disconnect());

describe('privacy sweep', () => {
  test('every technician and public route has a recipe, and every recipe is a real route', () => {
    const keys = SWEPT.map((route) => route.key);
    expect(keys.filter((key) => !(key in RECIPES))).toEqual([]);
    expect(Object.keys(RECIPES).filter((key) => !keys.includes(key))).toEqual([]);
  });

  // Control: the reporter details are really in the data, so the sweep cannot pass by
  // accident. Only the admin's ticket detail shows them (decision 0014).
  test("control: the admin's ticket detail does show the reporter details", async () => {
    const res = await request(app)
      .get(`/api/tickets/${world.tickets.assigned.id}`)
      .set('Cookie', world.adminCookie);
    expect(res.status).toBe(200);
    expect(res.text).toContain(REPORTERS.marker1.reporterName);
    expect(res.text).toContain(REPORTERS.marker1.reporterEmail);
    expect(res.text).toContain(world.reports.marker1.trackingCode);
  });

  test.each(SWEPT.map((route) => [route.key, route]))(
    '%s returns no reporter name, email or tracking code',
    async (key, route) => {
      const recipe = RECIPES[key];
      const { result, values } = callRecipe(route, recipe);
      const res = await result;
      expect(`${key} → ${res.status}`).toMatch(/→ 20[01]$/);

      // A reporter may see their own code (it is in the URL they called); nobody else's.
      const ownCode = route.path.includes(':trackingCode') ? values.trackingCode : null;
      const forbiddenCodes = allTrackingCodes().filter(
        (code) => recipe.as === 'technician' || code !== ownCode,
      );
      for (const forbidden of [...reporterDetails(), ...forbiddenCodes]) {
        expect(res.text).not.toContain(forbidden);
      }
    },
  );
});
