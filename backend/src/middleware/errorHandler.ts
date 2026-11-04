import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { sendError } from '../utils/response.js';

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Operational AppError (4xx client errors)
  if (err instanceof AppError) {
    if (err.statusCode < 500) {
      logger.warn(`Client ${err.statusCode} on ${req.method} ${req.originalUrl}: ${err.message}`);
    } else {
      logger.error(`AppError ${err.statusCode} on ${req.method} ${req.originalUrl}: ${err.message}`, {
        stack: err.stack,
        details: err.details,
      });
    }
    return sendError(res, err.message, err.statusCode, err.details);
  }

  // MongoDB duplicate key error (code 11000)
  if (err.name === 'MongoServerError' && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return sendError(
      res,
      `A record with this ${field} already exists.`,
      409,
      { field, value: err.keyValue ? err.keyValue[field] : undefined },
      'DUPLICATE_KEY_ERROR'
    );
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e: any) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, 'Database validation failed', 400, details, 'MONGOOSE_VALIDATION_ERROR');
  }

  // Mongoose CastError (e.g. invalid ObjectId)
  if (err.name === 'CastError') {
    return sendError(res, `Invalid format for field: ${err.path}`, 400, undefined, 'CAST_ERROR');
  }

  // Catch-all internal 500 error
  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}: ${err.message}`, {
    stack: err.stack,
  });

  const message =
    process.env.NODE_ENV === 'production'
      ? 'An unexpected internal error occurred. Please try again later.'
      : err.message || 'Internal Server Error';

  return sendError(res, message, 500, undefined, 'INTERNAL_SERVER_ERROR');
}
