import express from 'express';
import session from 'express-session';
import path from 'node:path';
import { loadUser, requireAdmin, requireAuth } from './auth/auth.middleware.js';
import authWeb from './auth/auth.web.js';
import bibliotecaApi from './biblioteca/biblioteca.api.js';
import bibliotecaWeb from './biblioteca/biblioteca.web.js';
import { errorHandler, notFound } from './errors.js';
import generosApi from './generos/generos.api.js';
import generosWeb from './generos/generos.web.js';
import juegosApi from './juegos/juegos.api.js';
import juegosWeb from './juegos/juegos.web.js';
import plataformasApi from './plataformas/plataformas.api.js';
import plataformasWeb from './plataformas/plataformas.web.js';
import rankingApi from './ranking/ranking.api.js';
import rankingWeb from './ranking/ranking.web.js';

const app = express();
const dirname = import.meta.dirname;
const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET es obligatoria en producción');
}

app.set('view engine', 'ejs');
app.set('views', path.join(dirname, 'views'));

app.use(express.static(path.join(dirname, 'public'))); // también sirve /uploads (portadas)
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Sesiones: el navegador solo guarda una cookie con el ID; los datos quedan en el servidor
app.use(session({
  name: 'sid',
  secret: process.env.SESSION_SECRET ?? 'dev-secret-cambiar',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 1000 * 60 * 60 * 2, // 2 horas
  },
}));
app.use(loadUser);

app.get('/', (req, res) => res.redirect('/juegos'));
app.use('/', authWeb); // /register, /login, /logout

// Cualquier usuario identificado
app.use('/juegos', requireAuth, juegosWeb);               // leer: todos; escribir: requireAdmin dentro
app.use('/biblioteca', requireAuth, bibliotecaWeb);
app.use('/ranking', requireAuth, rankingWeb);
app.use('/api/juegos', requireAuth, juegosApi);
app.use('/api/biblioteca', requireAuth, bibliotecaApi);
app.use('/api/ranking', requireAuth, rankingApi);
app.use('/api/generos', requireAuth, generosApi);         // leer: todos; escribir: requireAdmin dentro
app.use('/api/plataformas', requireAuth, plataformasApi);

// Solo administradores: los middlewares se ejecutan en orden, primero
// requireAuth (¿quién eres?) y después requireAdmin (¿puedes hacerlo?)
app.use('/generos', requireAuth, requireAdmin, generosWeb);
app.use('/plataformas', requireAuth, requireAdmin, plataformasWeb);

app.use(notFound);
app.use(errorHandler);

export default app;
