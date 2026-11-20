import { cookieFor } from './auth.js';
import {
  createAsset,
  createAssetType,
  createBlock,
  createReport,
  createRoom,
  createTicket,
  createUser,
} from './factories.js';

// Reporter details that must never reach a technician or the public (SDLC §16 privacy,
// NFR-09). "marker" reports belong to another reporter; "caller" reports belong to the
// reporter whose tracking code the public sweep uses.
export const REPORTERS = {
  marker1: { reporterName: 'Marker Alpha Person', reporterEmail: 'marker.alpha@privacy.test' },
  caller1: { reporterName: 'Caller Bravo Person', reporterEmail: 'caller.bravo@privacy.test' },
  marker2: { reporterName: 'Marker Delta Person', reporterEmail: 'marker.delta@privacy.test' },
  caller2: { reporterName: 'Caller Echo Person', reporterEmail: 'caller.echo@privacy.test' },
};

// One block, room and asset; an admin and a technician; two tickets on the asset assigned to
// the technician, each with two reports that carry reporter details:
//   assigned (ASSIGNED, NOT_WORKING): marker1 + caller1
//   resolved (RESOLVED, WATER_LEAK):  marker2 + caller2 (so the feedback route can succeed)
export async function createSecurityWorld() {
  const block = await createBlock();
  const room = await createRoom({ blockId: block.id });
  const assetType = await createAssetType();
  const asset = await createAsset({ roomId: room.id, assetTypeId: assetType.id });
  const admin = await createUser({ email: 'admin@campus.test', name: 'Admin', role: 'ADMIN' });
  const technician = await createUser({
    email: 'tech@campus.test',
    name: 'Ravi Tech',
    role: 'TECHNICIAN',
    departmentId: assetType.departmentId,
  });

  const now = Date.now();
  const hoursAgo = (hours) => new Date(now - hours * 60 * 60 * 1000);

  const assigned = await createTicket({
    assetId: asset.id,
    reference: 'SC-2026-7001',
    status: 'ASSIGNED',
    assignedToId: technician.id,
    assignedAt: hoursAgo(2),
  });
  const resolved = await createTicket({
    assetId: asset.id,
    reference: 'SC-2026-7002',
    issueType: 'WATER_LEAK',
    title: 'Air conditioner – Water leak',
    status: 'RESOLVED',
    assignedToId: technician.id,
    assignedAt: hoursAgo(5),
    startedAt: hoursAgo(4),
    resolvedAt: hoursAgo(1),
  });

  const reports = {
    marker1: await createReport(assigned, REPORTERS.marker1),
    caller1: await createReport(assigned, { ...REPORTERS.caller1, linkType: 'LINKED_BY_REPORTER' }),
    marker2: await createReport(resolved, REPORTERS.marker2),
    caller2: await createReport(resolved, { ...REPORTERS.caller2, linkType: 'LINKED_BY_REPORTER' }),
  };

  return {
    block,
    room,
    assetType,
    asset,
    admin,
    technician,
    adminCookie: cookieFor(admin),
    technicianCookie: cookieFor(technician),
    tickets: { assigned, resolved },
    reports,
  };
}

// Real ids and tokens for a route's URL params, chosen by the resource in the path.
export function worldValues(path, world) {
  const id = (() => {
    if (path.startsWith('/api/tickets')) return world.tickets.assigned.id;
    if (path.startsWith('/api/rooms')) return world.room.id;
    if (path.startsWith('/api/blocks')) return world.block.id;
    if (path.startsWith('/api/assets') || path.startsWith('/api/analytics/assets')) {
      return world.asset.id;
    }
    if (path.startsWith('/api/departments')) return world.assetType.departmentId;
    if (path.startsWith('/api/asset-types')) return world.assetType.id;
    if (path.startsWith('/api/users')) return world.technician.id;
    return undefined;
  })();
  const qrToken = path.startsWith('/api/public/rooms') ? world.room.qrToken : world.asset.qrToken;
  return { id, qrToken, trackingCode: world.reports.caller1.trackingCode };
}

// Query strings the GET routes need to pass validation and do real work.
export function worldQuery(path, world) {
  if (path === '/api/public/search') return { q: world.asset.assetCode };
  if (path === '/api/public/duplicate-check') {
    return { assetId: world.asset.id, issueType: 'NOT_WORKING' };
  }
  if (path === '/api/analytics/heatmap') return { blockId: world.block.id };
  return {};
}
