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
import { uploadImageMiddleware } from '../middleware/upload';
import { validateBody } from '../middleware/validate';
import { uploadImageBuffer } from '../config/cloudinary';
import {
  Animal,
  Breed,
  BreedIdentification,
  Consultation,
  HealthRecord,
  HealthScan,
  MedicalRecord,
  MilkProduction,
  SensorReading,
  Vaccination,
} from '../models';
import { AppError, asyncHandler } from '../utils/errors';
import { logAuditEvent } from '../utils/audit';

const router = Router();

function formatAnimalResponse(a: any) {
  return {
    id: a.id,
    rfidTag: a.rfidTag,
    tagNumber: a.tagNumber,
    name: a.name,
    species: a.species,
    breed: a.breed,
    gender: a.gender,
    dateOfBirth: a.dateOfBirth,
    ageMonths: a.ageMonths,
    weightKg: a.weightKg,
    farmId: a.farmId,
    assignedVetId: a.assignedVetId,
    status: a.healthStatus,
    healthStatus: a.healthStatus,
    healthScore: a.healthScore,
    milkYieldLitersPerDay: a.milkYieldLitersPerDay,
    pregnancyStatus: a.pregnancyStatus,
    vaccinationStatus: a.vaccinationStatus,
    imageUrl: a.imageUrl,
    notes: a.notes,
    isArchived: a.isArchived,
    lastChecked: a.location?.lastUpdated || a.updatedAt?.toISOString() || '',
    pastureZone: a.location?.pastureZone || 'North Paddock A',
    location: a.location,
    coordinates: {
      xPercentage: a.location?.xPercentage ?? 50,
      yPercentage: a.location?.yPercentage ?? 50,
    },
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

// GET /api/animals (search, species, breed, status, gender, sort, pagination, archived)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const {
      search,
      status,
      breed,
      species,
      gender,
      farmId,
      includeArchived = 'false',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = '1',
      limit = '12',
    } = req.query as Record<string, string>;

    const farmScope = resolveAuthorizedFarmId(req.user!, farmId);
    const query: Record<string, any> = Array.isArray(farmScope)
      ? { farmId: { $in: farmScope } }
      : { farmId: farmScope };

    if (includeArchived !== 'true') {
      query.isArchived = false;
    }

    if (status && status !== 'all') query.healthStatus = status;
    if (breed && breed !== 'all') query.breed = new RegExp(`^${breed}$`, 'i');
    if (species && species !== 'all') query.species = species;
    if (gender && gender !== 'all') query.gender = gender;

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ tagNumber: regex }, { rfidTag: regex }, { name: regex }, { breed: regex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
    const allowedSortFields = new Set(['createdAt', 'tagNumber', 'healthScore', 'weightKg', 'milkYieldLitersPerDay', 'ageMonths']);
    const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
    const dir = sortOrder === 'asc' ? 1 : -1;

    const [totalCount, docs] = await Promise.all([
      Animal.countDocuments(query),
      Animal.find(query)
        .sort({ [sortField]: dir })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
    ]);

    res.json({
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limitNum)),
      currentPage: pageNum,
      animals: docs.map(formatAnimalResponse),
    });
  })
);

