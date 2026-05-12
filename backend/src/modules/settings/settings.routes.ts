import { Router } from 'express';
import { settingsController, logoUpload } from './settings.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', settingsController.get);
router.put('/', settingsController.update);
router.post('/logo', logoUpload.single('logo'), settingsController.uploadLogo);

export default router;
