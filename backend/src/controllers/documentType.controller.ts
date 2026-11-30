import { Response } from 'express';
import { z } from 'zod';
import { DocumentType } from '../models/DocumentType';
import { AuthenticatedRequest } from '../middleware/auth';
import { ActivityService } from '../services/activity.service';

export const documentTypeSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  category: z.enum(['Identity', 'Address Proof', 'Agency Documents', 'Other']),
  isRequired: z.boolean().default(false),
  allowedMimeTypes: z.array(z.string()).default(['image/jpeg', 'image/png', 'application/pdf']),
  maximumFileSize: z.number().default(10485760),
  isActive: z.boolean().default(true),
  displayOrder: z.number().default(0),
  description: z.string().optional(),
});

export class DocumentTypeController {
  static async getAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const docTypes = await DocumentType.find().sort({ displayOrder: 1, createdAt: 1 });
      res.status(200).json({ success: true, documentTypes: docTypes });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const data = documentTypeSchema.parse(req.body);

      const existing = await DocumentType.findOne({ name: data.name });
      if (existing) {
        res.status(400).json({ success: false, message: 'Document type already exists' });
        return;
      }

      const docType = await DocumentType.create(data);

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'DOCUMENT_TYPE_CONFIGURED',
        entityType: 'DocumentType',
        entityId: String(docType._id),
        description: `Created document type: ${docType.name} (${docType.category})`,
      });

      res.status(201).json({ success: true, documentType: docType });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const data = documentTypeSchema.partial().parse(req.body);

      const docType = await DocumentType.findByIdAndUpdate(id, data, { new: true });
      if (!docType) {
        res.status(404).json({ success: false, message: 'Document type not found' });
        return;
      }

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'DOCUMENT_TYPE_CONFIGURED',
        entityType: 'DocumentType',
        entityId: String(docType._id),
        description: `Updated document type: ${docType.name}`,
      });

      res.status(200).json({ success: true, documentType: docType });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  static async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      await DocumentType.findByIdAndDelete(id);
      res.status(200).json({ success: true, message: 'Document type removed' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
