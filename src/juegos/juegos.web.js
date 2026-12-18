import { Router } from 'express';
import { requireAdmin } from '../auth/auth.middleware.js';
import * as biblioteca from '../biblioteca/biblioteca.service.js';
import { ESTADOS } from '../entities/Entrada.js';
import { HttpError } from '../errors.js';
import * as generos from '../generos/generos.service.js';
import * as plataformas from '../plataformas/plataformas.service.js';
import { parseId } from '../validation.js';
import * as service from './juegos.service.js';
import { borrarPortada, uploadPortada } from './juegos.upload.js';
import { parseFiltros, validateJuego } from './juegos.validation.js';

const router = Router();

const MESSAGES = {
  created: 'Juego creado.',
  updated: 'Juego actualizado.',
  deleted: 'Juego eliminado.',
  portada: 'Portada actualizada.',
  added: 'Juego añadido a tu biblioteca.',
  welcome: 'Cuenta creada. ¡Bienvenido/a!',
};

// El formulario necesita los géneros (<select>) y las plataformas (checkboxes)
async function renderForm(res, view, status = 200) {
  res.status(status).render('juegos/form', {
    errors: [], ...view, generos: await generos.findAll(), plataformas: await plataformas.findAll(),
  });
}

async function renderFormOnError(res, err, view) {
  if (err instanceof HttpError && (err.status === 400 || err.status === 409)) {
    return renderForm(res, { ...view, errors: err.details ?? [err.message] }, err.status);
  }
  throw err;
}

// Valores del formulario a partir del body recibido.
// Si no se marca ninguna plataforma, el navegador no envía el campo: lo tratamos
// como lista vacía para que al editar se puedan quitar todas.
const fromBody = (body) => ({
  titulo: body.titulo,
  anio: body.anio,
  descripcion: body.descripcion,
  generoId: body.generoId,
  plataformaIds: body.plataformaIds ?? [],
});

// ---------- Catálogo (cualquier usuario identificado) ----------

router.get('/', async (req, res) => {
  const filtros = parseFiltros(req.query);
  res.render('juegos/index', {
    title: 'Catálogo',
    juegos: await service.findAll(filtros),
    filtros,
    generos: await generos.findAll(),
    plataformas: await plataformas.findAll(),
    message: MESSAGES[req.query.msg],
  });
});

// /new tiene que ir ANTES que /:id; si no, Express entendería que "new" es un id
router.get('/new', requireAdmin, async (req, res) => {
  await renderForm(res, { title: 'Nuevo juego', juego: { plataformaIds: [] }, action: '/juegos' });
});

async function renderDetalle(req, res, id, { status = 200, error } = {}) {
  res.status(status).render('juegos/show', {
    title: 'Juego',
    juego: await service.detalle(id),
    miEntrada: await biblioteca.findByJuego(req.user.id, id), // null si no lo tengo
    estados: ESTADOS,
    message: MESSAGES[req.query.msg],
    error,
  });
}

router.get('/:id', async (req, res) => {
  await renderDetalle(req, res, parseId(req.params.id));
});

// ---------- Gestión del catálogo (solo administradores) ----------

router.post('/', requireAdmin, async (req, res) => {
  try {
    const juego = await service.create(validateJuego(fromBody(req.body)));
    res.redirect(`/juegos/${juego.id}?msg=created`);
  } catch (err) {
    await renderFormOnError(res, err, { title: 'Nuevo juego', juego: fromBody(req.body), action: '/juegos' });
  }
});

router.get('/:id/edit', requireAdmin, async (req, res) => {
  const juego = await service.findOne(parseId(req.params.id));
  await renderForm(res, {
    title: 'Editar juego',
    juego: { ...juego, generoId: juego.genero?.id, plataformaIds: (juego.plataformas ?? []).map((p) => p.id) },
    action: `/juegos/${juego.id}/edit`,
  });
});

router.post('/:id/edit', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  try {
    await service.update(id, validateJuego(fromBody(req.body)));
    res.redirect(`/juegos/${id}?msg=updated`);
  } catch (err) {
    await renderFormOnError(res, err, {
      title: 'Editar juego', juego: { id, ...fromBody(req.body) }, action: `/juegos/${id}/edit`,
    });
  }
});

router.post('/:id/delete', requireAdmin, async (req, res) => {
  await service.remove(parseId(req.params.id));
  res.redirect('/juegos?msg=deleted');
});

// El formulario de la portada usa enctype="multipart/form-data": express.urlencoded
// no sabe leerlo, por eso necesitamos el middleware de multer (uploadPortada).
router.post('/:id/portada', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  try {
    await new Promise((resolve, reject) => uploadPortada(req, res, (err) => (err ? reject(err) : resolve())));
    if (!req.file) throw new HttpError(400, 'Selecciona una imagen');
    await service.setPortada(id, req.file.filename);
    res.redirect(`/juegos/${id}?msg=portada`);
  } catch (err) {
    if (req.file) await borrarPortada(req.file.filename);
    if (err instanceof HttpError && err.status === 400) return renderDetalle(req, res, id, { status: 400, error: err.message });
    throw err;
  }
});

export default router;
