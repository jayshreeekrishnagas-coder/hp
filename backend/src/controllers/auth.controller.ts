import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { Owner } from '../models/Owner';
import { env } from '../config/env';
import { ActivityService } from '../services/activity.service';
import { AuthenticatedRequest } from '../middleware/auth';
import { formatErrorMessage } from '../utils/formatError';

export const loginSchema = z.object({
  mobile: z.string().min(10, 'Mobile number must be at least 10 digits'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export class AuthController {
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { mobile, password } = loginSchema.parse(req.body);

      const owner = await Owner.findOne({ mobile: mobile.trim() });
      if (!owner) {
        res.status(401).json({
          success: false,
          message: 'Invalid mobile number or password.',
        });
        return;
      }

      if (!owner.isActive) {
        res.status(403).json({
          success: false,
          message: 'Owner account is deactivated. Contact system administrator.',
        });
        return;
      }

      const isMatch = await bcrypt.compare(password, owner.passwordHash);
      if (!isMatch) {
        await ActivityService.log({
          actorId: String(owner._id),
          action: 'LOGIN_FAILED',
          entityType: 'Owner',
          entityId: String(owner._id),
          description: `Failed login attempt for mobile ${mobile}`,
        });

        res.status(401).json({
          success: false,
          message: 'Invalid mobile number or password.',
        });
        return;
      }

      owner.lastLoginAt = new Date();
      await owner.save();

      const token = jwt.sign(
        {
          id: String(owner._id),
          mobile: owner.mobile,
          name: owner.name,
        },
        env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      await ActivityService.log({
        actorId: String(owner._id),
        action: 'LOGIN_SUCCESS',
        entityType: 'Owner',
        entityId: String(owner._id),
        description: `Owner ${owner.name} logged in successfully`,
      });

      res.status(200).json({
        success: true,
        message: 'Login successful',
        token,
        owner: {
          id: String(owner._id),
          name: owner.name,
          mobile: owner.mobile,
          lastLoginAt: owner.lastLoginAt,
        },
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: formatErrorMessage(error, 'Login failed'),
      });
    }
  }

  static async getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.owner) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const owner = await Owner.findById(req.owner.id).select('-passwordHash');
      if (!owner) {
        res.status(404).json({ success: false, message: 'Owner profile not found' });
        return;
      }

      res.status(200).json({
        success: true,
        owner: {
          id: String(owner._id),
          name: owner.name,
          mobile: owner.mobile,
          lastLoginAt: owner.lastLoginAt,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.owner) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

      const owner = await Owner.findById(req.owner.id);
      if (!owner) {
        res.status(404).json({ success: false, message: 'Owner not found' });
        return;
      }

      const isMatch = await bcrypt.compare(currentPassword, owner.passwordHash);
      if (!isMatch) {
        res.status(400).json({
          success: false,
          message: 'Current password does not match.',
        });
        return;
      }

      owner.passwordHash = await bcrypt.hash(newPassword, 10);
      await owner.save();

      await ActivityService.log({
        actorId: req.owner.id,
        action: 'PASSWORD_CHANGED',
        entityType: 'Owner',
        entityId: req.owner.id,
        description: 'Owner password changed successfully',
      });

      res.status(200).json({
        success: true,
        message: 'Password changed successfully',
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: formatErrorMessage(error, 'Password update failed') });
    }
  }

  static async logout(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  }
}
