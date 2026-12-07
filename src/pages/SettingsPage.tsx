import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Building2, Bell, Shield, Cpu, Sliders, CheckCircle2, LogOut, Trash2 } from 'lucide-react';
import { settingsApi } from '../services/api/settingsApi';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshSession, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'farm' | 'notifications' | 'ai' | 'system' | 'security'>('profile');
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Profile
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');

  // Farm
  const [farmName, setFarmName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [farmAddress, setFarmAddress] = useState('');
  const [geofenceRadius, setGeofenceRadius] = useState('500');

  // Notifications
  const [notifPrefs, setNotifPrefs] = useState({
    healthAlerts: true,
    vaccinationReminders: true,
    milkAlerts: true,
    aiAlerts: true,
    geofenceAlerts: true,
    emailNotifications: false,
  });

  // AI & System
  const [aiPrefs, setAiPrefs] = useState({
    preferredModel: 'efficientnet_b0',
    confidenceThreshold: 70,
    showGradCam: true,
  });
  const [aiStatus, setAiStatus] = useState<any>(null);
  const [sysPrefs, setSysPrefs] = useState({
    dateFormat: 'YYYY-MM-DD',
    measurementUnits: 'metric',
    language: 'en',
    theme: 'dark',
  });

  // Security
  const [sessions, setSessions] = useState<any[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadSettings = useCallback(async () => {
    try {
      const [res, sess] = await Promise.all([settingsApi.getSettings(), authService.getSessions()]);
      if (res.profile) {
        setName(res.profile.name || '');
        setEmail(res.profile.email || '');
        setRole(res.profile.role || '');
        if (res.profile.aiPreferences) setAiPrefs(res.profile.aiPreferences);
        if (res.profile.systemPreferences) setSysPrefs(res.profile.systemPreferences);
      }
      if (res.farm) {
        setFarmName(res.farm.name || '');
        setFarmLocation(res.farm.location || '');
        setFarmAddress(res.farm.address || '');
        setGeofenceRadius(String(res.farm.geofenceRadiusMeters || 500));
      }
      if (res.notifications) {
        setNotifPrefs({
          healthAlerts: Boolean(res.notifications.healthAlerts),
          vaccinationReminders: Boolean(res.notifications.vaccinationReminders),
          milkAlerts: Boolean(res.notifications.milkAlerts),
          aiAlerts: Boolean(res.notifications.aiAlerts),
          geofenceAlerts: Boolean(res.notifications.geofenceAlerts),
          emailNotifications: Boolean(res.notifications.emailNotifications),
        });
      }
      setAiStatus(res.aiStatus);
      setSessions(sess || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await settingsApi.updateSettings({
        profile: { name },
        farm: {
          name: farmName,
          location: farmLocation,
          address: farmAddress,
          geofenceRadiusMeters: Number(geofenceRadius),
        },
        notifications: notifPrefs,
        aiPreferences: aiPrefs,
        systemPreferences: sysPrefs,
      });
      setMessage(res.message);
      await refreshSession();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await settingsApi.uploadAvatar(file);
      setMessage(res.message);
      await refreshSession();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await authService.changePassword(currentPassword, newPassword);
      setMessage(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await authService.revokeSession(sessionId);
    loadSettings();
  };

  const handleLogoutAll = async () => {
    await logout();
    await authService.logoutAll().catch(() => undefined);
    navigate('/login');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
            SYSTEM & FARM CONFIGURATION
          </h1>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            All profile, farm geofence, notification, AI, system, and session settings persist in MongoDB.
          </p>
        </div>
      </div>

      {message && <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs">{message}</div>}
      {errorMsg && <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs">{errorMsg}</div>}

      <div className="flex flex-wrap items-center gap-2 border-b border-[rgba(120,220,255,0.1)] pb-2">
        {(
          [
            { id: 'profile', label: 'My Profile', icon: User },
            { id: 'farm', label: 'Farm & Geofence', icon: Building2 },
            { id: 'notifications', label: 'Notifications', icon: Bell },
            { id: 'ai', label: 'AI Preferences', icon: Cpu },
            { id: 'system', label: 'System', icon: Sliders },
            { id: 'security', label: 'Security & Sessions', icon: Shield },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                isActive ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/40' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.12)] max-w-3xl">
        {activeTab !== 'security' ? (
          <form onSubmit={handleSaveSettings} className="space-y-4">
            {activeTab === 'profile' && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-bold text-white uppercase">My Profile</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Email (Verified Identity)</label>
                    <input type="email" disabled value={email} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-400" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Platform Role</label>
                    <input type="text" disabled value={role} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-[#2DE2E6] font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Upload Profile Avatar</label>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarUpload} className="w-full text-xs text-slate-300" />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'farm' && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-bold text-white uppercase">Farm Settings & Geofence</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Farm Name</label>
                    <input type="text" value={farmName} onChange={(e) => setFarmName(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Location</label>
                    <input type="text" value={farmLocation} onChange={(e) => setFarmLocation(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Address</label>
                  <input type="text" value={farmAddress} onChange={(e) => setFarmAddress(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-300">Geofence Radius</label>
                    <span className="text-xs font-mono font-bold text-[#2DE2E6]">{geofenceRadius} meters</span>
                  </div>
                  <input type="range" min="100" max="5000" step="50" value={geofenceRadius} onChange={(e) => setGeofenceRadius(e.target.value)} className="w-full accent-[#2DE2E6]" />
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-3">
                <h3 className="font-display text-sm font-bold text-white uppercase">Notification Preferences</h3>
                {(
                  [
                    ['healthAlerts', 'Critical & Warning Health Telemetry Alerts'],
                    ['vaccinationReminders', 'Vaccination Due Date Reminders'],
                    ['milkAlerts', 'Milk Production Baseline Drop Alerts'],
                    ['aiAlerts', 'AI Breed & Screening Completion Alerts'],
                    ['geofenceAlerts', 'GPS Geofence Boundary Violation Alerts'],
                    ['emailNotifications', 'Email Notifications Digest'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 cursor-pointer text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={notifPrefs[key]}
                      onChange={(e) => setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))}
                      className="rounded bg-slate-900 border-slate-700 text-[#2DE2E6]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            )}

            {activeTab === 'ai' && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-bold text-white uppercase">AI Preferences & FastAPI Service Status</h3>
                <div className="p-3.5 rounded-xl bg-[#07111D]/80 border border-slate-800 text-xs font-mono space-y-1">
                  <p>FastAPI Service: <span className={aiStatus?.reachable ? 'text-emerald-400' : 'text-red-400'}>{aiStatus?.reachable ? 'ONLINE' : 'OFFLINE'}</span></p>
                  <p>Breed Model Weights: <span className="text-[#2DE2E6]">{aiStatus?.breedModel?.available ? aiStatus.breedModel.version : 'Not Loaded (Train via train_breed_model.py)'}</span></p>
                  <p>Health Screening Weights: <span className="text-[#2DE2E6]">{aiStatus?.healthScreeningModel?.available ? aiStatus.healthScreeningModel.version : 'Not Loaded (Queued to Vet)'}</span></p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Preferred Backbone</label>
                    <select
                      value={aiPrefs.preferredModel}
                      onChange={(e) => setAiPrefs((p) => ({ ...p, preferredModel: e.target.value }))}
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                    >
                      <option value="efficientnet_b0">EfficientNet-B0</option>
                      <option value="resnet50">ResNet-50</option>
                      <option value="mobilenet_v3_large">MobileNetV3-Large</option>
                      <option value="vit_b_16">ViT-B/16</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Confidence Threshold ({aiPrefs.confidenceThreshold}%)</label>
                    <input
                      type="range"
                      min="50"
                      max="95"
                      value={aiPrefs.confidenceThreshold}
                      onChange={(e) => setAiPrefs((p) => ({ ...p, confidenceThreshold: Number(e.target.value) }))}
                      className="w-full accent-[#2DE2E6]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={aiPrefs.showGradCam}
                    onChange={(e) => setAiPrefs((p) => ({ ...p, showGradCam: e.target.checked }))}
                  />
                  <span>Enable Grad-CAM heatmap overlay when supported</span>
                </label>
              </div>
            )}

            {activeTab === 'system' && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-bold text-white uppercase">System Preferences</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Measurement Units</label>
                    <select
                      value={sysPrefs.measurementUnits}
                      onChange={(e) => setSysPrefs((p) => ({ ...p, measurementUnits: e.target.value as any }))}
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                    >
                      <option value="metric">Metric (kg, Liters, °C)</option>
                      <option value="imperial">Imperial (lbs, Gal, °F)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Date Format</label>
                    <select
                      value={sysPrefs.dateFormat}
                      onChange={(e) => setSysPrefs((p) => ({ ...p, dateFormat: e.target.value }))}
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                    >
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-4">
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs uppercase flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Settings</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            <form onSubmit={handleChangePassword} className="space-y-3 border-b border-slate-800 pb-6">
              <h3 className="font-display text-sm font-bold text-white uppercase">Change Password</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current Password"
                  className="glass-input rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 8 chars)"
                  className="glass-input rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#2DE2E6]/15 border border-[#2DE2E6]/40 text-[#2DE2E6] text-xs font-semibold">
                Update Password
              </button>
            </form>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-white uppercase">Active Database Sessions</h3>
                <button
                  type="button"
                  onClick={handleLogoutAll}
                  className="px-3 py-1.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-300 text-xs flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Logout All Devices
                </button>
              </div>
              {sessions.map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-white">
                      {s.isCurrent ? 'Current Session' : 'Remote Session'} • <span className="font-mono text-[#2DE2E6]">{s.ipAddress}</span>
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono truncate max-w-md">{s.userAgent}</p>
                    <p className="text-[10px] text-slate-500">Last active: {new Date(s.lastActiveAt).toLocaleString()}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id)}
                    className="p-1.5 rounded-lg bg-red-950/40 text-red-400 border border-red-500/30"
                    title="Revoke Session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
