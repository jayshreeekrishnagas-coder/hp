import { Response } from 'express';
import { ExcelService, FieldMapping } from '../services/excel.service';
import { ImportJob } from '../models/ImportJob';
import { AuthenticatedRequest } from '../middleware/auth';

export class ImportController {
  static async preview(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'No Excel file uploaded' });
        return;
      }

      const buffer = req.file.buffer;
      const { sheets, columns, totalRows } = await ExcelService.inspectWorkbook(buffer);

      let previewResult = null;
      if (req.body.mapping) {
        const mapping: FieldMapping =
          typeof req.body.mapping === 'string'
            ? JSON.parse(req.body.mapping)
            : req.body.mapping;

        previewResult = await ExcelService.preview(buffer, mapping, req.body.sheetName);
      }

      res.status(200).json({
        success: true,
        sheets,
        columns,
        totalRows,
        preview: previewResult,
      });
    } catch (error: any) {
      console.error('[ImportController.preview]', error);
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to inspect Excel workbook',
      });
    }
  }

  static async confirm(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'No Excel file uploaded' });
        return;
      }

      if (!req.body.mapping) {
        res.status(400).json({ success: false, message: 'Field mapping is required' });
        return;
      }

      const mapping: FieldMapping =
        typeof req.body.mapping === 'string'
          ? JSON.parse(req.body.mapping)
          : req.body.mapping;

      const importJob = await ExcelService.executeImport(
        req.file.buffer,
        mapping,
        req.file.originalname,
        req.owner?.id || 'system',
        req.body.sheetName
      );

      res.status(200).json({
        success: true,
        message: 'Import executed successfully',
        job: importJob,
      });
    } catch (error: any) {
      console.error('[ImportController.confirm]', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Import execution failed',
      });
    }
  }

  static async getJobs(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 10));
      const skip = (page - 1) * limit;

      const [jobs, total] = await Promise.all([
        ImportJob.find()
          .sort({ startedAt: -1 })
          .skip(skip)
          .limit(limit)
          .select('-errors')
          .lean(),
        ImportJob.countDocuments(),
      ]);

      res.status(200).json({
        success: true,
        jobs,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getJobById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const job = await ImportJob.findById(id);

      if (!job) {
        res.status(404).json({ success: false, message: 'Import job not found' });
        return;
      }

      res.status(200).json({ success: true, job });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async downloadErrorReport(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const job = await ImportJob.findById(id);

      if (!job) {
        res.status(404).json({ success: false, message: 'Import job not found' });
        return;
      }

      if (!job.failedRowDetails || job.failedRowDetails.length === 0) {
        res.status(400).json({
          success: false,
          message: 'This import job has no error rows to export',
        });
        return;
      }

      const buffer = await ExcelService.generateErrorReportWorkbook(job);

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=Import_Errors_${job._id}.xlsx`
      );
      res.send(buffer);
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: 'Failed to generate error report',
        error: error.message,
      });
    }
  }
}
