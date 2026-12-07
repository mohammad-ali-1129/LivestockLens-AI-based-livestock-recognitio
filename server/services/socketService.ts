import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AUTH_COOKIE_NAME, hashToken } from '../middleware/auth';
import { Session, User } from '../models';

let ioInstance: SocketIOServer | null = null;

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  }
  return result;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  io.use(async (socket: Socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token = cookies[AUTH_COOKIE_NAME] || (socket.handshake.auth?.token as string | undefined);
      if (!token) {
        return next(new Error('Unauthorized socket connection'));
      }

      const decoded: any = jwt.verify(token, env.jwtSecret);
      const session = await Session.findOne({
        id: decoded.sessionId,
        userId: decoded.id,
        tokenHash: hashToken(token),
        isRevoked: false,
        expiresAt: { $gt: new Date() },
      });
      if (!session) {
        return next(new Error('Session invalid or expired'));
      }

      const user = await User.findOne({ id: decoded.id, isActive: true });
      if (!user) {
        return next(new Error('User inactive'));
      }

      socket.data.user = {
        id: user.id,
        role: user.role,
        farmId: user.farmId,
        assignedFarmIds: user.assignedFarmIds?.length ? user.assignedFarmIds : [user.farmId],
      };
      next();
    } catch {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (user?.farmId) {
      socket.join(`farm:${user.farmId}`);
    }
    if (Array.isArray(user?.assignedFarmIds)) {
      for (const fid of user.assignedFarmIds) {
        socket.join(`farm:${fid}`);
      }
    }
    socket.join(`user:${user?.id}`);
  });

  ioInstance = io;
  return io;
}

export function emitFarmEvent(farmId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`farm:${farmId}`).emit(event, payload);
}
