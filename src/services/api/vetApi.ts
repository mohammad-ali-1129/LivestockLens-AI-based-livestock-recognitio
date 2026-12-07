import { apiClient } from './apiClient';

export const vetApi = {
  async getVetDashboard(farmId?: string) {
    const response = await apiClient.get('/veterinarian', { params: farmId ? { farmId } : undefined });
    return response.data;
  },

  async getConsultations(farmId?: string) {
    const response = await apiClient.get('/veterinarian/consultations', { params: farmId ? { farmId } : undefined });
    return response.data;
  },

  async getVeterinarians() {
    const response = await apiClient.get('/users/veterinarians');
    return response.data;
  },

  async requestConsultation(data: { animalId: string; veterinarianId: string; reason: string; preferredDate?: string }) {
    const response = await apiClient.post('/veterinarian/consultations/request', data);
    return response.data;
  },

  async logConsultation(data: {
    animalId: string;
    clinicalFindings: string;
    treatmentPlan?: string;
    prescription?: string;
    followUpDate?: string;
    status?: string;
    updateHealthStatus?: string;
    notes?: string;
  }) {
    const response = await apiClient.post('/veterinarian/consultation', data);
    return response.data;
  },

  async updateConsultation(id: string, data: Record<string, any>) {
    const response = await apiClient.put(`/veterinarian/consultations/${id}`, data);
    return response.data;
  },

  async getMedicalRecords(animalId?: string) {
    const response = await apiClient.get('/medical-records', { params: animalId ? { animalId } : undefined });
    return response.data;
  },

  async createMedicalRecord(data: {
    animalId: string;
    examinationDate: string;
    clinicalFindings: string;
    symptoms: string[];
    treatment: string;
    medication: string;
    followUpDate?: string;
    notes?: string;
  }) {
    const response = await apiClient.post('/medical-records', data);
    return response.data;
  },
};
