import React, { useState, useEffect } from 'react';
import { FileSpreadsheet, Download, FileText, Eye, X } from 'lucide-react';
import { reportsApi } from '../services/api/reportsApi';
import { useAuth } from '../context/AuthContext';

export const ReportsPage: React.FC = () => {
  const { activeFarmId } = useAuth();
  const [reports, setReports] = useState<any[]>([]);
  const [animalId, setAnimalId] = useState('');
  const [breed, setBreed] = useState('all');
  const [healthStatus, setHealthStatus] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [previewData, setPreviewData] = useState<any>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  useEffect(() => {
    reportsApi.getReportsList().then((data) => setReports(data.availableReports || [])).catch(console.error);
  }, []);

  const buildParams = (reportType: string) => ({
    reportType,
    farmId: activeFarmId || undefined,
    animalId: animalId.trim() || undefined,
    breed: breed !== 'all' ? breed : undefined,
    healthStatus: healthStatus !== 'all' ? healthStatus : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const handleDownloadCsv = async (reportType: string) => {
    setLoadingKey(`csv-${reportType}`);
    try {
      await reportsApi.downloadCsv(buildParams(reportType));
    } finally {
      setLoadingKey(null);
    }
  };

  const handleDownloadPdf = async (reportType: string) => {
    setLoadingKey(`pdf-${reportType}`);
    try {
      await reportsApi.downloadPdf(buildParams(reportType));
    } finally {
      setLoadingKey(null);
    }
  };

  const handlePreview = async (reportType: string) => {
    setLoadingKey(`preview-${reportType}`);
    try {
      const data = await reportsApi.getReportData(buildParams(reportType));
      setPreviewData(data);
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[rgba(120,220,255,0.08)]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              REPORTS & AUDIT EXPORTS
            </h1>
            <span className="text-[10px] bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 px-2 py-0.5 rounded font-mono">
              10 LIVE REPORTS
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            Generate filtered PDF and CSV reports directly from live MongoDB collections.
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="glass-panel p-4 rounded-2xl border border-[rgba(120,220,255,0.12)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="text"
          value={animalId}
          onChange={(e) => setAnimalId(e.target.value)}
          placeholder="Filter Animal Tag (optional)"
          className="glass-input rounded-xl px-3 py-2 text-xs text-white"
        />
        <select value={breed} onChange={(e) => setBreed(e.target.value)} className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]">
          <option value="all">All Breeds</option>
          <option value="Gir">Gir</option>
          <option value="Sahiwal">Sahiwal</option>
          <option value="Red Sindhi">Red Sindhi</option>
          <option value="Holstein Friesian">Holstein Friesian</option>
          <option value="Tharparkar">Tharparkar</option>
        </select>
        <select value={healthStatus} onChange={(e) => setHealthStatus(e.target.value)} className="glass-input rounded-xl px-3 py-2 text-xs text-white bg-[#0D1C2A]">
          <option value="all">All Health Statuses</option>
          <option value="healthy">Healthy</option>
          <option value="observation">Observation</option>
          <option value="critical">Critical</option>
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="glass-input rounded-xl px-3 py-2 text-xs text-white" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="glass-input rounded-xl px-3 py-2 text-xs text-white" />
      </div>

      {/* 10 Reports Grid */}
      <div className="space-y-3">
        {reports.map((rep) => (
          <div
            key={rep.id}
            className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#2DE2E6]/40 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/30 shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono text-[#2DE2E6] uppercase">{rep.category}</span>
                <h3 className="font-bold text-white text-base">{rep.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5">Format: {rep.format} • Real-time MongoDB query</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handlePreview(rep.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/80 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{loadingKey === `preview-${rep.id}` ? 'Loading...' : 'Preview'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCsv(rep.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D1C2A] border border-[#2DE2E6]/30 text-xs font-semibold text-[#2DE2E6] hover:bg-[#2DE2E6]/10"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{loadingKey === `csv-${rep.id}` ? 'Exporting...' : 'Export CSV'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf(rep.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2DE2E6]/10 text-[#2DE2E6] border border-[#2DE2E6]/40 text-xs font-semibold hover:bg-[#2DE2E6]/20"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{loadingKey === `pdf-${rep.id}` ? 'Building PDF...' : 'Download PDF'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Preview Modal */}
      {previewData && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-4xl p-6 rounded-3xl border border-[#2DE2E6]/40 max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white">{previewData.title}</h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  Range: {previewData.dateRange} • Generated: {new Date(previewData.generatedAt).toLocaleString()}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewData(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {Object.entries(previewData.summaryMetrics || {}).map(([k, v]) => (
                <div key={k} className="px-3 py-1.5 rounded-xl bg-[#07111D] border border-slate-800 text-xs font-mono">
                  <span className="text-slate-400">{k.replace(/_/g, ' ')}: </span>
                  <span className="text-[#2DE2E6] font-bold">{String(v)}</span>
                </div>
              ))}
            </div>

            {previewData.rows.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No records matched your filter selection.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-mono text-[10px] uppercase">
                      {Object.keys(previewData.rows[0]).map((col) => (
                        <th key={col} className="p-2">{col.replace(/_/g, ' ')}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {previewData.rows.slice(0, 30).map((r: any, idx: number) => (
                      <tr key={idx}>
                        {Object.values(r).map((val, cIdx) => (
                          <td key={cIdx} className="p-2 text-slate-200">{String(val)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
