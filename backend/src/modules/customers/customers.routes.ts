import { Router } from 'express';
import { customersController } from './customers.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', customersController.list);
router.get('/:id', customersController.findById);
router.post('/', customersController.create);
router.put('/:id', customersController.update);
router.delete('/:id', customersController.remove);

export default router;
