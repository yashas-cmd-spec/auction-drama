import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import {
  broadcastPublicRoomsUpdate,
  broadcastRoomState,
  clearRoomTimers,
  endAuctionEarlyForRoom,
  finalizeCurrentPlayer,
  getSerializedAuctionState,
  pauseAuctionForRoom,
  resumeAuctionForRoom,
  startAuctionForRoom,
  withRoomLock,
} from '../socket/auctionEngine.js';
import type { Server as SocketIOServer } from 'socket.io';
import { isOfficial2027MiniAuction } from '../data/official2027.js';

export const roomsRouter = Router();

let ioRef: SocketIOServer | null = null;
export function setRoomsSocketServer(io: SocketIOServer) {
  ioRef = io;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

async function generateUniqueRoomCode(): Promise<string> {
  for (let attempt = 0; attempt < 15; attempt++) {
    const code = generateRoomCode();
    const exists = await prisma.room.findUnique({ where: { code }, select: { id: true } });
    if (!exists) return code;
  }
  return `AD${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

// List active public rooms + online player stats
roomsRouter.get('/public', async (_req, res) => {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  const activeUsersCount = await prisma.userProfile.count({
    where: { lastSeenAt: { gte: fiveMinutesAgo } },
  });

  const rooms = await prisma.room.findMany({
    where: {
      isPublic: true,
      status: { in: ['WAITING', 'STARTING_SOON', 'LIVE_AUCTION', 'PAUSED'] },
    },
    include: {
      owner: { include: { profile: true } },
      season: true,
      settings: true,
      members: {
        where: { isKicked: false },
        select: { id: true, teamId: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const formatted = rooms.map((r) => {
    const claimedTeams = new Set(r.members.map((m) => m.teamId).filter(Boolean)).size;
    const isTeamWisePurse = isOfficial2027MiniAuction(r.season.code, r.settings?.auctionMode);
    return {
      id: r.id,
      code: r.code,
      name: r.name,
      status: r.status,
      ownerName: r.owner.profile?.displayName || 'Room Owner',
      ownerAvatar: r.owner.profile?.avatarUrl || null,
      joinedCount: r.members.length,
      maxParticipants: r.maxParticipants,
      availableTeamSlots: Math.max(0, 10 - claimedTeams),
      seasonName: r.season.name,
      purseLakhs: r.settings?.purseLakhs || r.season.purseLakhs,
      isTeamWisePurse,
      allowGuests: r.settings?.allowGuests ?? true,
      createdAt: r.createdAt,
    };
  });

  res.json({ rooms: formatted, activeUsersCount: Math.max(activeUsersCount, 1) });
});

// List user's own / recently played rooms
roomsRouter.get('/mine', requireAuth, async (req: AuthedRequest, res) => {
  const memberships = await prisma.roomMember.findMany({
    where: { userId: req.auth!.userId, isKicked: false },
    include: {
      team: true,
      room: {
        include: {
          season: true,
          owner: { include: { profile: true } },
          members: { where: { isKicked: false }, select: { id: true } },
        },
      },
    },
    orderBy: { joinedAt: 'desc' },
    take: 15,
  });

  res.json({
    rooms: memberships.map((m) => ({
      id: m.room.id,
      code: m.room.code,
      name: m.room.name,
      isPublic: m.room.isPublic,
      status: m.room.status,
      isOwner: m.isOwner,
      ownerName: m.room.owner.profile?.displayName || 'Owner',
      myTeam: m.team,
      joinedCount: m.room.members.length,
      maxParticipants: m.room.maxParticipants,
      seasonName: m.room.season.name,
      createdAt: m.room.createdAt,
    })),
  });
});

// Create a new public or private room
const createRoomSchema = z.object({
  name: z.string().trim().min(3, 'Room name must be at least 3 characters').max(50),
  isPublic: z.boolean().default(true),
  auctionMode: z.enum(['STANDARD', 'OFFICIAL_MINI_AUCTION']).default('STANDARD'),
  maxParticipants: z.number().int().min(2).max(10).default(10),
  seasonId: z.string().min(1),
  purseLakhs: z.number().int().min(1000).max(50000).optional(),
  minSquadSize: z.number().int().min(1).max(25).optional(),
  maxSquadSize: z.number().int().min(5).max(30).optional(),
  maxOverseas: z.number().int().min(1).max(12).optional(),
  bidIncrementLakhs: z.number().int().min(5).max(200).default(25),
  timerDurationSec: z.number().int().min(8).max(60).default(10),
  categoryFilter: z.array(z.string()).or(z.string()).default('ALL'),
  allowDuplicateTeams: z.boolean().default(false),
  allowGuests: z.boolean().default(true),
  minParticipants: z.number().int().min(2).max(10).default(2),
});

roomsRouter.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid room configuration' });
    return;
  }

  const d = parsed.data;
  const season = await prisma.auctionSeason.findUnique({ where: { id: d.seasonId } });
  if (!season) {
    res.status(404).json({ error: 'Selected auction season not found' });
    return;
  }

  if (req.auth!.isGuest && !d.allowGuests) {
    res.status(400).json({ error: 'You cannot disallow guests while creating a room as a guest' });
    return;
  }

  const isOfficialMini = isOfficial2027MiniAuction(season.code, d.auctionMode);
  const minSquad = isOfficialMini ? 18 : d.minSquadSize ?? season.minSquadSize;
  const maxSquad = isOfficialMini ? 25 : d.maxSquadSize ?? season.maxSquadSize;
  const maxOverseasVal = isOfficialMini ? 8 : d.maxOverseas ?? season.maxOverseas;
  const effectivePurseLakhs = isOfficialMini ? 29560 : d.purseLakhs ?? season.purseLakhs;
  if (minSquad > maxSquad) {
    res.status(400).json({ error: 'Minimum squad size cannot exceed maximum squad size' });
    return;
  }

  const code = await generateUniqueRoomCode();
  // Official Mini Auction mode never filters/omits players from the official register
  const categoryFilterStr = isOfficialMini
    ? 'ALL'
    : Array.isArray(d.categoryFilter)
    ? d.categoryFilter.length === 0
      ? 'ALL'
      : JSON.stringify(d.categoryFilter)
    : d.categoryFilter;

  const room = await prisma.$transaction(async (tx) => {
    const created = await tx.room.create({
      data: {
        code,
        name: d.name,
        isPublic: d.isPublic,
        ownerId: req.auth!.userId,
        maxParticipants: d.maxParticipants,
        seasonId: season.id,
        status: 'WAITING',
        settings: {
          create: {
            auctionMode: d.auctionMode,
            purseLakhs: effectivePurseLakhs,
            minSquadSize: minSquad,
            maxSquadSize: maxSquad,
            maxOverseas: maxOverseasVal,
            bidIncrementLakhs: d.bidIncrementLakhs,
            timerDurationSec: d.timerDurationSec,
            categoryFilter: categoryFilterStr,
            allowDuplicateTeams: d.allowDuplicateTeams,
            allowGuests: d.allowGuests,
            minParticipants: Math.min(d.minParticipants, d.maxParticipants),
            rulesSummary: isOfficialMini
              ? 'Official IPL 2027 Mini Auction • Team-wise Purses (₹8.75–47.45 Cr) • Official Retained Squads & Slots (Max 25 / 8 OS)'
              : `${season.name} • Purse ₹${(effectivePurseLakhs / 100).toFixed(0)} Cr • Squad ${minSquad}-${maxSquad} • Max ${maxOverseasVal} Overseas`,
          },
        },
        members: {
          create: {
            userId: req.auth!.userId,
            isOwner: true,
            isReady: true,
            connectionStatus: 'CONNECTED',
          },
        },
      },
    });

    await tx.roomEvent.create({
      data: {
        roomId: created.id,
        actorUserId: req.auth!.userId,
        eventType: 'ROOM_CREATED',
        message: `Room "${created.name}" created (${created.isPublic ? 'Public' : 'Private'}).`,
      },
    });

    return created;
  });

  if (room.isPublic) {
    await broadcastPublicRoomsUpdate();
  }

  const state = await getSerializedAuctionState(room.id);
  res.status(201).json(state);
});

async function joinRoomCommon(roomId: string, userId: string, isGuest: boolean) {
  return withRoomLock(roomId, async () => {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: {
        settings: true,
        members: { include: { user: { include: { profile: true } } } },
      },
    });
    if (!room) throw { status: 404, message: 'Room not found' };
    if (room.status === 'CLOSED') throw { status: 400, message: 'This room has been closed by the owner' };
    if (room.status === 'COMPLETED') throw { status: 400, message: 'This auction has already completed' };

    const existingMember = room.members.find((m) => m.userId === userId);
    if (existingMember) {
      if (existingMember.isKicked) {
        throw { status: 403, message: 'You were removed from this room by the owner' };
      }
      await prisma.roomMember.update({
        where: { id: existingMember.id },
        data: { connectionStatus: 'CONNECTED' },
      });
      return room.id;
    }

    if (room.status !== 'WAITING' && room.status !== 'STARTING_SOON') {
      throw { status: 400, message: 'Auction is already live; joining is locked' };
    }

    if (isGuest && room.settings && !room.settings.allowGuests) {
      throw { status: 403, message: 'This room requires a Google account (guests disabled)' };
    }

    const activeMembers = room.members.filter((m) => !m.isKicked);
    if (activeMembers.length >= room.maxParticipants) {
      throw { status: 400, message: 'This auction room is full' };
    }

    // Prevent duplicate/conflicting display names in the same room
    const joiningProfile = await prisma.userProfile.findUnique({ where: { userId } });
    const joiningName = (joiningProfile?.displayName || '').trim().toLowerCase();
    const conflict = activeMembers.find(
      (m) => (m.user.profile?.displayName || '').trim().toLowerCase() === joiningName
    );
    if (conflict && joiningProfile) {
      const suffix = userId.slice(-3).toUpperCase();
      await prisma.userProfile.update({
        where: { userId },
        data: { displayName: `${joiningProfile.displayName} (${suffix})` },
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.roomMember.create({
        data: {
          roomId: room.id,
          userId,
          isOwner: false,
          isReady: false,
          connectionStatus: 'CONNECTED',
        },
      });
      await tx.roomEvent.create({
        data: {
          roomId: room.id,
          actorUserId: userId,
          eventType: 'MEMBER_JOINED',
          message: `${joiningProfile?.displayName || 'A player'} joined the auction room.`,
        },
      });
    });

    await broadcastRoomState(room.id);
    if (room.isPublic) await broadcastPublicRoomsUpdate();
    return room.id;
  });
}

// Join by Private/Public Room Code
const joinCodeSchema = z.object({
  code: z.string().trim().min(4, 'Enter a valid room code').max(12),
});

roomsRouter.post('/join-code', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = joinCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid code' });
    return;
  }
  const normalizedCode = parsed.data.code.toUpperCase();
  const room = await prisma.room.findUnique({ where: { code: normalizedCode } });
  if (!room) {
    res.status(404).json({ error: 'Invalid room code. No matching auction room found.' });
    return;
  }

  try {
    await joinRoomCommon(room.id, req.auth!.userId, req.auth!.isGuest);
    const state = await getSerializedAuctionState(room.id);
    res.json(state);
  } catch (err: any) {
    res.status(err.status || 400).json({ error: err.message || 'Unable to join room' });
  }
});

// Join Public Room by ID
roomsRouter.post('/:id/join', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  if (!room.isPublic) {
    const existing = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId: room.id, userId: req.auth!.userId } },
    });
    if (!existing) {
      res.status(403).json({ error: 'Private rooms can only be joined using a room code' });
      return;
    }
  }

  try {
    await joinRoomCommon(room.id, req.auth!.userId, req.auth!.isGuest);
    const state = await getSerializedAuctionState(room.id);
    res.json(state);
  } catch (err: any) {
    res.status(err.status || 400).json({ error: err.message || 'Unable to join room' });
  }
});

// Get Full Room + Auction State
roomsRouter.get('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId: req.auth!.userId } },
  });
  if (!member || member.isKicked) {
    res.status(403).json({
      error: member?.isKicked
        ? 'You were removed from this room by the owner'
        : 'Join this room first to view its live state',
    });
    return;
  }
  const state = await getSerializedAuctionState(roomId);
  if (!state) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  res.json(state);
});

// Select IPL Team
roomsRouter.post('/:id/team', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const teamId = typeof req.body.teamId === 'string' ? req.body.teamId : '';
  if (!teamId) {
    res.status(400).json({ error: 'teamId is required' });
    return;
  }

  try {
    await withRoomLock(roomId, async () => {
      const room = await prisma.room.findUnique({
        where: { id: roomId },
        include: { settings: true, members: { where: { isKicked: false } } },
      });
      if (!room) throw { status: 404, message: 'Room not found' };
      if (room.status !== 'WAITING' && room.status !== 'STARTING_SOON') {
        throw { status: 400, message: 'Teams cannot be changed after the auction starts' };
      }
      const member = room.members.find((m) => m.userId === req.auth!.userId);
      if (!member) throw { status: 403, message: 'Not an active member of this room' };

      const team = await prisma.team.findUnique({ where: { id: teamId } });
      if (!team) throw { status: 404, message: 'IPL team not found' };

      if (!room.settings?.allowDuplicateTeams) {
        const takenByOther = room.members.find(
          (m) => m.teamId === teamId && m.userId !== req.auth!.userId
        );
        if (takenByOther) {
          throw { status: 409, message: `${team.name} has already been selected by another participant` };
        }
      }

      await prisma.roomMember.update({
        where: { id: member.id },
        data: { teamId: team.id },
      });
      await prisma.roomEvent.create({
        data: {
          roomId: room.id,
          actorUserId: req.auth!.userId,
          eventType: 'TEAM_SELECTED',
          message: `Selected ${team.name} (${team.code}).`,
        },
      });
    });

    await broadcastRoomState(roomId);
    await broadcastPublicRoomsUpdate();
    const state = await getSerializedAuctionState(roomId);
    res.json(state);
  } catch (err: any) {
    res.status(err.status || 400).json({ error: err.message || 'Unable to select team' });
  }
});

// Toggle Ready Status
roomsRouter.post('/:id/ready', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId: req.auth!.userId } },
  });
  if (!member || member.isKicked) {
    res.status(403).json({ error: 'Not an active room member' });
    return;
  }
  await prisma.roomMember.update({
    where: { id: member.id },
    data: { isReady: !member.isReady },
  });
  await broadcastRoomState(roomId);
  const state = await getSerializedAuctionState(roomId);
  res.json(state);
});

// Owner: Update Room Settings while Waiting
const updateSettingsSchema = z.object({
  purseLakhs: z.number().int().min(1000).max(50000).optional(),
  minSquadSize: z.number().int().min(1).max(25).optional(),
  maxSquadSize: z.number().int().min(5).max(30).optional(),
  maxOverseas: z.number().int().min(1).max(12).optional(),
  bidIncrementLakhs: z.number().int().min(5).max(200).optional(),
  timerDurationSec: z.number().int().min(8).max(60).optional(),
  allowDuplicateTeams: z.boolean().optional(),
  allowGuests: z.boolean().optional(),
  minParticipants: z.number().int().min(2).max(10).optional(),
});

roomsRouter.patch('/:id/settings', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid settings' });
    return;
  }
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  if (room.ownerId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the room owner can modify auction settings' });
    return;
  }
  if (room.status !== 'WAITING') {
    res.status(400).json({ error: 'Settings can only be changed before the auction starts' });
    return;
  }

  await prisma.auctionSetting.update({
    where: { roomId: room.id },
    data: parsed.data,
  });
  await prisma.roomEvent.create({
    data: {
      roomId: room.id,
      actorUserId: req.auth!.userId,
      eventType: 'SETTINGS_UPDATED',
      message: 'Room owner updated auction configuration.',
    },
  });

  await broadcastRoomState(room.id);
  const state = await getSerializedAuctionState(room.id);
  res.json(state);
});

// Owner: Kick Participant
roomsRouter.post('/:id/kick', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const targetUserId = typeof req.body.targetUserId === 'string' ? req.body.targetUserId : '';
  if (!targetUserId) {
    res.status(400).json({ error: 'targetUserId is required' });
    return;
  }

  try {
    let kickedName = 'Participant';
    await withRoomLock(roomId, async () => {
      const room = await prisma.room.findUnique({ where: { id: roomId } });
      if (!room) throw { status: 404, message: 'Room not found' };
      if (room.ownerId !== req.auth!.userId) {
        throw { status: 403, message: 'Only the room owner can kick participants' };
      }
      if (targetUserId === room.ownerId) {
        throw { status: 400, message: 'Room owner cannot kick themselves' };
      }

      const targetMember = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: room.id, userId: targetUserId } },
        include: { user: { include: { profile: true } } },
      });
      if (!targetMember || targetMember.isKicked) {
        throw { status: 404, message: 'Participant not found in room' };
      }

      kickedName = targetMember.user.profile?.displayName || 'Participant';

      await prisma.$transaction(async (tx) => {
        await tx.roomMember.update({
          where: { id: targetMember.id },
          data: { isKicked: true, teamId: null, isReady: false },
        });
        // Unassign team ownership in live auction if already started
        const auction = await tx.auction.findUnique({ where: { roomId: room.id } });
        if (auction) {
          await tx.teamSquad.updateMany({
            where: { auctionId: auction.id, ownerUserId: targetUserId },
            data: { ownerUserId: null },
          });
        }
        await tx.roomEvent.create({
          data: {
            roomId: room.id,
            actorUserId: req.auth!.userId,
            eventType: 'MEMBER_KICKED',
            message: `${kickedName} was removed from the room by the owner.`,
          },
        });
      });
    });

    if (ioRef) {
      ioRef.to(`user:${targetUserId}`).emit('room:kicked', {
        roomId,
        reason: 'You were removed from the auction room by the room owner.',
      });
    }
    await broadcastRoomState(roomId);
    await broadcastPublicRoomsUpdate();
    res.json({ ok: true, kickedName });
  } catch (err: any) {
    res.status(err.status || 400).json({ error: err.message || 'Unable to kick participant' });
  }
});

// Owner: Start Auction
roomsRouter.post('/:id/start', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  try {
    await startAuctionForRoom(roomId, req.auth!.userId);
    const state = await getSerializedAuctionState(roomId);
    res.json(state);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Unable to start auction' });
  }
});

// Owner: Pause Auction
roomsRouter.post('/:id/pause', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  try {
    await pauseAuctionForRoom(roomId, req.auth!.userId);
    const state = await getSerializedAuctionState(roomId);
    res.json(state);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Unable to pause auction' });
  }
});

// Owner: Resume Auction
roomsRouter.post('/:id/resume', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  try {
    await resumeAuctionForRoom(roomId, req.auth!.userId);
    const state = await getSerializedAuctionState(roomId);
    res.json(state);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Unable to resume auction' });
  }
});

// Owner: Hammer Now (Finalize current lot immediately)
roomsRouter.post('/:id/hammer', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room || room.ownerId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the room owner can hammer a lot early' });
    return;
  }
  await finalizeCurrentPlayer(roomId, 'OWNER_HAMMER');
  res.json({ ok: true });
});

// Owner: End Auction Early
roomsRouter.post('/:id/end', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  try {
    await endAuctionEarlyForRoom(roomId, req.auth!.userId);
    const state = await getSerializedAuctionState(roomId);
    res.json(state);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Unable to end auction' });
  }
});

// Owner: Close Room
roomsRouter.post('/:id/close', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.id);
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  if (room.ownerId !== req.auth!.userId) {
    res.status(403).json({ error: 'Only the room owner can close this room' });
    return;
  }

  clearRoomTimers(room.id);
  await prisma.room.update({
    where: { id: room.id },
    data: { status: 'CLOSED' },
  });
  await prisma.roomEvent.create({
    data: {
      roomId: room.id,
      actorUserId: req.auth!.userId,
      eventType: 'ROOM_CLOSED',
      message: 'Room closed by owner.',
    },
  });

  if (ioRef) {
    ioRef.to(`room:${room.id}`).emit('room:closed', { roomId: room.id });
  }
  await broadcastPublicRoomsUpdate();
  res.json({ ok: true });
});
