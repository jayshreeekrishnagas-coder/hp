import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticateOwner } from '../middleware/auth';
import { loginRateLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post('/login', loginRateLimiter, AuthController.login);
router.post('/logout', authenticateOwner, AuthController.logout);
router.get('/me', authenticateOwner, AuthController.getMe);
router.post('/change-password', authenticateOwner, AuthController.changePassword);

export default router;
