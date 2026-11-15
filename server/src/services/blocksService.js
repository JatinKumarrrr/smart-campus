import { paginate } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { findOr404 } from './lookups.js';

export const blockSelect = {
  id: true,
  code: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

export function list(paging) {
  return paginate(prisma, prisma.block, { orderBy: { code: 'asc' }, select: blockSelect }, paging);
}

export function create(data) {
  return prisma.block.create({ data, select: blockSelect });
}

export async function update(id, data) {
  await findOr404(prisma.block, id, { select: { id: true }, label: 'Block' });
  return prisma.block.update({ where: { id }, data, select: blockSelect });
}
