import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const rawNodeEnv = (process.env.NODE_ENV || 'development').trim().toLowerCase();
const normalizedNodeEnv =
  rawNodeEnv === 'production' || rawNodeEnv === 'test' ? rawNodeEnv : 'development';

const rawJwtSecret = (process.env.JWT_SECRET || '').trim();
if (rawJwtSecret && rawJwtSecret.length < 16) {
  console.warn('[Env] Warning: JWT_SECRET is shorter than 16 characters.');
}

const rawExpiry = Number(process.env.S3_URL_EXPIRY_SECONDS);
const safeExpiry = Number.isFinite(rawExpiry) && rawExpiry > 0 ? rawExpiry : 900;

const envSchema = z.object({
  PORT: z.string().default('5000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/shree_krishna_gas'),
  JWT_SECRET: z.string().default('shree_krishna_gas_jwt_secret_dev_2026_secure'),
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
  S3_URL_EXPIRY_SECONDS: z.number().default(900),
  CORS_ORIGIN: z.string().default('*'),
});

export const env = envSchema.parse({
  PORT: (process.env.PORT || '5000').trim(),
  NODE_ENV: normalizedNodeEnv,
  MONGODB_URI: (process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_krishna_gas').trim(),
  JWT_SECRET: rawJwtSecret || 'shree_krishna_gas_jwt_secret_dev_2026_secure',
  JWT_EXPIRES_IN: (process.env.JWT_EXPIRES_IN || '7d').trim(),
  OWNER_NAME: (process.env.OWNER_NAME || 'Shree Krishna Gas Owner').trim(),
  OWNER_MOBILE: (process.env.OWNER_MOBILE || '9876543210').trim(),
  OWNER_PASSWORD: (process.env.OWNER_PASSWORD || 'Owner@SKG2026!').trim(),
  AWS_REGION: (process.env.AWS_REGION || 'ap-south-1').trim(),
  AWS_S3_BUCKET: (process.env.AWS_S3_BUCKET || 'shree-krishna-gas-documents-prod').trim(),
  AWS_S3_ENDPOINT: (process.env.AWS_S3_ENDPOINT || '').trim(),
  S3_FORCE_PATH_STYLE: (process.env.S3_FORCE_PATH_STYLE || 'false').trim(),
  AWS_ACCESS_KEY_ID: (process.env.AWS_ACCESS_KEY_ID || 'mock-key').trim(),
  AWS_SECRET_ACCESS_KEY: (process.env.AWS_SECRET_ACCESS_KEY || 'mock-secret').trim(),
  S3_URL_EXPIRY_SECONDS: safeExpiry,
  CORS_ORIGIN: (process.env.CORS_ORIGIN || '*').trim(),
});
