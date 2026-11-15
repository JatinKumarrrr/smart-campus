import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const TOKEN_TTL_SECONDS = 8 * 60 * 60;
const ALGORITHM = 'HS256';

export function signToken(user) {
  return jwt.sign({ role: user.role, departmentId: user.departmentId }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: TOKEN_TTL_SECONDS,
    subject: String(user.id),
  });
}

// Throws if the token is missing, tampered, expired or signed with another algorithm.
export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
}
