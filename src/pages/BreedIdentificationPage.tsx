import React, { useState, useEffect } from 'react';
import { ImageUploadPanel } from '../components/breed/ImageUploadPanel';
import { AIAnalysisPanel } from '../components/breed/AIAnalysisPanel';
import { BreedResultPanel } from '../components/breed/BreedResultPanel';
import { breedService } from '../services/breedService';
import type { BreedAnalysisResult } from '../types';
import { History, GitCompare, X, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const BreedIdentificationPage: React.FC = () => {
  const { activeFarmId } = useAuth();
  const sampleImages = breedService.getSampleImages();
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>(sampleImages[0].imageUrl);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [analysisResult, setAnalysisResult] = useState<BreedAnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRows, setHistoryRows] = useState<any[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [breedsCatalog, setBreedsCatalog] = useState<any[]>([]);
  const [compareBreedA, setCompareBreedA] = useState('');
  const [compareBreedB, setCompareBreedB] = useState('');

  useEffect(() => {
    breedService.getBreedsKnowledge().then((d) => {
      const list = d.breeds || [];
      setBreedsCatalog(list);
      if (list[0]) setCompareBreedA(list[0].name);
      if (list[1]) setCompareBreedB(list[1].name);
    }).catch(() => undefined);
  }, []);

  const handleStartAnalysis = async () => {
    if (!selectedImageUrl || isAnalyzing) return;
    setErrorMsg(null);
    setIsAnalyzing(true);
    setCurrentStep(1);
    setAnalysisResult(null);

    try {
      const result = await breedService.analyzeImage(
        { file: selectedFile, imageUrl: selectedImageUrl },
        (step) => setCurrentStep(step)
      );
      setAnalysisResult(result);
    } catch (err: any) {
      setErrorMsg(err.message || 'Breed identification failed.');
    } finally {
      setIsAnalyzing(false);
      setCurrentStep(6);
    }
  };

  const openHistory = async () => {
    setHistoryOpen(true);
    try {
      const data = await breedService.getHistory(activeFarmId);
      setHistoryRows(data.history || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const breedA = breedsCatalog.find((b) => b.name === compareBreedA);
  const breedB = breedsCatalog.find((b) => b.name === compareBreedB);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              AI BREED IDENTIFICATION
            </h1>
            <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 px-2 py-0.5 rounded font-mono">
              COMPUTER VISION
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Upload or capture an image to run the Python FastAPI PyTorch breed inference pipeline.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)] text-xs font-semibold text-slate-300 hover:text-white hover:border-[#2DE2E6]/40 transition-colors"
          >
            <GitCompare className="w-4 h-4 text-[#2DE2E6]" />
            <span>Compare Breeds</span>
          </button>
          <button
            type="button"
            onClick={openHistory}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D1C2A] border border-[rgba(120,220,255,0.12)] text-xs font-semibold text-slate-300 hover:text-white hover:border-[#2DE2E6]/40 transition-colors"
          >
            <History className="w-4 h-4 text-[#2DE2E6]" />
            <span>View History</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 min-h-[500px]">
          <ImageUploadPanel
            sampleImages={sampleImages}
            selectedImageUrl={selectedImageUrl}
            onSelectImage={(url, file) => {
              setSelectedImageUrl(url);
              setSelectedFile(file ?? null);
            }}
            onStartAnalysis={handleStartAnalysis}
            isAnalyzing={isAnalyzing}
          />
        </div>

        <div className="lg:col-span-4 min-h-[500px]">
          <AIAnalysisPanel
            currentStep={currentStep}
            isAnalyzing={isAnalyzing}
            selectedImageUrl={selectedImageUrl}
          />
        </div>

        <div className="lg:col-span-5 min-h-[500px]">
          <BreedResultPanel
            result={analysisResult}
            onRetry={handleStartAnalysis}
            onLinkAnimal={async (scanId, tag, updateBreed) => {
              await breedService.linkToAnimal(scanId, tag, updateBreed);
            }}
          />
        </div>
      </div>

      {/* Persisted Prediction History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl p-6 rounded-3xl border border-[#2DE2E6]/30 max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-lg font-bold text-white">Breed Identification History</h3>
              <button type="button" onClick={() => setHistoryOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            {historyRows.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No breed identification scans recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {historyRows.map((row) => (
                  <div key={row.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-3">
                      <img src={row.imageUrl} alt={row.predictedBreed} className="w-12 h-12 rounded-lg object-cover" />
                      <div>
                        <p className="font-bold text-white">
                          {row.predictedBreed} <span className="text-[#2DE2E6] font-mono">({row.confidence}%)</span>
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono">
                          {row.analysisId} • Status: {row.inferenceStatus} • Animal: {row.animalId || 'Unlinked'}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {new Date(row.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Breed Comparison Modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl p-6 rounded-3xl border border-[#2DE2E6]/30 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-lg font-bold text-white">Compare Breeds (Reference Database)</h3>
              <button type="button" onClick={() => setCompareOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <select
                value={compareBreedA}
                onChange={(e) => setCompareBreedA(e.target.value)}
                className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
              >
                {breedsCatalog.map((b) => (
                  <option key={b.id} value={b.name}>{b.name}</option>
                ))}
              </select>
              <select
                value={compareBreedB}
                onChange={(e) => setCompareBreedB(e.target.value)}
                className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
              >
                {breedsCatalog.map((b) => (
                  <option key={b.id} value={b.name}>{b.name}</option>
                ))}
              </select>
            </div>

            {breedA && breedB && (
              <div className="grid grid-cols-2 gap-4 text-xs">
                {[breedA, breedB].map((b) => (
                  <div key={b.id} className="p-4 rounded-2xl bg-[#07111D]/80 border border-slate-800 space-y-2">
                    <h4 className="font-display text-base font-bold text-[#2DE2E6]">{b.name}</h4>
                    <p><span className="text-slate-400">Origin:</span> {b.origin}</p>
                    <p><span className="text-slate-400">Typical Weight:</span> {b.typicalWeightRange}</p>
                    <p><span className="text-slate-400">Typical Milk:</span> {b.typicalMilkRange}</p>
                    <p><span className="text-slate-400">Heat Tolerance:</span> {b.heatTolerance}</p>
                    <p><span className="text-slate-400">Climate:</span> {b.climateSuitability}</p>
                    <p className="text-slate-400 pt-1">{b.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
