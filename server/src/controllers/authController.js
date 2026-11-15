import { clearAuthCookie, setAuthCookie } from '../lib/authCookie.js';
import { signToken } from '../lib/tokens.js';
import * as authService from '../services/authService.js';

export async function login(req, res) {
  const { email, password } = req.validated;
  const user = await authService.login(email, password);
  setAuthCookie(
    res,
    signToken({ id: user.id, role: user.role, departmentId: user.department?.id ?? null }),
  );
  res.json({ data: user });
}

export async function logout(req, res) {
  clearAuthCookie(res);
  res.json({ data: { loggedOut: true } });
}

export async function me(req, res) {
  const user = await authService.getCurrentUser(req.user.id);
  res.json({ data: user });
}
