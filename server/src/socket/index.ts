import type { Server as SocketIOServer, Socket } from 'socket.io';
import { prisma } from '../db/prisma.js';
import { verifySessionToken } from '../middleware/auth.js';
import {
  broadcastRoomState,
  getSerializedAuctionState,
  placeBidForRoom,
} from './auctionEngine.js';

interface AuthedSocket extends Socket {
  userId?: string;
  activeRoomId?: string;
}

// Per-user socket bid rate limiter (max 6 bid attempts per 2 seconds)
const socketBidTimestamps = new Map<string, number[]>();

function checkBidRateLimit(userId: string): boolean {
  const now = Date.now();
  const prev = (socketBidTimestamps.get(userId) || []).filter((ts) => now - ts < 2000);
  if (prev.length >= 6) return false;
  prev.push(now);
  socketBidTimestamps.set(userId, prev);
  return true;
}

function parseCookieToken(cookieHeader?: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...v] = part.trim().split('=');
    if (k === 'ad_session') {
      return decodeURIComponent(v.join('='));
    }
  }
  return null;
}

export function registerSocketHandlers(io: SocketIOServer) {
  io.use(async (socket: AuthedSocket, next) => {
    try {
      const authToken =
        (socket.handshake.auth?.token as string | undefined) ||
        parseCookieToken(socket.handshake.headers.cookie);

      if (!authToken) {
        next(new Error('Authentication required'));
        return;
      }
      const payload = verifySessionToken(authToken);
      if (!payload) {
        next(new Error('Invalid session token'));
        return;
      }
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true },
      });
      if (!user) {
        next(new Error('User not found'));
        return;
      }
      socket.userId = user.id;
      next();
    } catch {
      next(new Error('Socket authentication error'));
    }
  });

  io.on('connection', (socket: AuthedSocket) => {
    const userId = socket.userId!;
    socket.join(`user:${userId}`);

    void prisma.userProfile
      .updateMany({
        where: { userId },
        data: { onlineStatus: 'ONLINE', lastSeenAt: new Date() },
      })
      .catch(() => {});

    socket.on('room:subscribe', async ({ roomId }: { roomId: string }, ack?: Function) => {
      try {
        const member = await prisma.roomMember.findUnique({
          where: { roomId_userId: { roomId, userId } },
        });
        if (!member || member.isKicked) {
          ack?.({ error: member?.isKicked ? 'You were kicked from this room' : 'Not a member of this room' });
          return;
        }
        if (socket.activeRoomId && socket.activeRoomId !== roomId) {
          socket.leave(`room:${socket.activeRoomId}`);
        }
        socket.activeRoomId = roomId;
        socket.join(`room:${roomId}`);

        await prisma.roomMember.update({
          where: { id: member.id },
          data: { connectionStatus: 'CONNECTED' },
        });

        const state = await getSerializedAuctionState(roomId);
        ack?.({ ok: true, state });
        await broadcastRoomState(roomId);
      } catch (err: any) {
        ack?.({ error: err.message || 'Failed to subscribe to room' });
      }
    });

    socket.on('room:unsubscribe', async ({ roomId }: { roomId: string }) => {
      socket.leave(`room:${roomId}`);
      if (socket.activeRoomId === roomId) {
        socket.activeRoomId = undefined;
      }
    });

    socket.on(
      'auction:place_bid',
      async (
        payload: { roomId: string; expectedAmountLakhs?: number },
        ack?: Function
      ) => {
        if (!checkBidRateLimit(userId)) {
          ack?.({ error: 'Too many bid requests. Please slow down.' });
          return;
        }
        try {
          const bid = await placeBidForRoom(
            payload.roomId,
            userId,
            payload.expectedAmountLakhs
          );
          ack?.({ ok: true, bidId: bid.id, amountLakhs: bid.amountLakhs });
        } catch (err: any) {
          ack?.({ error: err.message || 'Bid rejected' });
        }
      }
    );

    socket.on('disconnect', async () => {
      if (socket.activeRoomId) {
        const roomId = socket.activeRoomId;
        // Check if user still has another socket in this room
        const socketsInRoom = await io.in(`user:${userId}`).fetchSockets();
        const stillInRoom = socketsInRoom.some(
          (s) => s.id !== socket.id && (s as unknown as AuthedSocket).activeRoomId === roomId
        );
        if (!stillInRoom) {
          await prisma.roomMember
            .updateMany({
              where: { roomId, userId, isKicked: false },
              data: { connectionStatus: 'DISCONNECTED' },
            })
            .catch(() => {});
          await broadcastRoomState(roomId);
        }
      }
    });
  });
}