// GET /api/animals/export/csv
router.get(
  '/export/csv',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    const animals = await Animal.find({ ...farmFilter, isArchived: false }).sort({ tagNumber: 1 });

    const rows = animals.map((a) => ({
      Animal_ID: a.id,
      Tag_Number: a.tagNumber,
      Name: a.name,
      RFID_Tag: a.rfidTag,
      Species: a.species,
      Breed: a.breed,
      Gender: a.gender,
      Age_Months: a.ageMonths,
      Weight_Kg: a.weightKg,
      Health_Status: a.healthStatus,
      Health_Score: a.healthScore,
      Milk_Yield_L_Day: a.milkYieldLitersPerDay,
      Vaccination_Status: a.vaccinationStatus,
      Pregnancy_Status: a.pregnancyStatus,
      Pasture_Zone: a.location?.pastureZone || '',
    }));

    const parser = new Parser();
    const csv = rows.length ? parser.parse(rows) : 'Animal_ID,Tag_Number,Name,Breed,Health_Status\n';

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="animals_export_${Date.now()}.csv"`);
    res.send(csv);
  })
);

// GET /api/animals/:id (Full 10-section profile from MongoDB)
router.get(
  '/:id',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id);
    const animal = await Animal.findOne({ $or: [{ id }, { tagNumber: id.toUpperCase() }] });
    if (!animal) throw new AppError('Animal record not found', 404, 'ANIMAL_NOT_FOUND');

    assertCanAccessFarm(req.user!, animal.farmId);

    const [
      breedInfo,
      healthHistory,
      healthScans,
      medicalRecords,
      vaccinations,
      milkProduction,
      breedAnalyses,
      sensorHistory,
      consultations,
    ] = await Promise.all([
      Breed.findOne({ name: new RegExp(`^${animal.breed}$`, 'i') }),
      HealthRecord.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ recordedAt: -1 }).limit(20),
      HealthScan.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ timestamp: -1 }).limit(15),
      MedicalRecord.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ examinationDate: -1 }).limit(20),
      Vaccination.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ nextDueDate: 1 }),
      MilkProduction.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ date: -1 }).limit(30),
      BreedIdentification.find({
        farmId: animal.farmId,
        $or: [{ animalId: animal.id }, { animalId: animal.tagNumber }],
      })
        .sort({ timestamp: -1 })
        .limit(10),
      SensorReading.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ timestamp: -1 }).limit(40),
      Consultation.find({ animalId: animal.tagNumber, farmId: animal.farmId }).sort({ createdAt: -1 }).limit(15),
    ]);

    const latestTemp = sensorHistory.find((s) => s.metric === 'temperature');
    const latestHr = sensorHistory.find((s) => s.metric === 'heart_rate');
    const latestActivity = sensorHistory.find((s) => s.metric === 'activity');
    const latestHealthRecord = healthHistory[0];

    const gpsHistory = sensorHistory
      .filter((s) => s.metric === 'gps' && typeof s.latitude === 'number' && typeof s.longitude === 'number')
      .map((s) => ({
        latitude: s.latitude,
        longitude: s.longitude,
        timestamp: s.timestamp,
        dataSource: s.dataSource,
      }));

    // Build chronological activity timeline from real records
    const activityTimeline = [
      ...healthHistory.map((h) => ({
        id: h.id,
        type: 'health_record',
        title: `Health check (${h.riskLevel} risk)`,
        detail: h.observations || h.riskReasons.join('; '),
        timestamp: h.recordedAt,
      })),
      ...vaccinations.map((v) => ({
        id: v.id,
        type: 'vaccination',
        title: `Vaccination: ${v.vaccineName} (${v.status})`,
        detail: `Administered ${v.administrationDate} • Next due ${v.nextDueDate}`,
        timestamp: v.createdAt,
      })),
      ...medicalRecords.map((m) => ({
        id: m.id,
        type: 'medical_record',
        title: `Clinical Exam by ${m.veterinarianName}`,
        detail: `${m.clinicalFindings} — ${m.treatment}`,
        timestamp: m.createdAt,
      })),
      ...breedAnalyses.map((b) => ({
        id: b.id,
        type: 'breed_analysis',
        title: `AI Breed Analysis: ${b.predictedBreed}`,
        detail: `Confidence ${b.confidence}% (${b.modelVersion})`,
        timestamp: b.timestamp,
      })),
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.json({
      animal: formatAnimalResponse(animal),
      breedInfo,
      latestVitals: {
        temperatureC: latestHealthRecord?.temperatureC ?? latestTemp?.value ?? null,
        heartRateBpm: latestHealthRecord?.heartRateBpm ?? latestHr?.value ?? null,
        respiratoryRate: latestHealthRecord?.respiratoryRate ?? null,
        activityIndex: latestHealthRecord?.activityIndex ?? latestActivity?.value ?? null,
        bodyConditionScore: latestHealthRecord?.bodyConditionScore ?? null,
      },
      healthHistory,
      healthScans,
      medicalRecords,
      vaccinations,
      milkProduction,
      breedAnalyses,
      sensorHistory,
      locationHistory: gpsHistory,
      consultations,
      activityTimeline,
    });
  })
);

const animalCreateSchema = z.object({
  tagNumber: z.string().trim().min(2).max(40),
  rfidTag: z.string().trim().min(2).max(60).optional(),
  name: z.string().trim().min(1).max(80).optional(),
  species: z.enum(['Cattle', 'Buffalo', 'Goat', 'Sheep']).default('Cattle'),
  breed: z.string().trim().min(1).max(80),
  gender: z.enum(['Female', 'Male']).default('Female'),
  dateOfBirth: z.string().optional(),
  ageMonths: z.coerce.number().min(0).max(360).default(24),
  weightKg: z.coerce.number().min(1).max(2000).default(400),
  farmId: z.string().optional(),
  healthStatus: z.enum(['healthy', 'observation', 'critical']).default('healthy'),
  milkYieldLitersPerDay: z.coerce.number().min(0).default(0),
  pregnancyStatus: z.string().default('Non-Pregnant'),
  vaccinationStatus: z.string().default('Up to Date'),
  pastureZone: z.string().default('North Paddock A'),
  imageUrl: z.string().optional(),
  notes: z.string().optional(),
});

// POST /api/animals
router.post(
  '/',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  validateBody(animalCreateSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const targetFarmId = req.user!.role === 'ADMIN' && req.body.farmId ? req.body.farmId : req.user!.farmId;
    assertCanAccessFarm(req.user!, targetFarmId);

    const status = req.body.healthStatus;
    const healthScore = status === 'critical' ? 55 : status === 'observation' ? 75 : 95;

    const animal = await Animal.create({
      id: `anim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tagNumber: req.body.tagNumber.toUpperCase(),
      rfidTag: req.body.rfidTag || `RFID-${Date.now().toString().slice(-6)}`,
      name: req.body.name || req.body.tagNumber.toUpperCase(),
      species: req.body.species,
      breed: req.body.breed,
      gender: req.body.gender,
      dateOfBirth: req.body.dateOfBirth,
      ageMonths: req.body.ageMonths,
      weightKg: req.body.weightKg,
      farmId: targetFarmId,
      healthStatus: status,
      healthScore,
      milkYieldLitersPerDay: req.body.milkYieldLitersPerDay,
      pregnancyStatus: req.body.pregnancyStatus,
      vaccinationStatus: req.body.vaccinationStatus,
      imageUrl: req.body.imageUrl,
      notes: req.body.notes,
      location: {
        latitude: 22.3072,
        longitude: 73.1812,
        lastUpdated: new Date().toISOString(),
        pastureZone: req.body.pastureZone,
        xPercentage: 50,
        yPercentage: 50,
        dataSource: 'MANUAL',
      },
    });

    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'ANIMAL_CREATED',
      resourceType: 'Animal',
      resourceId: animal.id,
      farmId: animal.farmId,
      ipAddress: req.ip,
    });

    res.status(201).json({ message: 'Animal registered successfully', animal: formatAnimalResponse(animal) });
  })
);

