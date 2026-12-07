import { Router, Response } from 'express';
import { Parser } from 'json2csv';
import { jsPDF } from 'jspdf';
import {
  authenticateToken,
  AuthRequest,
  resolveAuthorizedFarmId,
} from '../middleware/auth';
import {
  Animal,
  BreedIdentification,
  Consultation,
  HealthScan,
  MedicalRecord,
  MilkProduction,
  SensorReading,
  Vaccination,
} from '../models';
import { asyncHandler } from '../utils/errors';

const router = Router();

const REPORT_CATALOG = [
  { id: 'herd_health', title: 'Herd Health Report', category: 'Health' },
  { id: 'animal_population', title: 'Animal Population Report', category: 'Population' },
  { id: 'breed_distribution', title: 'Breed Distribution Report', category: 'Breeds' },
  { id: 'milk_production', title: 'Milk Production Report', category: 'Production' },
  { id: 'vaccination', title: 'Vaccination Report', category: 'Medical' },
  { id: 'medical_history', title: 'Medical History Report', category: 'Medical' },
  { id: 'health_screening', title: 'Health Screening Report', category: 'AI Screening' },
  { id: 'ai_breed_identification', title: 'AI Breed Identification Report', category: 'AI Vision' },
  { id: 'veterinary_consultation', title: 'Veterinary Consultation Report', category: 'Veterinary' },
  { id: 'sensor_data', title: 'Sensor Data Report', category: 'IoT Telemetry' },
] as const;

