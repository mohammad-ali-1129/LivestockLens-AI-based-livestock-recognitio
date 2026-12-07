import { Router, Response } from 'express';
import { z } from 'zod';
import {
  authenticateToken,
  authorizeRoles,
  AuthRequest,
  assertCanAccessFarm,
  resolveAuthorizedFarmId,
} from '../middleware/auth';
import { uploadImageMiddleware } from '../middleware/upload';
import { validateBody } from '../middleware/validate';
import { uploadImageBuffer } from '../config/cloudinary';
import { Animal, HealthRecord, HealthScan, MilkProduction } from '../models';
import { aiService, resolveImageBuffer } from '../services/aiService';
import { evaluateAnimalHealthRisk } from '../services/riskEngine';
import { createAlertWithDedupe } from '../services/alertService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/health (Aggregated health monitoring dashboard from real DB records)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };

    const [animals, records, scans] = await Promise.all([
      Animal.find({ ...farmFilter, isArchived: false }),
      HealthRecord.find(farmFilter).sort({ recordedAt: -1 }).limit(50),
      HealthScan.find(farmFilter).sort({ timestamp: -1 }).limit(25),
    ]);

    const totalMonitored = animals.length;
    const healthyCount = animals.filter((a) => a.healthStatus === 'healthy').length;
    const observationCount = animals.filter((a) => a.healthStatus === 'observation').length;
    const criticalCount = animals.filter((a) => a.healthStatus === 'critical').length;
    const avgHealthScore =
      totalMonitored > 0
        ? Number((animals.reduce((s, a) => s + a.healthScore, 0) / totalMonitored).toFixed(1))
        : 0;

    const tempRecords = records.filter((r) => typeof r.temperatureC === 'number');
    const hrRecords = records.filter((r) => typeof r.heartRateBpm === 'number');
    const avgTemp = tempRecords.length
      ? Number((tempRecords.reduce((s, r) => s + (r.temperatureC || 0), 0) / tempRecords.length).toFixed(1))
      : null;
    const avgHr = hrRecords.length
      ? Math.round(hrRecords.reduce((s, r) => s + (r.heartRateBpm || 0), 0) / hrRecords.length)
      : null;

    const pendingReviewsCount = scans.filter((s) => s.status === 'PENDING_REVIEW' || s.status === 'UNDER_REVIEW').length;

    // Health trends grouped by date (last 7 record days)
    const trendsMap = new Map<string, { sumScore: number; count: number; highRisk: number }>();
    for (const rec of records) {
      const day = rec.recordedAt.toISOString().split('T')[0].slice(5);
      const curr = trendsMap.get(day) || { sumScore: 0, count: 0, highRisk: 0 };
      curr.sumScore += rec.healthScore;
      curr.count += 1;
      if (rec.riskLevel === 'HIGH') curr.highRisk += 1;
      trendsMap.set(day, curr);
    }
    const healthTrends = Array.from(trendsMap.entries())
      .map(([label, v]) => ({
        label,
        avgScore: Math.round(v.sumScore / v.count),
        highRiskCount: v.highRisk,
      }))
      .reverse()
      .slice(-7);

    res.json({
      summary: {
        totalMonitored,
        healthyCount,
        observationCount,
        criticalCount,
        overallHealthScore: avgHealthScore,
        pendingVetReviews: pendingReviewsCount,
        avgTemperatureC: avgTemp,
        avgHeartRateBpm: avgHr,
      },
      recentRecords: records.slice(0, 12),
      recentScans: scans.slice(0, 12),
      healthTrends,
      disclaimer:
        'Rule-based risk classifications and AI screening outputs are decision-support tools and do not constitute veterinary diagnosis.',
    });
  })
);

const createHealthRecordSchema = z.object({
  animalId: z.string().trim().min(1),
  temperatureC: z.coerce.number().min(30).max(45).optional(),
  heartRateBpm: z.coerce.number().min(20).max(200).optional(),
  respiratoryRate: z.coerce.number().min(5).max(120).optional(),
  activityIndex: z.coerce.number().min(0).max(100).optional(),
  weightKg: z.coerce.number().min(1).max(2000).optional(),
  bodyConditionScore: z.coerce.number().min(1).max(5).optional(),
  foodIntakeKg: z.coerce.number().min(0).optional(),
  waterIntakeLiters: z.coerce.number().min(0).optional(),
  milkYieldLiters: z.coerce.number().min(0).optional(),
  observations: z.string().optional(),
});

