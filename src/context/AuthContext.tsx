import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { Farm, User } from '../types';
import { authService } from '../services/authService';
import { apiClient } from '../services/api/apiClient';
import { connectSocket, disconnectSocket } from '../services/socketClient';

interface AuthContextValue {
  user: User | null;
  farms: Farm[];
  activeFarmId: string;
  activeFarmName: string;
  unreadAlertsCount: number;
  loading: boolean;
  setActiveFarmId: (farmId: string) => void;
  setUnreadAlertsCount: React.Dispatch<React.SetStateAction<number>>;
  refreshSession: () => Promise<void>;
  refreshAlertsCount: () => Promise<void>;
  setAuthenticatedUser: (user: User) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [activeFarmId, setActiveFarmId] = useState<string>('');
  const [unreadAlertsCount, setUnreadAlertsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const loadUserWorkspace = useCallback(async (u: User) => {
    try {
      const [farmsRes, alertsRes] = await Promise.all([
        apiClient.get('/farms'),
        apiClient.get('/alerts', { params: { farmId: u.farmId } }),
      ]);
      const loadedFarms: Farm[] = farmsRes.data.farms || [];
      setFarms(loadedFarms);
      setActiveFarmId((prev) => prev || u.farmId || loadedFarms[0]?.id || 'farm-alpha');
      setUnreadAlertsCount(alertsRes.data.unreadCount || 0);
    } catch {
      setActiveFarmId(u.farmId || 'farm-alpha');
    }
  }, []);

  const refreshAlertsCount = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiClient.get('/alerts', { params: { farmId: activeFarmId || user.farmId } });
      setUnreadAlertsCount(res.data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, [user, activeFarmId]);

  const refreshSession = useCallback(async () => {
    try {
      const currentUser = await authService.getMe();
      setUser(currentUser);
      await loadUserWorkspace(currentUser);
      const sock = connectSocket();
      sock.off('alert:new');
      sock.on('alert:new', () => {
        setUnreadAlertsCount((c) => c + 1);
      });
    } catch {
      setUser(null);
      setFarms([]);
      disconnectSocket();
    } finally {
      setLoading(false);
    }
  }, [loadUserWorkspace]);

  const setAuthenticatedUser = useCallback(
    async (u: User) => {
      setUser(u);
      await loadUserWorkspace(u);
      const sock = connectSocket();
      sock.off('alert:new');
      sock.on('alert:new', () => {
        setUnreadAlertsCount((c) => c + 1);
      });
    },
    [loadUserWorkspace]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setFarms([]);
    setActiveFarmId('');
    setUnreadAlertsCount(0);
    disconnectSocket();
  }, []);

  useEffect(() => {
    refreshSession();
    const handleExpired = () => {
      setUser(null);
      setFarms([]);
      disconnectSocket();
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, [refreshSession]);

  const activeFarmName =
    farms.find((f) => f.id === activeFarmId)?.name ||
    user?.farmName ||
    'AgroTech Farm Alpha';

  return (
    <AuthContext.Provider
      value={{
        user,
        farms,
        activeFarmId,
        activeFarmName,
        unreadAlertsCount,
        loading,
        setActiveFarmId,
        setUnreadAlertsCount,
        refreshSession,
        refreshAlertsCount,
        setAuthenticatedUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
