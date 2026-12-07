import { Alert, AlertCategory, NotificationPreference } from '../models';
import { emitFarmEvent } from './socketService';

export async function createAlertWithDedupe(params: {
  farmId: string;
  animalId: string;
  category: AlertCategory;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  sourceType?: string;
  sourceId?: string;
  dedupeKey?: string;
  dedupeWindowMinutes?: number;
}) {
  const windowMins = params.dedupeWindowMinutes ?? 60;
  if (params.dedupeKey) {
    const cutoff = new Date(Date.now() - windowMins * 60 * 1000);
    const existing = await Alert.findOne({
      farmId: params.farmId,
      dedupeKey: params.dedupeKey,
      archived: false,
      timestamp: { $gte: cutoff },
    });
    if (existing) {
      return existing;
    }
  }

  const alert = await Alert.create({
    id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    farmId: params.farmId,
    animalId: params.animalId,
    category: params.category,
    title: params.title,
    message: params.message,
    severity: params.severity,
    sourceType: params.sourceType,
    sourceId: params.sourceId,
    dedupeKey: params.dedupeKey,
    read: false,
    archived: false,
    timestamp: new Date(),
  });

  emitFarmEvent(params.farmId, 'alert:new', alert);
  return alert;
}

export async function getUserNotificationPrefs(userId: string) {
  let prefs = await NotificationPreference.findOne({ userId });
  if (!prefs) {
    prefs = await NotificationPreference.create({ id: `np-${userId}`, userId });
  }
  return prefs;
}
