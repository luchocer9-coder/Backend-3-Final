import { config } from '../config/env.config.js';
import { InternalEndpointDisabledError } from '../errors/custom-errors.js';

// Bloquea las herramientas internas (mocks y logger test) cuando la app corre en producción
export const createInternalOnly = (isProduction) => (req, res, next) => {
  if (isProduction) {
    next(new InternalEndpointDisabledError(req.originalUrl));
    return;
  }
  next();
};

export const internalOnly = createInternalOnly(config.isProduction);
