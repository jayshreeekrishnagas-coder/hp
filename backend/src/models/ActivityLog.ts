import mongoose, { Document, Schema } from 'mongoose';

export type ActivityAction =
  | 'CUSTOMER_CREATED'
  | 'CUSTOMER_UPDATED'
  | 'CUSTOMER_SOFT_DELETED'
  | 'CUSTOMER_RESTORED'
  | 'DOCUMENT_UPLOADED'
  | 'DOCUMENT_REPLACED'
  | 'DOCUMENT_DELETED'
  | 'EXCEL_IMPORT'
  | 'EXCEL_EXPORT'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'PASSWORD_CHANGED'
  | 'DOCUMENT_TYPE_CONFIGURED';

export type EntityType =
  | 'Customer'
  | 'CustomerDocument'
  | 'DocumentType'
  | 'Owner'
  | 'ImportJob';

export interface IActivityLog extends Document {
  actorId: string;
  actorType: string;
  action: ActivityAction;
  entityType: EntityType;
  entityId: string;
  description: string;
  timestamp: Date;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    actorId: { type: String, required: true },
    actorType: { type: String, default: 'Owner' },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    description: { type: String, required: true },
    timestamp: { type: Date, default: Date.now, index: true },
    metadata: { type: Schema.Types.Mixed },
  },
  {
    timestamps: true,
  }
);

ActivityLogSchema.index({ timestamp: -1 });

export const ActivityLog = mongoose.model<IActivityLog>(
  'ActivityLog',
  ActivityLogSchema
);
