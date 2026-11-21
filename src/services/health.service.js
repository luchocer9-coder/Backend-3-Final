import { healthRepository } from '../repositories/health.repository.js';
import { config } from '../config/env.config.js';

class HealthService {
  // Solo información pública: nada de URIs, credenciales ni versiones de dependencias
  check() {
    const database = healthRepository.getDatabaseStatus();

    return {
      status: database === 'connected' ? 'ok' : 'error',
      environment: config.nodeEnv,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database,
    };
  }
}

export const healthService = new HealthService();
