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
import { Animal, MedicalRecord } from '../models';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/medical-records (Farmers view authorized farm records; Vets view assigned farms)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { animalId } = req.query as Record<string, string>;
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const query: Record<string, any> = Array.isArray(farmScope)
      ? { farmId: { $in: farmScope } }
      : { farmId: farmScope };

    if (animalId) query.animalId = animalId.toUpperCase();
    const records = await MedicalRecord.find(query).sort({ examinationDate: -1, createdAt: -1 });
    res.json({ medicalRecords: records });
  })
);

const medicalRecordSchema = z.object({
  animalId: z.string().trim().min(1),
  examinationDate: z.string().trim().min(4),
  clinicalFindings: z.string().trim().min(3),
  symptoms: z.array(z.string()).default([]),
  treatment: z.string().trim().min(2),
  medication: z.string().default(''),
  followUpDate: z.string().optional(),
  notes: z.string().optional(),
});

// POST /api/medical-records (Authorized veterinarians & admins only)
router.post(
  '/',
  authenticateToken,
  authorizeRoles('VETERINARIAN', 'ADMIN'),
  validateBody(medicalRecordSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const animal = await Animal.findOne({
      $or: [{ id: req.body.animalId }, { tagNumber: req.body.animalId.toUpperCase() }],
    });
    if (!animal) throw new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND');
    assertCanAccessFarm(req.user!, animal.farmId);

    const record = await MedicalRecord.create({
      id: `mrec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      animalId: animal.tagNumber,
      farmId: animal.farmId,
      examinationDate: req.body.examinationDate,
      veterinarianId: req.user!.id,
      veterinarianName: req.user!.name,
      clinicalFindings: req.body.clinicalFindings,
      symptoms: req.body.symptoms,
      treatment: req.body.treatment,
      medication: req.body.medication,
      followUpDate: req.body.followUpDate,
      notes: req.body.notes,
      auditTrail: [
        {
          actorId: req.user!.id,
          actorName: req.user!.name,
          action: 'CREATED_MEDICAL_RECORD',
          timestamp: new Date(),
        },
      ],
    });

    res.status(201).json({ message: 'Clinical medical record saved.', medicalRecord: record });
  })
);

// POST /api/medical-records/:id/prescription (Attach prescription image)
router.post(
  '/:id/prescription',
  authenticateToken,
  authorizeRoles('VETERINARIAN', 'ADMIN'),
  uploadImageMiddleware.single('attachment'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw new AppError('Attachment image required.', 400, 'MISSING_FILE');
    const record = await MedicalRecord.findOne({ id: req.params.id });
    if (!record) throw new AppError('Medical record not found', 404, 'RECORD_NOT_FOUND');
    assertCanAccessFarm(req.user!, record.farmId);

    const uploaded = await uploadImageBuffer(req.file.buffer, req.file.originalname, 'prescriptions');
    record.prescriptionAttachmentUrl = uploaded.url;
    record.auditTrail.push({
      actorId: req.user!.id,
      actorName: req.user!.name,
      action: 'ATTACHED_PRESCRIPTION',
      timestamp: new Date(),
    });
    await record.save();

    res.json({ message: 'Prescription attached.', medicalRecord: record });
  })
);

// PUT /api/medical-records/:id
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('VETERINARIAN', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const record = await MedicalRecord.findOne({ id: req.params.id });
    if (!record) throw new AppError('Medical record not found', 404, 'RECORD_NOT_FOUND');
    assertCanAccessFarm(req.user!, record.farmId);

    const fields = ['clinicalFindings', 'symptoms', 'treatment', 'medication', 'followUpDate', 'notes'];
    for (const f of fields) {
      if (req.body[f] !== undefined) (record as any)[f] = req.body[f];
    }
    record.auditTrail.push({
      actorId: req.user!.id,
      actorName: req.user!.name,
      action: 'UPDATED_MEDICAL_RECORD',
      timestamp: new Date(),
    });
    await record.save();

    res.json({ message: 'Medical record updated.', medicalRecord: record });
  })
);

export default router;
