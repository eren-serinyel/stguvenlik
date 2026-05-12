import { Router } from 'express';
import { productCategoriesController } from './product-categories.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', productCategoriesController.list);
router.post('/', productCategoriesController.create);
router.put('/:id', productCategoriesController.update);
router.delete('/:id', productCategoriesController.remove);

export default router;
