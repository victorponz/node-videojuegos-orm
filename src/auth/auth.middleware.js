import { HttpError } from '../errors.js';
import { findById } from './auth.service.js';

const isApi = (req) => req.originalUrl.startsWith('/api/');

// Carga el usuario de la sesión en req.user y en res.locals.user (accesible desde las vistas)
export async function loadUser(req, res, next) {
  const user = req.session.userId ? await findById(req.session.userId) : undefined;
  if (req.session.userId && !user) delete req.session.userId; // el usuario ya no existe
  req.user = user;
  res.locals.user = user;
  res.locals.isAdmin = user?.role === 'admin';
  next();
}

// Protege rutas: la web redirige al login, la API responde 401
export function requireAuth(req, res, next) {
  if (req.user) return next();
  if (isApi(req)) return next(new HttpError(401, 'No has iniciado sesión'));
  res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
}

// Autorización: además de estar identificado, hay que ser administrador.
// 401 = no sé quién eres; 403 = sé quién eres, pero no puedes hacerlo.
export function requireAdmin(req, res, next) {
  if (req.user?.role === 'admin') return next();
  next(new HttpError(403, 'Solo un administrador puede hacer esto'));
}

// Para /login y /register: si ya hay sesión, no tiene sentido mostrarlos
export function redirectIfAuthenticated(req, res, next) {
  if (req.user) return res.redirect('/juegos');
  next();
}
