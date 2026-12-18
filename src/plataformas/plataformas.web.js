import { Router } from 'express';
import { HttpError } from '../errors.js';
import { parseId } from '../validation.js';
import * as service from './plataformas.service.js';
import { validatePlataforma } from './plataformas.validation.js';

// Todo este router es solo para administradores (se protege en app.js)
const router = Router();

const MESSAGES = { created: 'Plataforma creada.', updated: 'Plataforma actualizada.', deleted: 'Plataforma eliminada.' };

function renderFormOnError(res, err, view) {
  if (err instanceof HttpError && (err.status === 400 || err.status === 409)) {
    return res.status(err.status).render('plataformas/form', { ...view, errors: err.details ?? [err.message] });
  }
  throw err;
}

router.get('/', async (req, res) => {
  res.render('plataformas/index', {
    title: 'Plataformas',
    plataformas: await service.findAll(),
    message: MESSAGES[req.query.msg],
  });
});

router.get('/new', (req, res) => {
  res.render('plataformas/form', { title: 'Nueva plataforma', plataforma: {}, action: '/plataformas', errors: [] });
});

router.post('/', async (req, res) => {
  try {
    await service.create(validatePlataforma(req.body));
    res.redirect('/plataformas?msg=created');
  } catch (err) {
    renderFormOnError(res, err, { title: 'Nueva plataforma', plataforma: req.body, action: '/plataformas' });
  }
});

router.get('/:id/edit', async (req, res) => {
  const plataforma = await service.findOne(parseId(req.params.id));
  res.render('plataformas/form', {
    title: 'Editar plataforma', plataforma, action: `/plataformas/${plataforma.id}/edit`, errors: [],
  });
});

router.post('/:id/edit', async (req, res) => {
  const id = parseId(req.params.id);
  try {
    await service.update(id, validatePlataforma(req.body));
    res.redirect('/plataformas?msg=updated');
  } catch (err) {
    renderFormOnError(res, err, {
      title: 'Editar plataforma', plataforma: { id, ...req.body }, action: `/plataformas/${id}/edit`,
    });
  }
});

router.post('/:id/delete', async (req, res) => {
  await service.remove(parseId(req.params.id));
  res.redirect('/plataformas?msg=deleted');
});

export default router;
