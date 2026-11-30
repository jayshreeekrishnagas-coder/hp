# Backend API Documentation
## Project: Shree Krishna Gas Agency

Base URL: `http://<your-server-ip>:5000/api`  
Authentication: HTTP Bearer Token (`Authorization: Bearer <JWT>`)

---

## 1. Authentication Endpoints

### Login
`POST /api/auth/login`
- Body:
  ```json
  {
    "mobile": "9876543210",
    "password": "Owner@SKG2026!"
  }
  ```
- Response (200 OK):
  ```json
  {
    "success": true,
    "token": "eyJhbGciOi...",
    "owner": {
      "id": "67bda8...",
      "name": "Shree Krishna Gas Owner",
      "mobile": "9876543210",
      "lastLoginAt": "2026-11-25T10:00:00.000Z"
    }
  }
  ```

### Get Authenticated Owner
`GET /api/auth/me`
- Requires Authentication.

### Change Owner Password
`POST /api/auth/change-password`
- Body: `{ "currentPassword": "...", "newPassword": "..." }`

---

## 2. Dashboard Endpoints

### Get Live Agency Statistics
`GET /api/dashboard`
- Response:
  ```json
  {
    "success": true,
    "stats": {
      "totalCustomers": 8042,
      "recentlyAddedCustomers": 38,
      "addedThisMonth": 124,
      "totalUploadedDocuments": 24110,
      "completeCustomerProfiles": 7180,
      "pendingDocumentsCount": 862,
      "requiredDocumentTypesCount": 5
    },
    "recentActivity": [...],
    "recentCustomers": [...]
  }
  ```

---

## 3. Customer Management Endpoints

### Get Customers (Paginated, Filtered)
`GET /api/customers?page=1&limit=20&search=indore&status=Active&connectionType=Domestic 14.2kg`
- Returns customers with their live KYC document completion status.

### Get Customer Profile
`GET /api/customers/:id` (where `:id` is `SKG-10001` or MongoDB ObjectId)
- Returns customer details, verified documents, missing required documents, and completion percentage.

### Create Customer
`POST /api/customers`
- Body:
  ```json
  {
    "fullName": "Rameshwar Patidar",
    "mobileNumber": "9826012345",
    "address": {
      "villageCity": "Indore",
      "district": "Indore",
      "pinCode": "452001"
    },
    "gasConnectionDetails": {
      "connectionNumber": "GAS-IND-90112",
      "connectionType": "Domestic 14.2kg"
    }
  }
  ```
- Generates atomic `SKG-1000x` ID on server.

### Update Customer
`PUT /api/customers/:id`

### Soft Delete Customer
`DELETE /api/customers/:id`

### Restore Customer
`POST /api/customers/:id/restore`

### Instant Global Search
`GET /api/customers/search?q=9826`
- Fast search across customer name, SKG ID, mobile, and connection number.

---

## 4. Document Management Endpoints

### Request Pre-signed S3 Upload URL
`POST /api/documents/upload-url`
- Body:
  ```json
  {
    "customerId": "SKG-10001",
    "documentType": "Aadhaar Front",
    "category": "Identity",
    "originalFileName": "aadhaar.jpg",
    "mimeType": "image/jpeg",
    "fileSize": 450000
  }
  ```
- Returns `{ "uploadUrl": "https://s3.ap-south-1.amazonaws.com/...", "s3Key": "..." }`.

### Confirm Document Upload
`POST /api/documents/confirm`
- Confirms successful S3 upload, saves document record in MongoDB, increments version if replacement, logs audit event.

### Get Pre-signed Document View URL
`GET /api/documents/:id/view-url?download=false`
- Generates 15-minute temporary secure access URL for viewing or downloading.

### Delete / Archive Document
`DELETE /api/documents/:id`

### Dedicated Documents Overview
`GET /api/documents/all?page=1&limit=20&category=Identity`

---

## 5. Excel Batch Import Endpoints

### Inspect & Preview Excel
`POST /api/import/preview`
- Multipart form: `file` (.xlsx) + optional `mapping` (JSON).

### Confirm & Execute Import
`POST /api/import/confirm`
- Multipart form: `file` (.xlsx) + `mapping` (JSON).
- Atomically allocates customer IDs and inserts records in 100-row chunks.

### Download Failed Rows Error Report
`GET /api/import/jobs/:id/error-report`
- Returns downloadable `.xlsx` workbook containing failed rows and exact failure reasons.
