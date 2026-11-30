import mongoose, { Document, Schema } from 'mongoose';

export interface IImportRowError {
  rowNumber: number;
  customerId?: string;
  gasConnectionNumber?: string;
  mobileNumber?: string;
  reason: string;
}

export interface IImportJob extends Document {
  originalFileName: string;
  totalRows: number;
  successfulRows: number;
  failedRows: number;
  duplicateRows: number;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  startedAt: Date;
  completedAt?: Date;
  errorReportKey?: string;
  failedRowDetails: IImportRowError[];
  summary?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ImportRowErrorSchema = new Schema<IImportRowError>(
  {
    rowNumber: { type: Number, required: true },
    customerId: { type: String },
    gasConnectionNumber: { type: String },
    mobileNumber: { type: String },
    reason: { type: String, required: true },
  },
  { _id: false }
);

const ImportJobSchema = new Schema<IImportJob>(
  {
    originalFileName: { type: String, required: true },
    totalRows: { type: Number, default: 0 },
    successfulRows: { type: Number, default: 0 },
    failedRows: { type: Number, default: 0 },
    duplicateRows: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
    errorReportKey: { type: String },
    failedRowDetails: [ImportRowErrorSchema],
    summary: { type: String },
  },
  {
    timestamps: true,
  }
);

ImportJobSchema.index({ startedAt: -1 });

export const ImportJob = mongoose.model<IImportJob>('ImportJob', ImportJobSchema);
