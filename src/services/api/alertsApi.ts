import { apiClient } from './apiClient';

export const alertsApi = {
  async getAlerts(params?: { severity?: string; category?: string; read?: string; search?: string; archived?: string; farmId?: string }) {
    const response = await apiClient.get('/alerts', { params });
    return response.data;
  },

  async markAsRead(id: string) {
    const response = await apiClient.put(`/alerts/${id}/read`);
    return response.data;
  },

  async markAllAsRead(farmId?: string) {
    const response = await apiClient.put(`/alerts/mark-all-read${farmId ? `?farmId=${encodeURIComponent(farmId)}` : ''}`);
    return response.data;
  },

  async archiveAlert(id: string) {
    const response = await apiClient.put(`/alerts/${id}/archive`);
    return response.data;
  },

  async deleteAlert(id: string) {
    const response = await apiClient.delete(`/alerts/${id}`);
    return response.data;
  },
};
