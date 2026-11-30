import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { connectDB } from '../config/db';
import { Owner } from '../models/Owner';
import { Counter } from '../models/Counter';
import { DocumentType } from '../models/DocumentType';
import { Customer } from '../models/Customer';
import { CustomerDocument } from '../models/CustomerDocument';
import { ActivityLog } from '../models/ActivityLog';

export const seedDatabase = async (): Promise<void> => {
  console.log('[Seed] Starting database initialization...');

  // 1. Initialize Counter
  const counter = await Counter.findOne({ counterName: 'customerId' });
  if (!counter) {
    await Counter.create({ counterName: 'customerId', sequenceValue: 10000 });
    console.log('[Seed] Counter initialized at 10000 (Next will be SKG-10001)');
  }

  // 2. Initialize Owner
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
    console.log(`[Seed] Owner account created: ${owner.name} (${owner.mobile})`);
  } else {
    console.log(`[Seed] Owner account already exists: ${owner.name} (${owner.mobile})`);
  }

  // 3. Initialize Standard Document Types
  const defaultTypes = [
    // Identity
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
    // Address Proof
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
    // Agency Documents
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
    // Other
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
  console.log('[Seed] Default Document Types initialized (12 types)');

  // 4. Seed initial sample customers if none exist
  const customerCount = await Customer.countDocuments();
  if (customerCount === 0) {
    const sampleCustomers = [
      {
        customerId: 'SKG-10001',
        fullName: 'Rajesh Kumar Sharma',
        mobileNumber: '9826012345',
        alternateMobileNumber: '9425012345',
        dateOfBirth: new Date('1985-06-15'),
        gender: 'Male',
        address: {
          houseNumber: '124',
          streetLocality: 'Station Road, Ward 4',
          villageCity: 'Indore',
          district: 'Indore',
          state: 'Madhya Pradesh',
          pinCode: '452001',
          fullAddress: '124, Station Road, Ward 4, Indore, MP - 452001',
        },
        gasConnectionDetails: {
          connectionNumber: 'GAS-IND-90112',
          consumerNumber: 'CON-45129',
          connectionType: 'Domestic 14.2kg',
          connectionStatus: 'Active',
          connectionDate: new Date('2022-03-10'),
          cylinderCount: 1,
          regulatorCount: 1,
          agencyNotes: 'Regular monthly booking customer',
        },
        status: 'Active',
        isDeleted: false,
      },
      {
        customerId: 'SKG-10002',
        fullName: 'Sunita Devi Verma',
        mobileNumber: '9893054321',
        dateOfBirth: new Date('1990-11-22'),
        gender: 'Female',
        address: {
          houseNumber: '45-B',
          streetLocality: 'Near Ram Mandir, Anand Nagar',
          villageCity: 'Ujjain',
          district: 'Ujjain',
          state: 'Madhya Pradesh',
          pinCode: '456001',
          fullAddress: '45-B, Near Ram Mandir, Anand Nagar, Ujjain, MP - 456001',
        },
        gasConnectionDetails: {
          connectionNumber: 'GAS-UJJ-88231',
          consumerNumber: 'CON-33210',
          connectionType: 'Ujjwala PMUY',
          connectionStatus: 'Active',
          connectionDate: new Date('2023-01-15'),
          cylinderCount: 1,
          regulatorCount: 1,
          agencyNotes: 'PMUY subsidized connection',
        },
        status: 'Active',
        isDeleted: false,
      },
      {
        customerId: 'SKG-10003',
        fullName: 'Mahesh Chandra Joshi',
        mobileNumber: '9752098765',
        gender: 'Male',
        address: {
          houseNumber: 'Plot 78',
          streetLocality: 'Sector 2, Pithampur Industrial Area',
          villageCity: 'Dhar',
          district: 'Dhar',
          state: 'Madhya Pradesh',
          pinCode: '454775',
          fullAddress: 'Plot 78, Sector 2, Pithampur Industrial Area, Dhar, MP - 454775',
        },
        gasConnectionDetails: {
          connectionNumber: 'GAS-COM-77610',
          consumerNumber: 'CON-99411',
          connectionType: 'Commercial 19kg',
          connectionStatus: 'Active',
          connectionDate: new Date('2021-08-05'),
          cylinderCount: 2,
          regulatorCount: 2,
          agencyNotes: 'Commercial canteen supply',
        },
        status: 'Active',
        isDeleted: false,
      },
      {
        customerId: 'SKG-10004',
        fullName: 'Pooja Patidar',
        mobileNumber: '9926088123',
        gender: 'Female',
        address: {
          houseNumber: '12',
          streetLocality: 'Main Bazaar',
          villageCity: 'Dewas',
          district: 'Dewas',
          state: 'Madhya Pradesh',
          pinCode: '455001',
          fullAddress: '12, Main Bazaar, Dewas, MP - 455001',
        },
        gasConnectionDetails: {
          connectionNumber: 'GAS-DEW-55412',
          consumerNumber: 'CON-22119',
          connectionType: 'Domestic 14.2kg',
          connectionStatus: 'Pending Verification',
          connectionDate: new Date('2026-02-10'),
          cylinderCount: 1,
          regulatorCount: 1,
          agencyNotes: 'New connection pending KYC verification',
        },
        status: 'Pending KYC',
        isDeleted: false,
      },
      {
        customerId: 'SKG-10005',
        fullName: 'Gopal Krishna Yadav',
        mobileNumber: '9827033445',
        gender: 'Male',
        address: {
          houseNumber: '89',
          streetLocality: 'Krishna Nagar',
          villageCity: 'Indore',
          district: 'Indore',
          state: 'Madhya Pradesh',
          pinCode: '452010',
          fullAddress: '89, Krishna Nagar, Indore, MP - 452010',
        },
        gasConnectionDetails: {
          connectionNumber: 'GAS-IND-11029',
          consumerNumber: 'CON-77621',
          connectionType: 'Domestic 14.2kg',
          connectionStatus: 'Active',
          connectionDate: new Date('2020-05-18'),
          cylinderCount: 1,
          regulatorCount: 1,
        },
        status: 'Active',
        isDeleted: false,
      },
    ];

    await Customer.insertMany(sampleCustomers);
    await Counter.findOneAndUpdate({ counterName: 'customerId' }, { sequenceValue: 10005 });
    console.log('[Seed] Seeded 5 initial sample customers (SKG-10001 to SKG-10005)');

    // Seed sample documents for SKG-10001
    await CustomerDocument.create([
      {
        customerId: 'SKG-10001',
        documentType: 'Aadhaar Front',
        documentCategory: 'Identity',
        s3Key: 'agency/customers/SKG-10001/identity/aadhaar_front_sample.jpg',
        originalFileName: 'aadhaar_front.jpg',
        mimeType: 'image/jpeg',
        fileSize: 450200,
        uploadedAt: new Date(),
        uploadedBy: 'Owner',
        version: 1,
        status: 'Uploaded',
      },
      {
        customerId: 'SKG-10001',
        documentType: 'Aadhaar Back',
        documentCategory: 'Identity',
        s3Key: 'agency/customers/SKG-10001/identity/aadhaar_back_sample.jpg',
        originalFileName: 'aadhaar_back.jpg',
        mimeType: 'image/jpeg',
        fileSize: 432100,
        uploadedAt: new Date(),
        uploadedBy: 'Owner',
        version: 1,
        status: 'Uploaded',
      },
      {
        customerId: 'SKG-10001',
        documentType: 'Samagra ID',
        documentCategory: 'Identity',
        s3Key: 'agency/customers/SKG-10001/identity/samagra_id_sample.pdf',
        originalFileName: 'samagra_family_id.pdf',
        mimeType: 'application/pdf',
        fileSize: 685000,
        uploadedAt: new Date(),
        uploadedBy: 'Owner',
        version: 1,
        status: 'Uploaded',
      },
      {
        customerId: 'SKG-10001',
        documentType: 'Address Proof',
        documentCategory: 'Address Proof',
        s3Key: 'agency/customers/SKG-10001/address/electricity_bill.pdf',
        originalFileName: 'electricity_bill.pdf',
        mimeType: 'application/pdf',
        fileSize: 520000,
        uploadedAt: new Date(),
        uploadedBy: 'Owner',
        version: 1,
        status: 'Uploaded',
      },
      {
        customerId: 'SKG-10001',
        documentType: 'KYC Form',
        documentCategory: 'Agency Documents',
        s3Key: 'agency/customers/SKG-10001/agency-forms/signed_kyc.pdf',
        originalFileName: 'signed_kyc.pdf',
        mimeType: 'application/pdf',
        fileSize: 812000,
        uploadedAt: new Date(),
        uploadedBy: 'Owner',
        version: 1,
        status: 'Uploaded',
      },
    ]);
    console.log('[Seed] Seeded verified KYC documents for SKG-10001 (100% complete)');
  }

  // 5. Initial Activity Log
  await ActivityLog.create({
    actorId: String(owner._id),
    action: 'LOGIN_SUCCESS',
    entityType: 'Owner',
    entityId: String(owner._id),
    description: 'Database initialized for Shree Krishna Gas Agency',
    timestamp: new Date(),
  });

  console.log('[Seed] Database initialization complete!');
};

if (require.main === module) {
  connectDB().then(async () => {
    await seedDatabase();
    await mongoose.disconnect();
    process.exit(0);
  });
}
