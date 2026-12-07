import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, AlertTriangle, Check, Search, Archive, ExternalLink } from 'lucide-react';
import { alertsApi } from '../services/api/alertsApi';
import { useAuth } from '../context/AuthContext';
import { getSocket } from '../services/socketClient';

export const AlertsPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeFarmId, setUnreadAlertsCount } = useAuth();

  const [alerts, setAlerts] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await alertsApi.getAlerts({
        farmId: activeFarmId,
        severity: selectedSeverity,
        category: selectedCategory,
        search: searchQuery || undefined,
      });
      setAlerts(res.alerts || []);
      setUnreadCount(res.unreadCount || 0);
      setUnreadAlertsCount(res.unreadCount || 0);
    } catch (err) {
      console.error(err);
    }
  }, [activeFarmId, selectedSeverity, selectedCategory, searchQuery, setUnreadAlertsCount]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    const sock = getSocket();
    if (!sock) return;
    sock.on('alert:new', loadAlerts);
    return () => {
      sock.off('alert:new', loadAlerts);
    };
  }, [loadAlerts]);

  const handleMarkRead = async (id: string) => {
    await alertsApi.markAsRead(id);
    loadAlerts();
  };

  const handleMarkAllRead = async () => {
    await alertsApi.markAllAsRead(activeFarmId);
    loadAlerts();
  };

  const handleArchive = async (id: string) => {
    await alertsApi.archiveAlert(id);
    loadAlerts();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await alertsApi.deleteAlert(deleteTarget.id);
    setDeleteTarget(null);
    loadAlerts();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              NOTIFICATION CENTER & ALERTS
            </h1>
            <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded font-mono font-bold">
              {unreadCount} UNREAD
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Persistent real-time telemetry alerts, geofence violations, vaccination reminders, and AI notifications.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/30 text-xs font-semibold text-[#2DE2E6] hover:bg-[#2DE2E6]/10 self-start sm:self-auto"
        >
          <Check className="w-4 h-4" />
          <span>Mark All as Read</span>
        </button>
      </div>

      <div className="glass-panel p-4 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search alerts by title or animal ID..."
            className="w-full glass-input rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="glass-input rounded-xl px-3 py-1.5 text-xs text-white bg-[#0D1C2A]"
          >
            <option value="ALL">All Categories</option>
            <option value="critical_health">Critical Health</option>
            <option value="health_warning">Health Warning</option>
            <option value="temperature_anomaly">Temperature Anomaly</option>
            <option value="activity_anomaly">Activity Anomaly</option>
            <option value="vaccination_reminder">Vaccination Reminder</option>
            <option value="milk_anomaly">Milk Anomaly</option>
            <option value="geofence_violation">Geofence Violation</option>
            <option value="vet_followup">Vet Follow-up</option>
            <option value="ai_completed">AI Completed</option>
          </select>

          {(['ALL', 'CRITICAL', 'WARNING', 'INFO'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSelectedSeverity(sev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold uppercase border transition-all ${
                selectedSeverity === sev
                  ? 'bg-[#0D1C2A] text-[#2DE2E6] border-[#2DE2E6]'
                  : 'bg-[#07111D]/80 text-slate-400 border-slate-800'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {alerts.length === 0 ? (
          <div className="glass-panel p-8 text-center text-slate-400 text-xs rounded-2xl">
            No active alerts matching your filters.
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-200 ${
                alert.read
                  ? 'bg-[#07111D]/60 border-slate-800/80 opacity-75'
                  : 'bg-[#0D1C2A] border-[rgba(120,220,255,0.2)] shadow-[0_0_15px_rgba(0,0,0,0.4)]'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`p-2.5 rounded-xl border shrink-0 mt-0.5 ${
                    alert.severity === 'CRITICAL'
                      ? 'bg-red-500/10 text-red-400 border-red-500/30'
                      : alert.severity === 'WARNING'
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                      : 'bg-[#2DE2E6]/10 text-[#2DE2E6] border-[#2DE2E6]/30'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-white text-sm">{alert.title}</h3>
                    <button
                      type="button"
                      onClick={() => navigate(`/animals/${encodeURIComponent(alert.animalId)}`)}
                      className="text-[10px] font-mono text-[#2DE2E6] px-2 py-0.5 rounded bg-[#07111D] hover:underline flex items-center gap-1"
                    >
                      <span>{alert.animalId}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </button>
                    <span className="text-[10px] font-mono text-slate-400 uppercase">{alert.category}</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{alert.message}</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-1.5">
                    {new Date(alert.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                {!alert.read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(alert.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 text-xs font-semibold hover:bg-[#2DE2E6]/20"
                  >
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleArchive(alert.id)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  title="Archive Alert"
                >
                  <Archive className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(alert)}
                  className="p-1.5 rounded-lg bg-red-950/40 text-red-400 hover:text-red-200 border border-red-500/30"
                  title="Delete Alert"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-red-500/40 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Delete Alert</h3>
            <p className="text-xs text-slate-300">Permanently remove alert "{deleteTarget.title}"?</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300">Cancel</button>
              <button type="button" onClick={handleConfirmDelete} className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
