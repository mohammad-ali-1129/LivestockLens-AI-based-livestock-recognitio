import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'FARMER' | 'VETERINARIAN' | 'ADMIN';
export type AuthProvider = 'email' | 'google' | 'both';

export interface IUser extends Document {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  googleId?: string;
  profileImage?: string;
  authProvider: AuthProvider;
  role: UserRole;
  farmId: string;
  assignedFarmIds: string[];
  isEmailVerified: boolean;
  isActive: boolean;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  aiPreferences: {
    preferredModel: string;
    confidenceThreshold: number;
    showGradCam: boolean;
  };
  systemPreferences: {
    dateFormat: string;
    measurementUnits: 'metric' | 'imperial';
    language: string;
    theme: 'dark' | 'midnight';
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true, index: true },
    profileImage: { type: String },
    authProvider: { type: String, enum: ['email', 'google', 'both'], default: 'email' },
    role: { type: String, enum: ['FARMER', 'VETERINARIAN', 'ADMIN'], default: 'FARMER', index: true },
    farmId: { type: String, default: 'farm-alpha', index: true },
    assignedFarmIds: { type: [String], default: ['farm-alpha'] },
    isEmailVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    aiPreferences: {
      preferredModel: { type: String, default: 'ResNet50-Livestock-CV' },
      confidenceThreshold: { type: Number, default: 70, min: 30, max: 99 },
      showGradCam: { type: Boolean, default: true },
    },
    systemPreferences: {
      dateFormat: { type: String, default: 'YYYY-MM-DD' },
      measurementUnits: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
      language: { type: String, default: 'en' },
      theme: { type: String, enum: ['dark', 'midnight'], default: 'dark' },
    },
  },
  { timestamps: true }
);

export interface ISession extends Document {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string;
  ipAddress: string;
  isRevoked: boolean;
  expiresAt: Date;
  lastActiveAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    userAgent: { type: String, default: 'Unknown Client' },
    ipAddress: { type: String, default: '127.0.0.1' },
    isRevoked: { type: Boolean, default: false, index: true },
    expiresAt: { type: Date, required: true },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
SessionSchema.index({ userId: 1, isRevoked: 1 });

export interface INotificationPreference extends Document {
  id: string;
  userId: string;
  healthAlerts: boolean;
  vaccinationReminders: boolean;
  milkAlerts: boolean;
  aiAlerts: boolean;
  geofenceAlerts: boolean;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationPreferenceSchema = new Schema<INotificationPreference>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, unique: true, index: true },
    healthAlerts: { type: Boolean, default: true },
    vaccinationReminders: { type: Boolean, default: true },
    milkAlerts: { type: Boolean, default: true },
    aiAlerts: { type: Boolean, default: true },
    geofenceAlerts: { type: Boolean, default: true },
    emailNotifications: { type: Boolean, default: false },
    inAppNotifications: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface IAuditLog extends Document {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  farmId?: string;
  details?: string;
  ipAddress?: string;
  timestamp: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    id: { type: String, required: true, unique: true },
    actorId: { type: String, required: true, index: true },
    actorEmail: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String },
    farmId: { type: String, index: true },
    details: { type: String },
    ipAddress: { type: String },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
export const Session = mongoose.models.Session || mongoose.model<ISession>('Session', SessionSchema);
export const NotificationPreference =
  mongoose.models.NotificationPreference ||
  mongoose.model<INotificationPreference>('NotificationPreference', NotificationPreferenceSchema);
export const AuditLog = mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
