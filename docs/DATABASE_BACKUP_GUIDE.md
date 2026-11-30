# Database Backup and Reliability Guide
## Project: Shree Krishna Gas Agency

To ensure zero data loss for the agency's 8,000 customers and thousands of identity documents, the system employs multi-layered backup and recovery mechanisms.

---

## 1. MongoDB Atlas Automated Backups
When deploying on MongoDB Atlas:
- **Cloud Backup**: Atlas takes continuous incremental snapshots (every 6 hours on dedicated clusters, daily on flex tiers).
- Retention: Configured for 7 to 30 days retention.
- Point-in-time recovery allows rolling back database state to any minute in the past 7 days.

---

## 2. Standalone Automated Database Backup CLI

The backend includes a dedicated backup engine that exports all agency collections:
- `owners`
- `customers`
- `customerDocuments`
- `documentTypes`
- `counters` (preserves atomic SKG customer ID sequence)
- `activityLogs`
- `importJobs`

### To Run an On-Demand Backup:
```bash
cd c:\projects\shree-krishna-gas-agency\backend
npm run backup
# or:
npx tsx src/scripts/backup.ts
```

Backups are created in `backend/backups/backup_YYYY-MM-DDTHH-mm-ss/` along with a verified `manifest.json` recording total document counts for each collection.

### To Restore from a Backup:
```bash
cd c:\projects\shree-krishna-gas-agency\backend
npx tsx src/scripts/restore.ts <path-to-backup-folder>
```

Example:
```bash
npx tsx src/scripts/restore.ts ./backups/backup_2026-11-25T10-50-46-158Z
```

---

## 3. Automated Daily Cron Backup (Linux Server)
On the production server, add a daily cron job:

```bash
crontab -e
```
Add:
```bash
0 2 * * * cd /opt/shree-krishna-gas-agency/backend && npx tsx src/scripts/backup.ts >> /var/log/skg_backup.log 2>&1
```

---

## 4. AWS S3 Document Reliability
- **Bucket Versioning**: Enabled on `shree-krishna-gas-documents-*` bucket. If a document is replaced or deleted, previous versions are preserved.
- **Server-Side Encryption**: AES-256 enabled at rest.
- **Cross-Region Replication** (Optional for disaster recovery): Can replicate to another AWS region (e.g. `ap-south-2` Hyderabad).
