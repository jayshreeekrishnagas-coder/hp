import ExcelJS from 'exceljs';
import { Customer, ICustomer } from '../models/Customer';
import { ImportJob, IImportJob, IImportRowError } from '../models/ImportJob';
import { CounterService } from './counter.service';
import { ActivityService } from './activity.service';

export interface FieldMapping {
  fullName: string;
  mobileNumber: string;
  connectionNumber: string;
  consumerNumber?: string;
  connectionType?: string;
  connectionStatus?: string;
  houseNumber?: string;
  streetLocality?: string;
  villageCity?: string;
  district?: string;
  state?: string;
  pinCode?: string;
  alternateMobileNumber?: string;
  gender?: string;
  dateOfBirth?: string;
}

export interface PreviewRow {
  rowNumber: number;
  data: Record<string, any>;
  mappedData: {
    fullName: string;
    mobileNumber: string;
    connectionNumber: string;
    consumerNumber?: string;
    connectionType?: string;
    villageCity?: string;
    district?: string;
    state?: string;
    pinCode?: string;
  };
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export class ExcelService {
  /**
   * Reads an uploaded Excel file and returns detected sheets and columns
   */
  static async inspectWorkbook(buffer: Buffer): Promise<{
    sheets: string[];
    columns: string[];
    totalRows: number;
  }> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as any);

    const sheets = workbook.worksheets.map((ws) => ws.name);
    const firstSheet = workbook.worksheets[0];

    if (!firstSheet) {
      throw new Error('Excel workbook contains no sheets');
    }

    const headerRow = firstSheet.getRow(1);
    const columns: string[] = [];

    headerRow.eachCell((cell, colNumber) => {
      const val = cell.text?.trim() || `Column_${colNumber}`;
      columns.push(val);
    });

    const totalRows = Math.max(0, firstSheet.rowCount - 1);

