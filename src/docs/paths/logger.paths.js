import { ref, json, internalDisabled } from '../helpers.js';

export const loggerPaths = {
  '/api/loggerTest': {
    get: {
      tags: ['Logger'],
      summary: 'Probar todos los niveles del logger',
      description:
        'Herramienta interna de validación, no es una funcionalidad del negocio. Genera un log en cada nivel ' +
        '(debug, http, info, warning, error y fatal) para comprobar que aparecen en consola y en los archivos de logs/. ' +
        'Se ven los niveles desde LOG_LEVEL. No está disponible en producción: responde 403.',
      responses: {
        200: json('Logs generados y niveles visibles según el entorno', ref('LoggerTestResult')),
        403: internalDisabled,
      },
    },
  },
};
