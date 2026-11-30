import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticateOwner } from '../middleware/auth';

const router = Router();

router.get('/', authenticateOwner, DashboardController.getStats);

export default router;
