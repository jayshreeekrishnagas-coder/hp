import { Request, Response } from 'express';
import { Customer } from '../models/Customer';
import { CustomerDocument } from '../models/CustomerDocument';
import { DocumentType } from '../models/DocumentType';
import { ActivityLog } from '../models/ActivityLog';

export class DashboardController {
  static async getStats(req: Request, res: Response): Promise<void> {
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      // Concurrent database queries for optimal performance
      const [
        totalCustomers,
        recentlyAddedCustomers,
        addedThisMonth,
        totalUploadedDocuments,
        requiredDocTypes,
        recentActivity,
        recentCustomers,
      ] = await Promise.all([
        Customer.countDocuments({ isDeleted: false }),
        Customer.countDocuments({ isDeleted: false, createdAt: { $gte: sevenDaysAgo } }),
        Customer.countDocuments({ isDeleted: false, createdAt: { $gte: startOfMonth } }),
        CustomerDocument.countDocuments({ status: { $in: ['Uploaded', 'Replaced'] } }),
        DocumentType.find({ isActive: true, isRequired: true }).select('name category'),
        ActivityLog.find().sort({ timestamp: -1 }).limit(8),
        Customer.find({ isDeleted: false })
          .sort({ createdAt: -1 })
          .limit(5)
          .select('customerId fullName mobileNumber gasConnectionDetails status createdAt'),
      ]);

      // Calculate customer document completion status
      const requiredDocNames = requiredDocTypes.map((d) => d.name);
      const requiredCount = requiredDocNames.length;

      let completeCustomerProfiles = 0;
      let pendingDocumentsCount = 0;

      if (requiredCount > 0 && totalCustomers > 0) {
        // Aggregate customer documents grouped by customerId for required documents
        const docsPerCustomer = await CustomerDocument.aggregate([
          {
            $match: {
              status: { $in: ['Uploaded', 'Replaced'] },
              documentType: { $in: requiredDocNames },
            },
          },
          {
            $group: {
              _id: '$customerId',
              uniqueTypes: { $addToSet: '$documentType' },
            },
          },
          {
            $project: {
              customerId: '$_id',
              uploadedCount: { $size: '$uniqueTypes' },
            },
          },
        ]);

        const customerDocCountMap = new Map<string, number>();
        docsPerCustomer.forEach((item) => {
          customerDocCountMap.set(item._id, item.uploadedCount);
        });

        // Count how many existing active customers have all required docs
        const activeCustomerIds = await Customer.find(
          { isDeleted: false },
          { customerId: 1 }
        ).lean();

        activeCustomerIds.forEach((c) => {
          const uploaded = customerDocCountMap.get(c.customerId) || 0;
          if (uploaded >= requiredCount) {
            completeCustomerProfiles++;
          } else {
            pendingDocumentsCount++;
          }
        });
      } else {
        // If no document types are marked required, all profiles are complete
        completeCustomerProfiles = totalCustomers;
        pendingDocumentsCount = 0;
      }

      res.status(200).json({
        success: true,
        stats: {
          totalCustomers,
          recentlyAddedCustomers,
          addedThisMonth,
          totalUploadedDocuments,
          completeCustomerProfiles,
          pendingDocumentsCount,
          requiredDocumentTypesCount: requiredCount,
        },
        recentActivity,
        recentCustomers,
      });
    } catch (error: any) {
      console.error('[DashboardController] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch dashboard statistics',
        error: error.message,
      });
    }
  }
}
