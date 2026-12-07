import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { BarChart3, TrendingUp, Cpu } from 'lucide-react';
import type { ChartDataPoint } from '../../types';

const BAR_COLORS = ['#2DE2E6', '#06B6D4', '#0EA5E9', '#38BDF8', '#60A5FA', '#818CF8'];

interface AnalyticsChartsProps {
  breedDistribution: ChartDataPoint[];
  milkProduction: ChartDataPoint[];
  aiDetections: ChartDataPoint[];
  totalAnimals: number;
  totalAiScans: number;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({
  breedDistribution,
  milkProduction,
  aiDetections,
  totalAnimals,
  totalAiScans,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#2DE2E6]" />
            <h4 className="font-display text-sm font-bold text-white uppercase tracking-wider">
              Breed Distribution
            </h4>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">{totalAnimals} Head</span>
        </div>
        <div className="h-52 w-full">
          {breedDistribution.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">No herd breed data</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breedDistribution} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="label" stroke="#64748B" fontSize={10} tickLine={false} axisLine={{ stroke: 'rgba(120,220,255,0.1)' }} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={{ stroke: 'rgba(120,220,255,0.1)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1C2A',
                    borderColor: 'rgba(45,226,230,0.3)',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {breedDistribution.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h4 className="font-display text-sm font-bold text-white uppercase tracking-wider">
              Milk Production (Liters)
            </h4>
          </div>
          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30 font-mono">
            LIVE DB
          </span>
        </div>
        <div className="h-52 w-full">
          {milkProduction.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">No milk yield logs yet</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={milkProduction} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="milkGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} axisLine={{ stroke: 'rgba(120,220,255,0.1)' }} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={{ stroke: 'rgba(120,220,255,0.1)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1C2A',
                    borderColor: 'rgba(16,185,129,0.3)',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="value" stroke="#10B981" strokeWidth={2.5} fillOpacity={1} fill="url(#milkGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#2DE2E6]" />
            <h4 className="font-display text-sm font-bold text-white uppercase tracking-wider">
              AI Detection Scans
            </h4>
          </div>
          <span className="text-[10px] text-[#2DE2E6] font-mono">{totalAiScans} Recorded</span>
        </div>
        <div className="h-52 w-full">
          {aiDetections.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              Run breed or health scans to view activity
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={aiDetections} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="scanGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2DE2E6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#2DE2E6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} axisLine={{ stroke: 'rgba(120,220,255,0.1)' }} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={{ stroke: 'rgba(120,220,255,0.1)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1C2A',
                    borderColor: 'rgba(45,226,230,0.3)',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="value" stroke="#2DE2E6" strokeWidth={2} fillOpacity={1} fill="url(#scanGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};
