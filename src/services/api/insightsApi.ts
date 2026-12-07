import { apiClient } from './apiClient';

export const insightsApi = {
  async getAIInsights(farmId?: string) {
    const response = await apiClient.get('/ai-insights', { params: farmId ? { farmId } : undefined });
    return response.data;
  },
};
