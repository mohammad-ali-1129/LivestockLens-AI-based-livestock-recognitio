import { apiClient } from './api/apiClient';
import { sampleImagesList } from '../data/breedData';
import type { BreedAnalysisResult } from '../types';

export const breedService = {
  async getServiceStatus() {
    const response = await apiClient.get('/breed-identification/status');
    return response.data;
  },

  async getBreedsKnowledge() {
    const response = await apiClient.get('/breed-identification/breeds');
    return response.data;
  },

  async getHistory(farmId?: string) {
    const response = await apiClient.get('/breed-identification/history', { params: farmId ? { farmId } : undefined });
    return response.data;
  },

  async linkToAnimal(scanId: string, animalId: string, updateAnimalBreed = false) {
    const response = await apiClient.post(`/breed-identification/${scanId}/link-animal`, {
      animalId,
      updateAnimalBreed,
    });
    return response.data;
  },

  async analyzeImage(
    params: { file?: File | null; imageUrl: string; animalId?: string },
    onProgressUpdate?: (stepIndex: number) => void
  ): Promise<BreedAnalysisResult> {
    if (onProgressUpdate) onProgressUpdate(1);

    let responseData: any;
    if (params.file) {
      const fd = new FormData();
      fd.append('image', params.file);
      if (params.animalId) fd.append('animalId', params.animalId);
      if (onProgressUpdate) onProgressUpdate(2);
      const res = await apiClient.postFormData('/breed-identification', fd);
      responseData = res.data;
    } else {
      if (onProgressUpdate) onProgressUpdate(2);
      const res = await apiClient.post('/breed-identification', {
        imageUrl: params.imageUrl,
        animalId: params.animalId,
      });
      responseData = res.data;
    }

    if (onProgressUpdate) onProgressUpdate(4);
    const r = responseData.result;
    if (onProgressUpdate) onProgressUpdate(5);

    return {
      id: r.id,
      analysisId: r.analysisId,
      animalId: r.animalId,
      modelAvailable: Boolean(responseData.modelAvailable),
      inferenceStatus: r.inferenceStatus,
      message: responseData.message,
      identifiedBreed: r.predictedBreed,
      confidence: r.confidence,
      lowConfidenceWarning: r.lowConfidenceWarning,
      alternatives: r.alternatives || [],
      featureAnnotations: r.features || [],
      characteristics: r.characteristics || null,
      analyzedImageUrl: r.imageUrl || params.imageUrl,
      gradCamDataUrl: r.gradCamDataUrl || null,
      modelVersion: r.modelVersion,
      processingTimeMs: r.processingTimeMs,
      imageTelemetry: responseData.imageTelemetry,
      timestamp: r.timestamp,
    };
  },

  getSampleImages() {
    return sampleImagesList;
  },
};
