import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { activityLogsController } from './activity-logs.controller';

const router = Router();
router.use(authenticate);

router.get('/', activityLogsController.list);

export default router;
