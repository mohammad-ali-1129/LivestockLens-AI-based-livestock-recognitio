import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Database, Cpu } from 'lucide-react';
import { insightsApi } from '../services/api/insightsApi';
import { useAuth } from '../context/AuthContext';

export const AIInsightsPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeFarmId } = useAuth();
  const [insights, setInsights] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    insightsApi
      .getAIInsights(activeFarmId)
      .then((data) => setInsights(data.insights || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [activeFarmId]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              AI HERD INTELLIGENCE & INSIGHTS
            </h1>
            <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 px-2 py-0.5 rounded font-mono">
              DB-COMPUTED ANALYTICS
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Evidence-backed insights computed directly from MongoDB telemetry, milk yields, vaccinations, and ML screenings.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="glass-panel p-10 rounded-3xl text-center text-xs text-slate-400 font-mono">
          COMPUTING INSIGHTS FROM DATABASE RECORDS...
        </div>
      ) : insights.length === 0 ? (
        <div className="glass-panel p-10 rounded-3xl text-center text-xs text-slate-400">
          No active anomalies or insights detected for this farm right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {insights.map((item) => (
            <div
              key={item.id}
              className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)] space-y-4 hover:border-[#2DE2E6]/40 transition-all duration-300"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-[#2DE2E6] uppercase px-2 py-0.5 rounded bg-[#0D1C2A] border border-[#2DE2E6]/30">
                    {item.category}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 flex items-center gap-1">
                    <Cpu className="w-3 h-3 text-[#2DE2E6]" />
                    {item.insightSource}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                    item.severity === 'CRITICAL'
                      ? 'bg-red-500/20 text-red-400 border-red-500/30'
                      : item.severity === 'WARNING'
                      ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  }`}
                >
                  {item.severity}
                </span>
              </div>

              <h3 className="font-display text-base font-bold text-white tracking-wide">{item.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>

              <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 text-xs text-slate-400 font-mono space-y-1">
                <div className="flex items-center gap-1.5 text-slate-300 font-bold">
                  <Database className="w-3.5 h-3.5 text-[#2DE2E6]" />
                  <span>Supporting Data:</span>
                </div>
                <p>{item.supportingData}</p>
              </div>

              <button
                type="button"
                onClick={() => (item.animalId ? navigate(`/animals/${item.animalId}`) : navigate('/animals'))}
                className="w-full p-3 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/30 text-xs text-[#2DE2E6] font-medium flex items-center justify-between text-left hover:bg-[#2DE2E6]/10"
              >
                <span>{item.recommendedNextAction}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
