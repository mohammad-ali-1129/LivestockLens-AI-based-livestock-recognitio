import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Scan,
  Activity,
  PlusCircle,
  Syringe,
  AlertTriangle,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import type { AIActivityItem } from '../../types';

interface ActivityFeedProps {
  activities: AIActivityItem[];
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ activities }) => {
  const navigate = useNavigate();

  const getActivityIcon = (type: AIActivityItem['type']) => {
    switch (type) {
      case 'breed_complete':
        return { icon: Scan, bg: 'bg-[#2DE2E6]/10 text-[#2DE2E6] border-[#2DE2E6]/30' };
      case 'health_updated':
        return { icon: Activity, bg: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };
      case 'animal_added':
        return { icon: PlusCircle, bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' };
      case 'vaccination':
        return { icon: Syringe, bg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' };
      case 'abnormal_activity':
        return { icon: AlertTriangle, bg: 'bg-red-500/10 text-red-400 border-red-500/30' };
    }
  };

  const formatTime = (ts: string) => {
    const dt = new Date(ts);
    if (Number.isNaN(dt.getTime())) return ts;
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#2DE2E6]" />
          <h3 className="font-display text-base font-bold text-white tracking-wide">AI ACTIVITY FEED</h3>
        </div>
        <button
          type="button"
          onClick={() => navigate('/alerts')}
          className="text-xs text-[#2DE2E6] hover:text-white font-medium flex items-center gap-1 transition-colors"
        >
          <span>View All</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto pr-1">
        {activities.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
            No recent farm alerts or AI events recorded yet.
          </div>
        ) : (
          activities.map((item) => {
            const config = getActivityIcon(item.type);
            const Icon = config.icon;

            return (
              <div
                key={item.id}
                onClick={() => navigate(`/animals/${encodeURIComponent(item.animalId)}`)}
                className="p-3.5 rounded-xl bg-[#07111D]/80 border border-[rgba(120,220,255,0.08)] hover:border-[rgba(45,226,230,0.25)] transition-all duration-200 flex items-start gap-3 group cursor-pointer"
              >
                <div className={`p-2 rounded-lg border ${config.bg} shrink-0 mt-0.5`}>
                  <Icon className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white tracking-tight group-hover:text-[#2DE2E6] transition-colors truncate">
                      {item.title}
                    </p>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">{formatTime(item.timestamp)}</span>
                  </div>
                  <p className="text-xs font-mono text-[#2DE2E6] font-medium mt-0.5 truncate">{item.animalId}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
