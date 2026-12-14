import winston from 'winston';
import { config } from './env.config.js';
import { LOG_LEVELS } from '../constants/index.js';

export { LOG_LEVELS };

const LEVEL_COLORS = {
  fatal: 'magenta',
  error: 'red',
  warning: 'yellow',
  info: 'green',
  http: 'cyan',
  debug: 'gray',
};

const LOGS_DIR = 'logs';
const LONGEST_LEVEL = 'warning'.length;

// Nivel mínimo: LOG_LEVEL, o por defecto info en producción y debug en el resto
export const MIN_LEVEL = config.logLevel;

winston.addColors(LEVEL_COLORS);

const { combine, timestamp, errors, printf, colorize } = winston.format;

// Formato: 2026-11-12 10:12:03 [info]    Mensaje
const line = printf((info) => {
  const rawLevel = info[Symbol.for('level')];
  const padding = ' '.repeat(LONGEST_LEVEL - rawLevel.length);
  const stack = info.stack ? `\n${info.stack}` : '';
  return `${info.timestamp} [${info.level}]${padding} ${info.message}${stack}`;
});

const baseFormat = combine(errors({ stack: true }), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }));

// Rotación por tamaño: cuando el archivo llega a 10 MB se guarda como error1.log, error2.log...
// y se conservan los últimos 5. El archivo actual siempre es error.log o combined.log
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 5;

const logFile = (name, level, extra = {}) =>
  new winston.transports.File({
    filename: `${LOGS_DIR}/${name}.log`,
    level,
    maxsize: MAX_FILE_SIZE,
    maxFiles: MAX_FILES,
    tailable: true,
    format: combine(baseFormat, line),
    ...extra,
  });

// Archivos: siempre, en todos los entornos
const transports = [
  // Solo error y fatal, y los errores que nadie atrapó
  logFile('error', 'error', { handleExceptions: true, handleRejections: true }),
  // Toda la actividad desde el nivel mínimo
  logFile('combined', MIN_LEVEL),
];

// Consola: solo en desarrollo
if (config.isDevelopment) {
  transports.push(
    new winston.transports.Console({
      level: MIN_LEVEL,
      format: combine(baseFormat, colorize(), line),
    }),
  );
}

export const logger = winston.createLogger({
  levels: LOG_LEVELS,
  level: MIN_LEVEL,
  transports,
  exitOnError: false,
});
