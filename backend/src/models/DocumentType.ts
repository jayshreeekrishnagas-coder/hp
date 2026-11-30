import mongoose, { Document, Schema } from 'mongoose';
import { DocumentCategory } from './CustomerDocument';

export interface IDocumentType extends Document {
  name: string;
  category: DocumentCategory;
  isRequired: boolean;
  allowedMimeTypes: string[];
  maximumFileSize: number; // in bytes
  isActive: boolean;
  displayOrder: number;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const DocumentTypeSchema = new Schema<IDocumentType>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: ['Identity', 'Address Proof', 'Agency Documents', 'Other'],
      index: true,
    },
    isRequired: {
      type: Boolean,
      default: false,
      index: true,
    },
    allowedMimeTypes: {
      type: [String],
      default: ['image/jpeg', 'image/png', 'application/pdf'],
    },
    maximumFileSize: {
      type: Number,
      default: 10485760, // 10MB
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    description: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const DocumentType = mongoose.model<IDocumentType>(
  'DocumentType',
  DocumentTypeSchema
);
