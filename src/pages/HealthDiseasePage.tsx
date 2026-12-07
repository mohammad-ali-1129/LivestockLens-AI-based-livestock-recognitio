import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Stethoscope,
  Sparkles,
  AlertTriangle,
  Eye,
  Upload,
  Plus,
  Syringe,
  Download,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { healthApi } from '../services/api/healthApi';
import { animalApi } from '../services/api/animalApi';
import { useAuth } from '../context/AuthContext';

export const HealthDiseasePage: React.FC = () => {
  const { activeFarmId, user } = useAuth();
  const [dashboard, setDashboard] = useState<any>(null);
  const [vaccinations, setVaccinations] = useState<any[]>([]);
  const [animals, setAnimals] = useState<any[]>([]);
  const [selectedAnimalTag, setSelectedAnimalTag] = useState('');

  // Screening state
  const [selectedScanType, setSelectedScanType] = useState<'skin' | 'eye' | 'hoof' | 'udder' | 'wound'>('skin');
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>('/images/cow_gir.jpg');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isScreening, setIsScreening] = useState<boolean>(false);
  const [screeningResult, setScreeningResult] = useState<any>(null);

  // Vitals Risk Engine modal
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [tempC, setTempC] = useState('38.6');
  const [hrBpm, setHrBpm] = useState('68');
  const [rr, setRr] = useState('24');
  const [activityIdx, setActivityIdx] = useState('85');
  const [bcs, setBcs] = useState('3.5');
  const [obsNote, setObsNote] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const loadHealthData = useCallback(async () => {
    try {
      const [hData, vData, aData] = await Promise.all([
        healthApi.getHealthDashboard(activeFarmId),
        healthApi.getVaccinations({ farmId: activeFarmId }),
        animalApi.getAnimals({ farmId: activeFarmId, limit: 50 }),
      ]);
      setDashboard(hData);
      setVaccinations(vData.vaccinations || []);
      const animList = aData.animals || [];
      setAnimals(animList);
      if (animList[0] && !selectedAnimalTag) setSelectedAnimalTag(animList[0].tagNumber);
    } catch (err: any) {
      setFeedbackMsg(`Error: ${err.message}`);
    }
  }, [activeFarmId, selectedAnimalTag]);

  useEffect(() => {
    loadHealthData();
  }, [loadHealthData]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setSelectedFile(f);
      setSelectedImageUrl(URL.createObjectURL(f));
    }
  };

  const handleRunScreening = async () => {
    setIsScreening(true);
    setScreeningResult(null);
    try {
      const data = await healthApi.runHealthScreening({
        file: selectedFile,
        imageUrl: selectedImageUrl,
        scanType: selectedScanType,
        animalId: selectedAnimalTag || undefined,
      });
      setScreeningResult(data.scan);
      loadHealthData();
    } catch (err: any) {
      setFeedbackMsg(`Screening error: ${err.message}`);
    } finally {
      setIsScreening(false);
    }
  };

  const handleLogVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await healthApi.logHealthRecord({
        animalId: selectedAnimalTag,
        temperatureC: Number(tempC),
        heartRateBpm: Number(hrBpm),
        respiratoryRate: Number(rr),
        activityIndex: Number(activityIdx),
        bodyConditionScore: Number(bcs),
        observations: obsNote,
      });
      setFeedbackMsg(
        `Risk Engine Result for ${selectedAnimalTag}: ${res.riskEvaluation.riskLevel} RISK — ${res.riskEvaluation.reasons.join(' ')}`
      );
      setVitalsOpen(false);
      setObsNote('');
      loadHealthData();
    } catch (err: any) {
      setFeedbackMsg(`Error: ${err.message}`);
    }
  };

  const s = dashboard?.summary || {};

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              HEALTH & DISEASE INTELLIGENCE
            </h1>
            <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-mono">
              RULE ENGINE + VET QUEUE
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Real-time herd vitals, species-aware risk scoring, vaccinations, and visual health submissions.
          </p>
        </div>

        {(user?.role === 'FARMER' || user?.role === 'VETERINARIAN' || user?.role === 'ADMIN') && (
          <button
            type="button"
            onClick={() => setVitalsOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs uppercase self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Log Vitals & Risk Check</span>
          </button>
        )}
      </div>

      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/40 text-[#2DE2E6] text-xs">{feedbackMsg}</div>
      )}

      {/* Summary Cards from DB */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-emerald-500/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Herd Health Score</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-extrabold text-white">{s.overallHealthScore ?? 0}%</p>
          <p className="text-xs text-emerald-400 mt-1">
            {s.healthyCount ?? 0} of {s.totalMonitored ?? 0} Monitored Healthy
          </p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-amber-500/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Under Observation</span>
            <Eye className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-3xl font-extrabold text-white">{s.observationCount ?? 0}</p>
          <p className="text-xs text-amber-400 mt-1">Avg Temp: {s.avgTemperatureC ? `${s.avgTemperatureC}°C` : 'N/A'}</p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-red-500/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Critical Cases</span>
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <p className="text-3xl font-extrabold text-white">{s.criticalCount ?? 0}</p>
          <p className="text-xs text-red-400 mt-1">Avg HR: {s.avgHeartRateBpm ? `${s.avgHeartRateBpm} BPM` : 'N/A'}</p>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-[#2DE2E6]/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Pending Vet Reviews</span>
            <Sparkles className="w-4 h-4 text-[#2DE2E6]" />
          </div>
          <p className="text-3xl font-extrabold text-white">{s.pendingVetReviews ?? 0}</p>
          <p className="text-xs text-[#2DE2E6] mt-1">Awaiting clinical sign-off</p>
        </div>
      </div>

      {/* Health Trends Chart */}
      {dashboard?.healthTrends?.length > 0 && (
        <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)]">
          <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider mb-4">
            Herd Average Health Score Trend
          </h3>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboard.healthTrends}>
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0D1C2A', borderColor: '#2DE2E6', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="avgScore" stroke="#2DE2E6" fill="#2DE2E6" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Visual Health Screening Submission */}
      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2DE2E6]" />
              <h2 className="font-display text-lg font-bold text-white uppercase tracking-wider">
                VISUAL HEALTH SCREENING & VET QUEUE
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Submit skin, eye, hoof, udder, or wound images for preliminary screening and veterinary review.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono">
            SCREENING ONLY — NOT DIAGNOSIS
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Target Animal</label>
              <select
                value={selectedAnimalTag}
                onChange={(e) => setSelectedAnimalTag(e.target.value)}
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
              >
                {animals.map((a) => (
                  <option key={a.id} value={a.tagNumber}>{a.tagNumber} ({a.breed})</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['skin', 'eye', 'hoof', 'udder', 'wound'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedScanType(type)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold uppercase text-left ${
                    selectedScanType === type
                      ? 'bg-[#0D1C2A] text-[#2DE2E6] border-[#2DE2E6]'
                      : 'bg-[#07111D]/80 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <label className="block p-3 rounded-xl border border-dashed border-[#2DE2E6]/40 text-center cursor-pointer text-xs text-slate-300 hover:bg-[#0D1C2A]">
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileChange} />
              <Upload className="w-4 h-4 mx-auto mb-1 text-[#2DE2E6]" />
              <span>{selectedFile ? selectedFile.name : 'Upload Abnormality Photo (Optional)'}</span>
            </label>

            <div className="relative rounded-xl overflow-hidden border border-[rgba(120,220,255,0.2)] bg-black/40 h-40">
              <img src={selectedImageUrl} alt="Target Scan" className="w-full h-full object-cover" />
            </div>

            <button
              type="button"
              onClick={handleRunScreening}
              disabled={isScreening}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2"
            >
              <Stethoscope className="w-4 h-4" />
              <span>{isScreening ? 'SUBMITTING...' : 'SUBMIT HEALTH SCREENING'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {screeningResult ? (
              <div className="p-5 rounded-2xl bg-[#07111D]/90 border border-[#2DE2E6]/40 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div>
                    <span className="text-[10px] font-mono text-[#2DE2E6]">SCREENING ID #{screeningResult.scanId}</span>
                    <h3 className="font-display font-bold text-white text-base">
                      {screeningResult.scanType.toUpperCase()} — {screeningResult.animalId}
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    {screeningResult.riskCategory}
                  </span>
                </div>

                <div className="text-xs text-slate-300 space-y-1">
                  <p className="font-semibold text-slate-400 uppercase">Observed Telemetry / Features:</p>
                  {(screeningResult.observedFeatures || []).map((f: string) => (
                    <p key={f}>• {f}</p>
                  ))}
                  {screeningResult.confidenceScore !== null && (
                    <p className="font-mono text-[#2DE2E6]">Model Confidence: {screeningResult.confidenceScore}%</p>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs">
                  <p className="font-bold mb-1">SUGGESTED NEXT ACTION:</p>
                  <p>{screeningResult.suggestedNextAction}</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400 font-mono">
                  {screeningResult.disclaimer}
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#07111D]/60 border border-slate-800 space-y-3">
                <h3 className="font-display text-sm font-bold text-white uppercase">Recent Visual Screenings</h3>
                {(dashboard?.recentScans || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No visual screenings submitted yet.</p>
                ) : (
                  (dashboard?.recentScans || []).slice(0, 5).map((sc: any) => (
                    <div key={sc.id} className="p-3 rounded-xl bg-[#0D1C2A] border border-slate-800 flex justify-between items-center text-xs">
                      <div>
                        <span className="font-bold text-white">{sc.animalId}</span> • {sc.scanType.toUpperCase()} ({sc.scanId})
                        <p className="text-[11px] text-slate-400">{sc.suggestedNextAction}</p>
                      </div>
                      <span className="font-mono text-[10px] px-2 py-1 rounded bg-[#07111D] text-[#2DE2E6]">{sc.status}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Herd Vaccination Management Table */}
      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Syringe className="w-4 h-4 text-[#2DE2E6]" />
            <h3 className="font-display text-base font-bold text-white uppercase">Vaccination Schedule & Compliance</h3>
          </div>
          <button
            type="button"
            onClick={() => healthApi.exportVaccinationsCsv(activeFarmId)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/30 text-xs text-[#2DE2E6]"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
        <div className="space-y-2">
          {vaccinations.length === 0 ? (
            <p className="text-xs text-slate-400">No vaccination records found.</p>
          ) : (
            vaccinations.map((v) => (
              <div key={v.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex flex-wrap justify-between items-center gap-2 text-xs">
                <div>
                  <span className="font-bold text-white">{v.animalId}</span> — {v.vaccineName}
                  <p className="text-[11px] text-slate-400">
                    Administered: {v.administrationDate} | Next Due: {v.nextDueDate} | Batch: {v.batchNumber}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded font-mono text-[10px] font-bold ${
                    v.status === 'OVERDUE'
                      ? 'bg-red-500/20 text-red-400'
                      : v.status === 'UPCOMING'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {v.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Log Vitals / Rule-Based Risk Engine Modal */}
      {vitalsOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-[#2DE2E6]/40 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Log Vitals & Evaluate Risk Engine</h3>
            <form onSubmit={handleLogVitals} className="space-y-3">
              <select
                value={selectedAnimalTag}
                onChange={(e) => setSelectedAnimalTag(e.target.value)}
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
              >
                {animals.map((a) => (
                  <option key={a.id} value={a.tagNumber}>{a.tagNumber} ({a.species} - {a.breed})</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Temperature (°C)</label>
                  <input type="number" step="0.1" value={tempC} onChange={(e) => setTempC(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Heart Rate (BPM)</label>
                  <input type="number" value={hrBpm} onChange={(e) => setHrBpm(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Resp Rate (/min)</label>
                  <input type="number" value={rr} onChange={(e) => setRr(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Activity Index (0-100)</label>
                  <input type="number" value={activityIdx} onChange={(e) => setActivityIdx(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Body Condition Score (1-5)</label>
                <input type="number" step="0.25" value={bcs} onChange={(e) => setBcs(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <textarea rows={2} value={obsNote} onChange={(e) => setObsNote(e.target.value)} placeholder="Clinical observations..." className="w-full glass-input rounded-xl p-2.5 text-xs text-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setVitalsOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#2DE2E6] text-[#07111D] text-xs font-extrabold">Evaluate & Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
