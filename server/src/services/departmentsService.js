import { paginate } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { findOr404 } from './lookups.js';

export const departmentSelect = {
  id: true,
  code: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

export function list(paging) {
  return paginate(
    prisma,
    prisma.department,
    { orderBy: { code: 'asc' }, select: departmentSelect },
    paging,
  );
}

export function create(data) {
  return prisma.department.create({ data, select: departmentSelect });
}

export async function update(id, data) {
  await findOr404(prisma.department, id, { select: { id: true }, label: 'Department' });
  return prisma.department.update({ where: { id }, data, select: departmentSelect });
}
