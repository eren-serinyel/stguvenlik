import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { serviceJobsController } from './service-jobs.controller';

const router = Router();
router.use(authenticate);

router.get('/', serviceJobsController.list);
router.post('/', serviceJobsController.create);
router.get('/upcoming', serviceJobsController.upcoming);
router.get('/by-code/:jobCode', serviceJobsController.findByCode);
router.get('/:id', serviceJobsController.findById);
router.patch('/:id', serviceJobsController.update);
router.delete('/:id', serviceJobsController.cancel);
router.post('/:id/logs', serviceJobsController.addLog);
router.patch('/:id/status', serviceJobsController.updateStatus);
router.post('/:id/consume-materials', serviceJobsController.consumeMaterials);

export default router;
