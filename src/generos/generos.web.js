import { Router } from 'express';
import { HttpError } from '../errors.js';
import { parseId } from '../validation.js';
import * as service from './generos.service.js';
import { validateGenero } from './generos.validation.js';

// Todo este router es solo para administradores (se protege en app.js)
const router = Router();

const MESSAGES = { created: 'Género creado.', updated: 'Género actualizado.', deleted: 'Género eliminado.' };
const ERRORS = { 'in-use': 'No se puede eliminar un género que tiene juegos.' };

function renderFormOnError(res, err, view) {
  if (err instanceof HttpError && (err.status === 400 || err.status === 409)) {
    return res.status(err.status).render('generos/form', { ...view, errors: err.details ?? [err.message] });
  }
  throw err;
}

router.get('/', async (req, res) => {
  res.render('generos/index', {
    title: 'Géneros',
    generos: await service.findAll(),
    message: MESSAGES[req.query.msg],
    error: ERRORS[req.query.error],
  });
});

router.get('/new', (req, res) => {
  res.render('generos/form', { title: 'Nuevo género', genero: {}, action: '/generos', errors: [] });
});

router.post('/', async (req, res) => {
  try {
    await service.create(validateGenero(req.body));
    res.redirect('/generos?msg=created');
  } catch (err) {
    renderFormOnError(res, err, { title: 'Nuevo género', genero: req.body, action: '/generos' });
  }
});

router.get('/:id/edit', async (req, res) => {
  const genero = await service.findOne(parseId(req.params.id));
  res.render('generos/form', { title: 'Editar género', genero, action: `/generos/${genero.id}/edit`, errors: [] });
});

router.post('/:id/edit', async (req, res) => {
  const id = parseId(req.params.id);
  try {
    await service.update(id, validateGenero(req.body));
    res.redirect('/generos?msg=updated');
  } catch (err) {
    renderFormOnError(res, err, { title: 'Editar género', genero: { id, ...req.body }, action: `/generos/${id}/edit` });
  }
});

router.post('/:id/delete', async (req, res) => {
  try {
    await service.remove(parseId(req.params.id));
    res.redirect('/generos?msg=deleted');
  } catch (err) {
    if (err instanceof HttpError && err.status === 409) return res.redirect('/generos?error=in-use');
    throw err;
  }
});

export default router;
