import { Router } from 'express';

import * as cargoAdicionalCtrl from './cargo-adicional.controller';

const router = Router();

router.get('/', cargoAdicionalCtrl.getAll);
router.get('/:id', cargoAdicionalCtrl.getById);
router.post('/', cargoAdicionalCtrl.create);
router.put('/:id', cargoAdicionalCtrl.update);
router.delete('/:id', cargoAdicionalCtrl.remove);

export default router;