async function buildReportDataset(req: AuthRequest) {
  const {
    reportType = 'herd_health',
    farmId,
    animalId,
    breed,
    healthStatus,
    startDate,
    endDate,
  } = req.query as Record<string, string>;

  const farmScope = resolveAuthorizedFarmId(req.user!, farmId);
  const farmFilter: Record<string, any> = Array.isArray(farmScope)
    ? { farmId: { $in: farmScope } }
    : { farmId: farmScope };

  const animalFilter: Record<string, any> = { ...farmFilter, isArchived: false };
  if (animalId) animalFilter.tagNumber = animalId.toUpperCase();
  if (breed && breed !== 'all') animalFilter.breed = new RegExp(`^${breed}$`, 'i');
  if (healthStatus && healthStatus !== 'all') animalFilter.healthStatus = healthStatus;

  const dateFilter = (field: string) => {
    if (!startDate && !endDate) return {};
    const range: Record<string, any> = {};
    if (startDate) range.$gte = new Date(startDate);
    if (endDate) range.$lte = new Date(`${endDate}T23:59:59.999Z`);
    return { [field]: range };
  };

  let title = REPORT_CATALOG.find((r) => r.id === reportType)?.title || 'Herd Health Report';
  let summaryMetrics: Record<string, string | number> = {};
  let rows: Record<string, any>[] = [];

  switch (reportType) {
    case 'animal_population':
    case 'herd_health': {
      const animals = await Animal.find(animalFilter).sort({ tagNumber: 1 });
      summaryMetrics = {
        Total_Animals: animals.length,
        Healthy: animals.filter((a) => a.healthStatus === 'healthy').length,
        Observation: animals.filter((a) => a.healthStatus === 'observation').length,
        Critical: animals.filter((a) => a.healthStatus === 'critical').length,
      };
      rows = animals.map((a) => ({
        Tag: a.tagNumber,
        Name: a.name,
        Species: a.species,
        Breed: a.breed,
        Gender: a.gender,
        Weight_Kg: a.weightKg,
        Status: a.healthStatus,
        Score: a.healthScore,
      }));
      break;
    }

    case 'breed_distribution': {
      const animals = await Animal.find(animalFilter);
      const map = new Map<string, number>();
      for (const a of animals) map.set(a.breed, (map.get(a.breed) || 0) + 1);
      summaryMetrics = { Total_Animals: animals.length, Distinct_Breeds: map.size };
      rows = Array.from(map.entries()).map(([b, count]) => ({
        Breed: b,
        Count: count,
        Share_Percent: animals.length ? Number(((count / animals.length) * 100).toFixed(1)) : 0,
      }));
      break;
    }

    case 'milk_production': {
      const q: Record<string, any> = { ...farmFilter };
      if (animalId) q.animalId = animalId.toUpperCase();
      if (startDate || endDate) {
        q.date = {};
        if (startDate) q.date.$gte = startDate;
        if (endDate) q.date.$lte = endDate;
      }
      const logs = await MilkProduction.find(q).sort({ date: -1 }).limit(200);
      const totalL = logs.reduce((s, l) => s + l.totalYieldLiters, 0);
      summaryMetrics = {
        Records: logs.length,
        Total_Liters: Number(totalL.toFixed(1)),
        Anomalies: logs.filter((l) => l.anomalyDetected).length,
      };
      rows = logs.map((l) => ({
        Date: l.date,
        Animal: l.animalId,
        Morning_L: l.morningYieldLiters,
        Evening_L: l.eveningYieldLiters,
        Total_L: l.totalYieldLiters,
        Fat_Pct: l.fatPercentage,
        Anomaly: l.anomalyDetected ? 'YES' : 'NO',
      }));
      break;
    }

    case 'vaccination': {
      const q: Record<string, any> = { ...farmFilter };
      if (animalId) q.animalId = animalId.toUpperCase();
      const vax = await Vaccination.find(q).sort({ nextDueDate: 1 });
      summaryMetrics = {
        Total_Records: vax.length,
        Completed: vax.filter((v) => v.status === 'COMPLETED').length,
        Overdue: vax.filter((v) => v.status === 'OVERDUE').length,
      };
      rows = vax.map((v) => ({
        Animal: v.animalId,
        Vaccine: v.vaccineName,
        Administered: v.administrationDate,
        Next_Due: v.nextDueDate,
        Batch: v.batchNumber,
        Status: v.status,
      }));
      break;
    }

    case 'medical_history': {
      const q: Record<string, any> = { ...farmFilter };
      if (animalId) q.animalId = animalId.toUpperCase();
      const recs = await MedicalRecord.find(q).sort({ examinationDate: -1 });
      summaryMetrics = { Total_Medical_Records: recs.length };
      rows = recs.map((m) => ({
        Date: m.examinationDate,
        Animal: m.animalId,
        Veterinarian: m.veterinarianName,
        Findings: m.clinicalFindings,
        Treatment: m.treatment,
        Follow_Up: m.followUpDate || 'N/A',
      }));
      break;
    }

    case 'health_screening': {
      const q: Record<string, any> = { ...farmFilter, ...dateFilter('timestamp') };
      if (animalId) q.animalId = animalId.toUpperCase();
      const scans = await HealthScan.find(q).sort({ timestamp: -1 });
      summaryMetrics = {
        Total_Screenings: scans.length,
        Pending_Vet_Review: scans.filter((s) => s.status === 'PENDING_REVIEW').length,
      };
      rows = scans.map((s) => ({
        Scan_ID: s.scanId,
        Animal: s.animalId,
        Region: s.scanType,
        Risk: s.riskCategory,
        Model_Status: s.modelStatus,
        Vet_Status: s.status,
        Date: s.timestamp.toISOString().split('T')[0],
      }));
      break;
    }

    case 'ai_breed_identification': {
      const q: Record<string, any> = { ...farmFilter, ...dateFilter('timestamp') };
      if (animalId) q.animalId = animalId.toUpperCase();
      const scans = await BreedIdentification.find(q).sort({ timestamp: -1 });
      summaryMetrics = { Total_AI_Runs: scans.length };
      rows = scans.map((b) => ({
        Analysis_ID: b.analysisId,
        Animal: b.animalId || 'UNLINKED',
        Predicted_Breed: b.predictedBreed,
        Confidence_Pct: b.confidence,
        Model: b.modelVersion,
        Status: b.inferenceStatus,
        Date: b.timestamp.toISOString().split('T')[0],
      }));
      break;
    }

    case 'veterinary_consultation': {
      const q: Record<string, any> = { ...farmFilter };
      if (animalId) q.animalId = animalId.toUpperCase();
      const cons = await Consultation.find(q).sort({ createdAt: -1 });
      summaryMetrics = {
        Total_Consultations: cons.length,
        Resolved: cons.filter((c) => c.status === 'Resolved').length,
      };
      rows = cons.map((c) => ({
        Date: c.consultationDate,
        Animal: c.animalId,
        Veterinarian: c.veterinarianName,
        Status: c.status,
        Findings: c.clinicalFindings || c.reason,
        Follow_Up: c.followUpDate || 'N/A',
      }));
      break;
    }

    case 'sensor_data': {
      const q: Record<string, any> = { ...farmFilter, ...dateFilter('timestamp') };
      if (animalId) q.animalId = animalId.toUpperCase();
      const readings = await SensorReading.find(q).sort({ timestamp: -1 }).limit(200);
      summaryMetrics = {
        Total_Readings: readings.length,
        Hardware_Sensor: readings.filter((r) => r.dataSource === 'SENSOR').length,
        Simulation: readings.filter((r) => r.dataSource === 'SIMULATION').length,
      };
      rows = readings.map((r) => ({
        Timestamp: r.timestamp.toISOString(),
        Animal: r.animalId,
        Sensor: r.sensorId,
        Metric: r.metric,
        Value: `${r.value} ${r.unit}`,
        Source: r.dataSource,
      }));
      break;
    }
  }

  return {
    reportType,
    title,
    dateRange: `${startDate || 'All'} to ${endDate || 'Present'}`,
    generatedAt: new Date().toISOString(),
    summaryMetrics,
    rows,
  };
}

