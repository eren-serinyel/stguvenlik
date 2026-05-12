import { Router } from 'express';
import { quotesController } from './quotes.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', quotesController.list);
router.get('/:id', quotesController.findById);
router.post('/', quotesController.create);
router.put('/:id', quotesController.update);
router.patch('/:id/status', quotesController.updateStatus);
router.post('/:id/approve', quotesController.approve);
router.post('/:id/convert-to-job', quotesController.convertToJob);
router.post('/:id/pdf', quotesController.generatePdf);
router.get('/:id/pdf/:pdfId/download', quotesController.downloadPdf);

export default router;
