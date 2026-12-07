import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import {
  authenticateToken,
  AuthRequest,
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
} from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/authValidators';
import { authService, sanitizeUser } from '../services/authService';
import { Session, User } from '../models';
import { env } from '../config/env';
import { AppError, asyncHandler } from '../utils/errors';

const router = Router();

function setAuthCookies(res: Response, token: string, csrfToken: string, expiresAt: Date) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: env.isProd,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
}

// POST /api/auth/register
router.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.register(req.body, {
      userAgent: req.headers['user-agent'] || 'Unknown Client',
      ipAddress: req.ip || '127.0.0.1',
    });
    setAuthCookies(res, result.token, result.csrfToken, result.expiresAt);
    res.status(201).json({
      message: 'Account created successfully',
      user: result.user,
      token: result.token,
      csrfToken: result.csrfToken,
    });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.login(req.body, {
      userAgent: req.headers['user-agent'] || 'Unknown Client',
      ipAddress: req.ip || '127.0.0.1',
    });
    setAuthCookies(res, result.token, result.csrfToken, result.expiresAt);
    res.json({
      message: 'Authentication successful',
      user: result.user,
      token: result.token,
      csrfToken: result.csrfToken,
    });
  })
);

// POST /api/auth/google
router.post(
  '/google',
  authRateLimiter,
  validateBody(googleAuthSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.loginWithGoogle(req.body.credential, {
      userAgent: req.headers['user-agent'] || 'Unknown Client',
      ipAddress: req.ip || '127.0.0.1',
    });
    setAuthCookies(res, result.token, result.csrfToken, result.expiresAt);
    res.json({
      message: 'Google authentication successful',
      user: result.user,
      token: result.token,
      csrfToken: result.csrfToken,
    });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = await User.findOne({ id: req.user!.id, isActive: true });
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    res.json({ user: sanitizeUser(user) });
  })
);

// POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.requestPasswordReset(req.body.email);
    res.json(result);
  })
);

// POST /api/auth/reset-password
router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.resetPassword(req.body.token, req.body.newPassword);
    clearAuthCookies(res);
    res.json(result);
  })
);

// PUT /api/auth/change-password
router.put(
  '/change-password',
  authenticateToken,
  validateBody(changePasswordSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = await User.findOne({ id: req.user!.id }).select('+passwordHash');
    if (!user || !user.passwordHash) {
      throw new AppError('Password change unavailable for Google-only accounts.', 400, 'NO_LOCAL_PASSWORD');
    }
    const matches = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect.', 401, 'INVALID_CREDENTIALS');
    }
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  })
);

// GET /api/auth/sessions
router.get(
  '/sessions',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const sessions = await Session.find({
      userId: req.user!.id,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActiveAt: -1 })
      .select('id userAgent ipAddress lastActiveAt expiresAt createdAt');

    res.json({
      sessions: sessions.map((s) => ({
        id: s.id,
        userAgent: s.userAgent,
        ipAddress: s.ipAddress,
        lastActiveAt: s.lastActiveAt,
        expiresAt: s.expiresAt,
        isCurrent: s.id === req.user!.sessionId,
      })),
    });
  })
);

// DELETE /api/auth/sessions/:sessionId
router.delete(
  '/sessions/:sessionId',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { sessionId } = req.params;
    const session = await Session.findOne({ id: sessionId, userId: req.user!.id });
    if (!session) {
      throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
    }
    session.isRevoked = true;
    await session.save();
    if (sessionId === req.user!.sessionId) {
      clearAuthCookies(res);
    }
    res.json({ message: 'Session revoked successfully.' });
  })
);

// POST /api/auth/logout
router.post(
  '/logout',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    await Session.updateOne({ id: req.user!.sessionId }, { $set: { isRevoked: true } });
    clearAuthCookies(res);
    res.json({ message: 'Logged out successfully' });
  })
);

// POST /api/auth/logout-all
router.post(
  '/logout-all',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    await Session.updateMany({ userId: req.user!.id, isRevoked: false }, { $set: { isRevoked: true } });
    clearAuthCookies(res);
    res.json({ message: 'All active sessions have been terminated.' });
  })
);

export default router;
