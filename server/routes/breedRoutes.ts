import { Router, Response } from 'express';
import {
  authenticateToken,
  authorizeRoles,
  AuthRequest,
  assertCanAccessFarm,
  resolveAuthorizedFarmId,
} from '../middleware/auth';
import { uploadImageMiddleware } from '../middleware/upload';
import { uploadImageBuffer } from '../config/cloudinary';
import { Animal, Breed, BreedIdentification } from '../models';
import { aiService, resolveImageBuffer } from '../services/aiService';
import { createAlertWithDedupe } from '../services/alertService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/breed-identification/breeds (Breed knowledge catalog)
router.get(
  '/breeds',
  authenticateToken,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    const breeds = await Breed.find({}).sort({ name: 1 });
    res.json({ breeds });
  })
);

// GET /api/breed-identification/status (Check Python AI service & model readiness)
router.get(
  '/status',
  authenticateToken,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    const status = await aiService.getServiceStatus();
    res.json(status);
  })
);

// POST /api/breed-identification (Supports multipart image upload OR sample/existing imageUrl)
router.post(
  '/',
  authenticateToken,
  uploadImageMiddleware.single('image'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { imageUrl, animalId } = req.body;
    if (!req.file && !imageUrl) {
      throw new AppError('Upload an image file or select a sample image.', 400, 'MISSING_IMAGE');
    }

    let persistedImageUrl = imageUrl as string;
    if (req.file) {
      const uploaded = await uploadImageBuffer(req.file.buffer, req.file.originalname, 'breed-scans');
      persistedImageUrl = uploaded.url;
    }

    const { buffer, filename, mimeType } = await resolveImageBuffer({
      fileBuffer: req.file?.buffer,
      imageUrl: persistedImageUrl,
    });

    const aiResult = await aiService.predictBreed(buffer, filename, mimeType);
    const analysisId = `CV-BREED-${Date.now().toString().slice(-6)}`;

    // Enrich characteristics from MongoDB Breed collection if predicted
    let characteristics = aiResult.characteristics;
    if (aiResult.predictedBreed) {
      const dbBreed = await Breed.findOne({ name: new RegExp(`^${aiResult.predictedBreed}$`, 'i') });
      if (dbBreed) {
        characteristics = {
          origin: dbBreed.origin,
          averageWeight: dbBreed.typicalWeightRange,
          milkProduction: dbBreed.typicalMilkRange,
          heatTolerance: dbBreed.heatTolerance,
          description: dbBreed.description,
          climateSuitability: dbBreed.climateSuitability,
          managementInfo: dbBreed.managementInfo,
        };
      }
    }

    const record = await BreedIdentification.create({
      id: `breed-scan-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      analysisId,
      animalId: animalId || undefined,
      farmId: req.user!.farmId,
      imageUrl: persistedImageUrl,
      predictedBreed: aiResult.predictedBreed || 'MODEL_UNAVAILABLE',
      confidence: aiResult.confidence ?? 0,
      lowConfidenceWarning: aiResult.lowConfidenceWarning,
      alternatives: aiResult.alternatives,
      features: aiResult.features,
      gradCamUrl: aiResult.gradCamDataUrl || undefined,
      modelVersion: aiResult.modelVersion,
      inferenceStatus: aiResult.inferenceStatus,
      processingTimeMs: aiResult.processingTimeMs,
      characteristicsSnapshot: characteristics || undefined,
      createdBy: req.user!.id,
      timestamp: new Date(),
    });

    if (aiResult.modelAvailable && animalId) {
      await createAlertWithDedupe({
        farmId: req.user!.farmId,
        animalId,
        category: 'ai_completed',
        title: `Breed Identification Complete (${aiResult.predictedBreed})`,
        message: `AI analysis ${analysisId} classified ${animalId} as ${aiResult.predictedBreed} (${aiResult.confidence}% confidence).`,
        severity: aiResult.lowConfidenceWarning ? 'WARNING' : 'INFO',
        sourceType: 'BreedIdentification',
        sourceId: record.id,
        dedupeKey: `breed-${record.id}`,
      });
    }

    res.json({
      message: aiResult.message,
      modelAvailable: aiResult.modelAvailable,
      inferenceStatus: aiResult.inferenceStatus,
      imageTelemetry: aiResult.imageTelemetry,
      result: {
        id: record.id,
        analysisId: record.analysisId,
        animalId: record.animalId,
        imageUrl: record.imageUrl,
        predictedBreed: aiResult.predictedBreed,
        confidence: aiResult.confidence,
        lowConfidenceWarning: record.lowConfidenceWarning,
        alternatives: record.alternatives,
        features: record.features,
        characteristics,
        gradCamDataUrl: aiResult.gradCamDataUrl,
        modelVersion: record.modelVersion,
        processingTimeMs: record.processingTimeMs,
        inferenceStatus: record.inferenceStatus,
        timestamp: record.timestamp,
      },
    });
  })
);

// GET /api/breed-identification/history
router.get(
  '/history',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    const history = await BreedIdentification.find(farmFilter).sort({ timestamp: -1 }).limit(50);
    res.json({ history });
  })
);

// POST /api/breed-identification/:id/link-animal (Link analysis to animal profile)
router.post(
  '/:id/link-animal',
  authenticateToken,
  authorizeRoles('FARMER', 'VETERINARIAN', 'ADMIN'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { animalId, updateAnimalBreed } = req.body;
    if (!animalId) throw new AppError('animalId is required', 400, 'MISSING_ANIMAL_ID');

    const scan = await BreedIdentification.findOne({ id: req.params.id });
    if (!scan) throw new AppError('Breed analysis record not found', 404, 'SCAN_NOT_FOUND');
    assertCanAccessFarm(req.user!, scan.farmId);

    const animal = await Animal.findOne({
      farmId: scan.farmId,
      $or: [{ id: animalId }, { tagNumber: String(animalId).toUpperCase() }],
    });
    if (!animal) throw new AppError('Target animal not found in this farm', 404, 'ANIMAL_NOT_FOUND');

    scan.animalId = animal.tagNumber;
    await scan.save();

    if (updateAnimalBreed && scan.inferenceStatus !== 'MODEL_UNAVAILABLE' && scan.predictedBreed !== 'MODEL_UNAVAILABLE') {
      animal.breed = scan.predictedBreed;
      await animal.save();
    }

    res.json({ message: `Analysis linked to ${animal.tagNumber}`, scan });
  })
);

export default router;
