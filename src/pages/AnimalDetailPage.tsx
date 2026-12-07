import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Binary,
  Activity,
  ShieldCheck,
  Milk,
  Syringe,
  Stethoscope,
  Scan,
  Clock,
  Heart,
  Thermometer,
  Cpu,
  MapPin,
  Plus,
} from 'lucide-react';
import { animalApi } from '../services/api/animalApi';
import { healthApi } from '../services/api/healthApi';
import { vetApi } from '../services/api/vetApi';
import { apiClient } from '../services/api/apiClient';
import { useAuth } from '../context/AuthContext';

export const AnimalDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<
    'overview' | 'breed' | 'health' | 'medical' | 'vaccines' | 'milk' | 'ai' | 'timeline' | 'sensors' | 'location'
  >('overview');

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Consultation request modal
  const [vets, setVets] = useState<any[]>([]);
  const [requestVetOpen, setRequestVetOpen] = useState(false);
  const [selectedVetId, setSelectedVetId] = useState('');
  const [consultReason, setConsultReason] = useState('');

  // Add vaccination modal
  const [addVaxOpen, setAddVaxOpen] = useState(false);
  const [vaxName, setVaxName] = useState('Foot & Mouth Disease (FMD)');
  const [vaxAdminDate, setVaxAdminDate] = useState(new Date().toISOString().split('T')[0]);
  const [vaxDueDate, setVaxDueDate] = useState('');
  const [vaxBatch, setVaxBatch] = useState('BATCH-2026-01');

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await animalApi.getAnimalById(id);
      setDetail(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load animal profile');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
    vetApi.getVeterinarians().then((res) => {
      const list = res.veterinarians || [];
      setVets(list);
      if (list[0]) setSelectedVetId(list[0].id);
    }).catch(() => undefined);
  }, [loadDetail]);

  const handleRequestConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.animal) return;
    try {
      const res = await vetApi.requestConsultation({
        animalId: detail.animal.tagNumber,
        veterinarianId: selectedVetId,
        reason: consultReason,
      });
      setActionMsg(res.message);
      setRequestVetOpen(false);
      setConsultReason('');
      loadDetail();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleAddVaccination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.animal) return;
    try {
      const res = await healthApi.addVaccination({
        animalId: detail.animal.tagNumber,
        vaccineName: vaxName,
        administrationDate: vaxAdminDate,
        nextDueDate: vaxDueDate,
        administeredBy: user?.name || 'Farm Staff',
        batchNumber: vaxBatch,
      });
      setActionMsg(res.message);
      setAddVaxOpen(false);
      loadDetail();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSimulateTelemetry = async () => {
    if (!detail?.animal) return;
    try {
      await apiClient.post('/sensors/simulate', { animalId: detail.animal.tagNumber });
      setActionMsg('Simulated sensor & GPS packet recorded (labeled SIMULATION).');
      loadDetail();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  if (loading) {
    return (
      <div className="glass-panel p-12 rounded-3xl text-center text-xs text-slate-400 font-mono">
        LOADING ANIMAL PROFILE FROM MONGODB...
      </div>
    );
  }

  if (errorMsg || !detail?.animal) {
    return (
      <div className="space-y-4">
        <button onClick={() => navigate('/animals')} className="flex items-center gap-2 text-xs text-[#2DE2E6]">
          <ArrowLeft className="w-4 h-4" /> Back to Animals
        </button>
        <div className="p-6 rounded-2xl bg-red-950/50 border border-red-500/40 text-red-300 text-xs">
          {errorMsg || 'Animal not found.'}
        </div>
      </div>
    );
  }

  const { animal, breedInfo, latestVitals, healthHistory, healthScans, medicalRecords, vaccinations, milkProduction, breedAnalyses, sensorHistory, locationHistory, activityTimeline } = detail;

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Binary },
    { id: 'breed', label: 'Breed Info', icon: Scan },
    { id: 'health', label: 'Health History', icon: Activity },
    { id: 'medical', label: 'Medical Records', icon: Stethoscope },
    { id: 'vaccines', label: 'Vaccinations', icon: Syringe },
    { id: 'milk', label: 'Milk Production', icon: Milk },
    { id: 'ai', label: 'AI Analysis', icon: ShieldCheck },
    { id: 'timeline', label: 'Timeline', icon: Clock },
    { id: 'sensors', label: 'Sensors', icon: Cpu },
    { id: 'location', label: 'Location', icon: MapPin },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/animals')}
          className="flex items-center gap-2 text-xs text-[#2DE2E6] hover:text-white font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Herd Animals</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSimulateTelemetry}
            className="px-3 py-2 rounded-xl bg-[#0D1C2A] border border-amber-500/30 text-amber-300 text-xs font-mono"
          >
            Simulate Sensor Packet (Dev)
          </button>
          <button
            type="button"
            onClick={() => setRequestVetOpen(true)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] text-xs font-extrabold uppercase"
          >
            Request Vet Consultation
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs">
          {actionMsg}
        </div>
      )}

      {/* Banner */}
      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <img
            src={animal.imageUrl || '/images/cow_gir.jpg'}
            alt={animal.tagNumber}
            className="w-20 h-20 rounded-2xl object-cover border border-[#2DE2E6]/40 shrink-0"
          />
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                {animal.tagNumber}
              </h1>
              <span className="text-xs bg-[#0D1C2A] text-[#2DE2E6] px-2.5 py-1 rounded-lg border border-[#2DE2E6]/30 font-mono">
                {animal.rfidTag}
              </span>
              <span className="text-xs uppercase font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                {animal.status}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {animal.name} • {animal.species} ({animal.breed}) • {animal.gender} • {animal.pastureZone}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 text-center min-w-[96px]">
            <p className="text-[10px] text-slate-400 font-mono uppercase">Health Score</p>
            <p className="text-base font-extrabold text-[#2DE2E6]">{animal.healthScore}%</p>
          </div>
          <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 text-center min-w-[96px]">
            <p className="text-[10px] text-slate-400 font-mono uppercase">Weight</p>
            <p className="text-base font-extrabold text-white">{animal.weightKg} kg</p>
          </div>
          <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 text-center min-w-[96px]">
            <p className="text-[10px] text-slate-400 font-mono uppercase">Milk Yield</p>
            <p className="text-base font-extrabold text-emerald-400">{animal.milkYieldLitersPerDay} L/d</p>
          </div>
        </div>
      </div>

      {/* 10 Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[rgba(120,220,255,0.1)]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/40'
                  : 'text-slate-400 hover:text-white hover:bg-[#0D1C2A]/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Panels */}
      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.12)] min-h-[340px]">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-mono">
            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-white uppercase mb-3">Profile Specifications</h3>
              <div className="flex justify-between p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                <span className="text-slate-400">Species / Breed:</span>
                <span className="text-white">{animal.species} • {animal.breed}</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                <span className="text-slate-400">Age / DOB:</span>
                <span className="text-white">{animal.ageMonths} mos ({animal.dateOfBirth || 'N/A'})</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                <span className="text-slate-400">Pregnancy Status:</span>
                <span className="text-white">{animal.pregnancyStatus}</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                <span className="text-slate-400">Vaccination Status:</span>
                <span className="text-[#2DE2E6]">{animal.vaccinationStatus}</span>
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-white uppercase mb-3">Latest Measured Vitals</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                  <div className="flex items-center gap-1.5 text-amber-400 mb-1"><Thermometer className="w-3.5 h-3.5" /> Temp</div>
                  <p className="text-lg font-bold text-white">{latestVitals?.temperatureC ? `${latestVitals.temperatureC}°C` : 'No reading'}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                  <div className="flex items-center gap-1.5 text-red-400 mb-1"><Heart className="w-3.5 h-3.5" /> Heart Rate</div>
                  <p className="text-lg font-bold text-white">{latestVitals?.heartRateBpm ? `${latestVitals.heartRateBpm} BPM` : 'No reading'}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                  <div className="flex items-center gap-1.5 text-[#2DE2E6] mb-1"><Activity className="w-3.5 h-3.5" /> Activity</div>
                  <p className="text-lg font-bold text-white">{latestVitals?.activityIndex ?? 'No reading'}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800">
                  <div className="flex items-center gap-1.5 text-emerald-400 mb-1"><ShieldCheck className="w-3.5 h-3.5" /> BCS</div>
                  <p className="text-lg font-bold text-white">{latestVitals?.bodyConditionScore ? `${latestVitals.bodyConditionScore}/5` : 'N/A'}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'breed' && (
          <div className="space-y-3 text-xs">
            <h3 className="font-display text-sm font-bold text-white uppercase">Breed Knowledge Reference: {animal.breed}</h3>
            {breedInfo ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#07111D]/80 border border-slate-800 space-y-2">
                  <p><strong className="text-slate-400">Origin:</strong> {breedInfo.origin}</p>
                  <p><strong className="text-slate-400">Climate Suitability:</strong> {breedInfo.climateSuitability}</p>
                  <p><strong className="text-slate-400">Typical Weight Range:</strong> {breedInfo.typicalWeightRange}</p>
                  <p><strong className="text-slate-400">Typical Milk Range:</strong> {breedInfo.typicalMilkRange}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#07111D]/80 border border-slate-800 space-y-2">
                  <p className="text-slate-300">{breedInfo.description}</p>
                  <p className="text-[#2DE2E6]">{breedInfo.managementInfo}</p>
                </div>
              </div>
            ) : (
              <p className="text-slate-400">No detailed catalog entry stored for {animal.breed}.</p>
            )}
          </div>
        )}

        {activeTab === 'health' && (
          <div className="space-y-3 text-xs">
            <h3 className="font-display text-sm font-bold text-white uppercase">Health Measurement History</h3>
            {healthHistory.length === 0 ? (
              <p className="text-slate-400">No health measurement records logged yet.</p>
            ) : (
              healthHistory.map((h: any) => (
                <div key={h.id} className="p-3.5 rounded-xl bg-[#07111D]/80 border border-slate-800 space-y-1">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#2DE2E6] font-bold">Risk: {h.riskLevel} (Score {h.healthScore}%)</span>
                    <span className="text-slate-400">{new Date(h.recordedAt).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-300">Temp: {h.temperatureC ?? '—'}°C • HR: {h.heartRateBpm ?? '—'} BPM • Activity: {h.activityIndex ?? '—'}</p>
                  <p className="text-slate-400">{(h.riskReasons || []).join(' ')}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'medical' && (
          <div className="space-y-3 text-xs">
            <h3 className="font-display text-sm font-bold text-white uppercase">Veterinary Medical Records</h3>
            {medicalRecords.length === 0 ? (
              <p className="text-slate-400">No clinical medical records logged for this animal.</p>
            ) : (
              medicalRecords.map((m: any) => (
                <div key={m.id} className="p-4 rounded-xl bg-[#07111D]/80 border border-slate-800 space-y-1.5">
                  <div className="flex justify-between font-mono">
                    <span className="text-white font-bold">{m.examinationDate} — {m.veterinarianName}</span>
                    {m.followUpDate && <span className="text-amber-300">Follow-up: {m.followUpDate}</span>}
                  </div>
                  <p className="text-slate-300"><strong className="text-slate-400">Findings:</strong> {m.clinicalFindings}</p>
                  <p className="text-[#2DE2E6]"><strong className="text-slate-400">Treatment:</strong> {m.treatment} ({m.medication})</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'vaccines' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white uppercase">Vaccination History</h3>
              <button
                type="button"
                onClick={() => setAddVaxOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[#2DE2E6]/15 border border-[#2DE2E6]/40 text-[#2DE2E6] flex items-center gap-1 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Vaccination
              </button>
            </div>
            {vaccinations.length === 0 ? (
              <p className="text-slate-400">No vaccinations recorded yet.</p>
            ) : (
              vaccinations.map((v: any) => (
                <div key={v.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-white">{v.vaccineName}</p>
                    <p className="text-[11px] text-slate-400">
                      Administered: {v.administrationDate} • Next Due: {v.nextDueDate} • Batch: {v.batchNumber}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded font-mono font-bold bg-[#0D1C2A] text-[#2DE2E6]">{v.status}</span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'milk' && (
          <div className="space-y-3 text-xs">
            <h3 className="font-display text-sm font-bold text-white uppercase">Individual Milk Production</h3>
            {milkProduction.length === 0 ? (
              <p className="text-slate-400">No milk yield logs recorded for this animal.</p>
            ) : (
              milkProduction.map((m: any) => (
                <div key={m.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex justify-between items-center font-mono">
                  <span className="text-white">{m.date}</span>
                  <span className="text-slate-300">AM: {m.morningYieldLiters}L | PM: {m.eveningYieldLiters}L</span>
                  <span className="text-emerald-400 font-bold">{m.totalYieldLiters} L ({m.fatPercentage}% fat)</span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-4 text-xs">
            <h3 className="font-display text-sm font-bold text-white uppercase">Linked AI Breed & Health Screenings</h3>
            {breedAnalyses.length === 0 && healthScans.length === 0 ? (
              <p className="text-slate-400">No AI analyses linked to this animal yet.</p>
            ) : (
              <>
                {breedAnalyses.map((b: any) => (
                  <div key={b.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex justify-between">
                    <span>Breed Scan {b.analysisId}: <strong>{b.predictedBreed}</strong> ({b.confidence}%)</span>
                    <span className="font-mono text-slate-400">{new Date(b.timestamp).toLocaleDateString()}</span>
                  </div>
                ))}
                {healthScans.map((s: any) => (
                  <div key={s.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex justify-between">
                    <span>Health Screening {s.scanId} ({s.scanType}): {s.riskCategory} — Vet Status: {s.status}</span>
                    <span className="font-mono text-slate-400">{new Date(s.timestamp).toLocaleDateString()}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="space-y-2.5 text-xs font-mono">
            {activityTimeline.length === 0 ? (
              <p className="text-slate-400">No timeline events yet.</p>
            ) : (
              activityTimeline.map((t: any) => (
                <div key={t.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex justify-between gap-4">
                  <div>
                    <p className="text-[#2DE2E6] font-bold">{t.title}</p>
                    <p className="text-slate-300 mt-0.5">{t.detail}</p>
                  </div>
                  <span className="text-slate-400 shrink-0">{new Date(t.timestamp).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'sensors' && (
          <div className="space-y-2.5 text-xs font-mono">
            <h3 className="font-display text-sm font-bold text-white uppercase">Sensor Telemetry History</h3>
            {sensorHistory.length === 0 ? (
              <p className="text-slate-400">No sensor telemetry packets recorded.</p>
            ) : (
              sensorHistory.map((s: any) => (
                <div key={s.id} className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 flex justify-between">
                  <span>{s.metric.toUpperCase()}: <strong className="text-white">{s.value} {s.unit}</strong></span>
                  <span className={s.dataSource === 'SENSOR' ? 'text-emerald-400' : 'text-amber-300'}>
                    {s.dataSource} • {new Date(s.timestamp).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'location' && (
          <div className="space-y-3 text-xs font-mono">
            <h3 className="font-display text-sm font-bold text-white uppercase">GPS & Pasture Location History</h3>
            <div className="p-3 rounded-xl bg-[#07111D]/80 border border-[#2DE2E6]/30 flex justify-between">
              <span>Current Zone: <strong className="text-white">{animal.pastureZone}</strong></span>
              <span>Coords: {animal.location?.latitude}, {animal.location?.longitude} ({animal.location?.dataSource})</span>
            </div>
            {locationHistory.map((loc: any, i: number) => (
              <div key={i} className="p-2.5 rounded-xl bg-[#07111D]/60 border border-slate-800 flex justify-between">
                <span>{loc.latitude}, {loc.longitude}</span>
                <span className="text-amber-300">{loc.dataSource} • {new Date(loc.timestamp).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Request Vet Consultation Modal */}
      {requestVetOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-[#2DE2E6]/40 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Request Veterinarian Consultation</h3>
            <form onSubmit={handleRequestConsultation} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Attending Veterinarian</label>
                <select
                  value={selectedVetId}
                  onChange={(e) => setSelectedVetId(e.target.value)}
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                >
                  {vets.map((v) => (
                    <option key={v.id} value={v.id}>{v.name} ({v.email})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Clinical Concern / Reason</label>
                <textarea
                  required
                  rows={3}
                  value={consultReason}
                  onChange={(e) => setConsultReason(e.target.value)}
                  placeholder="Describe symptoms, temperature, or screening concern..."
                  className="w-full glass-input rounded-xl p-3 text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRequestVetOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#2DE2E6] text-[#07111D] text-xs font-extrabold">Submit Request</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Vaccination Modal */}
      {addVaxOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-[#2DE2E6]/40 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Record Vaccination</h3>
            <form onSubmit={handleAddVaccination} className="space-y-3">
              <input type="text" required value={vaxName} onChange={(e) => setVaxName(e.target.value)} placeholder="Vaccine Name" className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Administered Date</label>
                  <input type="date" required value={vaxAdminDate} onChange={(e) => setVaxAdminDate(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Next Due Date</label>
                  <input type="date" required value={vaxDueDate} onChange={(e) => setVaxDueDate(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
              </div>
              <input type="text" required value={vaxBatch} onChange={(e) => setVaxBatch(e.target.value)} placeholder="Batch Number" className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAddVaxOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#2DE2E6] text-[#07111D] text-xs font-extrabold">Save Vaccination</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
