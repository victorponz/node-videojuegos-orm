import { Router } from 'express';
import { requireAdmin } from '../auth/auth.middleware.js';
import { parseId } from '../validation.js';
import * as service from './plataformas.service.js';
import { validatePlataforma } from './plataformas.validation.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json(await service.findAll());
});

router.get('/:id', async (req, res) => {
  res.json(await service.findOne(parseId(req.params.id), { withJuegos: true }));
});

// Escribir en el catálogo: solo administradores
router.post('/', requireAdmin, async (req, res) => {
  res.status(201).json(await service.create(validatePlataforma(req.body)));
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  res.json(await service.update(id, validatePlataforma(req.body, { partial: true })));
});

// Se puede borrar aunque tenga juegos: solo se pierden los enlaces juego-plataforma
router.delete('/:id', requireAdmin, async (req, res) => {
  await service.remove(parseId(req.params.id));
  res.status(204).end();
});

export default router;
