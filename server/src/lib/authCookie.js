import { env } from '../config/env.js';
import { TOKEN_TTL_SECONDS } from './tokens.js';

export const AUTH_COOKIE = 'sc_token';

// SDLC §16: httpOnly, SameSite=Lax, Secure in production. Read per call so tests can switch NODE_ENV.
function baseOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, { ...baseOptions(), maxAge: TOKEN_TTL_SECONDS * 1000 });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, baseOptions());
}
