import { parseId } from '../../lib/validation.js';
import {
  createLocation,
  deactivateLocation,
  listLocations,
  updateLocation,
} from './location.service.js';

export async function listLocationsController(req, res) {
  res.json(await listLocations());
}

export async function createLocationController(req, res) {
  const result = await createLocation(req.body);
  res.status(201).json(result);
}

export async function updateLocationController(req, res) {
  const id = parseId(req.params.id);
  const result = await updateLocation({ id, body: req.body });
  res.json(result);
}

export async function deleteLocationController(req, res) {
  const id = parseId(req.params.id);
  await deactivateLocation(id);
  res.status(204).end();
}
