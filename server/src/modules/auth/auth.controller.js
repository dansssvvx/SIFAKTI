import { env } from '../../config/env.js';
import { AUTH_COOKIE } from '../../middlewares/auth.js';
import { login, logout, register } from './auth.service.js';

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.cookieSecure,
  path: '/',
};

export async function registerController(req, res) {
  const result = await register(req.body);
  res.status(201).json(result);
}

export async function loginController(req, res) {
  const { token, user } = await login(req.body);
  res.cookie(AUTH_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: 8 * 60 * 60 * 1000 });
  res.json({ user });
}

export async function logoutController(req, res) {
  await logout(req.user.id);
  res.clearCookie(AUTH_COOKIE, COOKIE_OPTIONS);
  res.status(204).end();
}

export function meController(req, res) {
  res.json({ user: req.user });
}
