import { Router } from 'express';
import { DocumentController } from '../controllers/document.controller';
import { authenticateOwner } from '../middleware/auth';

const router = Router();

router.post('/upload-url', authenticateOwner, DocumentController.getUploadUrl);
router.post('/confirm', authenticateOwner, DocumentController.confirmUpload);
router.get('/all', authenticateOwner, DocumentController.getAllDocuments);
router.get('/view-url', authenticateOwner, DocumentController.getViewUrl);
router.get('/:id/view-url', authenticateOwner, DocumentController.getViewUrl);
router.delete('/:id', authenticateOwner, DocumentController.deleteDocument);

// Mock storage endpoints for local dev and testing
router.all('/mock-upload', DocumentController.mockUpload);
router.get('/mock-view', DocumentController.mockView);

export default router;
