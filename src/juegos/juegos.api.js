import { Router } from 'express';
import { requireAdmin } from '../auth/auth.middleware.js';
import { HttpError } from '../errors.js';
import { parseId } from '../validation.js';
import * as service from './juegos.service.js';
import { borrarPortada, uploadPortada } from './juegos.upload.js';
import { parseFiltros, validateJuego } from './juegos.validation.js';

const router = Router();

// GET /api/juegos?q=mario&genero=2&plataforma=5
router.get('/', async (req, res) => {
  res.json(await service.findAll(parseFiltros(req.query)));
});

// Incluye estadísticas y reseñas
router.get('/:id', async (req, res) => {
  res.json(await service.detalle(parseId(req.params.id)));
});

router.post('/', requireAdmin, async (req, res) => {
  res.status(201).json(await service.create(validateJuego(req.body)));
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  res.json(await service.update(id, validateJuego(req.body, { partial: true })));
});

router.delete('/:id', requireAdmin, async (req, res) => {
  await service.remove(parseId(req.params.id));
  res.status(204).end();
});

// Subida de portada: multipart/form-data con un campo "portada"
//   curl -b cookies.txt -F portada=@zelda.jpg http://localhost:3000/api/juegos/3/portada
router.post('/:id/portada', requireAdmin, uploadPortada, async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Falta el fichero "portada"');
  try {
    res.json(await service.setPortada(parseId(req.params.id), req.file.filename));
  } catch (err) {
    await borrarPortada(req.file.filename); // si el juego no existe, no dejamos basura en disco
    throw err;
  }
});

export default router;
