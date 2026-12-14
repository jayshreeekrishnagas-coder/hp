import { apiClient } from './api';
import { optimizeFileForUpload } from '../utils/imageCompressor';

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
   * Directly uploads the file buffer/blob to S3/R2 via presigned PUT URL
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
      throw new Error(`Storage direct upload failed with status ${res.status}`);
    }
    return true;
  },

  /**
   * Full 3-step upload flow from a local file/data/blob URI to Cloudflare R2 / S3
   */
  async uploadFileFromUri(params: {
    customerId: string;
    documentType: string;
    category: string;
    fileUri: string;
    originalFileName?: string;
    mimeType?: string;
    fileSize?: number;
    onProgress?: (msg: string) => void;
  }) {
    const {
      customerId,
      documentType,
      category,
      fileUri,
      originalFileName,
      mimeType,
      fileSize,
      onProgress,
    } = params;

    onProgress?.('Preparing file for secure upload...');
    const rawBlob = await (await fetch(fileUri)).blob();

    const initialMimeType =
      (mimeType && mimeType !== 'application/octet-stream' ? mimeType : '') ||
      (rawBlob.type && rawBlob.type !== 'application/octet-stream' ? rawBlob.type : '') ||
      'image/jpeg';

    onProgress?.('Optimizing file size while preserving quality...');
    const optimized = await optimizeFileForUpload({
      fileUri,
      originalBlob: rawBlob,
      mimeType: initialMimeType,
      category,
    });

    const resolvedBlob = optimized.blob;
    const resolvedMimeType = optimized.mimeType;

    const extFromMime =
      resolvedMimeType === 'application/pdf'
        ? '.pdf'
        : resolvedMimeType === 'image/png'
        ? '.png'
        : '.jpg';

    const safeBase = documentType.replace(/\s+/g, '_');
    let resolvedFileName =
      originalFileName && originalFileName.includes('.')
        ? originalFileName
        : `${safeBase}_${Date.now()}${extFromMime}`;

    if (optimized.wasCompressed && !resolvedFileName.toLowerCase().endsWith('.jpg') && !resolvedFileName.toLowerCase().endsWith('.jpeg')) {
      resolvedFileName = resolvedFileName.replace(/\.[^.]+$/, '') + '.jpg';
    }

    const resolvedFileSize = resolvedBlob.size || fileSize || 450000;

    onProgress?.('Requesting secure upload authorization...');
    const uploadUrlRes = await this.getUploadUrl({
      customerId,
      documentType,
      category,
      originalFileName: resolvedFileName,
      mimeType: resolvedMimeType,
      fileSize: resolvedFileSize,
    });

    onProgress?.('Uploading file securely to agency vault...');
    await this.uploadDirectToS3(uploadUrlRes.uploadUrl, resolvedBlob, resolvedMimeType);

    onProgress?.('Confirming upload and saving agency record...');
    return await this.confirmUpload({
      customerId,
      documentType,
      category,
      s3Key: uploadUrlRes.s3Key,
      originalFileName: resolvedFileName,
      mimeType: resolvedMimeType,
      fileSize: resolvedFileSize,
    });
  },
};
