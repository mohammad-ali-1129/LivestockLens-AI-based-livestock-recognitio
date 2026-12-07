import React, { useState } from 'react';
import type { BreedAnalysisResult } from '../../types';
import { Award, ShieldCheck, MapPin, Scale, Milk, Sun, AlertTriangle, Link2, Download, RefreshCw, Eye } from 'lucide-react';

interface BreedResultPanelProps {
  result: BreedAnalysisResult | null;
  onRetry?: () => void;
  onLinkAnimal?: (analysisId: string, animalTag: string, updateBreed: boolean) => Promise<void>;
}

export const BreedResultPanel: React.FC<BreedResultPanelProps> = ({ result, onRetry, onLinkAnimal }) => {
  const [showGradCam, setShowGradCam] = useState(false);
  const [linkTag, setLinkTag] = useState('');
  const [updateBreedFlag, setUpdateBreedFlag] = useState(false);
  const [linkingMsg, setLinkingMsg] = useState<string | null>(null);

  if (!result) {
    return (
      <div className="glass-panel p-8 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col items-center justify-center text-center h-full min-h-[400px]">
        <Award className="w-12 h-12 text-slate-600 mb-3" />
        <h4 className="font-display text-base font-bold text-slate-300">AWAITING AI INFERENCE</h4>
        <p className="text-xs text-slate-400 max-w-sm mt-1">
          Upload, capture, or select a livestock image and click "ANALYZE BREED" to run the FastAPI computer vision service.
        </p>
      </div>
    );
  }

  const handleDownloadReport = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `breed-analysis-${result.analysisId || Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onLinkAnimal || !result.id || !linkTag.trim()) return;
    try {
      await onLinkAnimal(result.id, linkTag.trim(), updateBreedFlag);
      setLinkingMsg(`Linked analysis to ${linkTag.trim().toUpperCase()}`);
      setLinkTag('');
    } catch (err: any) {
      setLinkingMsg(`Error: ${err.message}`);
    }
  };

  if (!result.modelAvailable || result.inferenceStatus === 'MODEL_UNAVAILABLE') {
    return (
      <div className="glass-panel p-6 rounded-2xl border border-amber-500/40 flex flex-col space-y-5">
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-950/40 border border-amber-500/40">
          <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="text-[10px] font-mono text-amber-300 uppercase">MODEL WEIGHTS NOT LOADED</span>
            <h3 className="font-display text-lg font-bold text-white">Trained Breed Model Unavailable</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{result.message}</p>
          </div>
        </div>

        <div className="relative rounded-xl overflow-hidden bg-black/50 border border-slate-800 h-56">
          <img src={result.analyzedImageUrl} alt="Submitted livestock" className="w-full h-full object-contain" />
        </div>

        {result.imageTelemetry && (
          <div className="p-4 rounded-xl bg-[#07111D]/80 border border-slate-800 space-y-2">
            <p className="text-[10px] font-mono text-[#2DE2E6] uppercase">Real OpenCV Image Telemetry</p>
            <div className="grid grid-cols-3 gap-2 text-xs font-mono">
              <div>
                <span className="text-slate-400 block text-[10px]">Resolution</span>
                <span className="text-white">{result.imageTelemetry.width}x{result.imageTelemetry.height}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Sharpness</span>
                <span className="text-white">{result.imageTelemetry.sharpnessScore}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Brightness</span>
                <span className="text-white">{result.imageTelemetry.meanBrightness}</span>
              </div>
            </div>
          </div>
        )}

        <div className="p-4 rounded-xl bg-[#07111D] border border-slate-800 text-xs text-slate-300 space-y-2">
          <p className="font-bold text-white">How to activate live PyTorch inference:</p>
          <code className="block p-2 rounded bg-black/60 text-[#2DE2E6] font-mono text-[11px] overflow-x-auto">
            python ai_service/train_breed_model.py --data-dir datasets/breeds --arch efficientnet_b0 --output ai_service/models/breed_classifier.pt
          </code>
          <p className="text-[11px] text-slate-400">
            This platform never generates fabricated or random predictions when trained model weights are absent.
          </p>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="w-full py-2.5 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/40 text-[#2DE2E6] text-xs font-semibold flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Inference Check</span>
          </button>
        )}
      </div>
    );
  }

  const confidenceVal = result.confidence ?? 0;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (confidenceVal / 100) * circumference;
  const displayImage = showGradCam && result.gradCamDataUrl ? result.gradCamDataUrl : result.analyzedImageUrl;

  return (
    <div className="glass-panel p-5 md:p-6 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col space-y-5">
      {result.lowConfidenceWarning && (
        <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Low prediction confidence (&lt;70%). Recapture a clearer side-profile image for higher certainty.</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-gradient-to-r from-[#0D1C2A] to-[#0B1724] border border-[#2DE2E6]/30">
        <div>
          <span className="text-[10px] font-mono text-[#2DE2E6] uppercase tracking-wider">
            IDENTIFIED BREED • {result.analysisId}
          </span>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <span>{result.identifiedBreed}</span>
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {result.characteristics?.origin || 'Registry Match'} • Model: {result.modelVersion} ({result.processingTimeMs ?? 0} ms)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-20 h-20 flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90">
              <circle cx="40" cy="40" r={radius} className="stroke-slate-800" strokeWidth="6" fill="transparent" />
              <circle
                cx="40"
                cy="40"
                r={radius}
                className="stroke-[#2DE2E6] transition-all duration-1000 ease-out"
                strokeWidth="6"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display font-extrabold text-sm text-white">{confidenceVal}%</span>
              <span className="text-[8px] text-slate-400 uppercase tracking-wider">MATCH</span>
            </div>
          </div>
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden bg-black/50 border border-[rgba(120,220,255,0.15)] group min-h-[260px]">
        <img
          src={displayImage}
          alt={result.identifiedBreed || 'Analyzed Animal'}
          className="w-full h-72 object-cover brightness-[0.92]"
        />
        {result.gradCamDataUrl && (
          <button
            type="button"
            onClick={() => setShowGradCam((v) => !v)}
            className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#0D1C2A]/90 border border-[#2DE2E6]/40 text-[11px] font-mono text-[#2DE2E6] flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showGradCam ? 'Original Image' : 'Grad-CAM Heatmap'}</span>
          </button>
        )}

        {result.featureAnnotations.map((feature, idx) => (
          <div
            key={feature.id || idx}
            style={{ left: `${feature.xPercentage}%`, top: `${feature.yPercentage}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 group/callout"
          >
            <div className="relative w-4 h-4 rounded-full bg-[#2DE2E6] border-2 border-white shadow-[0_0_10px_#2DE2E6]" />
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 bg-[#0D1C2A]/90 backdrop-blur-md px-2.5 py-1 rounded-lg border border-[#2DE2E6]/40 text-white shadow-xl whitespace-nowrap z-20">
              <p className="text-[10px] font-bold font-mono text-[#2DE2E6]">{feature.label}</p>
              <p className="text-[9px] text-slate-300 max-w-[160px] whitespace-normal hidden group-hover/callout:block">
                {feature.description}
              </p>
            </div>
          </div>
        ))}
      </div>

      {result.alternatives.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">POSSIBLE ALTERNATIVES</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {result.alternatives.map((alt) => (
              <div key={alt.name} className="p-2.5 rounded-xl bg-[#07111D]/80 border border-[rgba(120,220,255,0.08)] flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">{alt.name}</span>
                <span className="text-xs font-mono font-bold text-[#2DE2E6]">{alt.confidence}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.characteristics && (
        <div>
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            REFERENCE BREED CHARACTERISTICS (ESTIMATED TRAITS, NOT ANIMAL MEASUREMENTS)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#07111D]/80 border border-[rgba(120,220,255,0.1)]">
              <div className="flex items-center gap-1.5 text-[#2DE2E6] mb-1">
                <MapPin className="w-3.5 h-3.5" />
                <span className="text-[10px] font-semibold uppercase">Origin</span>
              </div>
              <p className="text-xs font-bold text-white">{result.characteristics.origin}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#07111D]/80 border border-[rgba(120,220,255,0.1)]">
              <div className="flex items-center gap-1.5 text-[#2DE2E6] mb-1">
                <Scale className="w-3.5 h-3.5" />
                <span className="text-[10px] font-semibold uppercase">Typical Weight</span>
              </div>
              <p className="text-xs font-bold text-white">{result.characteristics.averageWeight}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#07111D]/80 border border-[rgba(120,220,255,0.1)]">
              <div className="flex items-center gap-1.5 text-emerald-400 mb-1">
                <Milk className="w-3.5 h-3.5" />
                <span className="text-[10px] font-semibold uppercase">Typical Milk</span>
              </div>
              <p className="text-xs font-bold text-white">{result.characteristics.milkProduction}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#07111D]/80 border border-[rgba(120,220,255,0.1)]">
              <div className="flex items-center gap-1.5 text-amber-400 mb-1">
                <Sun className="w-3.5 h-3.5" />
                <span className="text-[10px] font-semibold uppercase">Heat Tolerance</span>
              </div>
              <p className="text-xs font-bold text-white">{result.characteristics.heatTolerance}</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-3 leading-relaxed bg-[#07111D]/40 p-3 rounded-xl border border-slate-800">
            {result.characteristics.description}
          </p>
        </div>
      )}

      {/* Link to Animal & Actions */}
      <div className="pt-2 border-t border-slate-800 space-y-3">
        {onLinkAnimal && result.id && (
          <form onSubmit={handleLinkSubmit} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={linkTag}
              onChange={(e) => setLinkTag(e.target.value)}
              placeholder="Animal Tag (e.g. COW-1021)"
              className="flex-1 min-w-[160px] glass-input rounded-xl px-3 py-2 text-xs text-white"
            />
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={updateBreedFlag}
                onChange={(e) => setUpdateBreedFlag(e.target.checked)}
                className="rounded bg-slate-900 border-slate-700"
              />
              <span>Update breed</span>
            </label>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-[#2DE2E6]/15 border border-[#2DE2E6]/40 text-[#2DE2E6] text-xs font-semibold flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Link Animal</span>
            </button>
          </form>
        )}
        {linkingMsg && <p className="text-xs text-emerald-400 font-mono">{linkingMsg}</p>}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadReport}
            className="px-4 py-2 rounded-xl bg-[#0D1C2A] border border-slate-700 text-xs text-slate-200 hover:border-[#2DE2E6]/40 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#2DE2E6]" />
            <span>Download Report</span>
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 rounded-xl bg-[#0D1C2A] border border-slate-700 text-xs text-slate-200 hover:border-[#2DE2E6]/40 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#2DE2E6]" />
              <span>Retry Analysis</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
