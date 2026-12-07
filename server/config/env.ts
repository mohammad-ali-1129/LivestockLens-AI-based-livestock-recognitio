import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('replace_with'))) {
  throw new Error('FATAL: JWT_SECRET must be securely configured in production.');
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-livestock-db',
  jwtSecret: process.env.JWT_SECRET || 'ai_livestock_dev_jwt_secret_change_in_production_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 168),
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  aiServiceApiKey: process.env.AI_SERVICE_API_KEY || 'dev-ai-service-key',
  sensorApiKey: process.env.SENSOR_API_KEY || 'dev-iot-sensor-ingest-key',
};
