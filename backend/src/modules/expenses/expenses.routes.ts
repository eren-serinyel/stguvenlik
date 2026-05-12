import { Router } from 'express';
import { expensesController } from './expenses.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', expensesController.list);
router.get('/:id', expensesController.findById);
router.post('/', expensesController.create);
router.patch('/:id', expensesController.update);
router.delete('/:id', expensesController.remove);

export default router;
