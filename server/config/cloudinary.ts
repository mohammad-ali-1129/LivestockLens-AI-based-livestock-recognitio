import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import { env } from './env';

const hasRealCloudinaryConfig =
  Boolean(env.cloudinaryCloudName) &&
  Boolean(env.cloudinaryApiKey) &&
  Boolean(env.cloudinaryApiSecret) &&
  !env.cloudinaryCloudName.includes('your_cloudinary') &&
  !env.cloudinaryCloudName.includes('ai_livestock_cloud') &&
  !env.cloudinaryApiSecret.includes('example');

if (hasRealCloudinaryConfig) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

export const isCloudinaryConfigured = hasRealCloudinaryConfig;

export interface UploadedImageResult {
  url: string;
  publicId?: string;
  storageProvider: 'cloudinary' | 'local';
}

export async function uploadImageBuffer(
  buffer: Buffer,
  filename: string,
  folder: string
): Promise<UploadedImageResult> {
  if (hasRealCloudinaryConfig) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `ai-livestock/${folder}`,
          resource_type: 'image',
        },
        (err, result) => {
          if (err || !result) {
            return reject(err || new Error('Cloudinary upload failed'));
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            storageProvider: 'cloudinary',
          });
        }
      );
      stream.end(buffer);
    });
  }

  // Secure local storage fallback when Cloudinary credentials are not configured
  const uploadsRoot = path.resolve(process.cwd(), 'uploads', folder);
  await fs.promises.mkdir(uploadsRoot, { recursive: true });
  const safeExt = path.extname(filename || '.jpg').replace(/[^a-zA-Z0-9.]/g, '') || '.jpg';
  const storedName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`;
  const fullPath = path.join(uploadsRoot, storedName);
  await fs.promises.writeFile(fullPath, buffer);

  return {
    url: `/uploads/${folder}/${storedName}`,
    publicId: `${folder}/${storedName}`,
    storageProvider: 'local',
  };
}

export async function deleteStoredImage(publicId?: string): Promise<void> {
  if (!publicId) return;
  if (hasRealCloudinaryConfig) {
    await cloudinary.uploader.destroy(publicId).catch(() => undefined);
    return;
  }
  const target = path.resolve(process.cwd(), 'uploads', publicId);
  if (target.startsWith(path.resolve(process.cwd(), 'uploads'))) {
    await fs.promises.unlink(target).catch(() => undefined);
  }
}
