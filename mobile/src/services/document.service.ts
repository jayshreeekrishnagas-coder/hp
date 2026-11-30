import { apiClient } from './api';

export interface CustomerDocument {
  _id: string;
  customerId: string;
  documentType: string;
  documentCategory: 'Identity' | 'Address Proof' | 'Agency Documents' | 'Other';
  s3Key: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
  uploadedBy: string;
  version: number;
  status: 'Missing' | 'Uploaded' | 'Replaced' | 'Archived';
  notes?: string;
  customer?: {
    customerId: string;
    fullName: string;
    mobileNumber: string;
    gasConnectionDetails: { connectionNumber: string };
  };
}

export const DocumentService = {
  async getUploadUrl(params: {
    customerId: string;
    documentType: string;
    category: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
  }) {
    const res = await apiClient.post<{
      success: boolean;
      uploadUrl: string;
      s3Key: string;
    }>('/documents/upload-url', params);
    return res.data;
  },

  async confirmUpload(params: {
    customerId: string;
    documentType: string;
    category: string;
    s3Key: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
    notes?: string;
  }) {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      document?: CustomerDocument;
      photographKey?: string;
    }>('/documents/confirm', params);
    return res.data;
  },

  async getViewUrl(id: string, isDownload: boolean = false) {
    const res = await apiClient.get<{
      success: boolean;
      viewUrl: string;
      expiresInSeconds: number;
    }>(`/documents/${id}/view-url`, { params: { download: isDownload } });
    return res.data;
  },

  async deleteDocument(id: string) {
    const res = await apiClient.delete<{
      success: boolean;
      message: string;
    }>(`/documents/${id}`);
    return res.data;
  },

  async getAllDocuments(params?: {
    page?: number;
    limit?: number;
    category?: string;
    documentType?: string;
    customerId?: string;
    status?: string;
  }) {
    const res = await apiClient.get<{
      success: boolean;
      documents: CustomerDocument[];
      pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    }>('/documents/all', { params });
    return res.data;
  },

  /**
   * Directly uploads the file buffer/blob to S3 via presigned PUT URL
   */
  async uploadDirectToS3(uploadUrl: string, blob: Blob | ArrayBuffer, mimeType: string) {
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': mimeType,
      },
      body: blob,
    });

    if (!res.ok) {
      throw new Error(`S3 direct upload failed with status ${res.status}`);
    }
    return true;
  },
};
