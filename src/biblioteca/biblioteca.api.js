import { Router } from 'express';
import { ESTADOS } from '../entities/Entrada.js';
import { parseId } from '../validation.js';
import * as service from './biblioteca.service.js';
import { validateEntrada } from './biblioteca.validation.js';

// Siempre trabaja con la biblioteca del usuario de la sesión (req.user.id)
const router = Router();

// GET /api/biblioteca?estado=jugando
router.get('/', async (req, res) => {
  const estado = ESTADOS.includes(req.query.estado) ? req.query.estado : undefined;
  res.json(await service.findAll(req.user.id, { estado }));
});

// /resumen antes que /:id
router.get('/resumen', async (req, res) => {
  res.json(await service.resumen(req.user.id));
});

router.get('/:id', async (req, res) => {
  res.json(await service.findOne(req.user.id, parseId(req.params.id)));
});

// { "juegoId": 3, "estado": "jugando", "horas": 12 }
router.post('/', async (req, res) => {
  const data = validateEntrada(req.body, { create: true });
  res.status(201).json(await service.add(req.user.id, data));
});

router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  res.json(await service.update(req.user.id, id, validateEntrada(req.body, { partial: true })));
});

router.delete('/:id', async (req, res) => {
  await service.remove(req.user.id, parseId(req.params.id));
  res.status(204).end();
});

export default router;
