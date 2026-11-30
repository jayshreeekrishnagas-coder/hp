import { Response } from 'express';
import { ActivityLog } from '../models/ActivityLog';
import { AuthenticatedRequest } from '../middleware/auth';

export class ActivityController {
  static async getLogs(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
      const skip = (page - 1) * limit;

      const action = req.query.action as string;
      const entityType = req.query.entityType as string;

      const filter: any = {};
      if (action) filter.action = action;
      if (entityType) filter.entityType = entityType;

      const [logs, total] = await Promise.all([
        ActivityLog.find(filter)
          .sort({ timestamp: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        ActivityLog.countDocuments(filter),
      ]);

      res.status(200).json({
        success: true,
        logs,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to fetch activity logs',
        error: error.message,
      });
    }
  }
}