// POST /api/health/records (Log real measurements + compute rule-based Risk Engine classification)
router.post(
  '/records',
  authenticateToken,
  authorizeRoles('FARMER', 'VETERINARIAN', 'ADMIN'),
  validateBody(createHealthRecordSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const animal = await Animal.findOne({
      $or: [{ id: req.body.animalId }, { tagNumber: req.body.animalId.toUpperCase() }],
      isArchived: false,
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    // Compute recent 7-day milk baseline for this animal if available
    const recentMilk = await MilkProduction.find({ animalId: animal.tagNumber, farmId: animal.farmId })
      .sort({ date: -1 })
      .limit(7);
    const milkBaseline =
      recentMilk.length >= 2
        ? recentMilk.reduce((s, m) => s + m.totalYieldLiters, 0) / recentMilk.length
        : undefined;

    const risk = evaluateAnimalHealthRisk({
      species: animal.species,
      temperatureC: req.body.temperatureC,
      heartRateBpm: req.body.heartRateBpm,
      respiratoryRate: req.body.respiratoryRate,
      activityIndex: req.body.activityIndex,
      bodyConditionScore: req.body.bodyConditionScore,
      milkYieldLiters: req.body.milkYieldLiters,
      milkBaselineLiters: milkBaseline,
    });

    const record = await HealthRecord.create({
      id: `hrec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      animalId: animal.tagNumber,
      farmId: animal.farmId,
      recordedBy: req.user!.name,
      ...req.body,
      healthStatus: risk.healthStatus,
      healthScore: risk.healthScore,
      riskLevel: risk.riskLevel,
      riskReasons: risk.reasons,
      observations: req.body.observations || '',
      recordedAt: new Date(),
    });

    // Update animal summary status & weight if provided
    animal.healthStatus = risk.healthStatus;
    animal.healthScore = risk.healthScore;
    if (typeof req.body.weightKg === 'number') animal.weightKg = req.body.weightKg;
    await animal.save();

    if (risk.riskLevel === 'HIGH' || risk.riskLevel === 'MODERATE') {
      await createAlertWithDedupe({
        farmId: animal.farmId,
        animalId: animal.tagNumber,
        category: risk.riskLevel === 'HIGH' ? 'critical_health' : 'health_warning',
        title: `${risk.riskLevel} Health Risk Flagged (${animal.tagNumber})`,
        message: risk.reasons.join(' '),
        severity: risk.riskLevel === 'HIGH' ? 'CRITICAL' : 'WARNING',
        sourceType: 'HealthRecord',
        sourceId: record.id,
        dedupeKey: `health-risk-${animal.tagNumber}-${risk.riskLevel}`,
      });
    }

    res.status(201).json({
      message: 'Health measurement recorded and risk engine evaluated.',
      record,
      riskEvaluation: risk,
    });
  })
);

// POST /api/health/screen (AI Visual Health Screening - separate pipeline, never fabricates diagnoses)
router.post(
  '/screen',
  authenticateToken,
  uploadImageMiddleware.single('image'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { imageUrl, scanType = 'skin', animalId } = req.body;
    if (!req.file && !imageUrl) {
      throw new AppError('Upload an image file or select a target image.', 400, 'MISSING_IMAGE');
    }

    const animal = animalId
      ? await Animal.findOne({ $or: [{ id: animalId }, { tagNumber: String(animalId).toUpperCase() }] })
      : null;

    const targetFarmId = animal ? animal.farmId : req.user!.farmId;
    assertCanAccessFarm(req.user!, targetFarmId);

    let persistedImageUrl = imageUrl as string;
    if (req.file) {
      const uploaded = await uploadImageBuffer(req.file.buffer, req.file.originalname, 'health-scans');
      persistedImageUrl = uploaded.url;
    }

    const { buffer, filename, mimeType } = await resolveImageBuffer({
      fileBuffer: req.file?.buffer,
      imageUrl: persistedImageUrl,
    });

    const aiResult = await aiService.screenHealthAbnormality(buffer, filename, mimeType, scanType);

    const scanRecord = await HealthScan.create({
      id: `hscan-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      scanId: `AI-SCAN-${Date.now().toString().slice(-6)}`,
      animalId: animal ? animal.tagNumber : String(animalId || 'UNASSIGNED').toUpperCase(),
      farmId: targetFarmId,
      submittedBy: req.user!.id,
      scanType: aiResult.scanType as any,
      imageUrl: persistedImageUrl,
      detectedAbnormalities: aiResult.detectedAbnormalities,
      observedFeatures: aiResult.observedFeatures,
      riskCategory: aiResult.riskCategory,
      confidenceScore: aiResult.confidenceScore,
      modelStatus: aiResult.modelStatus,
      modelVersion: aiResult.modelVersion,
      suggestedNextAction: aiResult.suggestedNextAction,
      vetReviewRequired: aiResult.vetReviewRequired,
      status: aiResult.vetReviewRequired ? 'PENDING_REVIEW' : 'CLEARED',
      disclaimer: aiResult.disclaimer,
      timestamp: new Date(),
    });

    if (aiResult.vetReviewRequired) {
      await createAlertWithDedupe({
        farmId: targetFarmId,
        animalId: scanRecord.animalId,
        category: aiResult.riskCategory === 'HIGH' ? 'critical_health' : 'vet_followup',
        title: `Visual Screening Queued for Vet Review (${scanRecord.scanType.toUpperCase()})`,
        message: `${scanRecord.scanId} for ${scanRecord.animalId}: ${aiResult.suggestedNextAction}`,
        severity: aiResult.riskCategory === 'HIGH' ? 'CRITICAL' : 'INFO',
        sourceType: 'HealthScan',
        sourceId: scanRecord.id,
        dedupeKey: `hscan-${scanRecord.id}`,
      });
    }

    res.status(201).json({
      message: aiResult.message,
      disclaimer: aiResult.disclaimer,
      scan: scanRecord,
    });
  })
);

// GET /api/health/scans (List health screening records)
router.get(
  '/scans',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    const scans = await HealthScan.find(farmFilter).sort({ timestamp: -1 }).limit(50);
    res.json({ scans });
  })
);

