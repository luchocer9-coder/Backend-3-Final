import { expect } from 'chai';
import { request, expectError } from './helpers.js';

describe('General', () => {
  describe('GET /api/health', () => {
    it('responde el estado de la API sin información sensible', async () => {
      const res = await request.get('/api/health');

      expect(res.status).to.equal(200);
      expect(res.body).to.have.all.keys('status', 'environment', 'uptime', 'timestamp', 'database');
      expect(res.body).to.include({ status: 'ok', environment: 'test', database: 'connected' });
      expect(res.body.uptime).to.be.a('number').that.is.at.least(0);
      expect(new Date(res.body.timestamp).toISOString()).to.equal(res.body.timestamp);
      expect(JSON.stringify(res.body)).to.not.match(/mongodb|password|secret/i);
    });
  });

  it('una ruta inexistente responde 404 ROUTE_NOT_FOUND', async () => {
    const res = await request.get('/api/no-existe');

    expectError(res, 404, 'ROUTE_NOT_FOUND');
    expect(res.body.details).to.deep.equal({ method: 'GET', path: '/api/no-existe' });
    expect(res.body.path).to.equal('/api/no-existe');
  });

  it('un body JSON demasiado grande responde 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request
      .post('/api/users')
      .send({ name: 'x'.repeat(200 * 1024), email: 'grande@test.com', password: '12345678' });

    expectError(res, 413, 'PAYLOAD_TOO_LARGE');
  });

  it('no informa que la API usa Express', async () => {
    const res = await request.get('/api/health');

    expect(res.headers).to.not.have.property('x-powered-by');
  });
});
