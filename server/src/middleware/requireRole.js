import { AppError } from '../lib/errors.js';

// Use after requireAuth. Example: requireRole('ADMIN').
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Please log in.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.'));
    }
    return next();
  };
}
