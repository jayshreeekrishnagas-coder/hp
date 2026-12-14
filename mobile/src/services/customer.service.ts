import { apiClient } from './api';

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
  connectionType: string;
  connectionStatus: 'Active' | 'Suspended' | 'Surrendered' | 'Pending Verification';
  connectionDate?: string;
  cylinderCount: number;
  regulatorCount: number;
  agencyNotes?: string;
}

export interface Customer {
  _id: string;
  customerId: string;
  fullName: string;
  mobileNumber: string;
  alternateMobileNumber?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other';
  photographKey?: string;
  photographUrl?: string;
  address: CustomerAddress;
  gasConnectionDetails: GasConnectionDetails;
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
};
