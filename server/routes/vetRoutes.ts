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
import { Animal, Consultation, HealthScan, User } from '../models';
import { createAlertWithDedupe } from '../services/alertService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/veterinarian (Strictly restricted to VETERINARIAN & ADMIN)
router.get(
  '/',
  authenticateToken,
  authorizeRoles('VETERINARIAN', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };

    const [animals, consultations, pendingScans] = await Promise.all([
      Animal.find({ ...farmFilter, isArchived: false }),
      Consultation.find(farmFilter).sort({ createdAt: -1 }).limit(30),
      HealthScan.find({ ...farmFilter, status: { $in: ['PENDING_REVIEW', 'UNDER_REVIEW'] } }).sort({ timestamp: -1 }),
    ]);

    const todayStr = new Date().toISOString().split('T')[0];
    const todaysConsultations = consultations.filter((c) => c.consultationDate === todayStr);
    const upcomingFollowUps = consultations.filter(
      (c) => c.followUpDate && c.followUpDate >= todayStr && c.status !== 'Resolved'
    );

    res.json({
      assignedAnimalsCount: animals.length,
      pendingHealthReviewsCount: pendingScans.length,
      criticalCasesCount: animals.filter((a) => a.healthStatus === 'critical').length,
      todaysConsultationsCount: todaysConsultations.length,
      upcomingFollowUpsCount: upcomingFollowUps.length,
      assignedAnimals: animals.slice(0, 30),
      recentConsultations: consultations,
      pendingScansForReview: pendingScans,
      upcomingFollowUps,
    });
  })
);

// GET /api/veterinarian/consultations (Farmers see own farm consultations; Vets/Admins see assigned farms)
router.get(
  '/consultations',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    const consultations = await Consultation.find(farmFilter).sort({ createdAt: -1 }).limit(50);
    res.json({ consultations });
  })
);

const requestConsultationSchema = z.object({
  animalId: z.string().trim().min(1),
  veterinarianId: z.string().trim().min(1),
  reason: z.string().trim().min(3),
  preferredDate: z.string().optional(),
});

// POST /api/veterinarian/consultations/request (Farmers request vet consultation)
router.post(
  '/consultations/request',
  authenticateToken,
  authorizeRoles('FARMER', 'ADMIN'),
  validateBody(requestConsultationSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const animal = await Animal.findOne({
      $or: [{ id: req.body.animalId }, { tagNumber: req.body.animalId.toUpperCase() }],
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const vet = await User.findOne({ id: req.body.veterinarianId, role: 'VETERINARIAN', isActive: true });
    if (!vet) throw new AppError('Authorized veterinarian not found', 404, 'VET_NOT_FOUND');

    const consultation = await Consultation.create({
      id: `cons-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      animalId: animal.tagNumber,
      farmId: animal.farmId,
      farmerId: req.user!.id,
      farmerName: req.user!.name,
      veterinarianId: vet.id,
      veterinarianName: vet.name,
      consultationDate: req.body.preferredDate || new Date().toISOString().split('T')[0],
      reason: req.body.reason,
      status: 'Pending',
      auditTrail: [
        {
          actorId: req.user!.id,
          actorName: req.user!.name,
          action: 'CONSULTATION_REQUESTED',
          timestamp: new Date(),
        },
      ],
    });

    await createAlertWithDedupe({
      farmId: animal.farmId,
      animalId: animal.tagNumber,
      category: 'vet_followup',
      title: `Veterinary Consultation Requested (${animal.tagNumber})`,
      message: `${req.user!.name} requested consultation with ${vet.name}: ${req.body.reason}`,
      severity: 'INFO',
      sourceType: 'Consultation',
      sourceId: consultation.id,
      dedupeKey: `cons-${consultation.id}`,
    });

    res.status(201).json({ message: 'Consultation request submitted.', consultation });
  })
);

const logConsultationSchema = z.object({
  animalId: z.string().trim().min(1),
  clinicalFindings: z.string().trim().min(3),
  treatmentPlan: z.string().default(''),
  prescription: z.string().default(''),
  followUpDate: z.string().optional(),
  status: z
    .enum(['Pending', 'Under Review', 'Consultation Scheduled', 'Resolved', 'Follow-up Required'])
    .default('Under Review'),
  updateHealthStatus: z.enum(['healthy', 'observation', 'critical']).optional(),
  notes: z.string().optional(),
});

// POST /api/veterinarian/consultation (Log clinical consultation by Veterinarian/Admin)
router.post(
  '/consultation',
  authenticateToken,
  authorizeRoles('VETERINARIAN', 'ADMIN'),
  validateBody(logConsultationSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const animal = await Animal.findOne({
      $or: [{ id: req.body.animalId }, { tagNumber: req.body.animalId.toUpperCase() }],
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const consultation = await Consultation.create({
      id: `cons-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      animalId: animal.tagNumber,
      farmId: animal.farmId,
      farmerId: 'farm-owner',
      farmerName: 'Farm Management',
      veterinarianId: req.user!.id,
      veterinarianName: req.user!.name,
      consultationDate: new Date().toISOString().split('T')[0],
      reason: 'Clinical veterinary assessment',
      clinicalFindings: req.body.clinicalFindings,
      treatmentPlan: req.body.treatmentPlan,
      prescription: req.body.prescription,
      followUpDate: req.body.followUpDate,
      status: req.body.status,
      notes: req.body.notes,
      auditTrail: [
        {
          actorId: req.user!.id,
          actorName: req.user!.name,
          action: 'CLINICAL_CONSULTATION_LOGGED',
          timestamp: new Date(),
        },
      ],
    });

    if (req.body.updateHealthStatus) {
      animal.healthStatus = req.body.updateHealthStatus;
      animal.healthScore =
        req.body.updateHealthStatus === 'healthy' ? 92 : req.body.updateHealthStatus === 'observation' ? 74 : 52;
      await animal.save();
    }

    res.status(201).json({
      message: 'Veterinary consultation & treatment record saved.',
      consultation,
    });
  })
);

// PUT /api/veterinarian/consultations/:id (Update consultation findings, treatment, or status)
router.put(
  '/consultations/:id',
  authenticateToken,
  authorizeRoles('VETERINARIAN', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const consultation = await Consultation.findOne({ id: req.params.id });
    if (!consultation) throw new AppError('Consultation not found', 404, 'CONSULTATION_NOT_FOUND');
    assertCanAccessFarm(req.user!, consultation.farmId);

    const fields = ['clinicalFindings', 'treatmentPlan', 'prescription', 'followUpDate', 'status', 'notes'];
    for (const f of fields) {
      if (req.body[f] !== undefined) (consultation as any)[f] = req.body[f];
    }
    consultation.auditTrail.push({
      actorId: req.user!.id,
      actorName: req.user!.name,
      action: `UPDATED_STATUS_${consultation.status.toUpperCase().replace(/\s+/g, '_')}`,
      timestamp: new Date(),
    });
    await consultation.save();

    res.json({ message: 'Consultation updated.', consultation });
  })
);

export default router;
