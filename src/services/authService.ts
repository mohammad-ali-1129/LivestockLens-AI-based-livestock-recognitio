import { apiClient } from './api/apiClient';
import type { User } from '../types';

export const authService = {
  async login(email: string, password: string, rememberMe = true): Promise<{ user: User; token: string }> {
    const res = await apiClient.post('/auth/login', { email, password, rememberMe });
    if (res.data.token) {
      localStorage.setItem('ai_livestock_auth_token', res.data.token);
    }
    return res.data;
  },

  async register(name: string, email: string, password: string, farmName?: string): Promise<{ user: User; token: string }> {
    const res = await apiClient.post('/auth/register', { name, email, password, farmName });
    if (res.data.token) {
      localStorage.setItem('ai_livestock_auth_token', res.data.token);
    }
    return res.data;
  },

  async loginWithGoogle(credential: string): Promise<{ user: User; token: string }> {
    const res = await apiClient.post('/auth/google', { credential });
    if (res.data.token) {
      localStorage.setItem('ai_livestock_auth_token', res.data.token);
    }
    return res.data;
  },

  async getMe(): Promise<User> {
    const res = await apiClient.get('/auth/me');
    return res.data.user;
  },

  async forgotPassword(email: string) {
    const res = await apiClient.post('/auth/forgot-password', { email });
    return res.data;
  },

  async resetPassword(token: string, newPassword: string) {
    const res = await apiClient.post('/auth/reset-password', { token, newPassword });
    return res.data;
  },

  async changePassword(currentPassword: string, newPassword: string) {
    const res = await apiClient.put('/auth/change-password', { currentPassword, newPassword });
    return res.data;
  },

  async getSessions() {
    const res = await apiClient.get('/auth/sessions');
    return res.data.sessions;
  },

  async revokeSession(sessionId: string) {
    const res = await apiClient.delete(`/auth/sessions/${sessionId}`);
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      localStorage.removeItem('ai_livestock_auth_token');
    }
  },

  async logoutAll(): Promise<void> {
    try {
      await apiClient.post('/auth/logout-all');
    } finally {
      localStorage.removeItem('ai_livestock_auth_token');
    }
  },
};
