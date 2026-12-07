import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env';
import { Session, User, UserRole } from '../models';
import { AppError } from '../utils/errors';

export const AUTH_COOKIE_NAME = 'ai_livestock_session';
export const CSRF_COOKIE_NAME = 'ai_livestock_csrf';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  farmId: string;
  assignedFarmIds: string[];
  sessionId: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    const authHeader = req.headers['authorization'];
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    let decoded: any;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }

    if (!decoded?.id || !decoded?.sessionId) {
      return res.status(401).json({ error: 'Malformed session token.' });
    }

    const tokenHash = hashToken(token);
    const session = await Session.findOne({
      id: decoded.sessionId,
      userId: decoded.id,
      tokenHash,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return res.status(401).json({ error: 'Session expired or revoked. Please sign in again.' });
    }

    const user = await User.findOne({ id: decoded.id, isActive: true });
    if (!user) {
      return res.status(401).json({ error: 'User account not found or deactivated.' });
    }

    // Update lastActiveAt asynchronously without blocking
    Session.updateOne({ id: session.id }, { $set: { lastActiveAt: new Date() } }).catch(() => undefined);

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      farmId: user.farmId,
      assignedFarmIds: user.assignedFarmIds?.length ? user.assignedFarmIds : [user.farmId],
      sessionId: session.id,
    };

    next();
  } catch (err) {
    next(err);
  }
};

export const authorizeRoles = (...roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: [${roles.join(', ')}].`,
      });
    }
    next();
  };
};

/**
 * Resolves the authorized farm filter/scope for the current user.
 * Prevents cross-farm unauthorized access.
 */
export function resolveAuthorizedFarmId(user: AuthenticatedUser, requestedFarmId?: string): string | string[] {
  if (user.role === 'ADMIN') {
    return requestedFarmId || user.farmId;
  }

  if (user.role === 'VETERINARIAN') {
    const allowed = user.assignedFarmIds?.length ? user.assignedFarmIds : [user.farmId];
    if (requestedFarmId) {
      if (!allowed.includes(requestedFarmId)) {
        throw new AppError('Access denied to requested farm.', 403, 'FORBIDDEN_FARM');
      }
      return requestedFarmId;
    }
    return allowed;
  }

  // FARMER: strictly scoped to own farmId
  if (requestedFarmId && requestedFarmId !== user.farmId) {
    throw new AppError('Farmers can only access their own farm data.', 403, 'FORBIDDEN_FARM');
  }
  return user.farmId;
}

export function assertCanAccessFarm(user: AuthenticatedUser, targetFarmId: string): void {
  if (user.role === 'ADMIN') return;
  if (user.role === 'VETERINARIAN') {
    const allowed = user.assignedFarmIds?.length ? user.assignedFarmIds : [user.farmId];
    if (!allowed.includes(targetFarmId)) {
      throw new AppError('Access denied: animal/farm is not assigned to this veterinarian.', 403, 'FORBIDDEN_FARM');
    }
    return;
  }
  if (user.farmId !== targetFarmId) {
    throw new AppError('Access denied: cross-farm resource access is prohibited.', 403, 'FORBIDDEN_FARM');
  }
}

/**
 * Double-submit CSRF protection for cookie-authenticated mutating requests when Origin is browser-based.
 */
export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) return next();

  // Machine-to-machine sensor endpoint uses X-Sensor-Api-Key instead of browser cookies
  if (req.path.startsWith('/api/sensors/readings') && req.headers['x-sensor-api-key']) {
    return next();
  }

  const hasAuthCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  if (!hasAuthCookie) {
    // Public auth endpoints (login/register/google/forgot/reset) or bearer-token API tests
    return next();
  }

  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'] as string | undefined;

  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token.', code: 'CSRF_ERROR' });
  }

  next();
};
