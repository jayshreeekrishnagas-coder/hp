import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Owner } from '../models/Owner';

export interface AuthenticatedRequest extends Request {
  owner?: {
    id: string;
    name: string;
    mobile: string;
  };
}

export const authenticateOwner = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        message: 'Authentication required. Missing Bearer token.',
      });
      return;
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.JWT_SECRET) as {
      id: string;
      mobile: string;
    };

    const owner = await Owner.findById(decoded.id).select('-passwordHash');
    if (!owner || !owner.isActive) {
      res.status(401).json({
        success: false,
        message: 'Owner account is inactive or not found.',
      });
      return;
    }

    req.owner = {
      id: String(owner._id),
      name: owner.name,
      mobile: owner.mobile,
    };

    next();
  } catch (error: any) {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
      error: env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};
