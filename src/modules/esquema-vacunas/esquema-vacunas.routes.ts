import { Router } from 'express';

import {
  obtenerEsquemasVacunas,
  obtenerEsquemaVacunaPorId,
  agregarEsquemaVacuna,
  modificarEsquemaVacuna,
  eliminarEsquemaVacuna,
} from './esquema-vacunas.controller';

const router = Router();

router.get('/', obtenerEsquemasVacunas);
router.post('/', agregarEsquemaVacuna);
router.put('/eliminar/:id', eliminarEsquemaVacuna);
router.put('/:id', modificarEsquemaVacuna);
router.get('/:id', obtenerEsquemaVacunaPorId);

export default router;
