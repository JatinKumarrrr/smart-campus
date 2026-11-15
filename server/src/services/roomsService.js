import { paginate } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { newQrToken } from '../lib/qrToken.js';
import { findOr404, requireReference } from './lookups.js';

export const roomSelect = {
  id: true,
  floor: true,
  number: true,
  label: true,
  qrToken: true,
  isActive: true,
  block: { select: { id: true, code: true, name: true } },
  createdAt: true,
  updatedAt: true,
};

function checkBlock(blockId) {
  return requireReference(prisma.block, blockId, { field: 'blockId', label: 'Block' });
}

export function list({ blockId, ...paging }) {
  return paginate(
    prisma,
    prisma.room,
    {
      where: blockId ? { blockId } : {},
      orderBy: [{ block: { code: 'asc' } }, { floor: 'asc' }, { number: 'asc' }],
      select: roomSelect,
    },
    paging,
  );
}

// qrToken is always made here, fully random; the API never accepts one.
export async function create(data) {
  await checkBlock(data.blockId);
  return prisma.room.create({ data: { ...data, qrToken: newQrToken() }, select: roomSelect });
}

export async function update(id, data) {
  await findOr404(prisma.room, id, { select: { id: true }, label: 'Room' });
  if (data.blockId !== undefined) await checkBlock(data.blockId);
  return prisma.room.update({ where: { id }, data, select: roomSelect });
}
