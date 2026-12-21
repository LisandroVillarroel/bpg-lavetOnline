import { Router } from 'express';

import * as vacunasCtrl from './vacunas.controller';

const router = Router();

router.get('/', vacunasCtrl.getAll);
router.get('/:id', vacunasCtrl.getById);
router.post('/', vacunasCtrl.create);
router.put('/:id', vacunasCtrl.update);
router.delete('/:id', vacunasCtrl.remove);

export default router;
