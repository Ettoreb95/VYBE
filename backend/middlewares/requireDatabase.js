import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

const DB_OPTIONAL_PATHS = [
  '/api/health',
  '/api/v1/health',
  '/api/v1/health/db',
  '/api/v1/health/deep',
  '/api/v1/auth/csrf-token',
  '/health/deep',
  '/metrics',
  '/api/csp-report',
  '/api-docs',
  '/public',
  '/.well-known/security.txt',
];

const DB_OPTIONAL_PREFIXES = ['/api/v1/health/', '/api-docs/', '/public/'];

const isDatabaseOptionalPath = (path) => {
  if (!path) return false;
  if (DB_OPTIONAL_PATHS.includes(path)) return true;
  return DB_OPTIONAL_PREFIXES.some((prefix) => path.startsWith(prefix));
};

export const requireDatabase = (req, _res, next) => {
  if (isDatabaseOptionalPath(req.path)) return next();

  if (mongoose.connection.readyState !== 1) {
    return next(
      new AppError(
        'Database unavailable. Retry when MongoDB is connected.',
        503,
        ErrorCodes.SERVICE_UNAVAILABLE || 'SERVICE_UNAVAILABLE',
      ),
    );
  }

  return next();
};

export default requireDatabase;
