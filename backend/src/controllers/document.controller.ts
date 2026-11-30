import { Request, Response } from 'express';
import { z } from 'zod';
import { Customer } from '../models/Customer';
import { CustomerDocument } from '../models/CustomerDocument';
import { DocumentType } from '../models/DocumentType';
import { S3Service } from '../services/s3.service';
import { ActivityService } from '../services/activity.service';
import { AuthenticatedRequest } from '../middleware/auth';
import { formatErrorMessage } from '../utils/formatError';

export const uploadUrlSchema = z.object({
  customerId: z.string().min(1, 'Customer ID is required'),
  documentType: z.string().min(1, 'Document type is required'),
  category: z.enum(['Identity', 'Address Proof', 'Agency Documents', 'Other', 'profile']),
  originalFileName: z.string().min(1, 'Original file name is required'),
  mimeType: z.string().min(1, 'MIME type is required'),
  fileSize: z.number().max(15 * 1024 * 1024, 'File size exceeds maximum limit of 15MB'),
});

export const confirmUploadSchema = z.object({
  customerId: z.string().min(1),
  documentType: z.string().min(1),
  category: z.enum(['Identity', 'Address Proof', 'Agency Documents', 'Other', 'profile']),
  s3Key: z.string().min(1),
  originalFileName: z.string().min(1),
  mimeType: z.string().min(1),
  fileSize: z.number(),
  notes: z.string().optional(),
});