// PUT /api/health/scans/:id/review (Veterinarian/Admin clinical review of screening)
router.put(
  '/scans/:id/review',
  authenticateToken,
  authorizeRoles('VETERINARIAN', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const scan = await HealthScan.findOne({ $or: [{ id: req.params.id }, { scanId: req.params.id }] });
    if (!scan) throw new AppError('Health scan not found', 404, 'SCAN_NOT_FOUND');
    assertCanAccessFarm(req.user!, scan.farmId);

    const { status, vetNotes } = req.body;
    if (status && ['PENDING_REVIEW', 'UNDER_REVIEW', 'REVIEWED', 'CLEARED'].includes(status)) {
      scan.status = status;
    } else {
      scan.status = 'REVIEWED';
    }
    if (vetNotes !== undefined) scan.vetNotes = vetNotes;
    scan.reviewedBy = req.user!.name;
    await scan.save();

    res.json({ message: 'Health screening updated by veterinarian.', scan });
  })
);

// GET /api/health/timeline/:animalId
router.get(
  '/timeline/:animalId',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const paramAnimalId = String(req.params.animalId);
    const animalId = paramAnimalId.toUpperCase();
    const animal = await Animal.findOne({ $or: [{ id: paramAnimalId }, { tagNumber: animalId }] });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const [records, scans] = await Promise.all([
      HealthRecord.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ recordedAt: -1 }),
      HealthScan.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ timestamp: -1 }),
    ]);

    const timeline = [
      ...records.map((r) => ({
        id: r.id,
        date: r.recordedAt.toISOString(),
        status: r.healthStatus,
        riskLevel: r.riskLevel,
        note: r.observations || r.riskReasons.join(' '),
        source: 'VITALS_RECORD',
      })),
      ...scans.map((s) => ({
        id: s.id,
        date: s.timestamp.toISOString(),
        status: s.status,
        riskLevel: s.riskCategory,
        note: `${s.scanType.toUpperCase()} screening (${s.scanId}): ${s.suggestedNextAction}`,
        source: 'VISUAL_SCREENING',
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    res.json({ animalId: animal.tagNumber, timeline });
  })
);

export default router;
