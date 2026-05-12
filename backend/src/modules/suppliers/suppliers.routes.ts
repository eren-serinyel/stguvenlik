import { Router } from 'express';
import { suppliersController } from './suppliers.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', suppliersController.list);
router.get('/:id', suppliersController.findById);
router.post('/', suppliersController.create);
router.put('/:id', suppliersController.update);
router.delete('/:id', suppliersController.remove);

export default router;
