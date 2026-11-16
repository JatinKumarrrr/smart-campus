import { OPEN_STATUSES } from '../config/rules.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { findDuplicates } from './duplicateService.js';

// What the public may see (decision 0011): rooms that are active and in an active block, and
// assets that are not RETIRED and sit in such a room. Everything else answers 404 or is left out.
// No query here selects reports, so reporter name and email can never be returned.
const VISIBLE_ROOM = { isActive: true, block: { isActive: true } };
// Exported so report submission (reportService) uses the same rule.
export const VISIBLE_ASSET = { status: { not: 'RETIRED' }, room: VISIBLE_ROOM };

export const SEARCH_LIMIT = 20;

const BLOCK_SELECT = { id: true, code: true, name: true };
const ROOM_SELECT = { id: true, floor: true, number: true, label: true };
const ASSET_TYPE_SELECT = { id: true, name: true };

function notFound(label) {
  return new AppError(404, 'NOT_FOUND', `${label} not found.`);
}

async function findVisibleAsset(where) {
  const asset = await prisma.asset.findFirst({
    where: { ...where, ...VISIBLE_ASSET },
    select: {
      id: true,
      assetCode: true,
      name: true,
      status: true,
      assetType: { select: ASSET_TYPE_SELECT },
      room: { select: { ...ROOM_SELECT, block: { select: BLOCK_SELECT } } },
    },
  });
  if (!asset) {
    throw notFound('Asset');
  }
  return asset;
}

// Room page: the room, its block and its assets with a count of open tickets each.
export async function getRoomByToken(qrToken) {
  const room = await prisma.room.findFirst({
    where: { qrToken, ...VISIBLE_ROOM },
    select: {
      ...ROOM_SELECT,
      block: { select: BLOCK_SELECT },
      assets: {
        where: { status: { not: 'RETIRED' } },
        orderBy: { assetCode: 'asc' },
        select: {
          id: true,
          assetCode: true,
          name: true,
          status: true,
          // Lets the room page link to /a/:assetToken (decision 0011 addendum, decision 0015).
          qrToken: true,
          assetType: { select: ASSET_TYPE_SELECT },
          _count: { select: { tickets: { where: { status: { in: OPEN_STATUSES } } } } },
        },
      },
    },
  });
  if (!room) {
    throw notFound('Room');
  }

  const { block, assets, ...roomFields } = room;
  return {
    room: roomFields,
    block,
    assets: assets.map(({ _count, ...asset }) => ({ ...asset, openIssueCount: _count.tickets })),
  };
}

// Asset page: the asset, where it is, and its open tickets (newest first). "Age" is sent as
// createdAt; the page shows how long ago that was.
export async function getAssetByToken(qrToken) {
  const { room, ...asset } = await findVisibleAsset({ qrToken });
  const { block, ...roomFields } = room;
  const openTickets = await prisma.ticket.findMany({
    where: { assetId: asset.id, status: { in: OPEN_STATUSES } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { reference: true, issueType: true, status: true, createdAt: true },
  });
  return { asset, room: roomFields, block, openTickets };
}

// Find page: assets whose code, room number, block code or block name contains q.
// At most SEARCH_LIMIT rows. qrToken is sent so the page can open /a/:assetToken.
export async function searchAssets(q) {
  const contains = { contains: q, mode: 'insensitive' };
  const assets = await prisma.asset.findMany({
    where: {
      ...VISIBLE_ASSET,
      OR: [
        { assetCode: contains },
        { room: { number: contains } },
        { room: { block: { code: contains } } },
        { room: { block: { name: contains } } },
      ],
    },
    orderBy: { assetCode: 'asc' },
    take: SEARCH_LIMIT,
    select: {
      id: true,
      assetCode: true,
      name: true,
      qrToken: true,
      assetType: { select: ASSET_TYPE_SELECT },
      room: {
        select: { floor: true, number: true, block: { select: { code: true, name: true } } },
      },
    },
  });
  return assets.map(({ room: { block, ...room }, ...asset }) => ({ ...asset, room, block }));
}

// Duplicate check before a report is sent (SDLC §14.3). The asset must be visible.
export async function duplicateCheck({ assetId, issueType }) {
  await findVisibleAsset({ id: assetId });
  return findDuplicates(prisma, { assetId, issueType });
}
