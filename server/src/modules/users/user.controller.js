import { parseId } from '../../lib/validation.js';
import {
  createUser,
  listUsers,
  resetPassword,
  updateUser,
} from './user.service.js';

export async function listUsersController(req, res) {
  const result = await listUsers(req.query);
  res.json(result);
}

export async function createUserController(req, res) {
  const result = await createUser(req.body);
  res.status(201).json(result);
}

export async function updateUserController(req, res) {
  const userId = parseId(req.params.id);
  const result = await updateUser({ actorId: req.user.id, userId, body: req.body });
  res.json(result);
}

export async function resetPasswordController(req, res) {
  const userId = parseId(req.params.id);
  await resetPassword({ userId, body: req.body });
  res.status(204).end();
}
