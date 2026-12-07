import axios from 'axios';

const API_BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:5000/api';

function getCookie(name: string): string | undefined {
  const match = document.cookie.match(new RegExp(`(^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[2]) : undefined;
}

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('ai_livestock_auth_token');
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const csrf = getCookie('ai_livestock_csrf');
  if (csrf && config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
    config.headers['X-CSRF-Token'] = csrf;
  }
  return config;
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401 && !window.location.pathname.includes('/login') && window.location.pathname !== '/') {
      localStorage.removeItem('ai_livestock_auth_token');
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    const msg = error?.response?.data?.error || error?.message || 'Request failed';
    return Promise.reject(new Error(msg));
  }
);

export const apiClient = {
  defaults: {
    baseURL: API_BASE_URL,
  },

  get<T = any>(endpoint: string, options?: { params?: Record<string, any> }) {
    return axiosInstance.get<T>(endpoint, { params: options?.params });
  },

  post<T = any>(endpoint: string, body?: any) {
    return axiosInstance.post<T>(endpoint, body);
  },

  postFormData<T = any>(endpoint: string, formData: FormData) {
    return axiosInstance.post<T>(endpoint, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  put<T = any>(endpoint: string, body?: any) {
    return axiosInstance.put<T>(endpoint, body);
  },

  delete<T = any>(endpoint: string) {
    return axiosInstance.delete<T>(endpoint);
  },

  async downloadFile(endpoint: string, filename: string, params?: Record<string, any>) {
    const resp = await axiosInstance.get(endpoint, {
      params,
      responseType: 'blob',
    });
    const blobUrl = window.URL.createObjectURL(resp.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },
};
