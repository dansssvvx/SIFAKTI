import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signAuthToken({ id, role, tokenVersion }) {
  return jwt.sign({ sub: id, role, ver: tokenVersion }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function verifyAuthToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  return {
    sub: Number(payload.sub),
    role: payload.role,
    ver: payload.ver,
  };
}
