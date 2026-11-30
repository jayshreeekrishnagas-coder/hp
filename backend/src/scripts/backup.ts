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

export const backupDatabase = async (outputDir?: string): Promise<string> => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFolder = outputDir || path.join(__dirname, `../../backups/backup_${timestamp}`);

  if (!fs.existsSync(backupFolder)) {
    fs.mkdirSync(backupFolder, { recursive: true });
  }

  console.log(`[Backup] Starting database export to ${backupFolder}...`);

  const collections = [
    { name: 'owners', model: Owner },
    { name: 'customers', model: Customer },
    { name: 'customerDocuments', model: CustomerDocument },
    { name: 'documentTypes', model: DocumentType },
    { name: 'counters', model: Counter },
    { name: 'activityLogs', model: ActivityLog },
    { name: 'importJobs', model: ImportJob },
  ];

  const manifest: Record<string, any> = {
    agency: 'Shree Krishna Gas Agency',
    timestamp: new Date().toISOString(),
    collections: {},
  };

  for (const col of collections) {
    const data = await (col.model as any).find().lean();
    const filePath = path.join(backupFolder, `${col.name}.json`);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    manifest.collections[col.name] = data.length;
    console.log(`[Backup] Exported ${data.length} records from ${col.name}`);
  }

  fs.writeFileSync(path.join(backupFolder, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log('[Backup] Database backup completed successfully!');
  return backupFolder;
};

if (require.main === module) {
  connectDB().then(async () => {
    await backupDatabase();
    await mongoose.disconnect();
    process.exit(0);
  });
}
