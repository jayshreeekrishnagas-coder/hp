import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { Customer } from '../models/Customer';
import { CounterService } from '../services/counter.service';
import { ActivityService } from '../services/activity.service';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const FILE_1_PATH = String.raw`C:\Users\Dell\Downloads\pmuy aal costumer.csv`;
const FILE_2_PATH = String.raw`C:\Users\Dell\Downloads\pmuy ujjwala conecosan  jay shree krishna hp gas umarkhali.csv`;

/**
 * RFC-4180 compliant CSV parser handling quoted fields, embedded commas, and CRLF/LF.
 */
function parseCsv(filePath: string): Record<string, string>[] {
  let raw = fs.readFileSync(filePath, 'utf-8');
  if (raw.charCodeAt(0) === 0xfeff) {
    raw = raw.slice(1);
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < raw.length && raw[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r') {
        if (i + 1 < raw.length && raw[i + 1] === '\n') i++;
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  if (rows.length === 0) return [];
  const headers = rows[0];
  const records: Record<string, string>[] = [];

  for (let r = 1; r < rows.length; r++) {
    const vals = rows[r];
    if (vals.length === 1 && vals[0].trim() === '') continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = (vals[c] ?? '').trim();
    }
    records.push(obj);
  }

  return records;
}

function cleanMobile(val?: string): string {
  if (!val) return '';
  const cleaned = val.trim().replace(/^'+/, '').replace(/\D/g, '');
  return cleaned.length === 10 ? cleaned : '';
}

function parseDmyDate(val?: string): Date | undefined {
  if (!val) return undefined;
  const parts = val.trim().split('/');
  if (parts.length !== 3) return undefined;
  const [dd, mm, yyyy] = parts.map((p) => parseInt(p, 10));
  if (!dd || !mm || !yyyy || yyyy < 1950 || yyyy > 2100) return undefined;
  const d = new Date(Date.UTC(yyyy, mm - 1, dd));
  return isNaN(d.getTime()) ? undefined : d;
}

function toTitleCase(val: string): string {
  return val
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .trim();
}

const PIN_TYPO_MAP: Record<string, string> = {
  '45001': '451001',
  '45101': '451001',
  '45441': '451441',
  '41441': '451441',
  '0': '451001',
};

function parseAddress(rawAddr: string, deliveryArea?: string) {
  const cleanedFull = (rawAddr || '').replace(/\s+/g, ' ').trim();

  // Extract PIN (supports "PIN:-451441" or trailing 5-6 digits or trailing "0")
  let pinCode = '';
  const pinMatch = cleanedFull.match(/PIN\s*[:\-]*\s*(\d+)/i);
  if (pinMatch) {
    pinCode = pinMatch[1];
  } else {
    const tailMatch = cleanedFull.match(/(?:^|\s)(\d{5,6})\s*$/);
    if (tailMatch) {
      pinCode = tailMatch[1];
    } else if (/\b0\s*$/.test(cleanedFull)) {
      pinCode = '0';
    }
  }

  if (PIN_TYPO_MAP[pinCode]) {
    pinCode = PIN_TYPO_MAP[pinCode];
  }
  if (!/^[1-9][0-9]{5}$/.test(pinCode)) {
    pinCode = '451001';
  }

  // Strip trailing PIN marker and leading Samagra/ID tokens for parsing house/street/village
  let body = cleanedFull
    .replace(/PIN\s*[:\-]*\s*\d+\s*$/i, '')
    .replace(/\s+\d{5,6}\s*$/, '')
    .replace(/\s+0\s*$/, '')
    .trim();

  let houseNumber = '';
  const houseMatch = body.match(/^(\d{1,5})(?:\s+00)?\s+(.+)$/);
  if (houseMatch) {
    houseNumber = houseMatch[1];
    body = houseMatch[2].trim();
  }

  // Clean ID prefixes like "si*20131049*", "id*28553831*", "*si*20955306*", "SI*-----"
  let streetLocality = body
    .replace(/^\*?s?i\*[0-9\-]*\*?/i, '')
    .replace(/^id\*[0-9\-]*\*?/i, '')
    .replace(/^si[-]+\s*/i, '')
    .replace(/\[DHETH\]/gi, '')
    .replace(/[-*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Derive villageCity cleanly
  let villageCity = '';
  if (deliveryArea && deliveryArea.trim()) {
    villageCity = toTitleCase(deliveryArea.replace(/\*+/g, '').trim());
  } else {
    const tokens = streetLocality
      .split(/\s+/)
      .filter((t) => /[a-zA-Z]{2,}/.test(t) && !/^X\d+$/i.test(t));
    if (tokens.length > 0) {
      villageCity = toTitleCase(tokens[tokens.length - 1]);
    }
  }

  if (!villageCity) {
    villageCity = 'Khargone';
  }

  const district = 'Khargone';
  const state = 'Madhya Pradesh';

  return {
    houseNumber,
    streetLocality,
    villageCity,
    district,
    state,
    pinCode,
    fullAddress: cleanedFull || `${villageCity}, ${district}, ${state} - ${pinCode}`,
  };
}

async function run() {
  const isDryRun = process.argv.includes('--dry-run');

  console.log('[CSV Import] Reading CSV files...');
  const f1Rows = parseCsv(FILE_1_PATH);
  const f2Rows = parseCsv(FILE_2_PATH);
  console.log(`[CSV Import] File 1 rows: ${f1Rows.length}, File 2 rows: ${f2Rows.length}`);

  const f2ByConsumerNo = new Map<string, Record<string, string>>();
  for (const row of f2Rows) {
    const cno = (row['Consumerno'] || '').trim();
    if (cno) f2ByConsumerNo.set(cno, row);
  }

  const mergedMap = new Map<
    string,
    { f1?: Record<string, string>; f2?: Record<string, string> }
  >();

  for (const row of f1Rows) {
    const cno = (row['Consumer No '] || '').trim();
    if (!cno) continue;
    mergedMap.set(cno, { f1: row, f2: f2ByConsumerNo.get(cno) });
  }

  for (const row of f2Rows) {
    const cno = (row['Consumerno'] || '').trim();
    if (!cno) continue;
    if (!mergedMap.has(cno)) {
      mergedMap.set(cno, { f2: row });
    }
  }

  console.log(`[CSV Import] Merged unique Consumer Numbers: ${mergedMap.size}`);

  await connectDB();

  // Check existing non-deleted customers to make script safe and idempotent
  const existingCustomers = await Customer.find(
    { isDeleted: false },
    {
      'gasConnectionDetails.consumerNumber': 1,
      'gasConnectionDetails.connectionNumber': 1,
      'gasConnectionDetails.lpgId': 1,
    }
  ).lean();

  const existingConsumerNos = new Set<string>();
  const existingConnNos = new Set<string>();
  for (const c of existingCustomers) {
    if (c.gasConnectionDetails?.consumerNumber) {
      existingConsumerNos.add(c.gasConnectionDetails.consumerNumber.trim());
    }
    if (c.gasConnectionDetails?.connectionNumber) {
      existingConnNos.add(c.gasConnectionDetails.connectionNumber.trim());
    }
    if (c.gasConnectionDetails?.lpgId) {
      existingConnNos.add(c.gasConnectionDetails.lpgId.trim());
    }
  }

  const docsToInsert: any[] = [];
  let skippedExisting = 0;

  for (const [consumerNo, { f1, f2 }] of mergedMap.entries()) {
    const lpgId = (f1?.['LPG ID'] || '').trim();
    const connectionNumber = lpgId || consumerNo;

    if (existingConsumerNos.has(consumerNo) || existingConnNos.has(connectionNumber)) {
      skippedExisting++;
      continue;
    }

    const fullName = (f1?.['Consumer Name'] || f2?.['ConsumerName'] || '').trim() || `Customer ${consumerNo}`;

    const f1Mob = cleanMobile(f1?.['Mobile No']);
    const f2Mob = cleanMobile(f2?.['MobileNo']);
    const ivrs2Mob = cleanMobile(f1?.['IVRS No.2']);

    const mobileNumber = f1Mob || f2Mob || '';
    let alternateMobileNumber = '';
    if (ivrs2Mob && ivrs2Mob !== mobileNumber) {
      alternateMobileNumber = ivrs2Mob;
    } else if (f2Mob && mobileNumber && f2Mob !== mobileNumber) {
      alternateMobileNumber = f2Mob;
    }

    const deliveryAreaRaw = (f2?.['DeliveryArea'] || '').trim();
    const linkedDeliveryman = (f2?.['LinkedDeliveryman'] || '').trim();
    const consumerType = (f2?.['ConsumerType'] || '').trim() || (f1?.['SubNature Code']?.includes('PMUY') || f1?.['SubNature Code']?.includes('Ujjwala') ? 'PMUY' : '');

    const rawAddress = (f1?.['Consumer Address'] || f2?.['ConsumerAddress'] || '').trim();
    const address = parseAddress(rawAddress, deliveryAreaRaw);

    const consumerStatus = (f1?.['Consumer Status'] || 'Active').trim();
    const isBlocked = consumerStatus.toLowerCase().startsWith('blocked');
    const connectionStatus = isBlocked ? 'Suspended' : 'Active';

    const ekycStatus = (f1?.['EKYC Status'] || '').trim();
    const ekycDate = (f1?.['EKYC Date'] || '').trim();
    const isKycCompleted = (f1?.['Is KYC Completed'] || '').trim().toUpperCase() === 'Y';
    const ctcDateStr = (f1?.['CTC Date'] || '').trim();
    const connectionDate = parseDmyDate(ctcDateStr);

    let status: 'Active' | 'Inactive' | 'Pending KYC' = 'Active';
    if (isBlocked) {
      status = 'Inactive';
    } else if (ekycStatus.toLowerCase() === 'pending') {
      status = 'Pending KYC';
    }

    const subNatureCode = (f1?.['SubNature Code'] || '').trim();

    docsToInsert.push({
      fullName,
      mobileNumber,
      alternateMobileNumber,
      address,
      gasConnectionDetails: {
        connectionNumber,
        consumerNumber: consumerNo,
        lpgId,
        consumerStatus,
        subNatureCode,
        consumerType,
        deliveryArea: deliveryAreaRaw,
        linkedDeliveryman,
        connectionType: 'Ujjwala PMUY',
        connectionStatus,
        connectionDate,
        cylinderCount: 1,
        regulatorCount: 1,
      },
      kycDetails: {
        isKycCompleted,
        ekycStatus,
        ekycDate,
        maskedAadhar: (f1?.['MaskedAadhar'] || '').trim(),
        eligibleForSubsidy: (f1?.['Eligible For Subsidy'] || '').trim(),
        ctcFlag: (f1?.['CTC Flag'] || '').trim(),
        ctcDate: ctcDateStr,
        pfmsBeneficiaryId: (f1?.['PFMSBeneficiaryId'] || '').trim(),
        pfmsBeneficiaryType: (f1?.['PFMSBeneficiaryType'] || '').trim(),
        bankAccountNo: (f1?.['BankAccountNo'] || '').trim(),
        bankIfscCode: (f1?.['BankIFSCCode'] || '').trim(),
      },
      status,
      isDeleted: false,
    });
  }

  console.log(
    `[CSV Import] Ready to insert: ${docsToInsert.length}, skipped existing: ${skippedExisting}`
  );

  if (isDryRun) {
    console.log('[CSV Import] Dry run sample[0]:', JSON.stringify(docsToInsert[0], null, 2));
    const missingMob = docsToInsert.filter((d) => !d.mobileNumber).length;
    const f2Only = docsToInsert.find((d) => d.gasConnectionDetails.consumerNumber === '605854');
    console.log('[CSV Import] Dry run without mobileNumber:', missingMob);
    console.log('[CSV Import] Dry run 605854 (File 2 only):', JSON.stringify(f2Only, null, 2));
    await mongoose.disconnect();
    return;
  }

  if (docsToInsert.length === 0) {
    console.log('[CSV Import] Nothing new to insert.');
    await mongoose.disconnect();
    return;
  }

  // Allocate sequential SKG IDs atomically using CounterService (never SL No.)
  const customerIds = await CounterService.getNextCustomerIds(docsToInsert.length);
  for (let i = 0; i < docsToInsert.length; i++) {
    docsToInsert[i].customerId = customerIds[i];
  }

  const BATCH_SIZE = 500;
  let insertedTotal = 0;
  for (let i = 0; i < docsToInsert.length; i += BATCH_SIZE) {
    const batch = docsToInsert.slice(i, i + BATCH_SIZE);
    const res = await Customer.insertMany(batch, { ordered: true });
    insertedTotal += res.length;
    console.log(`[CSV Import] Inserted batch ${Math.floor(i / BATCH_SIZE) + 1}: ${insertedTotal}/${docsToInsert.length}`);
  }

  await ActivityService.log({
    actorId: 'system',
    action: 'EXCEL_IMPORT',
    entityType: 'Customer',
    entityId: 'CSV_BULK_IMPORT',
    description: `Bulk imported ${insertedTotal} PMUY customers from CSV files (IDs ${customerIds[0]} to ${customerIds[customerIds.length - 1]})`,
    metadata: {
      insertedCount: insertedTotal,
      skippedExisting,
      firstCustomerId: customerIds[0],
      lastCustomerId: customerIds[customerIds.length - 1],
    },
  });

  console.log(
    `[CSV Import] COMPLETE! Total inserted: ${insertedTotal} (${customerIds[0]} .. ${customerIds[customerIds.length - 1]})`
  );
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[CSV Import] FAILED:', err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
