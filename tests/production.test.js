import express from 'express';
import supertest from 'supertest';
import { expect } from 'chai';
import { validateEnv } from '../src/config/env.config.js';
import { createInternalOnly } from '../src/middlewares/internal-only.middleware.js';
import { errorHandler } from '../src/middlewares/error.middleware.js';
import { expectError } from './helpers.js';

const VALID_ENV = {
  PORT: '8080',
  MONGODB_URI: 'mongodb://localhost:27017/shipnow',
  NODE_ENV: 'production',
};

describe('Preparación para producción', () => {
  describe('Validación de variables de entorno', () => {
    it('no informa errores con una configuración válida', () => {
      expect(validateEnv(VALID_ENV)).to.deep.equal([]);
      expect(validateEnv({ ...VALID_ENV, LOG_LEVEL: 'warning', API_URL: 'https://api.shipnow.com' })).to.deep.equal(
        [],
      );
    });

    it('informa las variables obligatorias que faltan', () => {
      const errors = validateEnv({ PORT: '8080' });

      expect(errors).to.deep.equal(['Falta la variable MONGODB_URI', 'Falta la variable NODE_ENV']);
    });

    it('informa valores inválidos', () => {
      const errors = validateEnv({
        PORT: 'ocho mil',
        MONGODB_URI: 'localhost/shipnow',
        NODE_ENV: 'staging',
        LOG_LEVEL: 'verbose',
        API_URL: 'no-es-url',
      });

      expect(errors).to.have.lengthOf(5);
      expect(errors.join(' ')).to.include.all.string('PORT', 'MONGODB_URI', 'NODE_ENV', 'LOG_LEVEL', 'API_URL');
    });
  });

  describe('Endpoints internos', () => {
    const buildApp = (isProduction) => {
      const app = express();
      app.get('/api/mocks/users', createInternalOnly(isProduction), (req, res) => res.json({ ok: true }));
      app.use(errorHandler);
      return supertest(app);
    };

    it('en producción responden 403 INTERNAL_ENDPOINT_DISABLED', async () => {
      const res = await buildApp(true).get('/api/mocks/users');

      expectError(res, 403, 'INTERNAL_ENDPOINT_DISABLED');
      expect(res.body.details).to.deep.equal({ path: '/api/mocks/users' });
    });

    it('fuera de producción funcionan normalmente', async () => {
      const res = await buildApp(false).get('/api/mocks/users');

      expect(res.status).to.equal(200);
      expect(res.body).to.deep.equal({ ok: true });
    });
  });
});
