import { apiClient } from './api';

export interface ImportPreviewRow {
  rowNumber: number;
  data: Record<string, any>;
  mappedData: {
    fullName: string;
    mobileNumber: string;
    connectionNumber: string;
    consumerNumber?: string;
    connectionType?: string;
    villageCity?: string;
    district?: string;
    state?: string;
    pinCode?: string;
  };
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ImportJob {
  _id: string;
  originalFileName: string;
  totalRows: number;
  successfulRows: number;
  failedRows: number;
  duplicateRows: number;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  startedAt: string;
  completedAt?: string;
  summary?: string;
  failedRowDetails?: Array<{
    rowNumber: number;
    gasConnectionNumber?: string;
    mobileNumber?: string;
    reason: string;
  }>;
}

export const ImportService = {
  async previewExcel(formData: FormData) {
    const res = await apiClient.post<{
      success: boolean;
      sheets: string[];
      columns: string[];
      totalRows: number;
      preview?: {
        totalRows: number;
        previewRows: ImportPreviewRow[];
        duplicateCount: number;
        validCount: number;
        invalidCount: number;
      };
    }>('/import/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async confirmImport(formData: FormData) {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      job: ImportJob;
    }>('/import/confirm', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async getJobs(page: number = 1, limit: number = 10) {
    const res = await apiClient.get<{
      success: boolean;
      jobs: ImportJob[];
      pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    }>('/import/jobs', { params: { page, limit } });
    return res.data;
  },

  async getJobById(id: string) {
    const res = await apiClient.get<{
      success: boolean;
      job: ImportJob;
    }>(`/import/jobs/${id}`);
    return res.data;
  },
};
