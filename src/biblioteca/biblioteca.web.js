import { Router } from 'express';
import { ESTADOS } from '../entities/Entrada.js';
import { HttpError } from '../errors.js';
import { parseId } from '../validation.js';
import * as service from './biblioteca.service.js';
import { validateEntrada } from './biblioteca.validation.js';

const router = Router();

const MESSAGES = { updated: 'Entrada actualizada.', deleted: 'Juego quitado de tu biblioteca.' };

const fromBody = (body) => ({ estado: body.estado, nota: body.nota, horas: body.horas, resena: body.resena });

router.get('/', async (req, res) => {
  const estado = ESTADOS.includes(req.query.estado) ? req.query.estado : undefined;
  res.render('biblioteca/index', {
    title: 'Mi biblioteca',
    entradas: await service.findAll(req.user.id, { estado }),
    resumen: await service.resumen(req.user.id),
    estados: ESTADOS,
    estado,
    message: MESSAGES[req.query.msg],
  });
});

// Se llama desde la ficha del juego (botón "Añadir a mi biblioteca")
router.post('/', async (req, res) => {
  const data = validateEntrada({ juegoId: req.body.juegoId, estado: req.body.estado }, { create: true });
  try {
    await service.add(req.user.id, data);
    res.redirect(`/juegos/${data.juegoId}?msg=added`);
  } catch (err) {
    // Si ya lo tenía (doble clic, otra pestaña...), simplemente volvemos a la ficha
    if (err instanceof HttpError && err.status === 409) return res.redirect(`/juegos/${data.juegoId}`);
    throw err;
  }
});

router.get('/:id/edit', async (req, res) => {
  const entrada = await service.findOne(req.user.id, parseId(req.params.id));
  res.render('biblioteca/form', { title: 'Editar entrada', entrada, estados: ESTADOS, errors: [] });
});

router.post('/:id/edit', async (req, res) => {
  const id = parseId(req.params.id);
  try {
    await service.update(req.user.id, id, validateEntrada(fromBody(req.body)));
    res.redirect('/biblioteca?msg=updated');
  } catch (err) {
    if (!(err instanceof HttpError && err.status === 400)) throw err;
    const entrada = await service.findOne(req.user.id, id); // para mostrar el título del juego
    res.status(400).render('biblioteca/form', {
      title: 'Editar entrada', entrada: { ...entrada, ...fromBody(req.body) }, estados: ESTADOS, errors: err.details ?? [err.message],
    });
  }
});

router.post('/:id/delete', async (req, res) => {
  await service.remove(req.user.id, parseId(req.params.id));
  res.redirect('/biblioteca?msg=deleted');
});

export default router;
