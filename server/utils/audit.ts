import { AuditLog } from '../models';

export async function logAuditEvent(params: {
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  farmId?: string;
  details?: string;
  ipAddress?: string;
}): Promise<void> {
  try {
    await AuditLog.create({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ...params,
      timestamp: new Date(),
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to record audit entry:', (err as Error).message);
  }
}
