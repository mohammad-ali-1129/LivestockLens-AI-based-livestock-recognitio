import { Router, Response } from 'express';
import { z } from 'zod';
import {
  authenticateToken,
  authorizeRoles,
  AuthRequest,
  assertCanAccessFarm,
  resolveAuthorizedFarmId,
} from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  Alert,
  Animal,
  BreedIdentification,
  Farm,
  HealthScan,
  MilkProduction,
  User,
} from '../models';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/farms (Accessible farms for current user)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    let farms;
    if (user.role === 'ADMIN') {
      farms = await Farm.find({ isActive: true }).sort({ name: 1 });
    } else if (user.role === 'VETERINARIAN') {
      farms = await Farm.find({ id: { $in: user.assignedFarmIds }, isActive: true }).sort({ name: 1 });
    } else {
      farms = await Farm.find({ id: user.farmId, isActive: true });
    }
    res.json({ farms, activeFarmId: user.farmId });
  })
);

const createFarmSchema = z.object({
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().min(2).max(200),
  address: z.string().trim().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  geofenceRadiusMeters: z.number().min(50).max(50000).optional(),
});

// POST /api/farms
router.post(
  '/',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  validateBody(createFarmSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmId = `farm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const farm = await Farm.create({
      id: farmId,
      ownerId: req.user!.id,
      ...req.body,
    });

    // Attach to user's assignedFarmIds if farmer creates another farm
    await User.updateOne(
      { id: req.user!.id },
      { $addToSet: { assignedFarmIds: farmId } }
    );

    res.status(201).json({ message: 'Farm created successfully', farm });
  })
);

// PUT /api/farms/:id
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    assertCanAccessFarm(req.user!, String(req.params.id));
    const farm = await Farm.findOne({ id: req.params.id });
    if (!farm) throw new AppError('Farm not found', 404, 'FARM_NOT_FOUND');

    const allowedFields = ['name', 'location', 'address', 'latitude', 'longitude', 'geofenceRadiusMeters', 'defaultUnits', 'climateZone'];
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        (farm as any)[key] = req.body[key];
      }
    }
    await farm.save();
    res.json({ message: 'Farm updated successfully', farm });
  })
);

// GET /api/farms/dashboard/summary (Real DB aggregated dashboard data)
router.get(
  '/dashboard/summary',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const requestedFarmId = req.query.farmId as string | undefined;
    const farmScope = resolveAuthorizedFarmId(req.user!, requestedFarmId);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };

    const [animals, recentAlerts, recentBreedScans, recentHealthScans, milkLogs, farmDoc] = await Promise.all([
      Animal.find({ ...farmFilter, isArchived: false }),
      Alert.find({ ...farmFilter, archived: false }).sort({ timestamp: -1 }).limit(10),
      BreedIdentification.find({ ...farmFilter }).sort({ timestamp: -1 }).limit(20),
      HealthScan.find({ ...farmFilter }).sort({ timestamp: -1 }).limit(20),
      MilkProduction.find({ ...farmFilter }).sort({ date: -1 }).limit(200),
      Farm.findOne(Array.isArray(farmScope) ? { id: farmScope[0] } : { id: farmScope }),
    ]);

    const totalAnimals = animals.length;
    const healthyCount = animals.filter((a) => a.healthStatus === 'healthy').length;
    const observationCount = animals.filter((a) => a.healthStatus === 'observation').length;
    const criticalCount = animals.filter((a) => a.healthStatus === 'critical').length;

    const pct = (n: number) => (totalAnimals > 0 ? Number(((n / totalAnimals) * 100).toFixed(1)) : 0);

    // Breed distribution aggregated from active animals
    const breedMap = new Map<string, number>();
    for (const a of animals) {
      breedMap.set(a.breed, (breedMap.get(a.breed) || 0) + 1);
    }
    const breedDistribution = Array.from(breedMap.entries())
      .map(([label, value]) => ({
        label,
        value,
        secondaryValue: pct(value),
      }))
      .sort((a, b) => b.value - a.value);

    // Milk production aggregated by date (last 7 distinct dates)
    const milkByDate = new Map<string, number>();
    for (const log of milkLogs) {
      milkByDate.set(log.date, (milkByDate.get(log.date) || 0) + log.totalYieldLiters);
    }
    const milkProductionSeries = Array.from(milkByDate.entries())
      .sort(([d1], [d2]) => d1.localeCompare(d2))
      .slice(-7)
      .map(([date, total]) => ({
        label: date.slice(5), // MM-DD
        value: Number(total.toFixed(1)),
      }));

    // AI detection activity grouped by hour or recent days from BreedIdentification + HealthScan
    const scanBuckets = new Map<string, number>();
    for (const s of [...recentBreedScans, ...recentHealthScans]) {
      const dt = new Date(s.timestamp);
      const label = `${String(dt.getHours()).padStart(2, '0')}:00`;
      scanBuckets.set(label, (scanBuckets.get(label) || 0) + 1);
    }
    const aiDetectionSeries = Array.from(scanBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, value]) => ({ label, value }));

    // Activity feed built from alerts + recent scans
    const activityFeed = [
      ...recentAlerts.slice(0, 6).map((alt) => ({
        id: alt.id,
        type:
          alt.category === 'vaccination_reminder'
            ? 'vaccination'
            : alt.category === 'ai_completed'
            ? 'breed_complete'
            : alt.severity === 'CRITICAL'
            ? 'abnormal_activity'
            : 'health_updated',
        title: alt.title,
        animalId: alt.animalId,
        timestamp: alt.timestamp.toISOString(),
        severity:
          alt.severity === 'CRITICAL'
            ? 'critical'
            : alt.severity === 'WARNING'
            ? 'warning'
            : 'info',
      })),
    ];

    res.json({
      farm: farmDoc,
      kpis: {
        totalAnimals,
        totalAnimalsTrend: `${animals.filter((a) => a.vaccinationStatus === 'Up to Date').length} vaccinated`,
        healthyCount,
        healthyPercentage: pct(healthyCount),
        observationCount,
        observationPercentage: pct(observationCount),
        criticalCount,
        criticalPercentage: pct(criticalCount),
      },
      mapAnimals: animals.map((a) => ({
        id: a.id,
        rfidTag: a.rfidTag,
        tagNumber: a.tagNumber,
        name: a.name,
        breed: a.breed,
        species: a.species,
        ageMonths: a.ageMonths,
        weightKg: a.weightKg,
        healthScore: a.healthScore,
        status: a.healthStatus,
        lastChecked: a.location?.lastUpdated || a.updatedAt.toISOString(),
        pastureZone: a.location?.pastureZone || 'North Paddock A',
        milkYieldLitersPerDay: a.milkYieldLitersPerDay,
        dataSource: a.location?.dataSource || 'MANUAL',
        latitude: a.location?.latitude,
        longitude: a.location?.longitude,
        coordinates: {
          xPercentage: a.location?.xPercentage ?? 50,
          yPercentage: a.location?.yPercentage ?? 50,
        },
      })),
      activityFeed,
      charts: {
        breedDistribution,
        milkProduction: milkProductionSeries,
        aiDetections: aiDetectionSeries,
        totalAiScans: recentBreedScans.length + recentHealthScans.length,
      },
      unreadAlertsCount: await Alert.countDocuments({ ...farmFilter, read: false, archived: false }),
    });
  })
);

export default router;
