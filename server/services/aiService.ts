import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

export interface BreedInferenceResponse {
  modelAvailable: boolean;
  inferenceStatus: 'COMPLETED' | 'MODEL_UNAVAILABLE' | 'LOW_CONFIDENCE' | 'FAILED';
  modelVersion: string;
  processingTimeMs: number;
  message: string;
  imageTelemetry?: {
    width: number;
    height: number;
    sharpnessScore: number;
    meanBrightness: number;
    contrastStd: number;
    qualityFlags: string[];
  };
  predictedBreed: string | null;
  confidence: number | null;
  lowConfidenceWarning: boolean;
  alternatives: { name: string; confidence: number }[];
  features: { id?: string; label: string; description: string; xPercentage: number; yPercentage: number }[];
  characteristics: {
    origin: string;
    averageWeight: string;
    milkProduction: string;
    heatTolerance: string;
    description: string;
    climateSuitability?: string;
    managementInfo?: string;
  } | null;
  gradCamDataUrl: string | null;
}

export interface HealthScreeningResponse {
  modelAvailable: boolean;
  modelStatus: 'TRAINED_MODEL' | 'NO_TRAINED_MODEL_QUEUED_FOR_VET';
  modelVersion: string;
  processingTimeMs: number;
  scanType: string;
  detectedAbnormalities: string[];
  observedFeatures: string[];
  riskCategory: 'LOW' | 'MODERATE' | 'HIGH' | 'PENDING_CLINICAL_REVIEW';
  confidenceScore: number | null;
  suggestedNextAction: string;
  vetReviewRequired: boolean;
  message: string;
  disclaimer: string;
}

/**
 * Resolves an image buffer either from an uploaded file buffer or a safe local /images or /uploads path.
 */
export async function resolveImageBuffer(params: {
  fileBuffer?: Buffer;
  imageUrl?: string;
}): Promise<{ buffer: Buffer; filename: string; mimeType: string }> {
  if (params.fileBuffer) {
    return { buffer: params.fileBuffer, filename: 'upload.jpg', mimeType: 'image/jpeg' };
  }

  const url = params.imageUrl || '';
  if (url.startsWith('/images/')) {
    const safePath = path.resolve(process.cwd(), 'public', url.slice(1));
    const publicRoot = path.resolve(process.cwd(), 'public', 'images');
    if (!safePath.startsWith(publicRoot) || !fs.existsSync(safePath)) {
      throw new Error('Sample image file not found.');
    }
    return {
      buffer: await fs.promises.readFile(safePath),
      filename: path.basename(safePath),
      mimeType: 'image/jpeg',
    };
  }

  if (url.startsWith('/uploads/')) {
    const safePath = path.resolve(process.cwd(), url.slice(1));
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    if (!safePath.startsWith(uploadsRoot) || !fs.existsSync(safePath)) {
      throw new Error('Uploaded image file not found.');
    }
    return {
      buffer: await fs.promises.readFile(safePath),
      filename: path.basename(safePath),
      mimeType: 'image/jpeg',
    };
  }

  if (url.startsWith('https://res.cloudinary.com/')) {
    const resp = await axios.get<ArrayBuffer>(url, { responseType: 'arraybuffer', timeout: 10000 });
    return {
      buffer: Buffer.from(resp.data),
      filename: 'cloudinary-image.jpg',
      mimeType: String(resp.headers['content-type'] || 'image/jpeg'),
    };
  }

  throw new Error('Provide an uploaded image file, local sample path, or verified Cloudinary image URL.');
}

export const aiService = {
  async getServiceStatus() {
    try {
      const resp = await axios.get(`${env.aiServiceUrl}/health`, { timeout: 3000 });
      return { reachable: true, ...resp.data };
    } catch (err: any) {
      return {
        reachable: false,
        status: 'OFFLINE',
        breedModel: { available: false, version: 'unavailable', message: `AI service unreachable at ${env.aiServiceUrl}` },
        healthScreeningModel: { available: false, version: 'unavailable', message: `AI service unreachable at ${env.aiServiceUrl}` },
        error: err.message,
      };
    }
  },

  async predictBreed(buffer: Buffer, filename: string, mimeType: string): Promise<BreedInferenceResponse> {
    const formData = new FormData();
    formData.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), filename);

    try {
      const resp = await fetch(`${env.aiServiceUrl}/api/v1/predict-breed`, {
        method: 'POST',
        headers: {
          'x-api-key': env.aiServiceApiKey,
        },
        body: formData,
        signal: AbortSignal.timeout(15000),
      });

      const data = (await resp.json()) as any;
      if (!resp.ok) {
        throw new Error(data?.detail || `AI service returned HTTP ${resp.status}`);
      }
      return data as BreedInferenceResponse;
    } catch (err: any) {
      return {
        modelAvailable: false,
        inferenceStatus: 'MODEL_UNAVAILABLE',
        modelVersion: 'unavailable',
        processingTimeMs: 0,
        message: `Python AI inference service is unavailable (${err.message}). Start ai_service on ${env.aiServiceUrl}.`,
        predictedBreed: null,
        confidence: null,
        lowConfidenceWarning: false,
        alternatives: [],
        features: [],
        characteristics: null,
        gradCamDataUrl: null,
      };
    }
  },

  async screenHealthAbnormality(
    buffer: Buffer,
    filename: string,
    mimeType: string,
    scanType: string
  ): Promise<HealthScreeningResponse> {
    const formData = new FormData();
    formData.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), filename);
    formData.append('scan_type', scanType);

    try {
      const resp = await fetch(`${env.aiServiceUrl}/api/v1/screen-health`, {
        method: 'POST',
        headers: {
          'x-api-key': env.aiServiceApiKey,
        },
        body: formData,
        signal: AbortSignal.timeout(15000),
      });

      const data = (await resp.json()) as any;
      if (!resp.ok) {
        throw new Error(data?.detail || `AI health screening returned HTTP ${resp.status}`);
      }
      return data as HealthScreeningResponse;
    } catch (err: any) {
      return {
        modelAvailable: false,
        modelStatus: 'NO_TRAINED_MODEL_QUEUED_FOR_VET',
        modelVersion: 'unavailable',
        processingTimeMs: 0,
        scanType,
        detectedAbnormalities: [],
        observedFeatures: ['Image saved; automated vision service offline at submission time.'],
        riskCategory: 'PENDING_CLINICAL_REVIEW',
        confidenceScore: null,
        suggestedNextAction:
          'Record stored and routed to veterinarian review queue. Automated visual model did not execute.',
        vetReviewRequired: true,
        message: `AI service unavailable (${err.message}).`,
        disclaimer:
          'AI screening is not a veterinary diagnosis. No automated medication or dosage is prescribed.',
      };
    }
  },
};
