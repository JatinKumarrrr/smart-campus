import { AUTH_COOKIE } from '../../src/lib/authCookie.js';
import { signToken } from '../../src/lib/tokens.js';
import { createDepartment, createUser } from './factories.js';

// A real signed session cookie for a user, without calling POST /api/auth/login (whose
// rate limit would trip after 10 logins). requireAuth still checks it like any other cookie.
export function cookieFor(user) {
  return `${AUTH_COOKIE}=${signToken(user)}`;
}

// One admin and one technician (in a department), as used by every master-data test.
export async function createStaff() {
  const department = await createDepartment({ code: 'STAFF', name: 'Staff test department' });
  const admin = await createUser({ email: 'admin@campus.test', name: 'Admin', role: 'ADMIN' });
  const technician = await createUser({
    email: 'tech@campus.test',
    name: 'Tech',
    role: 'TECHNICIAN',
    departmentId: department.id,
  });
  return {
    department,
    admin,
    technician,
    adminCookie: cookieFor(admin),
    technicianCookie: cookieFor(technician),
  };
}
