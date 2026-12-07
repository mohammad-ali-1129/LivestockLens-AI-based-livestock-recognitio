import { Router, Request, Response } from 'express';
import { z } from 'zod';
import {
  authenticateToken,
  AuthRequest,
  assertCanAccessFarm,
  resolveAuthorizedFarmId,
} from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { env } from '../config/env';
import { Animal, Farm, SensorReading } from '../models';
import { createAlertWithDedupe } from '../services/alertService';
import { emitFarmEvent } from '../services/socketService';
import { haversineDistanceMeters, projectCoordinatesToMapPercent } from '../utils/geo';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

const sensorReadingSchema = z.object({
  animalId: z.string().trim().min(1),
  sensorId: z.string().trim().min(1),
  eventId: z.string().trim().optional(),
  metric: z.enum(['temperature', 'heart_rate', 'activity', 'weight', 'food_intake', 'water_intake', 'gps']),
  value: z.coerce.number(),
  unit: z.string().trim().min(1),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  dataSource: z.enum(['SENSOR', 'SIMULATION']).default('SENSOR'),
  quality: z.enum(['GOOD', 'FAIR', 'POOR']).default('GOOD'),
  timestamp: z.string().optional(),
});

async function ingestSensorReading(body: z.infer<typeof sensorReadingSchema>) {
  // Duplicate event protection
  if (body.eventId) {
    const dup = await SensorReading.findOne({ eventId: body.eventId });
    if (dup) {
      return { duplicate: true, reading: dup, geofenceViolation: false };
    }
  }

  const animal = await Animal.findOne({
    $or: [{ id: body.animalId }, { tagNumber: body.animalId.toUpperCase() }],
  });
  if (!animal) throw new AppError('Animal not found for sensor reading.', 404, 'ANIMAL_NOT_FOUND');

  const reading = await SensorReading.create({
    id: `sr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    animalId: animal.tagNumber,
    farmId: animal.farmId,
    sensorId: body.sensorId,
    eventId: body.eventId,
    metric: body.metric,
    value: body.value,
    unit: body.unit,
    latitude: body.latitude,
    longitude: body.longitude,
    timestamp: body.timestamp ? new Date(body.timestamp) : new Date(),
    dataSource: body.dataSource,
    quality: body.quality,
  });

  let geofenceViolation = false;

  // Handle GPS coordinate updates & geofence boundary evaluation
  if (body.metric === 'gps' && typeof body.latitude === 'number' && typeof body.longitude === 'number') {
    const farm = await Farm.findOne({ id: animal.farmId });
    const farmLat = farm?.latitude ?? 22.3072;
    const farmLon = farm?.longitude ?? 73.1812;
    const radius = farm?.geofenceRadiusMeters ?? 500;

    const dist = haversineDistanceMeters(farmLat, farmLon, body.latitude, body.longitude);
    const projected = projectCoordinatesToMapPercent(body.latitude, body.longitude, farmLat, farmLon, radius);

    animal.location.latitude = body.latitude;
    animal.location.longitude = body.longitude;
    animal.location.xPercentage = projected.xPercentage;
    animal.location.yPercentage = projected.yPercentage;
    animal.location.lastUpdated = new Date().toISOString();
    animal.location.dataSource = body.dataSource;
    await animal.save();

    if (dist > radius) {
      geofenceViolation = true;
      await createAlertWithDedupe({
        farmId: animal.farmId,
        animalId: animal.tagNumber,
        category: 'geofence_violation',
        title: `Geofence Boundary Exceeded (${animal.tagNumber})`,
        message: `${animal.tagNumber} detected ${dist}m from farm center (limit: ${radius}m). Source: ${body.dataSource}.`,
        severity: 'CRITICAL',
        sourceType: 'SensorReading',
        sourceId: reading.id,
        dedupeKey: `geofence-${animal.tagNumber}`,
        dedupeWindowMinutes: 15,
      });
    }
  }

  // Handle temperature / activity anomaly alerts from real readings
  if (body.metric === 'temperature' && body.value >= 39.7) {
    await createAlertWithDedupe({
      farmId: animal.farmId,
      animalId: animal.tagNumber,
      category: 'temperature_anomaly',
      title: `Elevated Body Temperature (${body.value}°C)`,
      message: `${animal.tagNumber} sensor ${body.sensorId} reported ${body.value}${body.unit} (${body.dataSource}).`,
      severity: 'CRITICAL',
      sourceType: 'SensorReading',
      sourceId: reading.id,
      dedupeKey: `temp-high-${animal.tagNumber}`,
      dedupeWindowMinutes: 30,
    });
  } else if (body.metric === 'activity' && body.value < 50) {
    await createAlertWithDedupe({
      farmId: animal.farmId,
      animalId: animal.tagNumber,
      category: 'activity_anomaly',
      title: `Low Activity Anomaly (${animal.tagNumber})`,
      message: `${animal.tagNumber} activity index dropped to ${body.value} ${body.unit} (${body.dataSource}).`,
      severity: 'WARNING',
      sourceType: 'SensorReading',
      sourceId: reading.id,
      dedupeKey: `act-low-${animal.tagNumber}`,
      dedupeWindowMinutes: 60,
    });
  }

  emitFarmEvent(animal.farmId, 'sensor:reading', { reading, geofenceViolation });
  return { duplicate: false, reading, geofenceViolation };
}

// POST /api/sensors/readings (Supports device X-Sensor-Api-Key OR authenticated session)
router.post(
  '/readings',
  asyncHandler(async (req: Request, res: Response, next) => {
    const apiKey = req.headers['x-sensor-api-key'] as string | undefined;
    if (apiKey) {
      if (apiKey !== env.sensorApiKey) {
        throw new AppError('Unauthorized IoT sensor device key.', 401, 'INVALID_SENSOR_KEY');
      }
      return next();
    }
    return authenticateToken(req as AuthRequest, res, next);
  }),
  validateBody(sensorReadingSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    if (req.user) {
      const animal = await Animal.findOne({
        $or: [{ id: req.body.animalId }, { tagNumber: req.body.animalId.toUpperCase() }],
      });
      if (animal) assertCanAccessFarm(req.user, animal.farmId);
    }

    const result = await ingestSensorReading(req.body);
    res.status(result.duplicate ? 200 : 201).json({
      message: result.duplicate ? 'Duplicate sensor event ignored (idempotent).' : 'Sensor reading ingested.',
      ...result,
    });
  })
);

// GET /api/sensors/animals/:animalId (Historical readings, optionally filtered by dataSource=SENSOR|SIMULATION)
router.get(
  '/animals/:animalId',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const paramAnimalId = String(req.params.animalId);
    const animal = await Animal.findOne({
      $or: [{ id: paramAnimalId }, { tagNumber: paramAnimalId.toUpperCase() }],
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const { metric, dataSource } = req.query as Record<string, string>;
    const query: Record<string, any> = { animalId: animal.tagNumber, farmId: animal.farmId };
    if (metric) query.metric = metric;
    if (dataSource && (dataSource === 'SENSOR' || dataSource === 'SIMULATION')) {
      query.dataSource = dataSource;
    }

    const readings = await SensorReading.find(query).sort({ timestamp: -1 }).limit(100);
    res.json({ animalId: animal.tagNumber, readings });
  })
);

// GET /api/sensors/latest/:animalId
router.get(
  '/latest/:animalId',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const paramAnimalId = String(req.params.animalId);
    const animal = await Animal.findOne({
      $or: [{ id: paramAnimalId }, { tagNumber: paramAnimalId.toUpperCase() }],
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const metrics = ['temperature', 'heart_rate', 'activity', 'weight', 'food_intake', 'water_intake', 'gps'];
    const latest: Record<string, any> = {};
    await Promise.all(
      metrics.map(async (m) => {
        const doc = await SensorReading.findOne({ animalId: animal.tagNumber, farmId: animal.farmId, metric: m }).sort({
          timestamp: -1,
        });
        if (doc) latest[m] = doc;
      })
    );
    res.json({ animalId: animal.tagNumber, latest });
  })
);

// GET /api/sensors/live (Recent telemetry separated by hardware SENSOR vs SIMULATION)
router.get(
  '/live',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };

    const [hardwareReadings, simulationReadings] = await Promise.all([
      SensorReading.find({ ...farmFilter, dataSource: 'SENSOR' }).sort({ timestamp: -1 }).limit(20),
      SensorReading.find({ ...farmFilter, dataSource: 'SIMULATION' }).sort({ timestamp: -1 }).limit(20),
    ]);

    res.json({
      hardwareSensorReadings: hardwareReadings,
      simulatedReadings: simulationReadings,
    });
  })
);

// POST /api/sensors/simulate (Development-only simulator, strictly tagged dataSource='SIMULATION')
router.post(
  '/simulate',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    if (env.isProd) {
      throw new AppError('Telemetry simulator is disabled in production.', 403, 'SIMULATOR_DISABLED');
    }

    const { animalId, simulateGeofenceBreach = false } = req.body;
    const farmScope = resolveAuthorizedFarmId(req.user!);
    const farmFilter = Array.isArray(farmScope) ? { farmId: farmScope[0] } : { farmId: farmScope };

    const animal = animalId
      ? await Animal.findOne({ $or: [{ id: animalId }, { tagNumber: String(animalId).toUpperCase() }] })
      : await Animal.findOne({ ...farmFilter, isArchived: false });

    if (!animal) throw new AppError('No animal available for simulation', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const farm = await Farm.findOne({ id: animal.farmId });
    const baseLat = farm?.latitude ?? 22.3072;
    const baseLon = farm?.longitude ?? 73.1812;

    const latOffset = simulateGeofenceBreach ? 0.01 : (Math.random() - 0.5) * 0.002;
    const lonOffset = simulateGeofenceBreach ? 0.01 : (Math.random() - 0.5) * 0.002;

    const gpsResult = await ingestSensorReading({
      animalId: animal.tagNumber,
      sensorId: `SIM-TAG-${animal.tagNumber}`,
      eventId: `sim-gps-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      metric: 'gps',
      value: 1,
      unit: 'deg',
      latitude: Number((baseLat + latOffset).toFixed(6)),
      longitude: Number((baseLon + lonOffset).toFixed(6)),
      dataSource: 'SIMULATION',
      quality: 'GOOD',
    });

    const tempResult = await ingestSensorReading({
      animalId: animal.tagNumber,
      sensorId: `SIM-TEMP-${animal.tagNumber}`,
      eventId: `sim-temp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      metric: 'temperature',
      value: Number((38.4 + Math.random() * 0.7).toFixed(1)),
      unit: '°C',
      dataSource: 'SIMULATION',
      quality: 'GOOD',
    });

    res.status(201).json({
      message: 'Development telemetry simulation packet recorded (labeled SIMULATION).',
      gpsResult,
      tempResult,
    });
  })
);

export default router;
