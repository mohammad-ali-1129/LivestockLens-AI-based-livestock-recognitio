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
import { Animal, Vaccination } from '../models';
import { createAlertWithDedupe } from '../services/alertService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

function computeVaccinationStatus(nextDueDate: string, requestedStatus?: string): 'COMPLETED' | 'UPCOMING' | 'OVERDUE' {
  if (requestedStatus === 'COMPLETED') return 'COMPLETED';
  const today = new Date().toISOString().split('T')[0];
  if (nextDueDate && nextDueDate < today) return 'OVERDUE';
  return 'UPCOMING';
}

// GET /api/vaccinations
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { animalId, status, search } = req.query as Record<string, string>;
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const query: Record<string, any> = Array.isArray(farmScope)
      ? { farmId: { $in: farmScope } }
      : { farmId: farmScope };

    if (animalId) query.animalId = animalId.toUpperCase();
    if (status && status !== 'ALL') query.status = status;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ animalId: regex }, { vaccineName: regex }, { batchNumber: regex }];
    }

    const records = await Vaccination.find(query).sort({ nextDueDate: 1 });
    const today = new Date().toISOString().split('T')[0];
    const soon = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

    const summary = {
      total: records.length,
      completed: records.filter((r) => r.status === 'COMPLETED').length,
      upcoming: records.filter((r) => r.status === 'UPCOMING' && r.nextDueDate >= today && r.nextDueDate <= soon).length,
      overdue: records.filter((r) => r.status === 'OVERDUE' || (r.status !== 'COMPLETED' && r.nextDueDate < today)).length,
    };

    res.json({ vaccinations: records, summary });
  })
);

// GET /api/vaccinations/export/csv
router.get(
  '/export/csv',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    const records = await Vaccination.find(farmFilter).sort({ nextDueDate: 1 });

    const parser = new Parser();
    const csv = records.length
      ? parser.parse(
          records.map((v) => ({
            Animal_ID: v.animalId,
            Vaccine_Name: v.vaccineName,
            Administration_Date: v.administrationDate,
            Next_Due_Date: v.nextDueDate,
            Administered_By: v.administeredBy,
            Batch_Number: v.batchNumber,
            Status: v.status,
            Vet_Schedule_Notes: v.scheduleNotes || '',
            Notes: v.notes || '',
          }))
        )
      : 'Animal_ID,Vaccine_Name,Administration_Date,Next_Due_Date,Status\n';

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="vaccinations_${Date.now()}.csv"`);
    res.send(csv);
  })
);

const vaccinationSchema = z.object({
  animalId: z.string().trim().min(1),
  vaccineName: z.string().trim().min(2),
  administrationDate: z.string().trim().min(4),
  nextDueDate: z.string().trim().min(4),
  administeredBy: z.string().trim().min(2),
  reviewedByVet: z.string().optional(),
  scheduleNotes: z.string().optional(),
  batchNumber: z.string().trim().min(1),
  status: z.enum(['COMPLETED', 'UPCOMING', 'OVERDUE']).optional(),
  notes: z.string().optional(),
});

// POST /api/vaccinations
router.post(
  '/',
  authenticateToken,
  authorizeRoles('FARMER', 'VETERINARIAN', 'ADMIN'),
  validateBody(vaccinationSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const animal = await Animal.findOne({
      $or: [{ id: req.body.animalId }, { tagNumber: req.body.animalId.toUpperCase() }],
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const status = computeVaccinationStatus(req.body.nextDueDate, req.body.status);
    const vax = await Vaccination.create({
      id: `vax-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      animalId: animal.tagNumber,
      farmId: animal.farmId,
      species: animal.species,
      vaccineName: req.body.vaccineName,
      administrationDate: req.body.administrationDate,
      nextDueDate: req.body.nextDueDate,
      administeredBy: req.body.administeredBy,
      reviewedByVet: req.body.reviewedByVet || (req.user!.role === 'VETERINARIAN' ? req.user!.name : undefined),
      scheduleNotes: req.body.scheduleNotes,
      batchNumber: req.body.batchNumber,
      status,
      notes: req.body.notes,
    });

    if (status === 'OVERDUE' || status === 'UPCOMING') {
      await createAlertWithDedupe({
        farmId: animal.farmId,
        animalId: animal.tagNumber,
        category: 'vaccination_reminder',
        title: `Vaccination ${status === 'OVERDUE' ? 'Overdue' : 'Scheduled'}: ${vax.vaccineName}`,
        message: `${animal.tagNumber} booster due on ${vax.nextDueDate}.`,
        severity: status === 'OVERDUE' ? 'WARNING' : 'INFO',
        sourceType: 'Vaccination',
        sourceId: vax.id,
        dedupeKey: `vax-${vax.id}`,
      });
    }

    res.status(201).json({ message: 'Vaccination record saved.', vaccination: vax });
  })
);

// PUT /api/vaccinations/:id
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('FARMER', 'VETERINARIAN', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const vax = await Vaccination.findOne({ id: req.params.id });
    if (!vax) throw new AppError('Vaccination record not found', 404, 'VACCINATION_NOT_FOUND');
    assertCanAccessFarm(req.user!, vax.farmId);

    const updatable = [
      'vaccineName',
      'administrationDate',
      'nextDueDate',
      'administeredBy',
      'reviewedByVet',
      'scheduleNotes',
      'batchNumber',
      'status',
      'notes',
    ];
    for (const k of updatable) {
      if (req.body[k] !== undefined) (vax as any)[k] = req.body[k];
    }
    await vax.save();
    res.json({ message: 'Vaccination record updated.', vaccination: vax });
  })
);

export default router;
