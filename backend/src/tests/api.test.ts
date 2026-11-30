import request from 'supertest';
import mongoose from 'mongoose';
import ExcelJS from 'exceljs';
import { createApp } from '../app';
import { connectDB } from '../config/db';
import { seedDatabase } from '../scripts/seed';
import { Customer } from '../models/Customer';

let app: any;
let token: string;
let testCustomerId: string;
const testSuffix = Date.now().toString().slice(-6);

beforeAll(async () => {
  await connectDB();
  await seedDatabase();
  app = createApp();

  // Perform login to acquire JWT token
  const res = await request(app)
    .post('/api/auth/login')
    .send({ mobile: '9876543210', password: 'Owner@SKG2026!' });

  expect(res.status).toBe(200);
  expect(res.body.token).toBeDefined();
  token = res.body.token;
});

afterAll(async () => {
  // Clean up test customers
  await Customer.deleteMany({ 'gasConnectionDetails.connectionNumber': { $regex: /^GAS-TST-/ } });
  await Customer.deleteMany({ 'gasConnectionDetails.connectionNumber': { $regex: /^GAS-EXCEL-/ } });
  await mongoose.disconnect();
});

describe('1. Authentication Endpoints', () => {
  it('should reject invalid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ mobile: '9876543210', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should return authenticated owner profile', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.owner.mobile).toBe('9876543210');
  });

  it('should reject requests without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('2. Dashboard Endpoints', () => {
  it('should fetch live dashboard stats', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.stats).toBeDefined();
    expect(res.body.stats.totalCustomers).toBeGreaterThanOrEqual(5);
    expect(res.body.recentActivity).toBeDefined();
    expect(res.body.recentCustomers).toBeDefined();
  });
});

describe('3. Customer Management Endpoints', () => {
  it('should create a new customer with auto-generated SKG ID', async () => {
    const res = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Rameshwar Patidar',
        mobileNumber: '9827099887',
        address: {
          villageCity: 'Dewas',
          district: 'Dewas',
          state: 'Madhya Pradesh',
          pinCode: '455001',
        },
        gasConnectionDetails: {
          connectionNumber: `GAS-TST-${testSuffix}`,
          connectionType: 'Domestic 14.2kg',
          connectionStatus: 'Active',
          cylinderCount: 1,
          regulatorCount: 1,
        },
        status: 'Active',
      });

    expect(res.status).toBe(201);
    expect(res.body.customer.customerId).toMatch(/^SKG-\d+$/);
    expect(res.body.customer.fullName).toBe('Rameshwar Patidar');
    testCustomerId = res.body.customer.customerId;
  });

  it('should reject duplicate gas connection numbers', async () => {
    const res = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Another Customer',
        mobileNumber: '9988776655',
        address: {
          villageCity: 'Indore',
          district: 'Indore',
          state: 'Madhya Pradesh',
          pinCode: '452001',
        },
        gasConnectionDetails: {
          connectionNumber: `GAS-TST-${testSuffix}`, // Duplicate!
          connectionType: 'Domestic 14.2kg',
        },
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('already belongs to customer');
  });

  it('should fetch customers with pagination and document completion status', async () => {
    const res = await request(app)
      .get('/api/customers?page=1&limit=10')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.customers.length).toBeGreaterThan(0);
    expect(res.body.customers[0].documentStatus).toBeDefined();
    expect(res.body.pagination.total).toBeGreaterThanOrEqual(6);
  });

  it('should fetch customer profile with full document details', async () => {
    expect(testCustomerId).toBeDefined();
    const res = await request(app)
      .get(`/api/customers/${testCustomerId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.customer.customerId).toBe(testCustomerId);
    expect(res.body.documentStatus).toBeDefined();
  });

  it('should perform global search by name, ID or mobile', async () => {
    const res = await request(app)
      .get(`/api/customers/search?q=Rameshwar`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.customers.length).toBeGreaterThan(0);
    expect(res.body.customers[0].fullName).toBe('Rameshwar Patidar');
  });

  it('should soft-delete and restore a customer', async () => {
    // Soft delete
    const delRes = await request(app)
      .delete(`/api/customers/${testCustomerId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    // Verify customer is excluded from active list
    const checkDeleted = await Customer.findOne({ customerId: testCustomerId });
    expect(checkDeleted?.isDeleted).toBe(true);

    // Restore
    const restoreRes = await request(app)
      .post(`/api/customers/${testCustomerId}/restore`)
      .set('Authorization', `Bearer ${token}`);
    expect(restoreRes.status).toBe(200);

    const checkRestored = await Customer.findOne({ customerId: testCustomerId });
    expect(checkRestored?.isDeleted).toBe(false);
  });
});

