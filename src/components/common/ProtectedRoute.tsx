import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07111D] flex items-center justify-center text-[#2DE2E6]">
        <div className="flex items-center gap-3 font-mono text-xs">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>VERIFYING SECURE SESSION...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="glass-panel p-8 rounded-3xl border border-red-500/30 max-w-lg mx-auto mt-16 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
        <h2 className="font-display text-lg font-bold text-white">ACCESS RESTRICTED</h2>
        <p className="text-xs text-slate-300">
          Your role (<span className="font-mono text-[#2DE2E6]">{user.role}</span>) is not authorized to access this portal.
          Required role: {allowedRoles.join(' or ')}.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
