import express from 'express';
import { createAuthRouter } from './auth.ts';
import type { AuthStore } from './auth-store.ts';
import type { PatientStore } from './patient-store.ts';
import { createPatientsRouter } from './patients.ts';

export function createApp(
  checkDatabase: () => Promise<void>,
  auth?: { store: AuthStore; origin: string },
  patients?: PatientStore,
) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/health', (_request, response) => {
    response.set('Cache-Control', 'no-store').json({ status: 'ok' });
  });

  app.get('/ready', async (_request, response) => {
    response.set('Cache-Control', 'no-store');

    try {
      await checkDatabase();
      response.json({ status: 'ready' });
    } catch {
      response.status(503).json({ status: 'unavailable' });
    }
  });

  if (auth) {
    app.use('/auth', createAuthRouter(auth.store, auth.origin));
    if (patients) app.use('/patients', createPatientsRouter(patients, auth.store, auth.origin));
  }

  return app;
}
