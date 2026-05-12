import { Router } from 'express';
import { usersController } from './users.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', usersController.list);
router.put('/:id', usersController.update);
router.post('/:id/reset-password', usersController.resetPassword);

export default router;
