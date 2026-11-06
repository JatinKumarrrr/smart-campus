import * as healthService from '../services/healthService.js';

export async function check(req, res) {
  const data = await healthService.check();
  res.json({ data });
}
