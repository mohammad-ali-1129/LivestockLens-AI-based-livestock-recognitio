import { apiClient } from './apiClient';

export const milkApi = {
  async getMilkDashboard(params?: { farmId?: string; animalId?: string; period?: string }) {
    const response = await apiClient.get('/milk-production', { params });
    return response.data;
  },

  async logMilkYield(data: {
    animalId: string;
    date?: string;
    morningYieldLiters: number;
    eveningYieldLiters: number;
    fatPercentage?: number;
    notes?: string;
  }) {
    const response = await apiClient.post('/milk-production', data);
    return response.data;
  },

  async exportCsv(farmId?: string) {
    await apiClient.downloadFile('/milk-production/export/csv', `milk_production_${Date.now()}.csv`, farmId ? { farmId } : undefined);
  },
};
