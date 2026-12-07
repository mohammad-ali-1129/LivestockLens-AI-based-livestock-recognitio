import { apiClient } from './apiClient';
import type { Animal } from '../../types';

export interface AnimalFetchParams {
  search?: string;
  status?: string;
  breed?: string;
  species?: string;
  gender?: string;
  farmId?: string;
  includeArchived?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: number;
  limit?: number;
}

export const animalApi = {
  async getAnimals(params?: AnimalFetchParams) {
    const response = await apiClient.get('/animals', { params });
    return response.data;
  },

  async getAnimalById(id: string) {
    const response = await apiClient.get(`/animals/${id}`);
    return response.data;
  },

  async addAnimal(data: Partial<Animal> & { name?: string }) {
    const response = await apiClient.post('/animals', data);
    return response.data;
  },

  async updateAnimal(id: string, data: Partial<Animal>) {
    const response = await apiClient.put(`/animals/${id}`, data);
    return response.data;
  },

  async uploadAnimalImage(id: string, file: File) {
    const fd = new FormData();
    fd.append('image', file);
    const response = await apiClient.postFormData(`/animals/${id}/image`, fd);
    return response.data;
  },

  async archiveAnimal(id: string) {
    const response = await apiClient.post(`/animals/${id}/archive`);
    return response.data;
  },

  async deleteAnimal(id: string) {
    const response = await apiClient.delete(`/animals/${id}`);
    return response.data;
  },

  async exportCsv(farmId?: string) {
    await apiClient.downloadFile('/animals/export/csv', `animals_export_${Date.now()}.csv`, farmId ? { farmId } : undefined);
  },
};
