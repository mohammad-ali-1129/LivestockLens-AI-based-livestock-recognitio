import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';
import { User, Session, Farm, NotificationPreference, IUser } from '../models';
import { hashToken } from '../middleware/auth';
import { AppError } from '../utils/errors';
import { logAuditEvent } from '../utils/audit';

const googleClient = new OAuth2Client(env.googleClientId || undefined);

export interface GooglePayload {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
  iss?: string;
  aud?: string | string[];
  exp?: number;
}

/**
 * Verifies a real Google Identity Services ID token against GOOGLE_CLIENT_ID.
 * Exported on an object so automated tests can verify behavior cleanly.
 */
export const googleTokenVerifier = {
  async verify(idToken: string): Promise<GooglePayload> {
    if (!env.googleClientId || env.googleClientId.includes('your_google_client_id') || env.googleClientId.includes('example')) {
      throw new AppError(
        'Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID).',
        503,
        'GOOGLE_NOT_CONFIGURED'
      );
    }

    try {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: env.googleClientId,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.sub || !payload.email) {
        throw new AppError('Invalid Google credential payload.', 401, 'INVALID_GOOGLE_TOKEN');
      }

      const validIssuers = ['accounts.google.com', 'https://accounts.google.com'];
      if (!payload.iss || !validIssuers.includes(payload.iss)) {
        throw new AppError('Untrusted Google token issuer.', 401, 'INVALID_GOOGLE_ISSUER');
      }

      if (!payload.email_verified) {
        throw new AppError('Google account email is not verified.', 403, 'EMAIL_NOT_VERIFIED');
      }

      if (payload.exp && payload.exp * 1000 < Date.now()) {
        throw new AppError('Google credential has expired.', 401, 'EXPIRED_GOOGLE_TOKEN');
      }

      return {
        sub: payload.sub,
        email: payload.email.toLowerCase(),
        email_verified: Boolean(payload.email_verified),
        name: payload.name,
        picture: payload.picture,
        iss: payload.iss,
        aud: payload.aud,
        exp: payload.exp,
      };
    } catch (err: any) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Google token verification failed: ${err.message || 'Invalid token'}`, 401, 'INVALID_GOOGLE_TOKEN');
    }
  },
};

export function sanitizeUser(user: IUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    farmId: user.farmId,
    assignedFarmIds: user.assignedFarmIds,
    profileImage: user.profileImage,
    authProvider: user.authProvider,
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
    aiPreferences: user.aiPreferences,
    systemPreferences: user.systemPreferences,
    createdAt: user.createdAt,
  };
}

async function createSessionForUser(
  user: IUser,
  meta: { userAgent: string; ipAddress: string; rememberMe?: boolean }
) {
  const sessionId = `sess-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const ttlHours = meta.rememberMe === false ? 12 : env.sessionTtlHours;
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      farmId: user.farmId,
      sessionId,
    },
    env.jwtSecret,
    { expiresIn: `${ttlHours}h` }
  );

  await Session.create({
    id: sessionId,
    userId: user.id,
    tokenHash: hashToken(token),
    userAgent: meta.userAgent || 'Unknown Browser',
    ipAddress: meta.ipAddress || '127.0.0.1',
    isRevoked: false,
    expiresAt,
    lastActiveAt: new Date(),
  });

  const csrfToken = crypto.randomBytes(24).toString('hex');

  return { token, csrfToken, sessionId, expiresAt };
}

