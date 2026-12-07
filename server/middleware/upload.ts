import multer from 'multer';
import { AppError } from '../utils/errors';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const uploadImageMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      return cb(new AppError('Invalid image format. Only JPEG, PNG, and WEBP images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});
