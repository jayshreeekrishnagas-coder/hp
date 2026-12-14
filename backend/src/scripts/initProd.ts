import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { connectDB } from '../config/db';
import { Owner } from '../models/Owner';
import { Counter } from '../models/Counter';
import { DocumentType } from '../models/DocumentType';
import { ActivityLog } from '../models/ActivityLog';

/**
 * Clean production database initialization:
 * Creates Counter (SKG-10001), Owner account, and 12 standard DocumentTypes
 * without inserting sample/dummy customer records.
 */
async function initDatabase(): Promise<void> {
  console.log('[Init] Initializing database:', env.MONGODB_URI.replace(/\/\/.*@/, '//***@'));
  await connectDB();

  // 1. Initialize Customer ID Counter
  const counter = await Counter.findOne({ counterName: 'customerId' });
  if (!counter) {
    await Counter.create({ counterName: 'customerId', sequenceValue: 10000 });
    console.log('[Init] Counter created at 10000 (First customer ID will be SKG-10001)');
  } else {
    console.log(`[Init] Counter already exists at ${counter.sequenceValue}`);
  }

  // 2. Initialize Owner account
  const ownerMobile = env.OWNER_MOBILE || '9876543210';
  let owner = await Owner.findOne({ mobile: ownerMobile });
  if (!owner) {
    const passwordHash = await bcrypt.hash(env.OWNER_PASSWORD || 'Owner@SKG2026!', 10);
    owner = await Owner.create({
      name: env.OWNER_NAME || 'Shree Krishna Gas Owner',
      mobile: ownerMobile,
      passwordHash,
      isActive: true,
    });
    console.log(`[Init] Owner account created: ${owner.name} (${owner.mobile})`);
  } else {
    console.log(`[Init] Owner account already exists: ${owner.name} (${owner.mobile})`);
  }

  // 3. Initialize Standard Document Types (12 types)
  const defaultTypes = [
    {
      name: 'Aadhaar Front',
      category: 'Identity',
      isRequired: true,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 1,
      description: 'Front side of government Aadhaar card with photo and name',
    },
    {
      name: 'Aadhaar Back',
      category: 'Identity',
      isRequired: true,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 2,
      description: 'Back side of Aadhaar card containing address',
    },
    {
      name: 'Samagra ID',
      category: 'Identity',
      isRequired: true,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 3,
      description: 'Madhya Pradesh Samagra Family/Member ID certificate',
    },
    {
      name: 'Other Identity Proof',
      category: 'Identity',
      isRequired: false,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 4,
      description: 'Voter ID, PAN Card, Driving License or Passport',
    },
    {
      name: 'Address Proof',
      category: 'Address Proof',
      isRequired: true,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 5,
      description: 'Electricity bill, Ration card, or Rent agreement',
    },
    {
      name: 'Other Address Document',
      category: 'Address Proof',
      isRequired: false,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 6,
      description: 'Supporting residence verification documents',
    },
    {
      name: 'KYC Form',
      category: 'Agency Documents',
      isRequired: true,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 7,
      description: 'Official LPG Customer Verification KYC form signed by customer',
    },
    {
      name: 'Declaration Form',
      category: 'Agency Documents',
      isRequired: false,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 8,
      description: 'Customer declaration and subsidy status declaration',
    },
    {
      name: 'Customer Application Form',
      category: 'Agency Documents',
      isRequired: false,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 9,
      description: 'Original gas connection registration form',
    },
    {
      name: 'Agency Agreement / Other Agency Form',
      category: 'Agency Documents',
      isRequired: false,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 10,
      description: 'Equipment loan agreement and terms',
    },
    {
      name: 'Additional Documents',
      category: 'Other',
      isRequired: false,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 11,
      description: 'Any supplementary verification documents',
    },
    {
      name: 'Miscellaneous Documents',
      category: 'Other',
      isRequired: false,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
      displayOrder: 12,
      description: 'General correspondence and receipts',
    },
  ];

  for (const doc of defaultTypes) {
    await DocumentType.findOneAndUpdate({ name: doc.name }, { $setOnInsert: doc }, { upsert: true });
  }
  console.log('[Init] 12 Standard Document Types initialized.');

  await ActivityLog.create({
    actorId: String(owner._id),
    action: 'LOGIN_SUCCESS',
    entityType: 'Owner',
    entityId: String(owner._id),
    description: 'Database initialized cleanly for Shree Krishna Gas Agency',
    timestamp: new Date(),
  });

  await mongoose.disconnect();
  console.log('[Init] Initialization complete!');
}

initDatabase().catch((err) => {
  console.error('[Init] Failed:', err);
  process.exit(1);
});
