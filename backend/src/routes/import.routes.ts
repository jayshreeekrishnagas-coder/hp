import { Router } from 'express';
import multer from 'multer';
import { ImportController } from '../controllers/import.controller';
import { authenticateOwner } from '../middleware/auth';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB Excel limit
});

const router = Router();

router.post('/preview', authenticateOwner, upload.single('file'), ImportController.preview);
router.post('/confirm', authenticateOwner, upload.single('file'), ImportController.confirm);
router.get('/jobs', authenticateOwner, ImportController.getJobs);
router.get('/jobs/:id', authenticateOwner, ImportController.getJobById);
router.get('/jobs/:id/error-report', authenticateOwner, ImportController.downloadErrorReport);

export default router;
