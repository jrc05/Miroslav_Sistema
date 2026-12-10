import { createHash, randomBytes } from 'node:crypto';
import { parseCookie } from 'cookie';
import express, { Router, type CookieOptions, type ErrorRequestHandler, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { AuthStore, Role, User } from './auth-store.ts';
import { verifyPassword } from './password.ts';

const cookieName = 'miroslav_session';
const cookieOptions: CookieOptions = { httpOnly: true, sameSite: 'strict', path: '/' };
const sessionDuration = 8 * 60 * 60 * 1000;

function sessionHash(cookieHeader?: string) {
  const token = parseCookie(cookieHeader ?? '')[cookieName];
  return token && /^[a-f0-9]{64}$/.test(token) ? hashToken(token) : undefined;
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function requireSession(store: AuthStore): RequestHandler {
  return async (request, response, next) => {
    const hash = sessionHash(request.headers.cookie);
    const user = hash ? await store.useSession(hash) : undefined;
    if (!user) {
      response.status(401).json({ error: 'Sesión requerida.' });
      return;
    }
    response.locals.user = user;
    next();
  };
}

export function requireRole(...roles: Role[]): RequestHandler {
  return (_request, response, next) => {
    const user = response.locals.user as User | undefined;
    if (!user) {
      response.status(401).json({ error: 'Sesión requerida.' });
      return;
    }
    if (!roles.includes(user.role)) {
      response.status(403).json({ error: 'Acceso denegado.' });
      return;
    }
    next();
  };
}

export function requireLocalRequest(origin: string): RequestHandler {
  const host = new URL(origin).host;
  return (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    const readOnly = request.method === 'GET' || request.method === 'HEAD';
    if (request.get('Host') !== host || (!readOnly && request.get('Origin') !== origin)) {
      response.status(403).json({ error: 'Origen no autorizado.' });
      return;
    }
    next();
  };
}

export function createAuthRouter(store: AuthStore, origin: string) {
  const router = Router();
  const throttle = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { error: 'Demasiados intentos. Intenta más tarde.' },
  });

  router.use(requireLocalRequest(origin));

  router.post('/login', throttle, express.json({ limit: '4kb' }), async (request, response) => {
    const { username, password } = request.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || password.length > 128
        || !/^[a-z0-9._-]{3,40}$/.test(username.trim().toLowerCase())) {
      response.status(400).json({ error: 'Usuario o contraseña con formato inválido.' });
      return;
    }
    const user = await store.findCredentials(username.trim().toLowerCase());
    if (!(await verifyPassword(password, user?.passwordHash)) || !user?.active) {
      response.status(401).json({ error: 'Credenciales inválidas.' });
      return;
    }

    const token = randomBytes(32).toString('hex');
    const sessionUser = await store.createSession(hashToken(token), user, sessionHash(request.headers.cookie));
    if (!sessionUser) {
      response.status(401).json({ error: 'Credenciales inválidas.' });
      return;
    }
    response.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionDuration });
    response.json(sessionUser);
  });

  router.get('/me', requireSession(store), (_request, response) => {
    response.json(response.locals.user);
  });

  router.post('/logout', async (request, response) => {
    const hash = sessionHash(request.headers.cookie);
    if (hash) await store.deleteSession(hash);
    response.clearCookie(cookieName, cookieOptions).status(204).end();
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
    response.status(503).json({ error: 'Servicio de acceso no disponible.' });
  };
  router.use(handleError);
  return router;
}
