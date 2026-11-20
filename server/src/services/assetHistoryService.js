// Loads the inputs for the recurrence, risk and cost services (SDLC §14.4–14.6).
// Returns the asset's whole history up to `now`, rejected tickets included: the pure services
// do the filtering, lifetime cost needs every log and the asset page lists every ticket.
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

const OLDEST_FIRST = [{ createdAt: 'asc' }, { id: 'asc' }];

export async function getAssetHistory(assetId, now, db = prisma) {
  const asset = await db.asset.findUnique({
    where: { id: assetId },
    select: {
      id: true,
      assetCode: true,
      name: true,
      criticality: true,
      status: true,
      replacementCost: true,
    },
  });
  if (!asset) {
    throw new AppError(404, 'NOT_FOUND', 'Asset not found.');
  }

  const [tickets, logs] = await Promise.all([
    db.ticket.findMany({
      where: { assetId, createdAt: { lte: now } },
      orderBy: OLDEST_FIRST,
      select: {
        id: true,
        reference: true,
        issueType: true,
        status: true,
        createdAt: true,
        resolvedAt: true,
      },
    }),
    db.maintenanceLog.findMany({
      where: { ticket: { assetId }, createdAt: { lte: now } },
      orderBy: OLDEST_FIRST,
      select: { id: true, ticketId: true, partsCost: true, labourCost: true, createdAt: true },
    }),
  ]);

  return { asset, tickets, logs };
}

// The asset page's ticket history (P3-T4, decision 0021): every ticket up to `now`, newest
// first. An explicit select: never reporter name, email or tracking code (those live on
// reports, which are not loaded here).
export const HISTORY_TICKET_FIELDS = Object.freeze({
  id: true,
  reference: true,
  issueType: true,
  status: true,
  priority: true,
  createdAt: true,
  resolvedAt: true,
  closedAt: true,
  assignedToId: true,
});

export function getAssetTicketHistory(assetId, now, db = prisma) {
  return db.ticket.findMany({
    where: { assetId, createdAt: { lte: now } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: HISTORY_TICKET_FIELDS,
  });
}
