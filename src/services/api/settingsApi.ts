import { apiClient } from './apiClient';

export const settingsApi = {
  async getSettings() {
    const response = await apiClient.get('/settings');
    return response.data;
  },

  async updateSettings(data: any) {
    const response = await apiClient.put('/settings', data);
    return response.data;
  },

  async uploadAvatar(file: File) {
    const fd = new FormData();
    fd.append('avatar', file);
    const response = await apiClient.postFormData('/settings/avatar', fd);
    return response.data;
  },
};
