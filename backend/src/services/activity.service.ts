import { ActivityLog, ActivityAction, EntityType } from '../models/ActivityLog';

interface LogActivityParams {
  actorId: string;
  actorType?: string;
  action: ActivityAction;
  entityType: EntityType;
  entityId: string;
  description: string;
  metadata?: Record<string, any>;
}

export class ActivityService {
  /**
   * Records an activity log ensuring no sensitive identity or credentials are saved.
   */
  static async log(params: LogActivityParams): Promise<void> {
    try {
      const sanitizedMeta = params.metadata ? this.sanitize(params.metadata) : undefined;

      await ActivityLog.create({
        actorId: params.actorId,
        actorType: params.actorType || 'Owner',
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        description: params.description,
        timestamp: new Date(),
        metadata: sanitizedMeta,
      });
    } catch (error) {
      console.error('[ActivityLog] Failed to record log:', error);
    }
  }

  private static sanitize(meta: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};
    const sensitiveKeys = ['password', 'token', 'aadhaar', 'secret', 'jwt', 'hash'];

    for (const [key, val] of Object.entries(meta)) {
      const isSensitive = sensitiveKeys.some((s) => key.toLowerCase().includes(s));
      if (isSensitive) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof val === 'object' && val !== null) {
        sanitized[key] = this.sanitize(val);
      } else {
        sanitized[key] = val;
      }
    }

    return sanitized;
  }
}
