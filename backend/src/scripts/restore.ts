import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { connectDB } from '../config/db';
import { Owner } from '../models/Owner';
import { Customer } from '../models/Customer';
import { CustomerDocument } from '../models/CustomerDocument';
import { DocumentType } from '../models/DocumentType';
import { Counter } from '../models/Counter';
import { ActivityLog } from '../models/ActivityLog';
import { ImportJob } from '../models/ImportJob';

export const restoreDatabase = async (backupFolder: string): Promise<void> => {
  if (!fs.existsSync(backupFolder)) {
    throw new Error(`Backup folder not found: ${backupFolder}`);
  }

  console.log(`[Restore] Restoring database from ${backupFolder}...`);

  const collections = [
    { name: 'owners', model: Owner },
    { name: 'customers', model: Customer },
    { name: 'customerDocuments', model: CustomerDocument },
    { name: 'documentTypes', model: DocumentType },
    { name: 'counters', model: Counter },
    { name: 'activityLogs', model: ActivityLog },
    { name: 'importJobs', model: ImportJob },
  ];

  for (const col of collections) {
    const filePath = path.join(backupFolder, `${col.name}.json`);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const docs = JSON.parse(raw);

      await (col.model as any).deleteMany({});
      if (docs.length > 0) {
        await (col.model as any).insertMany(docs, { ordered: false });
      }
      console.log(`[Restore] Restored ${docs.length} records into ${col.name}`);
    }
  }

  console.log('[Restore] Database restoration completed successfully!');
};

if (require.main === module) {
  const targetFolder = process.argv[2];
  if (!targetFolder) {
    console.error('Usage: tsx src/scripts/restore.ts <path-to-backup-folder>');
    process.exit(1);
  }

  connectDB().then(async () => {
    await restoreDatabase(targetFolder);
    await mongoose.disconnect();
    process.exit(0);
  });
}
