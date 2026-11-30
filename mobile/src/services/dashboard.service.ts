import { apiClient } from './api';

export interface DashboardStats {
  totalCustomers: number;
  recentlyAddedCustomers: number;
  addedThisMonth: number;
  totalUploadedDocuments: number;
  completeCustomerProfiles: number;
  pendingDocumentsCount: number;
  requiredDocumentTypesCount: number;
}

export interface ActivityItem {
  _id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  timestamp: string;
}

export const DashboardService = {
  async getStats() {
    const res = await apiClient.get<{
      success: boolean;
      stats: DashboardStats;
      recentActivity: ActivityItem[];
      recentCustomers: any[];
    }>('/dashboard');
    return res.data;
  },
};
