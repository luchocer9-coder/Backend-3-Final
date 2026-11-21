import { ref, json } from '../helpers.js';

export const healthPaths = {
  '/api/health': {
    get: {
      tags: ['Health'],
      summary: 'Estado de la API',
      description:
        'Health check para monitoreo y para Docker. Informa el estado, el entorno, el tiempo encendido y la conexión ' +
        'con la base, sin exponer información sensible.',
      responses: {
        200: json('La API y la base funcionan', ref('Health')),
        503: json('La API responde pero no hay conexión con la base', ref('Health')),
      },
    },
  },
};
