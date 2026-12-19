import { Response } from 'express';
import { z } from 'zod';
import ExcelJS from 'exceljs';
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

const escapeRegex = (val: string) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const customerSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  mobileNumber: z
    .string()
    .regex(/^[0-9]{10}$/, 'Mobile number must be a valid 10-digit number')
    .or(z.literal(''))
    .optional()
    .default(''),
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
    lpgId: z.string().optional(),
    consumerStatus: z.string().optional(),
    subNatureCode: z.string().optional(),
    consumerType: z.string().optional(),
    deliveryArea: z.string().optional(),
    linkedDeliveryman: z.string().optional(),
    connectionType: z.string().default('Domestic 14.2kg'),
    connectionStatus: z.enum(['Active', 'Suspended', 'Surrendered', 'Pending Verification']).default('Active'),
    connectionDate: z.string().optional(),
    cylinderCount: z.number().min(1).default(1),
    regulatorCount: z.number().min(1).default(1),
    agencyNotes: z.string().optional(),
  }),
  kycDetails: z
    .object({
      isKycCompleted: z.boolean().optional(),
      ekycStatus: z.string().optional(),
      ekycDate: z.string().optional(),
      maskedAadhar: z.string().optional(),
      eligibleForSubsidy: z.string().optional(),
      ctcFlag: z.string().optional(),
      ctcDate: z.string().optional(),
      pfmsBeneficiaryId: z.string().optional(),
      pfmsBeneficiaryType: z.string().optional(),
      bankAccountNo: z.string().optional(),
      bankIfscCode: z.string().optional(),
    })
    .optional(),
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
      const ekycStatus = req.query.ekycStatus as string;
      const sortBy = (req.query.sortBy as string) || 'createdAt';
      const sortOrder = (req.query.sortOrder as string) === 'asc' ? 1 : -1;

      const filter: any = { isDeleted: false };

      if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        filter.$or = [
          { fullName: regex },
          { customerId: regex },
          { mobileNumber: regex },
          { 'gasConnectionDetails.connectionNumber': regex },
          { 'gasConnectionDetails.consumerNumber': regex },
          { 'gasConnectionDetails.lpgId': regex },
          { 'gasConnectionDetails.deliveryArea': regex },
          { 'address.villageCity': regex },
        ];
      }

      if (status && status !== 'All') {
        filter.status = status;
      }

      if (connectionType && connectionType !== 'All') {
        filter['gasConnectionDetails.connectionType'] = connectionType;
      }

      if (ekycStatus && ekycStatus !== 'All') {
        filter['kycDetails.ekycStatus'] = ekycStatus;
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

      // Merge nested kycDetails
      if (data.kycDetails) {
        const currentKyc = customer.kycDetails
          ? (customer.kycDetails as any).toObject?.() || customer.kycDetails
          : {};
        customer.kycDetails = {
          ...currentKyc,
          ...data.kycDetails,
        };
        delete (data as any).kycDetails;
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

      const regex = new RegExp(escapeRegex(q), 'i');
      const results = await Customer.find({
        isDeleted: false,
        $or: [
          { customerId: regex },
          { fullName: regex },
          { mobileNumber: regex },
          { 'gasConnectionDetails.connectionNumber': regex },
          { 'gasConnectionDetails.consumerNumber': regex },
          { 'gasConnectionDetails.lpgId': regex },
          { 'gasConnectionDetails.deliveryArea': regex },
          { 'address.villageCity': regex },
        ],
      })
        .limit(20)
        .select('customerId fullName mobileNumber photographKey gasConnectionDetails kycDetails status address.villageCity')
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

  static async exportCustomersExcel(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const escapeRegex = (val: string) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const search = (req.query.search as string)?.trim();
      const status = (req.query.status as string)?.trim();
      const connectionType = (req.query.connectionType as string)?.trim();
      const connectionStatus = (req.query.connectionStatus as string)?.trim();
      const gender = (req.query.gender as string)?.trim();
      const villageCity = (req.query.villageCity as string)?.trim();
      const district = (req.query.district as string)?.trim();
      const kycStatus = (req.query.kycStatus as string)?.trim();
      const fromDateStr = (req.query.fromDate as string)?.trim();
      const toDateStr = (req.query.toDate as string)?.trim();

      const filter: any = { isDeleted: false };

      if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        filter.$or = [
          { customerId: regex },
          { fullName: regex },
          { mobileNumber: regex },
          { 'gasConnectionDetails.connectionNumber': regex },
          { 'gasConnectionDetails.consumerNumber': regex },
        ];
      }

      if (status && status !== 'All') filter.status = status;
      if (connectionType && connectionType !== 'All') {
        filter['gasConnectionDetails.connectionType'] = connectionType;
      }
      if (connectionStatus && connectionStatus !== 'All') {
        filter['gasConnectionDetails.connectionStatus'] = connectionStatus;
      }
      if (gender && gender !== 'All') filter.gender = gender;
      if (villageCity) {
        filter['address.villageCity'] = new RegExp(escapeRegex(villageCity), 'i');
      }
      if (district) {
        filter['address.district'] = new RegExp(escapeRegex(district), 'i');
      }

      if (fromDateStr || toDateStr) {
        const dateFilter: any = {};
        if (fromDateStr) {
          const from = new Date(fromDateStr);
          if (isNaN(from.getTime())) {
            res.status(400).json({
              success: false,
              message: 'Invalid From Date format. Please use YYYY-MM-DD.',
            });
            return;
          }
          dateFilter.$gte = from;
        }
        if (toDateStr) {
          const to = new Date(toDateStr);
          if (isNaN(to.getTime())) {
            res.status(400).json({
              success: false,
              message: 'Invalid To Date format. Please use YYYY-MM-DD.',
            });
            return;
          }
          to.setHours(23, 59, 59, 999);
          dateFilter.$lte = to;
        }
        filter.createdAt = dateFilter;
      }

      const customers = await Customer.find(filter).sort({ createdAt: -1 }).lean();
      const customerIds = customers.map((c) => c.customerId);

      const [requiredDocs, uploadedDocs] = await Promise.all([
        DocumentType.find({ isActive: true, isRequired: true }).select('name').lean(),
        customerIds.length > 0
          ? CustomerDocument.find({
              customerId: { $in: customerIds },
              status: { $in: ['Uploaded', 'Replaced'] },
            })
              .select('customerId documentType')
              .lean()
          : Promise.resolve([]),
      ]);

      const requiredNames = requiredDocs.map((d) => d.name);
      const uploadedByCustomer = new Map<string, Set<string>>();
      uploadedDocs.forEach((doc) => {
        if (!uploadedByCustomer.has(doc.customerId)) {
          uploadedByCustomer.set(doc.customerId, new Set());
        }
        uploadedByCustomer.get(doc.customerId)!.add(doc.documentType);
      });

      const rows = customers
        .map((c) => {
          const uploadedSet = uploadedByCustomer.get(c.customerId) || new Set<string>();
          const missingRequired = requiredNames.filter((name) => !uploadedSet.has(name));
          const isComplete = requiredNames.length === 0 || missingRequired.length === 0;
          const uploadedRequiredCount = requiredNames.length - missingRequired.length;

          return {
            customer: c,
            kycLabel: isComplete ? 'Complete' : 'Pending',
            docsSummary: `${uploadedRequiredCount}/${requiredNames.length} Required (${uploadedSet.size} Total)`,
            missingText: missingRequired.join(', ') || 'None',
          };
        })
        .filter((item) => {
          if (!kycStatus || kycStatus === 'All') return true;
          return item.kycLabel === kycStatus;
        });

      if (rows.length === 0) {
        res.status(404).json({
          success: false,
          message: 'No customer records found matching the selected filters.',
        });
        return;
      }

      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Shree Krishna Gas Agency';
      workbook.created = new Date();

      const sheet = workbook.addWorksheet('Customers', {
        views: [{ state: 'frozen', ySplit: 1 }],
      });

      sheet.columns = [
        { header: 'Customer ID', key: 'customerId', width: 14 },
        { header: 'Full Name', key: 'fullName', width: 24 },
        { header: 'Mobile Number', key: 'mobileNumber', width: 15 },
        { header: 'Alternate Mobile', key: 'alternateMobileNumber', width: 16 },
        { header: 'Gender', key: 'gender', width: 10 },
        { header: 'Date of Birth', key: 'dateOfBirth', width: 14 },
        { header: 'Account Status', key: 'status', width: 15 },
        { header: 'Consumer No.', key: 'consumerNumber', width: 16 },
        { header: 'LPG ID', key: 'lpgId', width: 22 },
        { header: 'Gas Connection No.', key: 'connectionNumber', width: 22 },
        { header: 'Consumer Status', key: 'consumerStatus', width: 20 },
        { header: 'eKYC Status', key: 'ekycStatus', width: 14 },
        { header: 'eKYC Date', key: 'ekycDate', width: 14 },
        { header: 'Connection Type', key: 'connectionType', width: 18 },
        { header: 'SubNature Code', key: 'subNatureCode', width: 24 },
        { header: 'Consumer Type', key: 'consumerType', width: 14 },
        { header: 'Connection Status', key: 'connectionStatus', width: 18 },
        { header: 'Delivery Area', key: 'deliveryArea', width: 18 },
        { header: 'Linked Deliveryman', key: 'linkedDeliveryman', width: 20 },
        { header: 'Cylinders', key: 'cylinderCount', width: 11 },
        { header: 'Regulators', key: 'regulatorCount', width: 11 },
        { header: 'Masked Aadhaar', key: 'maskedAadhar', width: 16 },
        { header: 'Subsidy Eligible', key: 'eligibleForSubsidy', width: 15 },
        { header: 'PFMS Beneficiary ID', key: 'pfmsBeneficiaryId', width: 18 },
        { header: 'Bank Account No.', key: 'bankAccountNo', width: 16 },
        { header: 'Bank IFSC', key: 'bankIfscCode', width: 15 },
        { header: 'CTC Date', key: 'ctcDate', width: 14 },
        { header: 'House / Flat No.', key: 'houseNumber', width: 18 },
        { header: 'Street / Locality', key: 'streetLocality', width: 24 },
        { header: 'Village / City', key: 'villageCity', width: 18 },
        { header: 'District', key: 'district', width: 16 },
        { header: 'State', key: 'state', width: 18 },
        { header: 'PIN Code', key: 'pinCode', width: 12 },
        { header: 'Full Address', key: 'fullAddress', width: 36 },
        { header: 'Vault Docs Status', key: 'kycStatus', width: 16 },
        { header: 'Documents Uploaded', key: 'docsSummary', width: 22 },
        { header: 'Missing Required Docs', key: 'missingDocs', width: 30 },
        { header: 'Agency Notes', key: 'agencyNotes', width: 28 },
        { header: 'Registered Date', key: 'createdAt', width: 18 },
      ];

      const headerRow = sheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' },
      };
      headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
      headerRow.height = 24;

      rows.forEach(({ customer: c, kycLabel, docsSummary, missingText }) => {
        sheet.addRow({
          customerId: c.customerId,
          fullName: c.fullName,
          mobileNumber: c.mobileNumber || '',
          alternateMobileNumber: c.alternateMobileNumber || '',
          gender: c.gender || '',
          dateOfBirth: c.dateOfBirth ? new Date(c.dateOfBirth).toISOString().split('T')[0] : '',
          status: c.status,
          consumerNumber: c.gasConnectionDetails?.consumerNumber || '',
          lpgId: c.gasConnectionDetails?.lpgId || '',
          connectionNumber: c.gasConnectionDetails?.connectionNumber || '',
          consumerStatus: c.gasConnectionDetails?.consumerStatus || '',
          ekycStatus: c.kycDetails?.ekycStatus || '',
          ekycDate: c.kycDetails?.ekycDate || '',
          connectionType: c.gasConnectionDetails?.connectionType || '',
          subNatureCode: c.gasConnectionDetails?.subNatureCode || '',
          consumerType: c.gasConnectionDetails?.consumerType || '',
          connectionStatus: c.gasConnectionDetails?.connectionStatus || '',
          deliveryArea: c.gasConnectionDetails?.deliveryArea || '',
          linkedDeliveryman: c.gasConnectionDetails?.linkedDeliveryman || '',
          cylinderCount: c.gasConnectionDetails?.cylinderCount ?? 1,
          regulatorCount: c.gasConnectionDetails?.regulatorCount ?? 1,
          maskedAadhar: c.kycDetails?.maskedAadhar || '',
          eligibleForSubsidy: c.kycDetails?.eligibleForSubsidy || '',
          pfmsBeneficiaryId: c.kycDetails?.pfmsBeneficiaryId || '',
          bankAccountNo: c.kycDetails?.bankAccountNo || '',
          bankIfscCode: c.kycDetails?.bankIfscCode || '',
          ctcDate: c.kycDetails?.ctcDate || '',
          houseNumber: c.address?.houseNumber || '',
          streetLocality: c.address?.streetLocality || '',
          villageCity: c.address?.villageCity || '',
          district: c.address?.district || '',
          state: c.address?.state || '',
          pinCode: c.address?.pinCode || '',
          fullAddress: c.address?.fullAddress || '',
          kycStatus: kycLabel,
          docsSummary,
          missingDocs: missingText,
          agencyNotes: c.gasConnectionDetails?.agencyNotes || '',
          createdAt: c.createdAt ? new Date(c.createdAt).toISOString().split('T')[0] : '',
        });
      });

      const lastColLetter = sheet.getColumn(sheet.columns.length).letter;
      sheet.autoFilter = {
        from: 'A1',
        to: `${lastColLetter}1`,
      };

      const buffer = await workbook.xlsx.writeBuffer();

      await ActivityService.log({
        actorId: req.owner?.id || 'system',
        action: 'EXCEL_EXPORT',
        entityType: 'Customer',
        entityId: 'EXPORT',
        description: `Exported ${rows.length} customer records to Excel`,
        metadata: {
          count: rows.length,
          filters: { status, connectionType, connectionStatus, kycStatus, villageCity, district },
        },
      });

      const fileDate = new Date().toISOString().split('T')[0];
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="SKG_Customers_${fileDate}.xlsx"`
      );
      res.send(Buffer.from(buffer));
    } catch (error: any) {
      console.error('[CustomerController.exportCustomersExcel]', error);
      res.status(500).json({
        success: false,
        message: formatErrorMessage(error, 'Failed to export customers to Excel'),
      });
    }
  }
}
