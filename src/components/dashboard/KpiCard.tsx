import React from 'react';
import { TrendingUp, type LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  secondaryText: string;
  trendText?: string;
  icon: LucideIcon;
  colorScheme: 'cyan' | 'green' | 'amber' | 'red';
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  secondaryText,
  trendText,
  icon: Icon,
  colorScheme,
}) => {
  const schemeStyles = {
    cyan: {
      border: 'border-[#2DE2E6]/30',
      iconBg: 'bg-[#2DE2E6]/10 text-[#2DE2E6]',
      textGlow: 'text-[#2DE2E6]',
      badge: 'bg-[#2DE2E6]/10 text-[#2DE2E6] border-[#2DE2E6]/30',
    },
    green: {
      border: 'border-emerald-500/30',
      iconBg: 'bg-emerald-500/10 text-emerald-400',
      textGlow: 'text-emerald-400',
      badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    },
    amber: {
      border: 'border-amber-500/30',
      iconBg: 'bg-amber-500/10 text-amber-400',
      textGlow: 'text-amber-400',
      badge: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    },
    red: {
      border: 'border-red-500/30',
      iconBg: 'bg-red-500/10 text-red-400',
      textGlow: 'text-red-400',
      badge: 'bg-red-500/10 text-red-400 border-red-500/30',
    },
  };

  const currentScheme = schemeStyles[colorScheme];

  return (
    <div
      className={`glass-card p-5 rounded-2xl border ${currentScheme.border} flex flex-col justify-between relative overflow-hidden group hover:-translate-y-0.5 transition-all duration-300`}
    >
      {/* Top row */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-xl ${currentScheme.iconBg}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>

      {/* Main Metric Number */}
      <div className="flex items-baseline gap-2 mb-2">
        <span className="font-display text-3xl font-extrabold text-white tracking-tight">{value}</span>
        {trendText && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${currentScheme.badge}`}
          >
            <TrendingUp className="w-3 h-3" />
            {trendText}
          </span>
        )}
      </div>

      {/* Secondary Metric */}
      <p className="text-xs text-slate-400 font-medium">{secondaryText}</p>
    </div>
  );
};
