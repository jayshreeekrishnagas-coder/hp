import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { s3Client, isMockS3 } from '../config/aws';
import { env } from '../config/env';
import { DocumentCategory } from '../models/CustomerDocument';

export class S3Service {
  /**
   * Translates document category into standard folder structure
   */
  private static getCategoryFolder(category: DocumentCategory | 'profile'): string {
    switch (category) {
      case 'profile':
        return 'profile';
      case 'Identity':
        return 'identity';
      case 'Address Proof':
        return 'address';
      case 'Agency Documents':
        return 'agency-forms';
      case 'Other':
      default:
        return 'other';
    }
  }

  /**
   * Generates a safe, unguessable S3 object key
   * Structure: agency/customers/{customerId}/{categoryFolder}/{randomHex}_{timestamp}.{ext}
   */
  static generateObjectKey(
    customerId: string,
    category: DocumentCategory | 'profile',
    originalFilename: string
  ): string {
    const ext = path.extname(originalFilename).toLowerCase() || '.bin';
    const randomHex = crypto.randomBytes(8).toString('hex');
    const timestamp = Date.now();
    const folder = this.getCategoryFolder(category);

    return `agency/customers/${customerId}/${folder}/${randomHex}_${timestamp}${ext}`;
  }

  /**
   * Generates a presigned PUT URL for direct client-to-S3 uploads
   */
  static async getPresignedUploadUrl(
    s3Key: string,
    mimeType: string,
    maxSizeBytes: number = 10485760
  ): Promise<{ uploadUrl: string; key: string }> {
    if (isMockS3) {
      // In mock/test mode, use local endpoint
      return {
        uploadUrl: `http://localhost:${env.PORT}/api/documents/mock-upload?key=${encodeURIComponent(s3Key)}`,
        key: s3Key,
      };
    }

    const command = new PutObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: s3Key,
      ContentType: mimeType,
    });

    const uploadUrl = await getSignedUrl(s3Client, command, {
      expiresIn: env.S3_URL_EXPIRY_SECONDS,
    });

    return { uploadUrl, key: s3Key };
  }

  /**
   * Generates a short-lived presigned GET URL for viewing or downloading documents
   */
  static async getPresignedViewUrl(
    s3Key: string,
    originalFileName?: string,
    isDownload: boolean = false
  ): Promise<string> {
    if (isMockS3) {
      return `http://localhost:${env.PORT}/api/documents/mock-view?key=${encodeURIComponent(s3Key)}`;
    }

    const command = new GetObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: s3Key,
      ResponseContentDisposition: isDownload && originalFileName
        ? `attachment; filename="${encodeURIComponent(originalFileName)}"`
        : 'inline',
    });

    return await getSignedUrl(s3Client, command, {
      expiresIn: env.S3_URL_EXPIRY_SECONDS,
    });
  }

  /**
   * Deletes an object from S3
   */
  static async deleteObject(s3Key: string): Promise<boolean> {
    if (isMockS3) {
      return true;
    }

    try {
      const command = new DeleteObjectCommand({
        Bucket: env.AWS_S3_BUCKET,
        Key: s3Key,
      });
      await s3Client.send(command);
      return true;
    } catch (error) {
      console.error(`[S3Service] Failed to delete S3 object: ${s3Key}`, error);
      return false;
    }
  }

  /**
   * Verifies if an object exists in S3
   */
  static async objectExists(s3Key: string): Promise<boolean> {
    if (isMockS3) {
      return true;
    }

    try {
      const command = new HeadObjectCommand({
        Bucket: env.AWS_S3_BUCKET,
        Key: s3Key,
      });
      await s3Client.send(command);
      return true;
    } catch {
      return false;
    }
  }
}