// GET /api/reports (Catalog of all 10 report types)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.json({
      availableReports: REPORT_CATALOG.map((r) => ({
        ...r,
        format: 'PDF / CSV',
      })),
    });
  })
);

// GET /api/reports/data (Preview filtered report data)
router.get(
  '/data',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const dataset = await buildReportDataset(req);
    res.json(dataset);
  })
);

// GET /api/reports/export/csv
router.get(
  '/export/csv',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const dataset = await buildReportDataset(req);
    const parser = new Parser();
    const csvContent = dataset.rows.length ? parser.parse(dataset.rows) : 'No matching records found\n';

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${dataset.reportType}_${Date.now()}.csv"`);
    res.send(csvContent);
  })
);

// GET /api/reports/export/pdf (Real branded PDF generation using jsPDF)
router.get(
  '/export/pdf',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const dataset = await buildReportDataset(req);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    // Header Branding Banner
    doc.setFillColor(7, 17, 29);
    doc.rect(0, 0, 297, 28, 'F');
    doc.setTextColor(45, 226, 230);
    doc.setFontSize(16);
    doc.text('AI LIVESTOCK INTELLIGENCE PLATFORM', 14, 12);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.text('SEE. UNDERSTAND. PROTECT.', 14, 18);
    doc.text(`Generated: ${new Date(dataset.generatedAt).toLocaleString()}`, 200, 12);
    doc.text(`Date Range: ${dataset.dateRange}`, 200, 18);

    // Report Title & Summary
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(14);
    doc.text(dataset.title, 14, 38);

    doc.setFontSize(9);
    const summaryText = Object.entries(dataset.summaryMetrics)
      .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
      .join('   |   ');
    doc.text(summaryText || 'Summary metrics computed from live database records.', 14, 45);

    // Table Header & Rows
    let y = 55;
    if (dataset.rows.length === 0) {
      doc.setFontSize(10);
      doc.text('No records matched the selected filter criteria.', 14, y);
    } else {
      const headers = Object.keys(dataset.rows[0]);
      const colWidth = Math.floor(269 / Math.max(headers.length, 1));

      doc.setFillColor(226, 232, 240);
      doc.rect(14, y - 5, 269, 8, 'F');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      headers.forEach((h, idx) => {
        doc.text(h.replace(/_/g, ' ').slice(0, 18), 16 + idx * colWidth, y);
      });
      y += 7;

      for (const row of dataset.rows.slice(0, 35)) {
        if (y > 190) {
          doc.addPage();
          y = 20;
        }
        headers.forEach((h, idx) => {
          const val = String(row[h] ?? '').slice(0, 24);
          doc.text(val, 16 + idx * colWidth, y);
        });
        y += 6.5;
      }
    }

    const pdfArrayBuffer = doc.output('arraybuffer');
    const pdfBuffer = Buffer.from(pdfArrayBuffer);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${dataset.reportType}_${Date.now()}.pdf"`);
    res.send(pdfBuffer);
  })
);

export default router;
