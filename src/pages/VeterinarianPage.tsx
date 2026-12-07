import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Stethoscope, CheckCircle2, Eye } from 'lucide-react';
import { vetApi } from '../services/api/vetApi';
import { healthApi } from '../services/api/healthApi';
import { useAuth } from '../context/AuthContext';

const CONSULTATION_STATUSES = [
  'Pending',
  'Under Review',
  'Consultation Scheduled',
  'Resolved',
  'Follow-up Required',
] as const;

export const VeterinarianPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, activeFarmId } = useAuth();
  const [vetData, setVetData] = useState<any>(null);
  const [isConsultModalOpen, setIsConsultModalOpen] = useState(false);
  const [reviewScanTarget, setReviewScanTarget] = useState<any>(null);
  const [scanVetNotes, setScanVetNotes] = useState('');

  const [animalId, setAnimalId] = useState('');
  const [finding, setFinding] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [prescription, setPrescription] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [healthStatus, setHealthStatus] = useState<'healthy' | 'observation' | 'critical'>('observation');
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await vetApi.getVetDashboard(activeFarmId);
      setVetData(data);
      if (data.assignedAnimals?.[0] && !animalId) {
        setAnimalId(data.assignedAnimals[0].tagNumber);
      }
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  }, [activeFarmId, animalId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await vetApi.logConsultation({
        animalId,
        clinicalFindings: finding,
        treatmentPlan,
        prescription,
        followUpDate: followUpDate || undefined,
        status: 'Under Review',
        updateHealthStatus: healthStatus,
      });
      // Also create a formal MedicalRecord entry
      await vetApi.createMedicalRecord({
        animalId,
        examinationDate: new Date().toISOString().split('T')[0],
        clinicalFindings: finding,
        symptoms: [],
        treatment: treatmentPlan || 'Clinical monitoring',
        medication: prescription,
        followUpDate: followUpDate || undefined,
      });
      setMessage(res.message);
      setIsConsultModalOpen(false);
      setFinding('');
      setTreatmentPlan('');
      setPrescription('');
      loadData();
    } catch (err: any) {
      setMessage('Error: ' + err.message);
    }
  };

  const handleStatusChange = async (consultationId: string, newStatus: string) => {
    try {
      await vetApi.updateConsultation(consultationId, { status: newStatus });
      loadData();
    } catch (err: any) {
      setMessage('Error: ' + err.message);
    }
  };

  const handleReviewScan = async (status: 'REVIEWED' | 'CLEARED') => {
    if (!reviewScanTarget) return;
    try {
      await healthApi.reviewHealthScan(reviewScanTarget.id, { status, vetNotes: scanVetNotes });
      setMessage(`Screening ${reviewScanTarget.scanId} marked ${status}.`);
      setReviewScanTarget(null);
      setScanVetNotes('');
      loadData();
    } catch (err: any) {
      setMessage('Error: ' + err.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              VETERINARIAN CLINICAL PORTAL
            </h1>
            <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 px-2 py-0.5 rounded font-mono uppercase">
              {user?.name}
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Review assigned patients, verify AI health screenings, manage consultations, and record prescriptions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsConsultModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Log Clinical Consultation</span>
        </button>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/40 text-[#2DE2E6] text-xs font-semibold">
          {message}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-[#2DE2E6]/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">Assigned Animals</span>
          <p className="text-3xl font-extrabold text-white mt-1">{vetData?.assignedAnimalsCount ?? 0}</p>
        </div>
        <div className="glass-card p-5 rounded-2xl border border-amber-500/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">Pending Screenings</span>
          <p className="text-3xl font-extrabold text-white mt-1">{vetData?.pendingHealthReviewsCount ?? 0}</p>
        </div>
        <div className="glass-card p-5 rounded-2xl border border-red-500/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">Critical Cases</span>
          <p className="text-3xl font-extrabold text-white mt-1">{vetData?.criticalCasesCount ?? 0}</p>
        </div>
        <div className="glass-card p-5 rounded-2xl border border-emerald-500/30">
          <span className="text-xs font-semibold text-slate-400 uppercase">Upcoming Follow-ups</span>
          <p className="text-3xl font-extrabold text-white mt-1">{vetData?.upcomingFollowUpsCount ?? 0}</p>
        </div>
      </div>

      {/* Pending AI Health Screenings Queue */}
      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)] space-y-4">
        <div className="flex items-center gap-2">
          <Stethoscope className="w-4 h-4 text-[#2DE2E6]" />
          <h3 className="font-display text-base font-bold text-white uppercase">Pending Visual Screening Reviews</h3>
        </div>
        {(vetData?.pendingScansForReview || []).length === 0 ? (
          <p className="text-xs text-slate-400">All submitted visual health screenings have been reviewed.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(vetData?.pendingScansForReview || []).map((scan: any) => (
              <div key={scan.id} className="p-4 rounded-2xl bg-[#07111D]/80 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <img src={scan.imageUrl} alt={scan.scanType} className="w-14 h-14 rounded-xl object-cover border border-slate-700" />
                  <div>
                    <p className="font-bold text-white">{scan.animalId} • {scan.scanType.toUpperCase()}</p>
                    <p className="text-[11px] text-amber-300 font-mono">{scan.riskCategory} ({scan.scanId})</p>
                    <p className="text-[10px] text-slate-400">{new Date(scan.timestamp).toLocaleString()}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewScanTarget(scan)}
                  className="px-3 py-1.5 rounded-lg bg-[#2DE2E6]/15 border border-[#2DE2E6]/40 text-[#2DE2E6] font-semibold flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> Review
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Consultations List */}
      <div className="glass-panel p-6 rounded-3xl border border-[rgba(120,220,255,0.15)] space-y-4">
        <h3 className="font-display text-base font-bold text-white tracking-wide">
          CLINICAL CONSULTATIONS & CASE WORKFLOW
        </h3>
        <div className="space-y-3">
          {(vetData?.recentConsultations || []).map((c: any) => (
            <div key={c.id} className="p-4 rounded-2xl bg-[#07111D]/80 border border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/animals/${encodeURIComponent(c.animalId)}`)}
                    className="font-bold text-white text-sm hover:text-[#2DE2E6]"
                  >
                    {c.animalId}
                  </button>
                  <span className="text-[10px] text-slate-400 font-mono">{c.consultationDate}</span>
                </div>
                <select
                  value={c.status}
                  onChange={(e) => handleStatusChange(c.id, e.target.value)}
                  className="glass-input rounded-lg px-2.5 py-1 text-xs text-[#2DE2E6] bg-[#0D1C2A] font-mono"
                >
                  {CONSULTATION_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-300">
                <strong className="text-slate-400">Reason / Findings:</strong> {c.clinicalFindings || c.reason}
              </p>
              {c.treatmentPlan && (
                <p className="text-xs text-slate-300"><strong className="text-slate-400">Treatment Plan:</strong> {c.treatmentPlan}</p>
              )}
              {c.prescription && (
                <div className="p-2.5 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/30 text-xs text-[#2DE2E6] font-mono">
                  <strong>Rx:</strong> {c.prescription}
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 font-mono">
                <span>Vet: {c.veterinarianName}</span>
                <span>Follow-up: {c.followUpDate || 'Not set'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Review Scan Modal */}
      {reviewScanTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-[#2DE2E6]/40 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Review Screening {reviewScanTarget.scanId}</h3>
            <img src={reviewScanTarget.imageUrl} alt="Screening" className="w-full h-44 object-cover rounded-xl" />
            <p className="text-xs text-slate-300">{reviewScanTarget.suggestedNextAction}</p>
            <textarea
              rows={3}
              value={scanVetNotes}
              onChange={(e) => setScanVetNotes(e.target.value)}
              placeholder="Enter licensed veterinary clinical assessment notes..."
              className="w-full glass-input rounded-xl p-3 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewScanTarget(null)} className="px-3 py-2 rounded-xl bg-slate-800 text-xs text-slate-300">Cancel</button>
              <button type="button" onClick={() => handleReviewScan('CLEARED')} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Clear Case</button>
              <button type="button" onClick={() => handleReviewScan('REVIEWED')} className="px-3 py-2 rounded-xl bg-[#2DE2E6] text-[#07111D] text-xs font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Reviewed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Consultation Modal */}
      {isConsultModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 rounded-3xl border border-[#2DE2E6]/40 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white mb-4">Log Veterinary Clinical Consultation</h3>
            <form onSubmit={handleSaveConsultation} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Animal</label>
                <select
                  value={animalId}
                  onChange={(e) => setAnimalId(e.target.value)}
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]"
                >
                  {(vetData?.assignedAnimals || []).map((a: any) => (
                    <option key={a.id} value={a.tagNumber}>{a.tagNumber} ({a.breed})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Clinical Findings</label>
                <textarea required rows={2} value={finding} onChange={(e) => setFinding(e.target.value)} className="w-full glass-input rounded-xl p-2.5 text-xs text-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Treatment Plan</label>
                <input type="text" value={treatmentPlan} onChange={(e) => setTreatmentPlan(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Prescription / Medication</label>
                <input type="text" value={prescription} onChange={(e) => setPrescription(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Follow-up Date</label>
                  <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Animal Health Status</label>
                  <select value={healthStatus} onChange={(e) => setHealthStatus(e.target.value as any)} className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]">
                    <option value="healthy">Healthy</option>
                    <option value="observation">Observation</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsConsultModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#2DE2E6] text-[#07111D] font-extrabold text-xs uppercase">Save Clinical Record</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
