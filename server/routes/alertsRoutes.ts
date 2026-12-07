import { Router, Response } from 'express';
import {
  authenticateToken,
  AuthRequest,
  assertCanAccessFarm,
  resolveAuthorizedFarmId,
} from '../middleware/auth';
import { Alert } from '../models';
import { getUserNotificationPrefs } from '../services/alertService';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/alerts
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { severity, category, read, search, archived = 'false' } = req.query as Record<string, string>;
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const query: Record<string, any> = Array.isArray(farmScope)
      ? { farmId: { $in: farmScope } }
      : { farmId: farmScope };

    query.archived = archived === 'true';
    if (severity && severity !== 'ALL') query.severity = severity;
    if (category && category !== 'ALL') query.category = category;
    if (read !== undefined && read !== 'ALL') query.read = read === 'true';

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { message: regex }, { animalId: regex }];
    }

    const farmBase = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    const [alerts, unreadCount] = await Promise.all([
      Alert.find(query).sort({ timestamp: -1 }).limit(100),
      Alert.countDocuments({ ...farmBase, read: false, archived: false }),
    ]);

    res.json({ unreadCount, alerts });
  })
);

// IMPORTANT: Static route /mark-all-read MUST precede /:id/read!
// PUT /api/alerts/mark-all-read
router.put(
  '/mark-all-read',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const farmScope = resolveAuthorizedFarmId(req.user!, req.query.farmId as string | undefined);
    const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
    await Alert.updateMany({ ...farmFilter, read: false }, { $set: { read: true } });
    res.json({ message: 'All alerts marked as read' });
  })
);

// GET /api/alerts/preferences
router.get(
  '/preferences',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const prefs = await getUserNotificationPrefs(req.user!.id);
    res.json({ preferences: prefs });
  })
);

// PUT /api/alerts/preferences
router.put(
  '/preferences',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const prefs = await getUserNotificationPrefs(req.user!.id);
    const allowed = [
      'healthAlerts',
      'vaccinationReminders',
      'milkAlerts',
      'aiAlerts',
      'geofenceAlerts',
      'emailNotifications',
      'inAppNotifications',
    ];
    for (const key of allowed) {
      if (typeof req.body[key] === 'boolean') {
        (prefs as any)[key] = req.body[key];
      }
    }
    await prefs.save();
    res.json({ message: 'Notification preferences saved.', preferences: prefs });
  })
);

// PUT /api/alerts/:id/read
router.put(
  '/:id/read',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const alert = await Alert.findOne({ id: req.params.id });
    if (!alert) throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    assertCanAccessFarm(req.user!, alert.farmId);

    alert.read = true;
    await alert.save();
    res.json({ message: 'Alert marked as read', alert });
  })
);

// PUT /api/alerts/:id/archive
router.put(
  '/:id/archive',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const alert = await Alert.findOne({ id: req.params.id });
    if (!alert) throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    assertCanAccessFarm(req.user!, alert.farmId);

    alert.archived = true;
    await alert.save();
    res.json({ message: 'Alert archived', alert });
  })
);

// DELETE /api/alerts/:id (Permanent delete)
router.delete(
  '/:id',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const alert = await Alert.findOne({ id: req.params.id });
    if (!alert) throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    assertCanAccessFarm(req.user!, alert.farmId);

    await Alert.deleteOne({ id: alert.id });
    res.json({ message: 'Alert deleted permanently' });
  })
);

export default router;
