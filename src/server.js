import app from './app.js';
import { config, envErrors } from './config/env.config.js';
import { connectDB, disconnectDB } from './config/database.config.js';
import { logger } from './config/logger.config.js';

// Registra la falla y deja que el proceso termine solo, así los logs llegan al archivo
const stopWithFatal = (message, error) => {
  logger.fatal(message, error ? { stack: error.stack } : {});
  process.exitCode = 1;
};

// Apagado ordenado: deja de aceptar peticiones, termina las que están en curso y cierra MongoDB.
// Docker manda SIGTERM al detener el contenedor; Ctrl + C manda SIGINT
const listenForShutdown = (server) => {
  const shutdown = (signal) => {
    logger.info(`Señal ${signal} recibida: cerrando el servidor`);
    server.close(async () => {
      await disconnectDB();
      logger.info('Servidor cerrado');
    });
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
};

const start = async () => {
  if (envErrors.length > 0) {
    stopWithFatal(`Configuración inválida: ${envErrors.join('. ')}. El servidor no se inicia`);
    return;
  }

  try {
    await connectDB();
  } catch (error) {
    stopWithFatal(`No se pudo conectar a MongoDB: ${error.message}`, error);
    return;
  }

  const server = app.listen(config.port, () => {
    logger.info(`Servidor ShipNow escuchando en el puerto ${config.port} (${config.nodeEnv})`);
  });

  listenForShutdown(server);
};

start();
