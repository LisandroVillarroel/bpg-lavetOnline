import { Router } from 'express';

import {
  agregarTutor,
  eliminarTutor,
  modificarTutor,
  obtenerTutorPorId,
  obtenerTutorPorUsuario,
  obtenerTutores,
} from './tutor.controller';

const router = Router();

router.get('/empresa/:empresaId', obtenerTutores);
router.get('/:id', obtenerTutorPorId);
router.get('/por-usuario/:usuario', obtenerTutorPorUsuario);
router.post('/', agregarTutor);
router.put('/:id', modificarTutor);
router.delete('/:id', eliminarTutor);

export default router;
