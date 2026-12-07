import { Request, Response, NextFunction, RequestHandler } from 'express';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<any>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = err instanceof AppError ? err.statusCode : err.status || 500;
  const isServerErr = statusCode >= 500;

  if (isServerErr) {
    console.error('[Server Error]', err);
  }

  // Handle Mongoose duplicate key error
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      error: `Duplicate value for ${field}. Record already exists.`,
      code: 'DUPLICATE_KEY',
    });
  }

  // Handle Multer errors
  if (err?.name === 'MulterError') {
    return res.status(400).json({
      error: err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds the 10MB size limit.' : err.message,
      code: 'UPLOAD_ERROR',
    });
  }

  return res.status(statusCode).json({
    error: isServerErr && process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Request failed',
    code: err.code || (isServerErr ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    ...(err.details ? { details: err.details } : {}),
  });
};
