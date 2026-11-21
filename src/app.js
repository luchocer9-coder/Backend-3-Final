import express from 'express';
import compression from 'compression';
import healthRouter from './routes/health.router.js';
import productsRouter from './routes/products.router.js';
import usersRouter from './routes/users.router.js';
import ordersRouter from './routes/orders.router.js';
import deliveriesRouter from './routes/deliveries.router.js';
import mocksRouter from './routes/mocks.router.js';
import loggerTestRouter from './routes/logger-test.router.js';
import { httpLogger } from './middlewares/http-logger.middleware.js';
import { internalOnly } from './middlewares/internal-only.middleware.js';
import { notFoundHandler } from './middlewares/not-found.middleware.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { setupSwagger } from './config/swagger.config.js';

// Tamaño máximo de un body JSON. Los archivos van por multipart y tienen su propio límite
const JSON_BODY_LIMIT = '100kb';

const app = express();

// No informar que la API usa Express
app.disable('x-powered-by');

app.use(httpLogger);
app.use(compression());
app.use(express.json({ limit: JSON_BODY_LIMIT }));

app.use('/api/health', healthRouter);
app.use('/api/products', productsRouter);
app.use('/api/users', usersRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/deliveries', deliveriesRouter);

// Herramientas internas: bloqueadas en producción
app.use('/api/mocks', internalOnly, mocksRouter);
app.use('/api/loggerTest', internalOnly, loggerTestRouter);

setupSwagger(app);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
