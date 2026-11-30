import { Router } from 'express';
import { DocumentTypeController } from '../controllers/documentType.controller';
import { authenticateOwner } from '../middleware/auth';

const router = Router();

router.get('/', authenticateOwner, DocumentTypeController.getAll);
router.post('/', authenticateOwner, DocumentTypeController.create);
router.put('/:id', authenticateOwner, DocumentTypeController.update);
router.delete('/:id', authenticateOwner, DocumentTypeController.delete);

export default router;
