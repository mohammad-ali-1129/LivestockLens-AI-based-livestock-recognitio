import React, { useEffect, useState, useCallback } from 'react';
import { KpiCard } from '../components/dashboard/KpiCard';
import { FarmMonitoringMap } from '../components/dashboard/FarmMonitoringMap';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import { AnalyticsCharts } from '../components/dashboard/AnalyticsCharts';
import { Binary, ShieldCheck, Eye, AlertTriangle, MapPin, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/api/apiClient';
import { getSocket } from '../services/socketClient';
import type { Animal, AIActivityItem, ChartDataPoint, KpiMetrics } from '../types';

export const DashboardPage: React.FC = () => {
  const { user, activeFarmId, activeFarmName } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kpis, setKpis] = useState<KpiMetrics>({
    totalAnimals: 0,
    totalAnimalsTrend: '0 vaccinated',
    healthyCount: 0,
    healthyPercentage: 0,
    observationCount: 0,
    observationPercentage: 0,
    criticalCount: 0,
    criticalPercentage: 0,
  });
  const [mapAnimals, setMapAnimals] = useState<Animal[]>([]);
  const [activityFeed, setActivityFeed] = useState<AIActivityItem[]>([]);
  const [breedDistribution, setBreedDistribution] = useState<ChartDataPoint[]>([]);
  const [milkProduction, setMilkProduction] = useState<ChartDataPoint[]>([]);
  const [aiDetections, setAiDetections] = useState<ChartDataPoint[]>([]);
  const [totalAiScans, setTotalAiScans] = useState(0);
  const [farmLocation, setFarmLocation] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/farms/dashboard/summary', {
        params: activeFarmId ? { farmId: activeFarmId } : undefined,
      });
      const d = res.data;
      setKpis(d.kpis);
      setMapAnimals(d.mapAnimals || []);
      setActivityFeed(d.activityFeed || []);
      setBreedDistribution(d.charts?.breedDistribution || []);
      setMilkProduction(d.charts?.milkProduction || []);
      setAiDetections(d.charts?.aiDetections || []);
      setTotalAiScans(d.charts?.totalAiScans || 0);
      setFarmLocation(d.farm?.location || '');
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard summary');
    } finally {
      setLoading(false);
    }
  }, [activeFarmId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const sock = getSocket();
    if (!sock) return;
    const onLiveEvent = () => loadDashboard();
    sock.on('alert:new', onLiveEvent);
    sock.on('sensor:reading', onLiveEvent);
    return () => {
      sock.off('alert:new', onLiveEvent);
      sock.off('sensor:reading', onLiveEvent);
    };
  }, [loadDashboard]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
            Welcome, {user?.name || 'Farm Manager'}
          </h1>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Live MongoDB herd telemetry, health risk overview, and AI analytics for {activeFarmName}.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)]">
            <MapPin className="w-4 h-4 text-[#2DE2E6]" />
            <div>
              <p className="text-xs font-bold text-white">{activeFarmName}</p>
              <p className="text-[10px] text-slate-400 font-mono">{farmLocation || 'Primary Region'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="p-2.5 rounded-xl bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)] text-slate-300 hover:text-[#2DE2E6]"
            title="Refresh Dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs">{error}</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="TOTAL ANIMALS"
          value={loading ? '...' : kpis.totalAnimals}
          secondaryText="Registered active livestock"
          trendText={kpis.totalAnimalsTrend}
          icon={Binary}
          colorScheme="cyan"
        />
        <KpiCard
          title="HEALTHY"
          value={loading ? '...' : kpis.healthyCount}
          secondaryText={`${kpis.healthyPercentage}% of total herd`}
          icon={ShieldCheck}
          colorScheme="green"
        />
        <KpiCard
          title="UNDER OBSERVATION"
          value={loading ? '...' : kpis.observationCount}
          secondaryText={`${kpis.observationPercentage}% requiring attention`}
          icon={Eye}
          colorScheme="amber"
        />
        <KpiCard
          title="CRITICAL"
          value={loading ? '...' : kpis.criticalCount}
          secondaryText={`${kpis.criticalPercentage}% vet clinic bay`}
          icon={AlertTriangle}
          colorScheme="red"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 min-h-[440px]">
          <FarmMonitoringMap animals={mapAnimals} />
        </div>
        <div className="lg:col-span-4 min-h-[440px]">
          <ActivityFeed activities={activityFeed} />
        </div>
      </div>

      <div className="pt-2">
        <AnalyticsCharts
          breedDistribution={breedDistribution}
          milkProduction={milkProduction}
          aiDetections={aiDetections}
          totalAnimals={kpis.totalAnimals}
          totalAiScans={totalAiScans}
        />
      </div>
    </div>
  );
};
