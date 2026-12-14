import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('5000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/shree_krishna_gas'),
  JWT_SECRET: z.string().min(16).default('shree_krishna_gas_jwt_secret_dev_2026_secure'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  OWNER_NAME: z.string().default('Shree Krishna Gas Owner'),
  OWNER_MOBILE: z.string().default('9876543210'),
  OWNER_PASSWORD: z.string().default('Owner@SKG2026!'),
  AWS_REGION: z.string().default('ap-south-1'),
  AWS_S3_BUCKET: z.string().default('shree-krishna-gas-documents-prod'),
  AWS_S3_ENDPOINT: z.string().optional().default(''),
  S3_FORCE_PATH_STYLE: z.string().optional().default('false'),
  AWS_ACCESS_KEY_ID: z.string().optional().default('mock-key'),
  AWS_SECRET_ACCESS_KEY: z.string().optional().default('mock-secret'),
  S3_URL_EXPIRY_SECONDS: z.coerce.number().default(900),
  CORS_ORIGIN: z.string().default('*'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
