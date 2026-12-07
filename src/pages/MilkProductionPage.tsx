import React, { useState, useEffect, useCallback } from 'react';
import { TrendingUp, Plus, Download, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { milkApi } from '../services/api/milkApi';
import { animalApi } from '../services/api/animalApi';
import { useAuth } from '../context/AuthContext';

export const MilkProductionPage: React.FC = () => {
  const { activeFarmId } = useAuth();
  const [milkData, setMilkData] = useState<any>(null);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [filterAnimal, setFilterAnimal] = useState('');
  const [animals, setAnimals] = useState<any[]>([]);

  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [animalId, setAnimalId] = useState('');
  const [morningYield, setMorningYield] = useState('9.5');
  const [eveningYield, setEveningYield] = useState('9.0');
  const [fatPct, setFatPct] = useState('4.5');
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [mData, aData] = await Promise.all([
        milkApi.getMilkDashboard({ farmId: activeFarmId, period, animalId: filterAnimal || undefined }),
        animalApi.getAnimals({ farmId: activeFarmId, limit: 50 }),
      ]);
      setMilkData(mData);
      const list = aData.animals || [];
      setAnimals(list);
      if (list[0] && !animalId) setAnimalId(list[0].tagNumber);
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  }, [activeFarmId, period, filterAnimal, animalId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogMilk = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await milkApi.logMilkYield({
        animalId,
        morningYieldLiters: Number(morningYield),
        eveningYieldLiters: Number(eveningYield),
        fatPercentage: Number(fatPct),
      });
      setMessage(res.message);
      setIsLogModalOpen(false);
      loadData();
    } catch (err: any) {
      setMessage('Error: ' + err.message);
    }
  };

  const s = milkData?.summary || {};

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              MILK PRODUCTION & YIELD ANALYTICS
            </h1>
            <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-mono">
              BASELINE ENGINE
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Daily, weekly, and monthly yield tracking with individual baseline anomaly warnings.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => milkApi.exportCsv(activeFarmId)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0D1C2A] border border-[rgba(120,220,255,0.2)] text-xs font-semibold text-[#2DE2E6]"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setIsLogModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase"
          >
            <Plus className="w-4 h-4" />
            <span>Log Daily Yield</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/40 text-[#2DE2E6] text-xs font-semibold">
          {message}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-emerald-500/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">Latest Day Total</span>
          <p className="text-3xl font-extrabold text-white mt-1">{s.todayTotalLiters ?? 0} L</p>
          <p className="text-xs text-emerald-400 mt-1">Date: {s.latestDate || 'N/A'}</p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-[#2DE2E6]/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">7-Day Average</span>
          <p className="text-3xl font-extrabold text-white mt-1">{s.weeklyAverageLiters ?? 0} L/d</p>
          <p className="text-xs text-[#2DE2E6] mt-1">{s.totalLogsCount ?? 0} recorded logs</p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-cyan-500/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">Avg Butterfat</span>
          <p className="text-3xl font-extrabold text-white mt-1">{s.fatPercentageAvg ?? 0}%</p>
          <p className="text-xs text-cyan-400 mt-1">Measured sample mean</p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-amber-500/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">Drop Anomalies</span>
          <p className="text-3xl font-extrabold text-white mt-1">{s.anomaliesDetectedToday ?? 0}</p>
          <p className="text-xs text-amber-400 mt-1">&gt;=25% drop vs animal baseline</p>
        </div>
      </div>

      {/* Controls & Chart */}
      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">
              MILK PRODUCTION TREND (LITERS)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={filterAnimal}
              onChange={(e) => setFilterAnimal(e.target.value)}
              className="glass-input rounded-xl px-3 py-1.5 text-xs text-white bg-[#0D1C2A]"
            >
              <option value="">All Farm Animals</option>
              {animals.map((a) => (
                <option key={a.id} value={a.tagNumber}>{a.tagNumber}</option>
              ))}
            </select>
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono uppercase border ${
                  period === p ? 'bg-[#0D1C2A] text-[#2DE2E6] border-[#2DE2E6]' : 'border-slate-800 text-slate-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={milkData?.dailyTrends || []}>
              <defs>
                <linearGradient id="milkProdGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" stroke="#64748B" fontSize={11} />
              <YAxis stroke="#64748B" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: '#0D1C2A', borderColor: 'rgba(16,185,129,0.3)', borderRadius: '8px' }} />
              <Area type="monotone" dataKey="value" stroke="#10B981" strokeWidth={2.5} fill="url(#milkProdGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Logs & Animal Baseline Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] space-y-3">
          <h3 className="font-display text-sm font-bold text-white uppercase">Recent Yield Entries</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {(milkData?.recentLogs || []).slice(0, 15).map((log: any) => (
              <div key={log.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-white">{log.animalId}</span> • <span className="font-mono text-slate-400">{log.date}</span>
                  <p className="text-[11px] text-slate-400">
                    AM {log.morningYieldLiters}L + PM {log.eveningYieldLiters}L • Fat {log.fatPercentage}%
                  </p>
                  {log.anomalyDetected && (
                    <p className="text-[11px] text-amber-300 flex items-center gap-1 mt-0.5">
                      <AlertTriangle className="w-3 h-3" /> {log.anomalyReason}
                    </p>
                  )}
                </div>
                <span className="font-mono font-bold text-emerald-400">{log.totalYieldLiters} L</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] space-y-3">
          <h3 className="font-display text-sm font-bold text-white uppercase">Animal Production Comparison</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {(milkData?.animalComparisons || []).map((c: any) => (
              <div key={c.animalId} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-white">{c.animalId}</span>
                <span className="text-slate-400">Avg: {c.averageYield} L/d ({c.logsCount} logs)</span>
                <span className={c.anomalyFlag ? 'text-amber-400 font-bold' : 'text-[#2DE2E6] font-bold'}>
                  Latest: {c.latestYield} L
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-[#2DE2E6]/40 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white mb-4">Log Daily Milk Yield</h3>
            <form onSubmit={handleLogMilk} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Animal</label>
                <select
                  value={animalId}
                  onChange={(e) => setAnimalId(e.target.value)}
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                >
                  {animals.map((a) => (
                    <option key={a.id} value={a.tagNumber}>{a.tagNumber} ({a.breed})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Morning Yield (L)</label>
                  <input type="number" step="0.1" required value={morningYield} onChange={(e) => setMorningYield(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Evening Yield (L)</label>
                  <input type="number" step="0.1" required value={eveningYield} onChange={(e) => setEveningYield(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Fat Content (%)</label>
                <input type="number" step="0.1" value={fatPct} onChange={(e) => setFatPct(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsLogModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs uppercase">Save Log</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
