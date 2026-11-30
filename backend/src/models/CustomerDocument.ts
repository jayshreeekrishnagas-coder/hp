import mongoose, { Document, Schema } from 'mongoose';

export type DocumentCategory = 'Identity' | 'Address Proof' | 'Agency Documents' | 'Other';
export type DocumentStatus = 'Missing' | 'Uploaded' | 'Replaced' | 'Archived';

export interface ICustomerDocument extends Document {
  customerId: string; // Foreign key referencing Customer.customerId
  documentType: string; // e.g. "Aadhaar Front", "Samagra ID", "KYC Form"
  documentCategory: DocumentCategory;
  s3Key: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: Date;
  uploadedBy: string;
  version: number;
  status: DocumentStatus;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerDocumentSchema = new Schema<ICustomerDocument>(
  {
    customerId: {
      type: String,
      required: true,
      ref: 'Customer',
      index: true,
    },
    documentType: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    documentCategory: {
      type: String,
      required: true,
      enum: ['Identity', 'Address Proof', 'Agency Documents', 'Other'],
      index: true,
    },
    s3Key: {
      type: String,
      required: true,
      trim: true,
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 0,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    uploadedBy: {
      type: String,
      default: 'Owner',
    },
    version: {
      type: Number,
      default: 1,
    },
    status: {
      type: String,
      enum: ['Missing', 'Uploaded', 'Replaced', 'Archived'],
      default: 'Uploaded',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

CustomerDocumentSchema.index({ customerId: 1, documentType: 1 });
CustomerDocumentSchema.index({ customerId: 1, status: 1 });
CustomerDocumentSchema.index({ uploadedAt: -1 });

export const CustomerDocument = mongoose.model<ICustomerDocument>(
  'CustomerDocument',
  CustomerDocumentSchema
);
