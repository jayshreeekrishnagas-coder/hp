import { S3Client } from '@aws-sdk/client-s3';
import { env } from './env';

// Determine if we are using live AWS or local mock storage
export const isMockS3 =
  env.NODE_ENV === 'test' ||
  !env.AWS_ACCESS_KEY_ID ||
  env.AWS_ACCESS_KEY_ID === 'mock-key' ||
  env.AWS_ACCESS_KEY_ID === 'your-aws-access-key-id' ||
  env.AWS_ACCESS_KEY_ID === 'mock-aws-key-for-local';

export const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: !isMockS3 && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
    ? {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      }
    : undefined,
});
