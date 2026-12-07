import { Router, Response } from 'express';
import { z } from 'zod';
import { Parser } from 'json2csv';
import {
  authenticateToken,
  authorizeRoles,
  AuthRequest,
  assertCanAccessFarm,
  resolveAuthorizedFarmId,
} from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { Animal, MilkProduction } from '../models';
import { createAlertWithDedupe } from '../services/alertService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/milk-production (Aggregated daily, weekly, monthly stats & logs from MongoDB)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { animalId, period = 'weekly' } = req.query as Record<string, string>;
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const query: Record<string, any> = Array.isArray(farmScope)
      ? { farmId: { $in: farmScope } }
      : { farmId: farmScope };

    if (animalId) query.animalId = animalId.toUpperCase();

    const logs = await MilkProduction.find(query).sort({ date: -1, createdAt: -1 }).limit(365);

    const todayStr = new Date().toISOString().split('T')[0];
    const latestDate = logs[0]?.date || todayStr;

    const latestDayLogs = logs.filter((l) => l.date === latestDate);
    const todayTotalLiters = Number(
      latestDayLogs.reduce((s, l) => s + l.totalYieldLiters, 0).toFixed(1)
    );

    const byDate = new Map<string, { total: number; fatSum: number; count: number }>();
    for (const l of logs) {
      const curr = byDate.get(l.date) || { total: 0, fatSum: 0, count: 0 };
      curr.total += l.totalYieldLiters;
      curr.fatSum += l.fatPercentage;
      curr.count += 1;
      byDate.set(l.date, curr);
    }

    const sortedDays = Array.from(byDate.entries()).sort(([a], [b]) => a.localeCompare(b));
    const sliceLimit = period === 'monthly' ? 30 : period === 'daily' ? 1 : 7;
    const trendSlice = sortedDays.slice(-sliceLimit);

    const weeklySlice = sortedDays.slice(-7);
    const weeklyAverageLiters = weeklySlice.length
      ? Number((weeklySlice.reduce((s, [, v]) => s + v.total, 0) / weeklySlice.length).toFixed(1))
      : 0;

    const fatPercentageAvg = logs.length
      ? Number((logs.reduce((s, l) => s + l.fatPercentage, 0) / logs.length).toFixed(2))
      : 0;

    const anomaliesDetectedToday = latestDayLogs.filter((l) => l.anomalyDetected).length;

    // Per-animal average comparison
    const byAnimal = new Map<string, { total: number; count: number; latest: number; anomaly: boolean }>();
    for (const l of logs) {
      const curr = byAnimal.get(l.animalId) || { total: 0, count: 0, latest: l.totalYieldLiters, anomaly: false };
      curr.total += l.totalYieldLiters;
      curr.count += 1;
      if (l.date === latestDate && l.anomalyDetected) curr.anomaly = true;
      byAnimal.set(l.animalId, curr);
    }

    const animalComparisons = Array.from(byAnimal.entries()).map(([tag, v]) => ({
      animalId: tag,
      latestYield: v.latest,
      averageYield: Number((v.total / v.count).toFixed(1)),
      logsCount: v.count,
      anomalyFlag: v.anomaly,
    }));

    res.json({
      summary: {
        latestDate,
        todayTotalLiters,
        weeklyAverageLiters,
        fatPercentageAvg,
        anomaliesDetectedToday,
        totalLogsCount: logs.length,
      },
      dailyTrends: trendSlice.map(([date, v]) => ({
        label: date.slice(5),
        fullDate: date,
        value: Number(v.total.toFixed(1)),
        avgFat: Number((v.fatSum / v.count).toFixed(2)),
      })),
      animalComparisons,
      recentLogs: logs.slice(0, 50),
    });
  })
);

