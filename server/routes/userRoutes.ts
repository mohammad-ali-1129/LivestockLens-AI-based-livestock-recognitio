import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticateToken, authorizeRoles, AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { User } from '../models';
import { sanitizeUser } from '../services/authService';
import { AppError, asyncHandler } from '../utils/errors';
import { logAuditEvent } from '../utils/audit';

const router = Router();

// GET /api/users/veterinarians (Accessible to authenticated farmers/vets/admins to select attending vet)
router.get(
  '/veterinarians',
  authenticateToken,
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    const vets = await User.find({ role: 'VETERINARIAN', isActive: true }).select('id name email profileImage assignedFarmIds');
    res.json({ veterinarians: vets });
  })
);

// GET /api/users (Admin only)
router.get(
  '/',
  authenticateToken,
  authorizeRoles('ADMIN'),
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    const users = await User.find({}).sort({ createdAt: -1 });
    res.json({ users: users.map(sanitizeUser) });
  })
);

const adminUpdateUserSchema = z.object({
  role: z.enum(['FARMER', 'VETERINARIAN', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
  farmId: z.string().min(2).optional(),
  assignedFarmIds: z.array(z.string()).optional(),
});

// PUT /api/users/:id (Admin role & permission assignment)
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('ADMIN'),
  validateBody(adminUpdateUserSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = await User.findOne({ id: req.params.id });
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (req.body.role) user.role = req.body.role;
    if (typeof req.body.isActive === 'boolean') user.isActive = req.body.isActive;
    if (req.body.farmId) user.farmId = req.body.farmId;
    if (req.body.assignedFarmIds) user.assignedFarmIds = req.body.assignedFarmIds;
    await user.save();

    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'ADMIN_UPDATE_USER',
      resourceType: 'User',
      resourceId: user.id,
      details: JSON.stringify(req.body),
      ipAddress: req.ip,
    });

    res.json({ message: 'User updated successfully', user: sanitizeUser(user) });
  })
);

export default router;
