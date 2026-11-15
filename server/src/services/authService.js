import { AppError } from '../lib/errors.js';
import { passwords } from '../lib/passwords.js';
import { prisma } from '../lib/prisma.js';

// The only user fields that ever leave the server. passwordHash is never selected.
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: { select: { id: true, code: true, name: true } },
};

// Compared against when the email is unknown, so every failed login does one bcrypt check
// and takes about the same time.
const DUMMY_HASH = await passwords.hash('dummy-password-for-timing-only');

const invalidLogin = () => new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password.');

export async function login(email, password) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, isActive: true },
  });

  const matches = await passwords.verify(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !matches || !user.isActive) {
    throw invalidLogin();
  }

  return getCurrentUser(user.id);
}

export async function getCurrentUser(id) {
  const user = await prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Please log in.');
  }
  return user;
}
