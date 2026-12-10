import express, { Router, type ErrorRequestHandler } from 'express';
import { requireLocalRequest, requireRole, requireSession } from './auth.ts';
import type { AuthStore, User } from './auth-store.ts';
import type { PatientStore } from './patient-store.ts';

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function createPatientsRouter(store: PatientStore, authStore: AuthStore, origin: string) {
  const router = Router();
  router.use(requireLocalRequest(origin), requireSession(authStore), requireRole('admin', 'usuario'));

  router.post('/', express.json({ limit: '4kb' }), async (request, response) => {
    const { nombreCompleto, cui, telefonoPrincipal } = request.body ?? {};
    const name = typeof nombreCompleto === 'string' ? nombreCompleto.trim() : '';
    const document = typeof cui === 'string' ? cui.trim() : '';
    const phone = typeof telefonoPrincipal === 'string' ? telefonoPrincipal.replace(/[().\s-]/g, '') : '';

    if (!name || [...name].length > 150 || /[\x00-\x1f\x7f]/.test(name)) {
      response.status(400).json({ error: 'Ingresa un nombre completo de hasta 150 caracteres.', campo: 'nombreCompleto' });
      return;
    }
    if (!/^[0-9]{13}$/.test(document)) {
      response.status(400).json({ error: 'Ingresa el CUI como texto de 13 dígitos.', campo: 'cui' });
      return;
    }
    if (!/^\+?[0-9]{8,15}$/.test(phone)) {
      response.status(400).json({ error: 'Ingresa un teléfono principal de 8 a 15 dígitos.', campo: 'telefonoPrincipal' });
      return;
    }

    const user = response.locals.user as User;
    const patient = await store.create({ nombreCompleto: name, cui: document, telefonoPrincipal: phone }, user.id);
    if (!patient) {
      response.status(409).json({ error: 'Ese CUI ya está registrado.', campo: 'cui' });
      return;
    }
    response.status(201).location('/patients/' + patient.id).json(patient);
  });

  router.get('/:id', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'Identificador de paciente inválido.' });
      return;
    }
    const patient = await store.findById(request.params.id);
    if (!patient) {
      response.status(404).json({ error: 'Paciente no encontrado.' });
      return;
    }
    response.json(patient);
  });

  const handleError: ErrorRequestHandler = (error, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    if (error?.status === 400 || error?.status === 413 || error?.status === 415) {
      response.status(error.status).json({ error: 'Solicitud inválida.' });
      return;
    }
    response.status(503).json({ error: 'Servicio de pacientes no disponible.' });
  };
  router.use(handleError);
  return router;
}
