# AWS S3 Private Document Vault Setup Guide
## Project: Shree Krishna Gas Agency

This guide details the exact AWS configuration required to host the private, encrypted document repository for **Shree Krishna Gas Agency** in the Mumbai region (`ap-south-1`).

---

## 1. Bucket Creation

1. Log in to the [AWS Management Console](https://console.aws.amazon.com/s3).
2. Select Region: **Asia Pacific (Mumbai) ap-south-1**.
3. Click **Create bucket**.
4. **Bucket name**: `shree-krishna-gas-documents-<unique-suffix>` (e.g. `shree-krishna-gas-documents-2026`).
5. **AWS Region**: `ap-south-1`.

---

## 2. Public Access Settings (Strictly Block All)

Under **Block Public Access settings for this bucket**:
- [x] **Block *all* public access** (Ensures all 4 checkboxes are selected):
  - [x] Block public access to buckets and objects granted through *new* access control lists (ACLs)
  - [x] Block public access to buckets and objects granted through *any* access control lists (ACLs)
  - [x] Block public access to buckets and objects granted through *new* public bucket or access point policies
  - [x] Block public access to buckets and objects granted through *any* public bucket or access point policies

> **CRITICAL**: No identity documents (Aadhaar, Samagra ID, etc.) must ever be publicly reachable. All access is strictly granted via short-lived backend presigned URLs (15-minute expiration).

---

## 3. Bucket Encryption

Under **Default encryption**:
- **Encryption type**: Server-side encryption with Amazon S3 managed keys (SSE-S3) or AWS Key Management Service (AWS KMS).
- **Bucket Key**: Enable.

---

## 4. Bucket Versioning & Lifecycle Rules

1. Enable **Bucket Versioning** to safeguard documents against accidental deletion or replacement.
2. Configure **Lifecycle Rules**:
   - Rule Name: `ArchiveOldVersions`
   - Apply to: Noncurrent versions of objects.
   - Transition noncurrent versions to **Glacier Flexible Retrieval** after 90 days.
   - Expire noncurrent versions after 365 days.

---

## 5. Bucket CORS Configuration

To allow direct client-to-S3 uploads from the Android app via pre-signed PUT URLs:

Go to **Permissions** -> **Cross-origin resource sharing (CORS)** and paste:

```json
[
  {
    "AllowedHeaders": [
      "*"
    ],
    "AllowedMethods": [
      "PUT",
      "GET",
      "HEAD"
    ],
    "AllowedOrigins": [
      "*"
    ],
    "ExposeHeaders": [
      "ETag"
    ],
    "MaxAgeSeconds": 3000
  }
]
```

---

## 6. S3 Key Structure

The backend organizes documents into structured, safe folders using auto-generated UUIDs rather than untrusted client filenames:

```
agency/
  customers/
    SKG-10001/
      profile/
        a4f9b2c1_1740000000.jpg
      identity/
        d7e3a1f4_1740000000.jpg
      address/
        b1c2d3e4_1740000000.pdf
      agency-forms/
        f5e6d7c8_1740000000.pdf
      other/
```

---

## 7. IAM Least-Privilege Policy

Create an IAM Policy named `ShreeKrishnaGasAgencyS3Policy`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowS3ActionsOnAgencyBucket",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:HeadObject"
      ],
      "Resource": "arn:aws:s3:::shree-krishna-gas-documents-*/*"
    }
  ]
}
```

Attach this policy to the IAM user or EC2 Instance Role running the Node.js backend.
