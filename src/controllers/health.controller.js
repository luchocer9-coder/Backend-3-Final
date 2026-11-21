import { healthService } from '../services/health.service.js';

class HealthController {
  check(req, res) {
    const health = healthService.check();
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  }
}

export const healthController = new HealthController();