    return { sheets, columns, totalRows };
  }

  /**
   * Previews the first 20 rows of the mapped Excel sheet with validation
   */
  static async preview(
    buffer: Buffer,
    mapping: FieldMapping,
    sheetName?: string
  ): Promise<{
    totalRows: number;
    previewRows: PreviewRow[];
    duplicateCount: number;
    validCount: number;
    invalidCount: number;
  }> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as any);

    const sheet = sheetName ? workbook.getWorksheet(sheetName) : workbook.worksheets[0];
    if (!sheet) {
      throw new Error('Specified sheet not found');
    }

    const headerRow = sheet.getRow(1);
    const headerIndexMap: Record<string, number> = {};

    headerRow.eachCell((cell, colNumber) => {
      const text = cell.text?.trim();
      if (text) {
        headerIndexMap[text] = colNumber;
      }
    });

    const totalRows = Math.max(0, sheet.rowCount - 1);
    const previewRows: PreviewRow[] = [];
    const seenConnectionNumbers = new Set<string>();
    let duplicateCount = 0;
    let validCount = 0;
    let invalidCount = 0;

    // Read first 20 data rows (rows 2 to 21)
    const maxPreview = Math.min(sheet.rowCount, 21);

    for (let r = 2; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const isWithinPreview = r <= maxPreview;

      const rawData: Record<string, any> = {};
      headerRow.eachCell((cell, colNumber) => {
        const header = cell.text?.trim() || `Col_${colNumber}`;
        const val = row.getCell(colNumber).value;
        rawData[header] = val !== null && val !== undefined ? String(val).trim() : '';
      });

      const fullName = (mapping.fullName ? rawData[mapping.fullName] : '')?.trim() || '';
      const mobileNumber = (mapping.mobileNumber ? rawData[mapping.mobileNumber] : '')
        ?.replace(/[^0-9]/g, '')
        ?.trim() || '';
      const connectionNumber = (mapping.connectionNumber ? rawData[mapping.connectionNumber] : '')?.trim() || '';

      const errors: string[] = [];
      const warnings: string[] = [];

      if (!fullName) errors.push('Customer Name is required');
      if (!mobileNumber) {
        errors.push('Mobile Number is required');
      } else if (mobileNumber.length !== 10) {
        errors.push(`Mobile Number must be 10 digits (got: ${mobileNumber})`);
      }

      if (!connectionNumber) {
        errors.push('Gas Connection Number is required');
      } else if (seenConnectionNumbers.has(connectionNumber)) {
        errors.push(`Duplicate Connection Number in Excel: ${connectionNumber}`);
        duplicateCount++;
      } else {
        seenConnectionNumbers.add(connectionNumber);
      }

      const isValid = errors.length === 0;
      if (isValid) validCount++;
      else invalidCount++;

      if (isWithinPreview) {
        previewRows.push({
          rowNumber: r,
          data: rawData,
          mappedData: {
            fullName,
            mobileNumber,
            connectionNumber,
            consumerNumber: mapping.consumerNumber ? rawData[mapping.consumerNumber] : '',
            connectionType: (mapping.connectionType ? rawData[mapping.connectionType] : '') || 'Domestic 14.2kg',
            villageCity: (mapping.villageCity ? rawData[mapping.villageCity] : '') || 'Local City',
            district: (mapping.district ? rawData[mapping.district] : '') || 'Local District',
            state: (mapping.state ? rawData[mapping.state] : '') || 'Madhya Pradesh',
            pinCode: (mapping.pinCode ? rawData[mapping.pinCode] : '') || '450001',
          },
          isValid,
          errors,
          warnings,
        });
      }
    }

    return {
      totalRows,
      previewRows,
      duplicateCount,
      validCount,
      invalidCount,
    };
  }

  /**
   * Executes batch import of verified records with atomic IDs and duplicate checking
   */
  static async executeImport(
    buffer: Buffer,
    mapping: FieldMapping,
    originalFileName: string,
    actorId: string,
    sheetName?: string
  ): Promise<IImportJob> {
    const importJob = await ImportJob.create({
      originalFileName,
      status: 'in_progress',
      startedAt: new Date(),
    });

    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as any);

      const sheet = sheetName ? workbook.getWorksheet(sheetName) : workbook.worksheets[0];
      if (!sheet) {
        throw new Error('Sheet not found for import');
      }

      const headerRow = sheet.getRow(1);
      const totalRows = Math.max(0, sheet.rowCount - 1);
      importJob.totalRows = totalRows;

      const validRowsToInsert: any[] = [];
      const errors: IImportRowError[] = [];
      let duplicateRows = 0;

      // Extract existing connection numbers to prevent duplicates
      const existingConnections = new Set(
        (await Customer.find({ isDeleted: false }, { 'gasConnectionDetails.connectionNumber': 1 })).map(
          (c) => c.gasConnectionDetails?.connectionNumber
        )
      );

      const seenExcelConnections = new Set<string>();

      for (let r = 2; r <= sheet.rowCount; r++) {
        const row = sheet.getRow(r);
        const rawData: Record<string, any> = {};

        headerRow.eachCell((cell, colNumber) => {
          const header = cell.text?.trim() || `Col_${colNumber}`;
          const val = row.getCell(colNumber).value;
          rawData[header] = val !== null && val !== undefined ? String(val).trim() : '';
        });

        const fullName = (mapping.fullName ? rawData[mapping.fullName] : '')?.trim() || '';
        const mobileNumber = (mapping.mobileNumber ? rawData[mapping.mobileNumber] : '')
          ?.replace(/[^0-9]/g, '')
          ?.trim() || '';
        const connectionNumber = (mapping.connectionNumber ? rawData[mapping.connectionNumber] : '')?.trim() || '';

        // Validation
        if (!fullName) {
          errors.push({ rowNumber: r, reason: 'Full Name is missing' });
          continue;
        }
        if (!mobileNumber || mobileNumber.length !== 10) {
          errors.push({
            rowNumber: r,
            mobileNumber,
            reason: 'Invalid 10-digit mobile number',
          });
          continue;
        }
        if (!connectionNumber) {
          errors.push({ rowNumber: r, reason: 'Gas Connection Number is missing' });
          continue;
        }

        if (seenExcelConnections.has(connectionNumber)) {
          duplicateRows++;
          errors.push({
            rowNumber: r,
            gasConnectionNumber: connectionNumber,
            reason: 'Duplicate Connection Number in import file',
          });
          continue;
        }
        seenExcelConnections.add(connectionNumber);

        if (existingConnections.has(connectionNumber)) {
          duplicateRows++;
          errors.push({
            rowNumber: r,
            gasConnectionNumber: connectionNumber,
            reason: 'Connection Number already exists in database',
          });
          continue;
        }

        validRowsToInsert.push({
          rowNumber: r,
          fullName,
          mobileNumber,
          alternateMobileNumber: mapping.alternateMobileNumber ? rawData[mapping.alternateMobileNumber] : '',
          gender: mapping.gender ? rawData[mapping.gender] : undefined,
          address: {
            houseNumber: mapping.houseNumber ? rawData[mapping.houseNumber] : '',
            streetLocality: mapping.streetLocality ? rawData[mapping.streetLocality] : '',
            villageCity: (mapping.villageCity ? rawData[mapping.villageCity] : '') || 'Agency City',
            district: (mapping.district ? rawData[mapping.district] : '') || 'Agency District',
            state: (mapping.state ? rawData[mapping.state] : '') || 'Madhya Pradesh',
            pinCode: (mapping.pinCode ? rawData[mapping.pinCode] : '') || '450001',
          },
          gasConnectionDetails: {
            connectionNumber,
            consumerNumber: mapping.consumerNumber ? rawData[mapping.consumerNumber] : '',
            connectionType: (mapping.connectionType ? rawData[mapping.connectionType] : '') || 'Domestic 14.2kg',
            connectionStatus: 'Active',
            cylinderCount: 1,
            regulatorCount: 1,
          },
          status: 'Active',
          isDeleted: false,
        });
      }

      // Generate atomic sequential Customer IDs
      const generatedIds = await CounterService.getNextCustomerIds(validRowsToInsert.length);

      // Prepare batch inserts in chunks of 100
      const CHUNK_SIZE = 100;
      let insertedCount = 0;

      for (let i = 0; i < validRowsToInsert.length; i += CHUNK_SIZE) {
        const chunk = validRowsToInsert.slice(i, i + CHUNK_SIZE);
        const docs = chunk.map((item, index) => {
          const customerId = generatedIds[i + index];
          return {
            ...item,
            customerId,
          };
        });

        await Customer.insertMany(docs, { ordered: false });
        insertedCount += docs.length;
      }

      importJob.successfulRows = insertedCount;
      importJob.failedRows = errors.length;
      importJob.duplicateRows = duplicateRows;
      importJob.failedRowDetails = errors;
      importJob.status = 'completed';
      importJob.completedAt = new Date();
      importJob.summary = `Import completed. ${insertedCount} imported successfully, ${errors.length} failed, ${duplicateRows} duplicates.`;

      await importJob.save();

      await ActivityService.log({
        actorId,
        action: 'EXCEL_IMPORT',
        entityType: 'ImportJob',
        entityId: String(importJob._id),
        description: `Imported ${insertedCount} customers from Excel (${originalFileName})`,
        metadata: {
          totalRows,
          successfulRows: insertedCount,
          failedRows: errors.length,
          duplicateRows,
        },
      });

      return importJob;
    } catch (err: any) {
      importJob.status = 'failed';
      importJob.completedAt = new Date();
      importJob.summary = `Import failed: ${err.message}`;
      await importJob.save();
      throw err;
    }
  }

  /**
   * Generates a downloadable Excel workbook containing failed rows and failure reasons
   */
  static async generateErrorReportWorkbook(importJob: any): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Failed Rows Report');

    sheet.columns = [
      { header: 'Row #', key: 'rowNumber', width: 10 },
      { header: 'Gas Connection Number', key: 'gasConnectionNumber', width: 25 },
      { header: 'Mobile Number', key: 'mobileNumber', width: 18 },
      { header: 'Customer ID', key: 'customerId', width: 18 },
      { header: 'Failure Reason', key: 'reason', width: 45 },
    ];

    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD64545' }, // Error red
    };

    for (const err of importJob.failedRowDetails || []) {
      sheet.addRow({
        rowNumber: err.rowNumber,
        gasConnectionNumber: err.gasConnectionNumber || '-',
        mobileNumber: err.mobileNumber || '-',
        customerId: err.customerId || '-',
        reason: err.reason,
      });
    }

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}