export const authService = {
  async register(
    input: { name: string; email: string; password: string; farmName?: string },
    meta: { userAgent: string; ipAddress: string }
  ) {
    const existing = await User.findOne({ email: input.email.toLowerCase() });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const userId = `user-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const farmId = `farm-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    const passwordHash = await bcrypt.hash(input.password, 12);

    await Farm.create({
      id: farmId,
      name: input.farmName || `${input.name}'s Farm`,
      ownerId: userId,
      location: 'Primary Farm Region',
      latitude: 22.3072,
      longitude: 73.1812,
      geofenceRadiusMeters: 500,
    });

    // Always default to FARMER; elevated roles must be assigned by an authorized Admin process
    const user = await User.create({
      id: userId,
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash,
      role: 'FARMER',
      farmId,
      assignedFarmIds: [farmId],
      authProvider: 'email',
      isEmailVerified: false,
      isActive: true,
    });

    await NotificationPreference.create({
      id: `np-${userId}`,
      userId,
    });

    const session = await createSessionForUser(user, meta);
    await logAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'USER_REGISTER',
      resourceType: 'User',
      resourceId: user.id,
      farmId: user.farmId,
      ipAddress: meta.ipAddress,
    });

    return { user: sanitizeUser(user), ...session };
  },

  async login(
    input: { email: string; password: string; rememberMe?: boolean },
    meta: { userAgent: string; ipAddress: string }
  ) {
    const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.passwordHash) {
      throw new AppError(
        'This account uses Google Sign-In. Please continue with Google.',
        401,
        'GOOGLE_ACCOUNT_ONLY'
      );
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const session = await createSessionForUser(user, { ...meta, rememberMe: input.rememberMe });
    await logAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'USER_LOGIN',
      resourceType: 'Session',
      resourceId: session.sessionId,
      farmId: user.farmId,
      ipAddress: meta.ipAddress,
    });

    return { user: sanitizeUser(user), ...session };
  },

  async loginWithGoogle(credential: string, meta: { userAgent: string; ipAddress: string }) {
    const payload = await googleTokenVerifier.verify(credential);

    // 1. Lookup by verified Google subject identifier (`sub`)
    let user = await User.findOne({ googleId: payload.sub });

    if (!user) {
      // 2. Check existing account by verified email
      const existingByEmail = await User.findOne({ email: payload.email.toLowerCase() });
      if (existingByEmail) {
        // Prevent unsafe account linking:
        // Only link if the existing account already has a verified email OR has no local password (cannot hijack a password account with unverified/mismatching state)
        if (existingByEmail.googleId && existingByEmail.googleId !== payload.sub) {
          throw new AppError(
            'This email is already linked to a different Google account.',
            409,
            'UNSAFE_ACCOUNT_LINK'
          );
        }
        if (!existingByEmail.isEmailVerified && existingByEmail.authProvider === 'email') {
          throw new AppError(
            'Account linking requires email verification on the existing password account first.',
            403,
            'UNSAFE_ACCOUNT_LINK'
          );
        }

        existingByEmail.googleId = payload.sub;
        existingByEmail.authProvider = existingByEmail.passwordHash ? 'both' : 'google';
        existingByEmail.isEmailVerified = true;
        if (!existingByEmail.profileImage && payload.picture) {
          existingByEmail.profileImage = payload.picture;
        }
        await existingByEmail.save();
        user = existingByEmail;
      } else {
        // 3. Create new account with default FARMER role & dedicated farm
        const userId = `user-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
        const farmId = `farm-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;

        await Farm.create({
          id: farmId,
          name: `${payload.name || payload.email.split('@')[0]}'s Farm`,
          ownerId: userId,
          location: 'Primary Farm Region',
          latitude: 22.3072,
          longitude: 73.1812,
          geofenceRadiusMeters: 500,
        });

        user = await User.create({
          id: userId,
          name: payload.name || payload.email.split('@')[0],
          email: payload.email.toLowerCase(),
          googleId: payload.sub,
          profileImage: payload.picture,
          authProvider: 'google',
          role: 'FARMER',
          farmId,
          assignedFarmIds: [farmId],
          isEmailVerified: true,
          isActive: true,
        });

        await NotificationPreference.create({
          id: `np-${userId}`,
          userId,
        });
      }
    }

    if (!user.isActive) {
      throw new AppError('User account is deactivated.', 403, 'ACCOUNT_INACTIVE');
    }

    const session = await createSessionForUser(user, meta);
    await logAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'USER_GOOGLE_LOGIN',
      resourceType: 'Session',
      resourceId: session.sessionId,
      farmId: user.farmId,
      ipAddress: meta.ipAddress,
    });

    return { user: sanitizeUser(user), ...session };
  },

  async requestPasswordReset(email: string) {
    const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
    if (!user) {
      // Do not enumerate accounts
      return { message: 'If an account matches that email, password reset instructions have been generated.' };
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    user.passwordResetTokenHash = hashToken(rawToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await user.save();

    return {
      message: 'If an account matches that email, password reset instructions have been generated.',
      // Expose token only in non-production environments for local/test flows; in prod an email provider delivers it
      ...(env.isProd ? {} : { devResetToken: rawToken }),
    };
  },

  async resetPassword(token: string, newPassword: string) {
    const tokenHash = hashToken(token);
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
      isActive: true,
    }).select('+passwordResetTokenHash +passwordResetExpiresAt');

    if (!user) {
      throw new AppError('Password reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.authProvider = user.googleId ? 'both' : 'email';
    await user.save();

    // Revoke all existing sessions after password reset
    await Session.updateMany({ userId: user.id, isRevoked: false }, { $set: { isRevoked: true } });

    return { message: 'Password reset successful. Please sign in with your new password.' };
  },
};
