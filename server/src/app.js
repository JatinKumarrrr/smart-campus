import express from 'express';
import { env } from './config/env.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRouter from './routes/index.js';

const app = express();

app.use(express.json());
app.use('/api', apiRouter);
app.use(notFoundHandler);
app.use(createErrorHandler({ exposeStack: env.NODE_ENV !== 'production' }));

export default app;