describe('4. Document Management Endpoints', () => {
  let testDocId: string;

  it('should generate pre-signed upload URL', async () => {
    expect(testCustomerId).toBeDefined();
    const res = await request(app)
      .post('/api/documents/upload-url')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: testCustomerId,
        documentType: 'Aadhaar Front',
        category: 'Identity',
        originalFileName: 'aadhaar_card.jpg',
        mimeType: 'image/jpeg',
        fileSize: 320000,
      });

    expect(res.status).toBe(200);
    expect(res.body.uploadUrl).toBeDefined();
    expect(res.body.s3Key).toBeDefined();
    expect(res.body.s3Key).toContain(`agency/customers/${testCustomerId}/identity/`);
  });

  it('should confirm document upload and record in database', async () => {
    const res = await request(app)
      .post('/api/documents/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: testCustomerId,
        documentType: 'Aadhaar Front',
        category: 'Identity',
        s3Key: `agency/customers/${testCustomerId}/identity/test_aadhaar.jpg`,
        originalFileName: 'test_aadhaar.jpg',
        mimeType: 'image/jpeg',
        fileSize: 320000,
      });

    expect(res.status).toBe(201);
    expect(res.body.document.documentType).toBe('Aadhaar Front');
    expect(res.body.document.status).toBe('Uploaded');
    testDocId = String(res.body.document._id);
  });

  it('should generate pre-signed view URL', async () => {
    expect(testDocId).toBeDefined();
    const res = await request(app)
      .get(`/api/documents/${testDocId}/view-url`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.viewUrl).toBeDefined();
  });
});

describe('5. Excel Import Engine', () => {
  it('should inspect Excel file and preview rows with field mapping and duplicate checking', async () => {
    const uniqueExcelSuffix = Date.now().toString().slice(-5);
    const conn1 = `GAS-EXCEL-${uniqueExcelSuffix}-1`;
    const conn2 = `GAS-EXCEL-${uniqueExcelSuffix}-2`;

    // Create an in-memory sample Excel workbook with ExcelJS
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Customers');
    sheet.columns = [
      { header: 'Cust_Name', key: 'name', width: 20 },
      { header: 'Contact_No', key: 'mobile', width: 15 },
      { header: 'LPG_ID', key: 'connNo', width: 20 },
      { header: 'City', key: 'city', width: 15 },
    ];

    sheet.addRow({
      name: 'Excel Customer One',
      mobile: '9826111222',
      connNo: conn1,
      city: 'Indore',
    });
    sheet.addRow({
      name: 'Excel Customer Two',
      mobile: '9826333444',
      connNo: conn2,
      city: 'Ujjain',
    });

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

    const mapping = {
      fullName: 'Cust_Name',
      mobileNumber: 'Contact_No',
      connectionNumber: 'LPG_ID',
      villageCity: 'City',
    };

    // 1. Preview
    const previewRes = await request(app)
      .post('/api/import/preview')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', buffer, 'customers.xlsx')
      .field('mapping', JSON.stringify(mapping));

    expect(previewRes.status).toBe(200);
    expect(previewRes.body.totalRows).toBe(2);
    expect(previewRes.body.preview.validCount).toBe(2);

    // 2. Confirm Import
    const importRes = await request(app)
      .post('/api/import/confirm')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', buffer, 'customers.xlsx')
      .field('mapping', JSON.stringify(mapping));

    expect(importRes.status).toBe(200);
    expect(importRes.body.job.successfulRows).toBe(2);
    expect(importRes.body.job.status).toBe('completed');

    // Verify imported customers exist in database
    const importedCustomer = await Customer.findOne({
      'gasConnectionDetails.connectionNumber': conn1,
    });
    expect(importedCustomer).toBeDefined();
    expect(importedCustomer?.fullName).toBe('Excel Customer One');
    expect(importedCustomer?.customerId).toMatch(/^SKG-\d+$/);
  });
});
