import { prisma } from '../../lib/prisma.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { AppError } from '../../lib/errors.js';
import { signAuthToken } from '../../lib/token.js';
import { normalizeEmail, validateName, validatePassword, validateLoginBody } from './auth.validation.js';

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
};

export async function register(body = {}) {
  const name = validateName(body.name);
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  const passwordHash = await hashPassword(password);

  try {
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: 'STUDENT', isActive: true },
      select: PUBLIC_USER_SELECT,
    });
    return { user };
  } catch (error) {
    if (error?.code === 'P2002') {
      throw new AppError(409, 'EMAIL_TAKEN', 'Email sudah terdaftar', { field: 'email' });
    }
    throw error;
  }
}

export async function login(body = {}) {
  const { email, password } = validateLoginBody(body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
  }
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
  }
  const token = signAuthToken({ id: user.id, role: user.role, tokenVersion: user.tokenVersion });
  return { token, user: toPublicUser(user) };
}

export async function logout(userId) {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
}

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}
