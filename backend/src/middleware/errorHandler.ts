import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { formatErrorMessage } from '../utils/formatError';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  console.error('[Error]', err);

  const message = formatErrorMessage(err, 'Internal Server Error');
  const statusCode = err.statusCode || (err.name === 'ValidationError' || err.name === 'ZodError' ? 400 : 500);

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.errors ? { errors: err.errors } : {}),
    ...(env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
  });
};
