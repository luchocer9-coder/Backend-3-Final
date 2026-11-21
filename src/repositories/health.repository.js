import mongoose from 'mongoose';

const CONNECTION_STATES = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

class HealthRepository {
  getDatabaseStatus() {
    return CONNECTION_STATES[mongoose.connection.readyState] ?? 'unknown';
  }
}

export const healthRepository = new HealthRepository();
