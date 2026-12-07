import React from 'react';
import { Check, Loader2, Cpu, ShieldCheck, Eye, Database, Layers } from 'lucide-react';

interface AIAnalysisPanelProps {
  currentStep: number; // 0 to 5
  isAnalyzing: boolean;
  selectedImageUrl: string;
}

export const AIAnalysisPanel: React.FC<AIAnalysisPanelProps> = ({
  currentStep,
  isAnalyzing,
  selectedImageUrl,
}) => {
  const steps = [
    { label: 'Image received', icon: Eye },
    { label: 'Animal detected', icon: ShieldCheck },
    { label: 'Analyzing features', icon: Cpu },
    { label: 'Comparing breed database', icon: Database },
    { label: 'Generating result', icon: Layers },
  ];

  return (
    <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">AI ANALYSIS</h3>
        <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30 font-mono">
          {isAnalyzing ? 'RUNNING INFERENCE' : 'PIPELINE IDLE'}
        </span>
      </div>

      {/* Visual Scanning Viewport */}
      <div className="relative rounded-xl overflow-hidden bg-black/60 border border-[rgba(120,220,255,0.15)] h-52 mb-5 flex items-center justify-center">
        {selectedImageUrl ? (
          <>
            <img src={selectedImageUrl} alt="Target Animal" className="w-full h-full object-contain" />

            {/* Bounding Box Grid Overlay */}
            <div className="absolute inset-4 border border-[#2DE2E6]/40 rounded-lg pointer-events-none">
              {/* Corner brackets */}
              <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-[#2DE2E6]" />
              <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-[#2DE2E6]" />
              <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-[#2DE2E6]" />
              <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-[#2DE2E6]" />
            </div>

            {/* Scanline element */}
            {isAnalyzing && <div className="animate-scanline" />}

            {/* Telemetry text */}
            <div className="absolute top-2 left-2 bg-[#07111D]/80 backdrop-blur px-2 py-0.5 rounded text-[9px] font-mono text-[#2DE2E6]">
              RES: 1920x1080 | MODEL: RESNET-152-LIVESTOCK
            </div>
          </>
        ) : (
          <div className="text-center p-6">
            <Cpu className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-400">Select an image to start Computer Vision pipeline</p>
          </div>
        )}
      </div>

      {/* Checklist steps */}
      <div className="space-y-3 flex-1">
        {steps.map((step, idx) => {
          const stepNumber = idx + 1;
          const isDone = currentStep > stepNumber;
          const isCurrent = currentStep === stepNumber;
          const Icon = step.icon;

          return (
            <div
              key={step.label}
              className={`p-3 rounded-xl border flex items-center justify-between transition-all duration-200 ${
                isDone
                  ? 'bg-[#0D1C2A]/60 border-emerald-500/30 text-emerald-400'
                  : isCurrent
                  ? 'bg-[#0D1C2A] border-[#2DE2E6] text-white shadow-[0_0_12px_rgba(45,226,230,0.15)]'
                  : 'bg-[#07111D]/40 border-slate-800/60 text-slate-500'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-1.5 rounded-lg border ${
                    isDone
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : isCurrent
                      ? 'bg-[#2DE2E6]/10 border-[#2DE2E6]/30 text-[#2DE2E6]'
                      : 'bg-slate-800 border-slate-700 text-slate-600'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-medium">{step.label}</span>
              </div>

              <div>
                {isDone && <Check className="w-4 h-4 text-emerald-400" />}
                {isCurrent && <Loader2 className="w-4 h-4 text-[#2DE2E6] animate-spin" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
