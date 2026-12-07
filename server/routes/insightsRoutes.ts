import { Router, Response } from 'express';
import { authenticateToken, AuthRequest, resolveAuthorizedFarmId } from '../middleware/auth';
import { generateInsightsForFarm } from '../services/insightsEngine';
import { asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/ai-insights (Computed directly from MongoDB records)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const insights = await generateInsightsForFarm(farmScope);
    res.json({ insights });
  })
);

export default router;