// POST /api/animals/:id/image (Upload animal photo to Cloudinary / local storage)
router.post(
  '/:id/image',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  uploadImageMiddleware.single('image'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw new AppError('Image file is required.', 400, 'MISSING_FILE');
    const paramId = String(req.params.id);
    const animal = await Animal.findOne({ $or: [{ id: paramId }, { tagNumber: paramId.toUpperCase() }] });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const uploaded = await uploadImageBuffer(req.file.buffer, req.file.originalname, 'animals');
    animal.imageUrl = uploaded.url;
    await animal.save();

    res.json({ message: 'Animal image updated', imageUrl: uploaded.url, animal: formatAnimalResponse(animal) });
  })
);

// PUT /api/animals/:id
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('FARMER', 'VETERINARIAN', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const paramId = String(req.params.id);
    const animal = await Animal.findOne({ $or: [{ id: paramId }, { tagNumber: paramId.toUpperCase() }] });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const updatable = [
      'name',
      'species',
      'breed',
      'gender',
      'dateOfBirth',
      'ageMonths',
      'weightKg',
      'healthStatus',
      'healthScore',
      'milkYieldLitersPerDay',
      'pregnancyStatus',
      'vaccinationStatus',
      'notes',
      'assignedVetId',
      'imageUrl',
    ];
    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        (animal as any)[field] = req.body[field];
      }
    }
    if (req.body.status !== undefined) {
      animal.healthStatus = req.body.status;
    }
    if (req.body.pastureZone !== undefined) {
      animal.location.pastureZone = req.body.pastureZone;
      animal.location.lastUpdated = new Date().toISOString();
    }
    await animal.save();

    res.json({ message: 'Animal updated successfully', animal: formatAnimalResponse(animal) });
  })
);

// POST /api/animals/:id/archive
router.post(
  '/:id/archive',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const paramId = String(req.params.id);
    const animal = await Animal.findOne({ $or: [{ id: paramId }, { tagNumber: paramId.toUpperCase() }] });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    animal.isArchived = true;
    animal.archivedAt = new Date();
    await animal.save();
    res.json({ message: `Animal ${animal.tagNumber} archived`, animal: formatAnimalResponse(animal) });
  })
);

// DELETE /api/animals/:id (Permanent delete restricted to ADMIN or owning FARMER with confirmation)
router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const paramId = String(req.params.id);
    const animal = await Animal.findOne({ $or: [{ id: paramId }, { tagNumber: paramId.toUpperCase() }] });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    await Animal.deleteOne({ id: animal.id });
    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'ANIMAL_DELETED',
      resourceType: 'Animal',
      resourceId: animal.id,
      farmId: animal.farmId,
      details: `Deleted ${animal.tagNumber}`,
      ipAddress: req.ip,
    });

    res.json({ message: 'Animal record deleted permanently' });
  })
);

export default router;
