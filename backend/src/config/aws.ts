import { S3Client } from '@aws-sdk/client-s3';
import { env } from './env';

const PLACEHOLDER_KEYS = new Set([
  '',
  'mock-key',
  'your-aws-access-key-id',
  'your-r2-access-key-id',
  'mock-aws-key-for-local',
  'mock-secret',
  'your-aws-secret-access-key',
  'your-r2-secret-access-key',
  'mock-aws-secret-for-local',
]);

// Determine if we are using live S3/R2 or local mock storage
export const isMockS3 =
  env.NODE_ENV === 'test' ||
  !env.AWS_ACCESS_KEY_ID ||
  !env.AWS_SECRET_ACCESS_KEY ||
  PLACEHOLDER_KEYS.has(env.AWS_ACCESS_KEY_ID.trim()) ||
  PLACEHOLDER_KEYS.has(env.AWS_SECRET_ACCESS_KEY.trim());

/**
 * Normalizes S3/R2 endpoints.
 * Cloudflare R2's dashboard "S3 API" field includes `/<bucket>` at the end,
 * whereas S3Client requires the root origin `https://<account>.r2.cloudflarestorage.com`.
 */
export function normalizeS3Endpoint(rawEndpoint?: string, bucket?: string): string | undefined {
  if (!rawEndpoint) return undefined;
  let cleaned = rawEndpoint.trim().replace(/\/+$/, '');
  if (!cleaned) return undefined;

  if (bucket && cleaned.endsWith(`/${bucket.trim()}`)) {
    cleaned = cleaned.slice(0, -(bucket.trim().length + 1));
  }
  return cleaned;
}

export const resolvedS3Endpoint = normalizeS3Endpoint(env.AWS_S3_ENDPOINT, env.AWS_S3_BUCKET);
export const isR2Storage = Boolean(resolvedS3Endpoint?.includes('.r2.cloudflarestorage.com'));
export const resolvedS3Region =
  isR2Storage && (!env.AWS_REGION || env.AWS_REGION === 'ap-south-1')
    ? 'auto'
    : env.AWS_REGION;

export const s3Client = new S3Client({
  region: resolvedS3Region,
  ...(resolvedS3Endpoint ? { endpoint: resolvedS3Endpoint } : {}),
  forcePathStyle: isR2Storage || env.S3_FORCE_PATH_STYLE === 'true',
  // AWS SDK v3.729+ adds CRC32 checksum query params on presigned PUT URLs by default,
  // which breaks direct PUT uploads to Cloudflare R2 from mobile/web clients.
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
  credentials:
    !isMockS3 && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
      ? {
          accessKeyId: env.AWS_ACCESS_KEY_ID.trim(),
          secretAccessKey: env.AWS_SECRET_ACCESS_KEY.trim(),
        }
      : undefined,
});
