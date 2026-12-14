import dotenv from 'dotenv';
import { ENVIRONMENTS, LOG_LEVELS } from '../constants/index.js';

// Con NODE_ENV=test (npm test) se usan las variables de .env.test; si no, las de .env
const isTestRun = process.env.NODE_ENV === ENVIRONMENTS.TEST;

dotenv.config({ path: isTestRun ? '.env.test' : '.env', quiet: true });

const REQUIRED_VARS = ['PORT', 'MONGODB_URI', 'NODE_ENV'];

const isValidUrl = (value) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

// Devuelve la lista de problemas de configuración. Si está vacía, la app puede arrancar
export const validateEnv = (env) => {
  const errors = REQUIRED_VARS.filter((name) => !env[name]).map((name) => `Falta la variable ${name}`);
  const port = Number(env.PORT);

  if (env.PORT && !(Number.isInteger(port) && port > 0 && port < 65536)) {
    errors.push('PORT tiene que ser un número entre 1 y 65535');
  }

  if (env.MONGODB_URI && !/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) {
    errors.push('MONGODB_URI tiene que empezar con mongodb:// o mongodb+srv://');
  }

  if (env.NODE_ENV && !Object.values(ENVIRONMENTS).includes(env.NODE_ENV)) {
    errors.push(`NODE_ENV tiene que ser uno de: ${Object.values(ENVIRONMENTS).join(', ')}`);
  }

  if (env.LOG_LEVEL && !Object.keys(LOG_LEVELS).includes(env.LOG_LEVEL)) {
    errors.push(`LOG_LEVEL tiene que ser uno de: ${Object.keys(LOG_LEVELS).join(', ')}`);
  }

  if (env.API_URL && !isValidUrl(env.API_URL)) {
    errors.push('API_URL tiene que ser una URL que empiece con http:// o https://');
  }

  return errors;
};

// server.js revisa esta lista al arrancar y frena la app con un log fatal
export const envErrors = validateEnv(process.env);

const isProduction = process.env.NODE_ENV === ENVIRONMENTS.PRODUCTION;

export const config = Object.freeze({
  port: Number(process.env.PORT),
  mongoUri: process.env.MONGODB_URI,
  nodeEnv: process.env.NODE_ENV,
  isProduction,
  isTest: process.env.NODE_ENV === ENVIRONMENTS.TEST,
  isDevelopment: process.env.NODE_ENV === ENVIRONMENTS.DEVELOPMENT,
  // Opcional: si no se define, en producción se registra desde info y en el resto desde debug
  logLevel: process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),
  // Opcional: URL pública de la API, la que muestra Swagger
  apiUrl: process.env.API_URL || `http://localhost:${process.env.PORT}`,
});
