import { Router } from 'express';
import { ActivityController } from '../controllers/activity.controller';
import { authenticateOwner } from '../middleware/auth';

const router = Router();

router.get('/', authenticateOwner, ActivityController.getLogs);

export default router;
