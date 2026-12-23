import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import { verifyAuthToken } from '../lib/token.js';

export const AUTH_COOKIE = 'sifakti_token';

export async function authenticate(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu'));
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Sesi tidak valid atau telah berakhir'));
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        tokenVersion: true,
      },
    });
    if (!user || !user.isActive || user.tokenVersion !== payload.ver) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Sesi tidak valid atau telah berakhir'));
    }
    const { tokenVersion, ...safeUser } = user;
    req.user = safeUser;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses untuk aksi ini'));
    }
    return next();
  };
}
