import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, X, ChevronRight, Activity } from 'lucide-react';
import type { Animal } from '../../types';

interface FarmMonitoringMapProps {
  animals: Animal[];
}

export const FarmMonitoringMap: React.FC<FarmMonitoringMapProps> = ({ animals }) => {
  const navigate = useNavigate();
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);

  const getMarkerColor = (status: Animal['status']) => {
    switch (status) {
      case 'healthy':
        return {
          bg: 'bg-emerald-500',
          ring: 'ring-emerald-400/40',
          glow: 'shadow-[0_0_12px_#10B981]',
          badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
        };
      case 'observation':
        return {
          bg: 'bg-amber-500',
          ring: 'ring-amber-400/40',
          glow: 'shadow-[0_0_12px_#F59E0B]',
          badge: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
        };
      case 'critical':
        return {
          bg: 'bg-red-500',
          ring: 'ring-red-400/40',
          glow: 'shadow-[0_0_12px_#EF4444]',
          badge: 'bg-red-500/20 text-red-400 border-red-500/40',
        };
    }
  };

  const hasSimulatedData = animals.some((a) => a.dataSource === 'SIMULATION' || a.dataSource === 'MANUAL');

  return (
    <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col h-full relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-base font-bold text-white tracking-wide">FARM MONITORING</h3>
            <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 px-2 py-0.5 rounded font-mono">
              2D TELEMETRY
            </span>
            {hasSimulatedData && (
              <span className="text-[10px] bg-amber-500/10 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-mono">
                INCLUDES SIMULATED / MANUAL COORDS
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">Backend-sourced animal positioning & geofence overlay</p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_#10B981]" />
            <span className="text-slate-300">Healthy</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_6px_#F59E0B]" />
            <span className="text-slate-300">Observation</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_6px_#EF4444]" />
            <span className="text-slate-300">Critical</span>
          </div>
        </div>
      </div>

      <div className="relative flex-1 min-h-[360px] md:min-h-[420px] rounded-xl overflow-hidden border border-[rgba(120,220,255,0.1)] group">
        <img
          src="/images/farm_aerial_2d.jpg"
          alt="Aerial Farm Overview"
          className="w-full h-full object-cover brightness-[0.75] contrast-[1.1] transition-transform duration-700 group-hover:scale-105"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-[#07111D]/80 via-transparent to-[#07111D]/40 pointer-events-none" />
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(rgba(45, 226, 230, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(45, 226, 230, 0.3) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {animals.map((animal) => {
          const colors = getMarkerColor(animal.status);
          const isSelected = selectedAnimal?.id === animal.id;

          return (
            <div
              key={animal.id}
              onClick={() => setSelectedAnimal(animal)}
              style={{
                left: `${animal.coordinates.xPercentage}%`,
                top: `${animal.coordinates.yPercentage}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer z-20 group/marker"
            >
              {(animal.status !== 'healthy' || isSelected) && (
                <span className={`absolute -inset-2 rounded-full ${colors.bg} opacity-50 animate-ping`} />
              )}

              <div
                className={`relative w-7 h-7 rounded-full ${colors.bg} ${colors.glow} flex items-center justify-center text-white border-2 border-white/80 transition-all duration-200 hover:scale-125 ${
                  isSelected ? 'scale-125 ring-4 ring-[#2DE2E6]' : ''
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-white" />
              </div>

              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 hidden group-hover/marker:flex items-center gap-1 bg-[#0D1C2A]/90 backdrop-blur-md px-2 py-1 rounded border border-[rgba(120,220,255,0.2)] text-[10px] font-mono text-white whitespace-nowrap z-30 shadow-lg">
                <span className="font-bold">{animal.tagNumber}</span>
                <span className="text-slate-400">({animal.breed})</span>
              </div>
            </div>
          );
        })}

        {selectedAnimal && (
          <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 bg-[#0D1C2A]/95 backdrop-blur-xl border border-[#2DE2E6]/40 p-4 rounded-xl shadow-2xl z-30 animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div className="flex items-start justify-between mb-3 border-b border-slate-700/50 pb-2">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-display font-bold text-white text-sm">{selectedAnimal.tagNumber}</h4>
                  <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono">
                    {selectedAnimal.rfidTag}
                  </span>
                </div>
                <p className="text-xs text-[#2DE2E6] font-medium">
                  {selectedAnimal.name || selectedAnimal.breed} • {selectedAnimal.breed}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAnimal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs mb-3">
              <div className="bg-[#07111D]/80 p-2 rounded border border-slate-800">
                <p className="text-[10px] text-slate-400">Health Score</p>
                <div className="flex items-center gap-1.5 font-bold mt-0.5 text-white">
                  <Activity className="w-3.5 h-3.5 text-[#2DE2E6]" />
                  <span>{selectedAnimal.healthScore}%</span>
                </div>
              </div>
              <div className="bg-[#07111D]/80 p-2 rounded border border-slate-800">
                <p className="text-[10px] text-slate-400">Status</p>
                <span
                  className={`inline-block text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded mt-0.5 border ${
                    getMarkerColor(selectedAnimal.status).badge
                  }`}
                >
                  {selectedAnimal.status}
                </span>
              </div>
            </div>

            <div className="space-y-1 text-[11px] text-slate-300 mb-3">
              <div className="flex justify-between">
                <span className="text-slate-400">Pasture Zone:</span>
                <span className="font-medium text-white">{selectedAnimal.pastureZone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Coordinates:</span>
                <span className="font-mono text-white">
                  {selectedAnimal.latitude?.toFixed(4) ?? '—'}, {selectedAnimal.longitude?.toFixed(4) ?? '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Location Source:</span>
                <span className="font-mono text-amber-300">{selectedAnimal.dataSource || 'MANUAL'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Last Update:</span>
                <span className="font-medium text-slate-300">
                  {new Date(selectedAnimal.lastChecked).toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate(`/animals/${selectedAnimal.id}`)}
              className="w-full py-2 bg-[#2DE2E6]/10 hover:bg-[#2DE2E6]/20 border border-[#2DE2E6]/40 text-[#2DE2E6] font-semibold text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>VIEW FULL ANIMAL PROFILE</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
