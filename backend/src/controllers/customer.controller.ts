import { Response } from 'express';
import { z } from 'zod';
import { Customer } from '../models/Customer';
import { CustomerDocument } from '../models/CustomerDocument';
import { DocumentType } from '../models/DocumentType';
import { CounterService } from '../services/counter.service';
import { ActivityService } from '../services/activity.service';
import { S3Service } from '../services/s3.service';
import { AuthenticatedRequest } from '../middleware/auth';
import { formatErrorMessage } from '../utils/formatError';

async function attachPhotographUrl<T extends { photographKey?: string }>(customer: T): Promise<T & { photographUrl?: string }> {
  if (!customer.photographKey) return customer;
  try {
    const photographUrl = await S3Service.getPresignedViewUrl(customer.photographKey, 'profile.jpg', false);
    return { ...customer, photographUrl };
  } catch (err) {
    console.warn('[CustomerController] Failed to sign photographUrl:', err);
    return customer;
  }
}

export const customerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  mobileNumber: z.string().regex(/^[0-9]{10}$/, 'Mobile number must be a valid 10-digit number'),
  alternateMobileNumber: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  photographKey: z.string().optional(),
  address: z.object({
    houseNumber: z.string().optional(),
    streetLocality: z.string().optional(),
    villageCity: z.string().min(1, 'Village/City is required'),
    district: z.string().min(1, 'District is required'),
    state: z.string().default('Madhya Pradesh'),
    pinCode: z.string().min(6, 'PIN code must be at least 6 digits'),
    fullAddress: z.string().optional(),
  }),
  gasConnectionDetails: z.object({
    connectionNumber: z.string().min(3, 'Gas connection number is required'),
    consumerNumber: z.string().optional(),
    connectionType: z.string().default('Domestic 14.2kg'),
    connectionStatus: z.enum(['Active', 'Suspended', 'Surrendered', 'Pending Verification']).default('Active'),
    connectionDate: z.string().optional(),
    cylinderCount: z.number().min(1).default(1),
    regulatorCount: z.number().min(1).default(1),
    agencyNotes: z.string().optional(),
  }),
  status: z.enum(['Active', 'Inactive', 'Pending KYC']).default('Active'),
});

export class CustomerController {
  static async createCustomer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const data = customerSchema.parse(req.body);

      // Check for duplicate connection number
      const existingConn = await Customer.findOne({
        'gasConnectionDetails.connectionNumber': data.gasConnectionDetails.connectionNumber.trim(),
        isDeleted: false,
      });

      if (existingConn) {
        res.status(400).json({
          success: false,
          message: `Gas connection number ${data.gasConnectionDetails.connectionNumber} already belongs to customer ${existingConn.customerId} (${existingConn.fullName}).`,
        });
        return;
      }

      // Generate atomic sequence ID
      const customerId = await CounterService.getNextCustomerId();

