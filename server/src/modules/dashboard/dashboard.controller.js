import { getDashboard } from './dashboard.service.js';

export async function getDashboardController(req, res) {
  res.json(await getDashboard({ user: req.user }));
}
