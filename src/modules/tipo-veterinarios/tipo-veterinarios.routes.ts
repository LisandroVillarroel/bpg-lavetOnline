import { Router } from 'express';

import * as tipoVeterinarioCtrl from './tipo-veterinarios.controller';

const router = Router();

router.get('/', tipoVeterinarioCtrl.getAll);
router.get('/:id', tipoVeterinarioCtrl.getById);
router.post('/', tipoVeterinarioCtrl.create);
router.put('/:id', tipoVeterinarioCtrl.update);
router.delete('/:id', tipoVeterinarioCtrl.remove);

export default router;