export class DocumentController {
  static async getUploadUrl(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const data = uploadUrlSchema.parse(req.body);

      const customer = await Customer.findOne({ customerId: data.customerId, isDeleted: false });
      if (!customer) {
        res.status(404).json({ success: false, message: 'Customer not found' });
        return;
      }

      // Check document type validation rules if applicable
      if (data.category !== 'profile') {
        const docType = await DocumentType.findOne({ name: data.documentType, isActive: true });
        if (docType) {
          if (!docType.allowedMimeTypes.includes(data.mimeType)) {
            res.status(400).json({
              success: false,
              message: `MIME type '${data.mimeType}' is not allowed for ${data.documentType}. Allowed: ${docType.allowedMimeTypes.join(', ')}`,
            });
            return;
          }
          if (data.fileSize > docType.maximumFileSize) {
            res.status(400).json({
              success: false,
              message: `File size exceeds the allowed limit of ${Math.round(docType.maximumFileSize / (1024 * 1024))}MB`,
            });
            return;
          }
        }
      }

      const s3Key = S3Service.generateObjectKey(data.customerId, data.category, data.originalFileName);
      const { uploadUrl } = await S3Service.getPresignedUploadUrl(s3Key, data.mimeType, data.fileSize);

      res.status(200).json({
        success: true,
        uploadUrl,
        s3Key,
      });
    } catch (error: any) {
      console.error('[DocumentController.getUploadUrl]', error);
      res.status(400).json({
        success: false,
        message: formatErrorMessage(error, 'Failed to generate upload URL'),
      });
    }
  }

  static async confirmUpload(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const data = confirmUploadSchema.parse(req.body);

      const customer = await Customer.findOne({ customerId: data.customerId, isDeleted: false });
      if (!customer) {
        res.status(404).json({ success: false, message: 'Customer not found' });
        return;
      }

      // If this is a profile photograph, update customer photographKey
      if (data.category === 'profile') {
        customer.photographKey = data.s3Key;
        await customer.save();

        await ActivityService.log({
          actorId: req.owner?.id || 'system',
          action: 'DOCUMENT_UPLOADED',
          entityType: 'Customer',
          entityId: customer.customerId,
          description: `Customer photograph updated for ${customer.fullName} (${customer.customerId})`,
        });

        res.status(200).json({
          success: true,
          message: 'Profile photo uploaded successfully',
          photographKey: data.s3Key,
        });
        return;
      }

      // Check if previous version exists
      const existingDoc = await CustomerDocument.findOne({
        customerId: data.customerId,
        documentType: data.documentType,
        status: { $in: ['Uploaded', 'Replaced'] },
      });

      let version = 1;
      if (existingDoc) {
        version = existingDoc.version + 1;
        existingDoc.status = 'Archived';
        await existingDoc.save();
      }

      const newDoc = await CustomerDocument.create({
        customerId: data.customerId,
        documentType: data.documentType,
        documentCategory: data.category,
        s3Key: data.s3Key,
        originalFileName: data.originalFileName,
        mimeType: data.mimeType,
        fileSize: data.fileSize,
        uploadedAt: new Date(),
        uploadedBy: req.owner?.name || 'Owner',
        version,
        status: 'Uploaded',
        notes: data.notes,
      });

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: existingDoc ? 'DOCUMENT_REPLACED' : 'DOCUMENT_UPLOADED',
        entityType: 'CustomerDocument',
        entityId: String(newDoc._id),
        description: `${existingDoc ? 'Replaced' : 'Uploaded'} ${data.documentType} for ${customer.fullName} (${customer.customerId})`,
        metadata: {
          customerId: data.customerId,
          documentType: data.documentType,
          version,
        },
      });

      res.status(201).json({
        success: true,
        message: 'Document saved successfully',
        document: newDoc,
      });
    } catch (error: any) {
      console.error('[DocumentController.confirmUpload]', error);
      res.status(400).json({
        success: false,
        message: formatErrorMessage(error, 'Failed to confirm document upload'),
      });
    }
  }

  static async getViewUrl(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const id = (req.params.id || req.query.id || req.query.key) as string;
      const isDownload = req.query.download === 'true';

      if (!id) {
        res.status(400).json({ success: false, message: 'Document ID or S3 key is required' });
        return;
      }

      // Check if id is S3 key directly or MongoDB ObjectId
      let s3Key = '';
      let originalFileName = 'document';

      if (id.startsWith('agency/')) {
        s3Key = id;
      } else {
        const doc = await CustomerDocument.findById(id);
        if (!doc) {
          res.status(404).json({ success: false, message: 'Document not found' });
          return;
        }
        s3Key = doc.s3Key;
        originalFileName = doc.originalFileName;
      }

      const viewUrl = await S3Service.getPresignedViewUrl(s3Key, originalFileName, isDownload);

      res.status(200).json({
        success: true,
        viewUrl,
        expiresInSeconds: 900,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to generate view URL',
        error: error.message,
      });
    }
  }

  static async deleteDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const doc = await CustomerDocument.findById(id);
      if (!doc) {
        res.status(404).json({ success: false, message: 'Document not found' });
        return;
      }

      doc.status = 'Archived';
      await doc.save();

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'DOCUMENT_DELETED',
        entityType: 'CustomerDocument',
        entityId: String(doc._id),
        description: `Archived ${doc.documentType} for customer ${doc.customerId}`,
      });

      res.status(200).json({
        success: true,
        message: 'Document deleted successfully',
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to delete document',
        error: error.message,
      });
    }
  }

  static async getAllDocuments(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
      const skip = (page - 1) * limit;

      const category = req.query.category as string;
      const documentType = req.query.documentType as string;
      const customerId = req.query.customerId as string;
      const status = req.query.status as string;

      const filter: any = {};

      if (category && category !== 'All') filter.documentCategory = category;
      if (documentType && documentType !== 'All') filter.documentType = documentType;
      if (customerId) filter.customerId = new RegExp(customerId, 'i');
      if (status && status !== 'All') filter.status = status;
      else filter.status = { $in: ['Uploaded', 'Replaced'] };

      const [documents, total] = await Promise.all([
        CustomerDocument.find(filter)
          .sort({ uploadedAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        CustomerDocument.countDocuments(filter),
      ]);

      // Populate customer name
      const customerIds = Array.from(new Set(documents.map((d) => d.customerId)));
      const customers = await Customer.find({ customerId: { $in: customerIds } })
        .select('customerId fullName mobileNumber gasConnectionDetails')
        .lean();

      const customerMap = new Map(customers.map((c) => [c.customerId, c]));

      const enrichedDocuments = documents.map((doc) => ({
        ...doc,
        customer: customerMap.get(doc.customerId),
      }));

      res.status(200).json({
        success: true,
        documents: enrichedDocuments,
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
        message: 'Failed to fetch documents overview',
        error: error.message,
      });
    }
  }

  // Local mock handlers for testing/development without live AWS
  static async mockUpload(req: Request, res: Response): Promise<void> {
    res.status(200).json({ success: true, message: 'Mock upload accepted' });
  }

  static async mockView(req: Request, res: Response): Promise<void> {
    // Deliver a placeholder SVG for mock testing
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(`
      <svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
        <rect width="600" height="400" fill="#EAF6EE"/>
        <circle cx="300" cy="180" r="70" fill="#16834A"/>
        <path d="M265 180 L290 205 L335 155" stroke="#FFFFFF" stroke-width="12" fill="none" stroke-linecap="round"/>
        <text x="300" y="290" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#16834A" text-anchor="middle">
          Shree Krishna Gas Agency
        </text>
        <text x="300" y="325" font-family="Arial, sans-serif" font-size="15" fill="#6B756E" text-anchor="middle">
          Verified S3 Encrypted Document
        </text>
      </svg>
    `);
  }
}
