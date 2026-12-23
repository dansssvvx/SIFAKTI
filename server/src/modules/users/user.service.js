import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';
import {
  validateCreateUser,
  validateResetPassword,
  validateUpdateUser,
  validateUserListQuery,
} from './user.validation.js';

export const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
};

export async function listUsers(query) {
  const { where, page, limit, skip, take } = validateUserListQuery(query);
  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: PUBLIC_USER_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
    prisma.user.count({ where }),
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function createUser(body) {
  const data = validateCreateUser(body);
  const passwordHash = await hashPassword(data.password);
  try {
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role,
        isActive: true,
      },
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

export async function updateUser({ actorId, userId, body }) {
  const data = validateUpdateUser(body);
  const user = await prisma.$transaction(async (tx) => {
    let activeAdmins = [];
    if (data.isActive === false) {
      activeAdmins = await tx.$queryRaw`
        SELECT id FROM \`User\` FORCE INDEX (PRIMARY)
        WHERE role = 'ADMIN' AND isActive = true
        ORDER BY id
        FOR UPDATE
      `;
    }

    const target = await tx.user.findUnique({ where: { id: userId } });
    if (!target) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan');
    }
    if (data.isActive === false && target.id === actorId) {
      throw new AppError(409, 'SELF_DEACTIVATION', 'Anda tidak dapat menonaktifkan akun sendiri');
    }
    if (data.isActive === false && target.role === 'ADMIN' && target.isActive) {
      const otherActiveAdmins = activeAdmins.filter((admin) => Number(admin.id) !== target.id);
      if (otherActiveAdmins.length === 0) {
        throw new AppError(409, 'LAST_ADMIN', 'Minimal harus ada satu admin aktif');
      }
    }

    const updateData = { ...data };
    if (target.isActive && data.isActive === false) {
      updateData.tokenVersion = { increment: 1 };
    }

    return tx.user.update({
      where: { id: target.id },
      data: updateData,
      select: PUBLIC_USER_SELECT,
    });
  });
  return { user };
}

export async function resetPassword({ userId, body }) {
  const { newPassword } = validateResetPassword(body);
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan');
  }
  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash, tokenVersion: { increment: 1 } },
  });
}
