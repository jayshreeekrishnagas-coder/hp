import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { apiClient } from './api';
import { useAuthStore } from '../store/useAuthStore';

export interface CustomerExportFilters {
  search?: string;
  status?: string;
  connectionType?: string;
  connectionStatus?: string;
  kycStatus?: string;
  gender?: string;
  villageCity?: string;
  district?: string;
  fromDate?: string;
  toDate?: string;
}

export interface CustomerAddress {
  houseNumber?: string;
  streetLocality?: string;
  villageCity: string;
  district: string;
  state: string;
  pinCode: string;
  fullAddress?: string;
}

export interface GasConnectionDetails {
  connectionNumber: string;
  consumerNumber?: string;
  lpgId?: string;
  consumerStatus?: string;
  subNatureCode?: string;
  consumerType?: string;
  deliveryArea?: string;
  linkedDeliveryman?: string;
  connectionType: string;
  connectionStatus: 'Active' | 'Suspended' | 'Surrendered' | 'Pending Verification';
  connectionDate?: string;
  cylinderCount: number;
  regulatorCount: number;
  agencyNotes?: string;
}

export interface KycDetails {
  isKycCompleted?: boolean;
  ekycStatus?: string;
  ekycDate?: string;
  maskedAadhar?: string;
  eligibleForSubsidy?: string;
  ctcFlag?: string;
  ctcDate?: string;
  pfmsBeneficiaryId?: string;
  pfmsBeneficiaryType?: string;
  bankAccountNo?: string;
  bankIfscCode?: string;
}

export interface Customer {
  _id: string;
  customerId: string;
  fullName: string;
  mobileNumber?: string;
  alternateMobileNumber?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other';
  photographKey?: string;
  photographUrl?: string;
  address: CustomerAddress;
  gasConnectionDetails: GasConnectionDetails;
  kycDetails?: KycDetails;
  status: 'Active' | 'Inactive' | 'Pending KYC';
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  documentStatus?: {
    requiredCount: number;
    uploadedRequiredCount: number;
    isComplete: boolean;
    completionPercentage: number;
  };
}

export interface GetCustomersParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  connectionType?: string;
  ekycStatus?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export const CustomerService = {
  async getCustomers(params?: GetCustomersParams) {
    const res = await apiClient.get<{
      success: boolean;
      customers: Customer[];
      pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    }>('/customers', { params });
    return res.data;
  },

  async getCustomerById(id: string) {
    const res = await apiClient.get<{
      success: boolean;
      customer: Customer;
      documents: any[];
      documentStatus: {
        requiredCount: number;
        uploadedRequiredCount: number;
        isComplete: boolean;
        completionPercentage: number;
        missingRequired: string[];
      };
      documentTypes: any[];
    }>(`/customers/${id}`);
    return res.data;
  },

  async createCustomer(data: any) {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      customer: Customer;
    }>('/customers', data);
    return res.data;
  },

  async updateCustomer(id: string, data: any) {
    const res = await apiClient.put<{
      success: boolean;
      message: string;
      customer: Customer;
    }>(`/customers/${id}`, data);
    return res.data;
  },

  async deleteCustomer(id: string) {
    const res = await apiClient.delete<{
      success: boolean;
      message: string;
    }>(`/customers/${id}`);
    return res.data;
  },

  async restoreCustomer(id: string) {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      customer: Customer;
    }>(`/customers/${id}/restore`);
    return res.data;
  },

  async searchCustomers(query: string) {
    const res = await apiClient.get<{
      success: boolean;
      customers: Customer[];
    }>('/customers/search', { params: { q: query } });
    return res.data;
  },

  async exportCustomersExcel(filters: CustomerExportFilters = {}): Promise<string> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val && String(val).trim() && val !== 'All') {
        params.append(key, String(val).trim());
      }
    });

    const baseUrl = apiClient.defaults.baseURL || 'https://hp-kappa-three.vercel.app/api';
    const qs = params.toString();
    const url = `${baseUrl}/customers/export${qs ? `?${qs}` : ''}`;
    const token = useAuthStore.getState().token;
    const fileDate = new Date().toISOString().split('T')[0];
    const fileName = `SKG_Customers_${fileDate}.xlsx`;

    if (Platform.OS === 'web') {
      const response = await fetch(url, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!response.ok) {
        let errMessage = `Export failed with status ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson?.message) errMessage = errJson.message;
        } catch {
          // ignore
        }
        throw new Error(errMessage);
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      return fileName;
    }

    const fileUri = `${FileSystem.documentDirectory}${fileName}`;
    const downloadRes = await FileSystem.downloadAsync(url, fileUri, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (downloadRes.status >= 400) {
      let errMessage = `Export failed with status ${downloadRes.status}`;
      try {
        const text = await FileSystem.readAsStringAsync(downloadRes.uri);
        const parsed = JSON.parse(text);
        if (parsed?.message) errMessage = parsed.message;
      } catch {
        // ignore
      }
      throw new Error(errMessage);
    }

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(downloadRes.uri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: 'Save or Share Customer Excel Export',
      });
    }

    return downloadRes.uri;
  },
};