      const newCustomer = await Customer.create({
        ...data,
        customerId,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        gasConnectionDetails: {
          ...data.gasConnectionDetails,
          connectionDate: data.gasConnectionDetails.connectionDate
            ? new Date(data.gasConnectionDetails.connectionDate)
            : undefined,
        },
      });

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'CUSTOMER_CREATED',
        entityType: 'Customer',
        entityId: customerId,
        description: `Customer ${newCustomer.fullName} created with ID ${customerId}`,
        metadata: {
          customerId,
          fullName: newCustomer.fullName,
          connectionNumber: data.gasConnectionDetails.connectionNumber,
        },
      });

      res.status(201).json({
        success: true,
        message: 'Customer created successfully',
        customer: newCustomer,
      });
    } catch (error: any) {
      console.error('[CustomerController.createCustomer]', error);
      res.status(400).json({
        success: false,
        message: formatErrorMessage(error, 'Failed to create customer'),
      });
    }
  }

  static async getCustomers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
      const skip = (page - 1) * limit;

      const search = (req.query.search as string)?.trim();
      const status = req.query.status as string;
      const connectionType = req.query.connectionType as string;
      const sortBy = (req.query.sortBy as string) || 'createdAt';
      const sortOrder = (req.query.sortOrder as string) === 'asc' ? 1 : -1;

      const filter: any = { isDeleted: false };

      if (search) {
        const regex = new RegExp(search, 'i');
        filter.$or = [
          { fullName: regex },
          { customerId: regex },
          { mobileNumber: regex },
          { 'gasConnectionDetails.connectionNumber': regex },
          { 'address.villageCity': regex },
        ];
      }

      if (status && status !== 'All') {
        filter.status = status;
      }

      if (connectionType && connectionType !== 'All') {
        filter['gasConnectionDetails.connectionType'] = connectionType;
      }

      const [customers, total] = await Promise.all([
        Customer.find(filter)
          .sort({ [sortBy]: sortOrder })
          .skip(skip)
          .limit(limit)
          .lean(),
        Customer.countDocuments(filter),
      ]);

      // Calculate document completion status for these customers
      const customerIds = customers.map((c) => c.customerId);
      const [requiredDocs, uploadedDocs] = await Promise.all([
        DocumentType.find({ isActive: true, isRequired: true }).select('name'),
        CustomerDocument.find({
          customerId: { $in: customerIds },
          status: { $in: ['Uploaded', 'Replaced'] },
        }).select('customerId documentType'),
      ]);

      const requiredCount = requiredDocs.length;
      const customerUploadedMap = new Map<string, Set<string>>();

      uploadedDocs.forEach((d) => {
        if (!customerUploadedMap.has(d.customerId)) {
          customerUploadedMap.set(d.customerId, new Set());
        }
        customerUploadedMap.get(d.customerId)!.add(d.documentType);
      });

      const customersWithDocStatus = await Promise.all(
        customers.map(async (c) => {
          const uploadedTypes = customerUploadedMap.get(c.customerId) || new Set();
          let uploadedRequiredCount = 0;

          requiredDocs.forEach((rd) => {
            if (uploadedTypes.has(rd.name)) {
              uploadedRequiredCount++;
            }
          });

          const isComplete = requiredCount === 0 || uploadedRequiredCount >= requiredCount;
          const completionPercentage =
            requiredCount === 0 ? 100 : Math.round((uploadedRequiredCount / requiredCount) * 100);

          const withPhoto = await attachPhotographUrl(c);

          return {
            ...withPhoto,
            documentStatus: {
              requiredCount,
              uploadedRequiredCount,
              isComplete,
              completionPercentage,
            },
          };
        })
      );

      res.status(200).json({
        success: true,
        customers: customersWithDocStatus,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (error: any) {
      console.error('[CustomerController.getCustomers]', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch customers',
        error: error.message,
      });
    }
  }

  static async getCustomerById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const customer = await Customer.findOne({
        $or: [{ customerId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }],
        isDeleted: false,
      }).lean();

      if (!customer) {
        res.status(404).json({ success: false, message: 'Customer not found' });
        return;
      }

      // Fetch documents, required document types, and presigned photograph URL
      const [documents, documentTypes, customerWithPhoto] = await Promise.all([
        CustomerDocument.find({
          customerId: customer.customerId,
          status: { $in: ['Uploaded', 'Replaced'] },
        }).sort({ uploadedAt: -1 }),
        DocumentType.find({ isActive: true }).sort({ displayOrder: 1 }),
        attachPhotographUrl(customer),
      ]);

      const uploadedTypeNames = new Set(documents.map((d) => d.documentType));
      const requiredTypes = documentTypes.filter((dt) => dt.isRequired);
      const missingRequired = requiredTypes.filter((dt) => !uploadedTypeNames.has(dt.name));

      const requiredCount = requiredTypes.length;
      const uploadedRequiredCount = requiredCount - missingRequired.length;
      const completionPercentage =
        requiredCount === 0 ? 100 : Math.round((uploadedRequiredCount / requiredCount) * 100);

      res.status(200).json({
        success: true,
        customer: customerWithPhoto,
        documents,
        documentStatus: {
          requiredCount,
          uploadedRequiredCount,
          isComplete: missingRequired.length === 0,
          completionPercentage,
          missingRequired: missingRequired.map((m) => m.name),
        },
        documentTypes,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to fetch customer profile',
        error: error.message,
      });
    }
  }

  static async updateCustomer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const data = customerSchema.partial().parse(req.body);

      const customer = await Customer.findOne({
        $or: [{ customerId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }],
        isDeleted: false,
      });

      if (!customer) {
        res.status(404).json({ success: false, message: 'Customer not found' });
        return;
      }

      // If connection number is changed, check uniqueness
      if (
        data.gasConnectionDetails?.connectionNumber &&
        data.gasConnectionDetails.connectionNumber !== customer.gasConnectionDetails.connectionNumber
      ) {
        const existing = await Customer.findOne({
          'gasConnectionDetails.connectionNumber': data.gasConnectionDetails.connectionNumber,
          customerId: { $ne: customer.customerId },
          isDeleted: false,
        });

        if (existing) {
          res.status(400).json({
            success: false,
            message: `Connection number already belongs to another customer (${existing.customerId})`,
          });
          return;
        }
      }

      // Merge nested address fields to prevent overwriting existing details
      if (data.address) {
        const currentAddr = customer.address ? (customer.address as any).toObject?.() || customer.address : {};
        const mergedAddress = {
          ...currentAddr,
          ...data.address,
        };
        mergedAddress.fullAddress = [
          mergedAddress.houseNumber,
          mergedAddress.streetLocality,
          mergedAddress.villageCity,
          mergedAddress.district,
          mergedAddress.state ? `${mergedAddress.state}${mergedAddress.pinCode ? ' - ' + mergedAddress.pinCode : ''}` : mergedAddress.pinCode,
        ]
          .filter(Boolean)
          .join(', ');
        customer.address = mergedAddress;
        delete (data as any).address;
      }

      // Merge nested gasConnectionDetails
      if (data.gasConnectionDetails) {
        const currentConn = customer.gasConnectionDetails
          ? (customer.gasConnectionDetails as any).toObject?.() || customer.gasConnectionDetails
          : {};
        customer.gasConnectionDetails = {
          ...currentConn,
          ...data.gasConnectionDetails,
        };
        delete (data as any).gasConnectionDetails;
      }

      Object.assign(customer, data);
      await customer.save();

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'CUSTOMER_UPDATED',
        entityType: 'Customer',
        entityId: customer.customerId,
        description: `Updated customer details for ${customer.fullName} (${customer.customerId})`,
      });

      res.status(200).json({
        success: true,
        message: 'Customer updated successfully',
        customer,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: formatErrorMessage(error, 'Failed to update customer'),
      });
    }
  }

  static async deleteCustomer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const customer = await Customer.findOne({
        $or: [{ customerId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }],
        isDeleted: false,
      });

      if (!customer) {
        res.status(404).json({ success: false, message: 'Customer not found' });
        return;
      }

      customer.isDeleted = true;
      customer.deletedAt = new Date();
      await customer.save();

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'CUSTOMER_SOFT_DELETED',
        entityType: 'Customer',
        entityId: customer.customerId,
        description: `Soft-deleted customer ${customer.fullName} (${customer.customerId})`,
      });

      res.status(200).json({
        success: true,
        message: 'Customer deleted successfully (can be restored if needed)',
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to delete customer',
        error: error.message,
      });
    }
  }

  static async restoreCustomer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const customer = await Customer.findOne({
        $or: [{ customerId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }],
        isDeleted: true,
      });

      if (!customer) {
        res.status(404).json({ success: false, message: 'Deleted customer record not found' });
        return;
      }

      customer.isDeleted = false;
      customer.deletedAt = undefined;
      await customer.save();

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'CUSTOMER_RESTORED',
        entityType: 'Customer',
        entityId: customer.customerId,
        description: `Restored customer ${customer.fullName} (${customer.customerId})`,
      });

      res.status(200).json({
        success: true,
        message: 'Customer restored successfully',
        customer,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to restore customer',
        error: error.message,
      });
    }
  }

  static async searchCustomers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const q = (req.query.q as string)?.trim();
      if (!q || q.length < 2) {
        res.status(200).json({ success: true, customers: [] });
        return;
      }

      const regex = new RegExp(q, 'i');
      const results = await Customer.find({
        isDeleted: false,
        $or: [
          { customerId: regex },
          { fullName: regex },
          { mobileNumber: regex },
          { 'gasConnectionDetails.connectionNumber': regex },
        ],
      })
        .limit(20)
        .select('customerId fullName mobileNumber photographKey gasConnectionDetails status address.villageCity')
        .lean();

      const enrichedResults = await Promise.all(results.map((c) => attachPhotographUrl(c)));

      res.status(200).json({
        success: true,
        customers: enrichedResults,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Search query failed',
        error: error.message,
      });
    }
  }
}
