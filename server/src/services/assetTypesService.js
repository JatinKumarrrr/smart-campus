import { paginate } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';
import { findOr404, requireReference } from './lookups.js';

export const assetTypeSelect = {
  id: true,
  name: true,
  codePrefix: true,
  department: { select: { id: true, code: true, name: true } },
  createdAt: true,
  updatedAt: true,
};

function checkDepartment(departmentId) {
  return requireReference(prisma.department, departmentId, {
    field: 'departmentId',
    label: 'Department',
  });
}

export function list(paging) {
  return paginate(
    prisma,
    prisma.assetType,
    { orderBy: { codePrefix: 'asc' }, select: assetTypeSelect },
    paging,
  );
}

export async function create(data) {
  await checkDepartment(data.departmentId);
  return prisma.assetType.create({ data, select: assetTypeSelect });
}

export async function update(id, data) {
  await findOr404(prisma.assetType, id, { select: { id: true }, label: 'Asset type' });
  if (data.departmentId !== undefined) await checkDepartment(data.departmentId);
  return prisma.assetType.update({ where: { id }, data, select: assetTypeSelect });
}
