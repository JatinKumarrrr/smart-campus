import { AppError } from '../lib/errors.js';
import { paginate } from '../lib/pagination.js';
import { passwords } from '../lib/passwords.js';
import { prisma } from '../lib/prisma.js';
import { findOr404, requireReference } from './lookups.js';

// passwordHash is never selected, so it can never reach a response (SDLC §13, §16).
export const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  department: { select: { id: true, code: true, name: true } },
  createdAt: true,
  updatedAt: true,
};

const technicianNeedsDepartment = () =>
  new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [
    { field: 'departmentId', message: 'A technician must have a department.' },
  ]);

async function checkDepartment(departmentId) {
  if (departmentId === null || departmentId === undefined) return;
  await requireReference(prisma.department, departmentId, {
    field: 'departmentId',
    label: 'Department',
  });
}

export function list({ role, departmentId, ...paging }) {
  const where = {};
  if (role) where.role = role;
  if (departmentId) where.departmentId = departmentId;
  return paginate(
    prisma,
    prisma.user,
    { where, orderBy: [{ name: 'asc' }, { id: 'asc' }], select: userSelect },
    paging,
  );
}

export async function create({ password, ...data }) {
  if (data.role === 'TECHNICIAN' && !data.departmentId) throw technicianNeedsDepartment();
  await checkDepartment(data.departmentId);
  const passwordHash = await passwords.hash(password);
  return prisma.user.create({ data: { ...data, passwordHash }, select: userSelect });
}

export async function update(id, { password, ...data }, actor) {
  const current = await findOr404(prisma.user, id, {
    select: { id: true, role: true, departmentId: true },
    label: 'User',
  });

  // Self-lockout guard (decision 0005): an admin cannot deactivate their own account or change
  // their own role, so the admin making the change can always still log in.
  if (id === actor.id) {
    if (data.isActive === false) {
      throw new AppError(409, 'CONFLICT', 'You cannot deactivate your own account.');
    }
    if (data.role !== undefined && data.role !== current.role) {
      throw new AppError(409, 'CONFLICT', 'You cannot change your own role.');
    }
  }

  // Check the result after the change, so neither "make them a technician" nor "clear the
  // department" can leave a technician without one.
  const role = data.role ?? current.role;
  const departmentId = data.departmentId !== undefined ? data.departmentId : current.departmentId;
  if (role === 'TECHNICIAN' && !departmentId) throw technicianNeedsDepartment();
  await checkDepartment(data.departmentId);

  const changes = { ...data };
  if (password !== undefined) changes.passwordHash = await passwords.hash(password);
  return prisma.user.update({ where: { id }, data: changes, select: userSelect });
}