// GET /api/milk-production/export/csv
router.get(
  '/export/csv',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    const logs = await MilkProduction.find(farmFilter).sort({ date: -1 });

    const parser = new Parser();
    const csv = logs.length
      ? parser.parse(
          logs.map((l) => ({
            Date: l.date,
            Animal_ID: l.animalId,
            Morning_Yield_L: l.morningYieldLiters,
            Evening_Yield_L: l.eveningYieldLiters,
            Total_Yield_L: l.totalYieldLiters,
            Fat_Percentage: l.fatPercentage,
            Baseline_Avg_L: l.baselineAverageLiters ?? '',
            Variance_Percent: l.variancePercent ?? '',
            Anomaly_Detected: l.anomalyDetected,
            Anomaly_Reason: l.anomalyReason || '',
          }))
        )
      : 'Date,Animal_ID,Morning_Yield_L,Evening_Yield_L,Total_Yield_L,Fat_Percentage\n';

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="milk_production_${Date.now()}.csv"`);
    res.send(csv);
  })
);

const logMilkSchema = z.object({
  animalId: z.string().trim().min(1),
  date: z.string().optional(),
  morningYieldLiters: z.coerce.number().min(0).max(100),
  eveningYieldLiters: z.coerce.number().min(0).max(100),
  fatPercentage: z.coerce.number().min(0).max(15).default(4.3),
  notes: z.string().optional(),
});

// POST /api/milk-production
router.post(
  '/',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  validateBody(logMilkSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const animal = await Animal.findOne({
      $or: [{ id: req.body.animalId }, { tagNumber: req.body.animalId.toUpperCase() }],
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const totalYield = Number((req.body.morningYieldLiters + req.body.eveningYieldLiters).toFixed(2));
    const logDate = req.body.date || new Date().toISOString().split('T')[0];

    // Compare against this animal's historical baseline (last 7 logs)
    const history = await MilkProduction.find({ animalId: animal.tagNumber, farmId: animal.farmId })
      .sort({ date: -1 })
      .limit(7);

    let baselineAvg: number | undefined;
    let variancePct: number | undefined;
    let anomalyDetected = false;
    let anomalyReason: string | undefined;

    if (history.length >= 2) {
      baselineAvg = Number(
        (history.reduce((s, h) => s + h.totalYieldLiters, 0) / history.length).toFixed(2)
      );
      if (baselineAvg > 0) {
        variancePct = Number((((totalYield - baselineAvg) / baselineAvg) * 100).toFixed(1));
        if (variancePct <= -25) {
          anomalyDetected = true;
          anomalyReason = `Yield (${totalYield} L) dropped ${Math.abs(variancePct)}% below recent ${history.length}-day baseline (${baselineAvg} L). Evaluate hydration, feed intake, and udder wellness; yield drop alone does not indicate a specific disease.`;
        }
      }
    }

    const log = await MilkProduction.create({
      id: `ml-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      animalId: animal.tagNumber,
      farmId: animal.farmId,
      date: logDate,
      morningYieldLiters: req.body.morningYieldLiters,
      eveningYieldLiters: req.body.eveningYieldLiters,
      totalYieldLiters: totalYield,
      fatPercentage: req.body.fatPercentage,
      baselineAverageLiters: baselineAvg,
      variancePercent: variancePct,
      anomalyDetected,
      anomalyReason,
      notes: req.body.notes,
      recordedBy: req.user!.name,
    });

    animal.milkYieldLitersPerDay = totalYield;
    await animal.save();

    if (anomalyDetected) {
      await createAlertWithDedupe({
        farmId: animal.farmId,
        animalId: animal.tagNumber,
        category: 'milk_anomaly',
        title: `Milk Yield Baseline Variance (${animal.tagNumber})`,
        message: anomalyReason || `Significant milk production drop recorded for ${animal.tagNumber}.`,
        severity: 'WARNING',
        sourceType: 'MilkProduction',
        sourceId: log.id,
        dedupeKey: `milk-drop-${animal.tagNumber}-${logDate}`,
      });
    }

    res.status(201).json({
      message: anomalyDetected
        ? `Milk log saved (${totalYield} L). Warning: ${anomalyReason}`
        : `Milk yield (${totalYield} L) logged successfully.`,
      log,
    });
  })
);

export default router;
