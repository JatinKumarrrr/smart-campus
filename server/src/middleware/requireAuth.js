import { AUTH_COOKIE } from '../lib/authCookie.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { verifyToken } from '../lib/tokens.js';

const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'Please log in.');

// Checks the cookie's JWT, then reloads the user so a deactivated account loses access at once.
// Sets req.user to the actor: { id, role, departmentId }.
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) {
    return next(unauthenticated());
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(unauthenticated());
  }

  const id = Number(payload.sub);
  if (!Number.isInteger(id)) {
    return next(unauthenticated());
  }

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, departmentId: true, isActive: true },
  });
  if (!user || !user.isActive) {
    return next(unauthenticated());
  }

  req.user = { id: user.id, role: user.role, departmentId: user.departmentId };
  return next();
}
