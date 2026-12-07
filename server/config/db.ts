import mongoose from 'mongoose';
import { env } from './env';

export let isMongoConnected = false;

export const connectDB = async (): Promise<boolean> => {
  if (mongoose.connection.readyState === 1) {
    isMongoConnected = true;
    return true;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    isMongoConnected = true;
    console.log(`[Database] Connected to MongoDB: ${mongoose.connection.name}`);
    return true;
  } catch (error: any) {
    isMongoConnected = false;
    console.error(`[Database] Failed to connect to MongoDB: ${error.message}`);
    return false;
  }
};
