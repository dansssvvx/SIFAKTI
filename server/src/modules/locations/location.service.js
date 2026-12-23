import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { validateLocationCreate, validateLocationUpdate } from './location.validation.js';

export const LOCATION_SELECT = {
  id: true,
  name: true,
  building: true,
  floor: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

function mapLocationError(error) {
  if (error?.code === 'P2002') {
    return new AppError(409, 'LOCATION_EXISTS', 'Lokasi pada gedung tersebut sudah terdaftar', {
      field: 'name',
    });
  }
  if (error?.code === 'P2025') {
    return new AppError(404, 'NOT_FOUND', 'Lokasi tidak ditemukan');
  }
  return error;
}

export async function listLocations() {
  const data = await prisma.location.findMany({
    select: LOCATION_SELECT,
    orderBy: [{ building: 'asc' }, { name: 'asc' }],
  });
  return { data };
}

export async function createLocation(body) {
  const data = validateLocationCreate(body);
  try {
    const location = await prisma.location.create({
      data: { ...data, isActive: true },
      select: LOCATION_SELECT,
    });
    return { location };
  } catch (error) {
    throw mapLocationError(error);
  }
}

export async function updateLocation({ id, body }) {
  const data = validateLocationUpdate(body);
  try {
    const location = await prisma.location.update({
      where: { id },
      data,
      select: LOCATION_SELECT,
    });
    return { location };
  } catch (error) {
    throw mapLocationError(error);
  }
}

export async function deactivateLocation(id) {
  try {
    await prisma.location.update({
      where: { id },
      data: { isActive: false },
      select: { id: true },
    });
  } catch (error) {
    throw mapLocationError(error);
  }
}
