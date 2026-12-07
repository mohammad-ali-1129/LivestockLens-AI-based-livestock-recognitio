import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { uploadImageMiddleware } from '../middleware/upload';
import { uploadImageBuffer } from '../config/cloudinary';
import { Farm, User } from '../models';
import { getUserNotificationPrefs } from '../services/alertService';
import { aiService } from '../services/aiService';
import { sanitizeUser } from '../services/authService';
import { asyncHandler } from '../utils/errors';

const router = Router();

// GET /api/settings (Aggregates persisted User, Farm, NotificationPreferences, and AI status)
router.get(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const [user, farm, notificationPrefs, aiStatus] = await Promise.all([
      User.findOne({ id: req.user!.id }),
      Farm.findOne({ id: req.user!.farmId }),
      getUserNotificationPrefs(req.user!.id),
      aiService.getServiceStatus(),
    ]);

    res.json({
      profile: user ? sanitizeUser(user) : null,
      farm,
      notifications: notificationPrefs,
      aiStatus,
    });
  })
);

// PUT /api/settings (Persist changes across User, Farm, NotificationPreference, AI & System prefs)
router.put(
  '/',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { profile, farm, notifications, aiPreferences, systemPreferences } = req.body;

    const user = await User.findOne({ id: req.user!.id });
    if (user) {
      if (profile?.name) user.name = profile.name;
      if (profile?.profileImage !== undefined) user.profileImage = profile.profileImage;
      if (aiPreferences) {
        user.aiPreferences = { ...user.aiPreferences, ...aiPreferences };
      }
      if (systemPreferences) {
        user.systemPreferences = { ...user.systemPreferences, ...systemPreferences };
      }
      await user.save();
    }

    const farmDoc = await Farm.findOne({ id: req.user!.farmId });
    if (farmDoc && farm && (req.user!.role === 'FARMER' || req.user!.role === 'ADMIN')) {
      if (farm.name) farmDoc.name = farm.name;
      if (farm.location) farmDoc.location = farm.location;
      if (farm.address !== undefined) farmDoc.address = farm.address;
      if (typeof farm.geofenceRadiusMeters === 'number') farmDoc.geofenceRadiusMeters = farm.geofenceRadiusMeters;
      if (farm.defaultUnits) farmDoc.defaultUnits = farm.defaultUnits;
      await farmDoc.save();
    }

    const prefs = await getUserNotificationPrefs(req.user!.id);
    if (notifications) {
      const keys = [
        'healthAlerts',
        'vaccinationReminders',
        'milkAlerts',
        'aiAlerts',
        'geofenceAlerts',
        'emailNotifications',
        'inAppNotifications',
      ];
      for (const k of keys) {
        if (typeof notifications[k] === 'boolean') (prefs as any)[k] = notifications[k];
      }
      await prefs.save();
    }

    res.json({
      message: 'Settings saved to database.',
      profile: user ? sanitizeUser(user) : null,
      farm: farmDoc,
      notifications: prefs,
    });
  })
);

// POST /api/settings/avatar (Upload profile image)
router.post(
  '/avatar',
  authenticateToken,
  uploadImageMiddleware.single('avatar'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Avatar image file required.' });
    }
    const uploaded = await uploadImageBuffer(req.file.buffer, req.file.originalname, 'avatars');
    const user = await User.findOneAndUpdate(
      { id: req.user!.id },
      { $set: { profileImage: uploaded.url } },
      { new: true }
    );
    res.json({ message: 'Profile image updated.', profileImage: uploaded.url, user: user ? sanitizeUser(user) : null });
  })
);

export default router;
