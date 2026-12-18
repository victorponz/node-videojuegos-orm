import { Router } from 'express';
import * as service from './ranking.service.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json({
    mejorValorados: await service.mejorValorados(),
    masJugados: await service.masJugados(),
    masPopulares: await service.masPopulares(),
  });
});

export default router;
