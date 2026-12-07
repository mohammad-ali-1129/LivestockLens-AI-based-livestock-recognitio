import { apiClient } from './apiClient';

export const healthApi = {
  async getHealthDashboard(farmId?: string) {
    const response = await apiClient.get('/health', { params: farmId ? { farmId } : undefined });
    return response.data;
  },

  async logHealthRecord(payload: {
    animalId: string;
    temperatureC?: number;
    heartRateBpm?: number;
    respiratoryRate?: number;
    activityIndex?: number;
    weightKg?: number;
    bodyConditionScore?: number;
    foodIntakeKg?: number;
    waterIntakeLiters?: number;
    milkYieldLiters?: number;
    observations?: string;
  }) {
    const response = await apiClient.post('/health/records', payload);
    return response.data;
  },

  async runHealthScreening(params: { file?: File | null; imageUrl?: string; scanType: string; animalId?: string }) {
    if (params.file) {
      const fd = new FormData();
      fd.append('image', params.file);
      fd.append('scanType', params.scanType);
      if (params.animalId) fd.append('animalId', params.animalId);
      const response = await apiClient.postFormData('/health/screen', fd);
      return response.data;
    }
    const response = await apiClient.post('/health/screen', {
      imageUrl: params.imageUrl,
      scanType: params.scanType,
      animalId: params.animalId,
    });
    return response.data;
  },

  async getHealthScans(farmId?: string) {
    const response = await apiClient.get('/health/scans', { params: farmId ? { farmId } : undefined });
    return response.data;
  },

  async reviewHealthScan(scanId: string, payload: { status: string; vetNotes?: string }) {
    const response = await apiClient.put(`/health/scans/${scanId}/review`, payload);
    return response.data;
  },

  async getHealthTimeline(animalId: string) {
    const response = await apiClient.get(`/health/timeline/${animalId}`);
    return response.data;
  },

  async getVaccinations(params?: { animalId?: string; status?: string; search?: string; farmId?: string }) {
    const response = await apiClient.get('/vaccinations', { params });
    return response.data;
  },

  async addVaccination(payload: {
    animalId: string;
    vaccineName: string;
    administrationDate: string;
    nextDueDate: string;
    administeredBy: string;
    batchNumber: string;
    status?: string;
    scheduleNotes?: string;
    notes?: string;
  }) {
    const response = await apiClient.post('/vaccinations', payload);
    return response.data;
  },

  async exportVaccinationsCsv(farmId?: string) {
    await apiClient.downloadFile('/vaccinations/export/csv', `vaccinations_${Date.now()}.csv`, farmId ? { farmId } : undefined);
  },
};
