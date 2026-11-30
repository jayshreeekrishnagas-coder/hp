import { Router } from 'express';
import authRoutes from './auth.routes';
import dashboardRoutes from './dashboard.routes';
import customerRoutes from './customer.routes';
import documentRoutes from './document.routes';
import documentTypeRoutes from './documentType.routes';
import importRoutes from './import.routes';
import activityRoutes from './activity.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/customers', customerRoutes);
router.use('/documents', documentRoutes);
router.use('/document-types', documentTypeRoutes);
router.use('/import', importRoutes);
router.use('/activity-logs', activityRoutes);

router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'Shree Krishna Gas Agency Backend',
    timestamp: new Date().toISOString(),
  });
});

export default router;
