import { apiClient } from './apiClient';

export interface ReportFilterParams {
  reportType?: string;
  farmId?: string;
  animalId?: string;
  breed?: string;
  healthStatus?: string;
  startDate?: string;
  endDate?: string;
}

export const reportsApi = {
  async getReportsList() {
    const response = await apiClient.get('/reports');
    return response.data;
  },

  async getReportData(params: ReportFilterParams) {
    const response = await apiClient.get('/reports/data', { params });
    return response.data;
  },

  async downloadCsv(params: ReportFilterParams) {
    const reportType = params.reportType || 'herd_health';
    await apiClient.downloadFile('/reports/export/csv', `${reportType}_${Date.now()}.csv`, params);
  },

  async downloadPdf(params: ReportFilterParams) {
    const reportType = params.reportType || 'herd_health';
    await apiClient.downloadFile('/reports/export/pdf', `${reportType}_${Date.now()}.pdf`, params);
  },
};
