import { paginate } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { newQrToken } from '../lib/qrToken.js';
import { assetCodeBase, suggestAssetCode } from './assetCode.js';
import { findOr404, requireReference } from './lookups.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const assetSelect = {
  id: true,
  assetCode: true,
  name: true,
  criticality: true,
  status: true,
  installedOn: true,
  warrantyUntil: true,
  replacementCost: true,
  serviceIntervalDays: true,
  lastServicedAt: true,
  qrToken: true,
  assetType: { select: { id: true, name: true, codePrefix: true, departmentId: true } },
  room: {
    select: {
      id: true,
      floor: true,
      number: true,
      label: true,
      block: { select: { id: true, code: true, name: true } },
    },
  },
  createdAt: true,
  updatedAt: true,
};

const toDateOnly = (date) => (date ? date.toISOString().slice(0, 10) : null);

// Shapes a row for JSON: date-only columns as "YYYY-MM-DD", money as a number, and
// nextServiceDue = lastServicedAt + serviceIntervalDays, computed here and never stored (SDLC §13).
export function toAssetResponse(row) {
  const nextServiceDue =
    row.lastServicedAt && row.serviceIntervalDays
      ? new Date(row.lastServicedAt.getTime() + row.serviceIntervalDays * DAY_MS)
      : null;
  return {
    ...row,
    installedOn: toDateOnly(row.installedOn),
    warrantyUntil: toDateOnly(row.warrantyUntil),
    replacementCost: row.replacementCost === null ? null : Number(row.replacementCost),
    nextServiceDue,
  };
}

function checkAssetType(assetTypeId) {
  return requireReference(prisma.assetType, assetTypeId, {
    field: 'assetTypeId',
    label: 'Asset type',
    select: { id: true, codePrefix: true },
  });
}

function checkRoom(roomId) {
  return requireReference(prisma.room, roomId, {
    field: 'roomId',
    label: 'Room',
    select: { id: true, number: true, block: { select: { code: true } } },
  });
}

function listWhere({ blockId, roomId, assetTypeId, status, q }) {
  const where = {};
  if (blockId) where.room = { blockId };
  if (roomId) where.roomId = roomId;
  if (assetTypeId) where.assetTypeId = assetTypeId;
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { assetCode: { contains: q, mode: 'insensitive' } },
      { name: { contains: q, mode: 'insensitive' } },
    ];
  }
  return where;
}

export async function list({ page, pageSize, ...filters }) {
  const { items, meta } = await paginate(
    prisma,
    prisma.asset,
    { where: listWhere(filters), orderBy: { assetCode: 'asc' }, select: assetSelect },
    { page, pageSize },
  );
  return { items: items.map(toAssetResponse), meta };
}

export async function get(id) {
  const row = await findOr404(prisma.asset, id, { select: assetSelect, label: 'Asset' });
  return toAssetResponse(row);
}

// Next free <prefix>-<block>-<room>-<nn>. Two requests at the same moment can pick the same
// code; the unique index then rejects the second with 409 and the admin simply retries.
async function nextAssetCode(assetType, room) {
  const base = assetCodeBase(assetType.codePrefix, room.block.code, room.number);
  const taken = await prisma.asset.findMany({
    where: { assetCode: { startsWith: `${base}-` } },
    select: { assetCode: true },
  });
  return suggestAssetCode(
    base,
    taken.map((asset) => asset.assetCode),
  );
}

// qrToken is always made here, fully random; the API never accepts one.
export async function create(data) {
  const assetType = await checkAssetType(data.assetTypeId);
  const room = await checkRoom(data.roomId);
  const assetCode = data.assetCode ?? (await nextAssetCode(assetType, room));
  const row = await prisma.asset.create({
    data: { ...data, assetCode, qrToken: newQrToken() },
    select: assetSelect,
  });
  return toAssetResponse(row);
}

// The asset code stays the same when the asset moves room or changes type.
export async function update(id, data) {
  await findOr404(prisma.asset, id, { select: { id: true }, label: 'Asset' });
  if (data.assetTypeId !== undefined) await checkAssetType(data.assetTypeId);
  if (data.roomId !== undefined) await checkRoom(data.roomId);
  const row = await prisma.asset.update({ where: { id }, data, select: assetSelect });
  return toAssetResponse(row);
}
