import { Router } from 'express';
import { expenseCategoriesController } from './expense-categories.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', expenseCategoriesController.list);
router.get('/flat', expenseCategoriesController.listFlat);
router.get('/:id/expenses', expenseCategoriesController.expenses);
router.get('/:id', expenseCategoriesController.findById);
router.post('/', expenseCategoriesController.create);
router.put('/:id', expenseCategoriesController.update);
router.delete('/:id', expenseCategoriesController.remove);

export default router;
