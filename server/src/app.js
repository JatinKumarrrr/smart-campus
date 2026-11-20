import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRouter from './routes/index.js';

const app = express();

// SDLC §16 "Information leakage": helmet's default headers (and no X-Powered-By), first so
// every response gets them, errors included. upgrade-insecure-requests is off because the
// local demo fallback is served over plain http on the laptop's LAN IP, where it would make
// the browser ask for https and break the page (decision 0024).
app.use(
  helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }),
);
app.use(express.json());
app.use(cookieParser());
app.use('/api', apiRouter);
app.use(notFoundHandler);
app.use(createErrorHandler({ exposeStack: env.NODE_ENV !== 'production' }));

export default app;
