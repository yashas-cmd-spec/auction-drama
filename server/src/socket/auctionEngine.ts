import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../db/prisma.js';
import {
  getAllOfficial2027TeamConfigs,
  getOfficial2027TeamConfig,
  isOfficial2027MiniAuction,
} from '../data/official2027.js';

// Per-room async mutex to guarantee atomic sequential processing of simultaneous bids & transitions
const roomLocks = new Map<string, Promise<void>>();
const roomTimers = new Map<string, NodeJS.Timeout>();
const roomTransitionTimers = new Map<string, NodeJS.Timeout>();

let ioRef: SocketIOServer | null = null;

export function setAuctionSocketServer(io: SocketIOServer) {
  ioRef = io;
}

export async function withRoomLock<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
  const previous = roomLocks.get(roomId) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  roomLocks.set(roomId, previous.then(() => current));
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function clearRoomTimers(roomId: string) {
  const t = roomTimers.get(roomId);
  if (t) {
    clearTimeout(t);
    roomTimers.delete(roomId);
  }
  const tt = roomTransitionTimers.get(roomId);
  if (tt) {
    clearTimeout(tt);
    roomTransitionTimers.delete(roomId);
  }
}

export async function getSerializedAuctionState(roomId: string) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      season: true,
      settings: true,
      members: {
        where: { isKicked: false },
        include: {
          user: { include: { profile: true } },
          team: true,
        },
        orderBy: { joinedAt: 'asc' },
      },
      auction: {
        include: {
          teamSquads: {
            include: { team: true },
            orderBy: { team: { code: 'asc' } },
          },
          players: {
            include: {
              player: true,
              winningTeam: true,
            },
            orderBy: { orderIndex: 'asc' },
          },
          transactions: {
            include: {
              player: true,
              team: true,
              buyerUser: { include: { profile: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
          bids: {
            take: 20,
            orderBy: { createdAt: 'desc' },
            include: {
              team: true,
              user: { include: { profile: true } },
            },
          },
        },
      },
      events: {
        take: 30,
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!room) return null;

  const auction = room.auction;
  const currentAuctionPlayer = auction?.currentAuctionPlayerId
    ? auction.players.find((ap) => ap.id === auction.currentAuctionPlayerId) || null
    : null;

  const highestBidderTeam = auction?.highestBidderTeamId
    ? auction.teamSquads.find((ts) => ts.teamId === auction.highestBidderTeamId)?.team || null
    : null;

  const increment = room.settings?.bidIncrementLakhs || 25;
  const nextBidLakhs = currentAuctionPlayer
    ? auction?.highestBidderTeamId
      ? auction.currentBidLakhs + increment
      : currentAuctionPlayer.player.basePriceLakhs
    : 0;

  const isMini2027 = isOfficial2027MiniAuction(room.season.code, room.settings?.auctionMode);
  const officialTeams2027 = isMini2027 ? getAllOfficial2027TeamConfigs() : null;
  const maxSquadSize = room.settings?.maxSquadSize || 25;
  const maxOverseas = room.settings?.maxOverseas || 8;

  return {
    serverNow: Date.now(),
    room: {
      id: room.id,
      code: room.code,
      name: room.name,
      isPublic: room.isPublic,
      ownerId: room.ownerId,
      status: room.status,
      maxParticipants: room.maxParticipants,
      season: room.season,
      settings: room.settings,
      isTeamWiseMiniAuction: isMini2027,
      officialTeams2027,
      members: room.members.map((m) => ({
        id: m.id,
        userId: m.userId,
        displayName: m.user.profile?.displayName || 'Player',
        avatarUrl: m.user.profile?.avatarUrl || null,
        isGuest: m.user.isGuest,
        isOwner: m.isOwner,
        isReady: m.isReady,
        connectionStatus: m.connectionStatus,
        team: m.team,
      })),
    },
    auction: auction
      ? {
          id: auction.id,
          status: auction.status,
          currentOrderIndex: auction.currentOrderIndex,
          currentBidLakhs: auction.currentBidLakhs,
          nextBidLakhs,
          highestBidderTeamId: auction.highestBidderTeamId,
          highestBidderUserId: auction.highestBidderUserId,
          highestBidderTeam,
          timerEndsAt: auction.timerEndsAt ? auction.timerEndsAt.getTime() : null,
          pausedRemainingMs: auction.pausedRemainingMs,
          currentPlayer: currentAuctionPlayer,
          totalPlayers: auction.players.length,
          soldCount: auction.players.filter((p) => p.status === 'SOLD').length,
          unsoldCount: auction.players.filter((p) => p.status === 'UNSOLD').length,
          remainingCount: auction.players.filter((p) => p.status === 'PENDING').length,
          teamSquads: auction.teamSquads.map((ts) => {
            const officialCfg = isMini2027 ? getOfficial2027TeamConfig(ts.team.code) : null;
            return {
              ...ts,
              availableSlots: Math.max(0, maxSquadSize - ts.playersCount),
              availableOverseasSlots: Math.max(0, maxOverseas - ts.overseasCount),
              retainedPlayers: officialCfg?.retainedPlayers || [],
              players: auction.players
                .filter((ap) => ap.status === 'SOLD' && ap.winningTeamId === ts.teamId)
                .map((ap) => ({
                  auctionPlayerId: ap.id,
                  player: ap.player,
                  finalBidLakhs: ap.finalBidLakhs || 0,
                  soldAt: ap.soldAt,
                })),
            };
          }),
          recentBids: auction.bids.map((b) => ({
            id: b.id,
            amountLakhs: b.amountLakhs,
            createdAt: b.createdAt,
            team: b.team,
            bidderName: b.user.profile?.displayName || 'Bidder',
          })),
          transactions: auction.transactions,
          pool: auction.players.map((ap) => ({
            id: ap.id,
            orderIndex: ap.orderIndex,
            status: ap.status,
            finalBidLakhs: ap.finalBidLakhs,
            winningTeam: ap.winningTeam,
            player: ap.player,
          })),
        }
      : null,
    events: room.events,
  };
}

export async function broadcastRoomState(roomId: string) {
  if (!ioRef) return;
  const state = await getSerializedAuctionState(roomId);
  if (state) {
    ioRef.to(`room:${roomId}`).emit('room:state', state);
  }
}

export async function broadcastPublicRoomsUpdate() {
  if (!ioRef) return;
  ioRef.emit('public_rooms:updated');
}

function scheduleAuctionExpiry(roomId: string, timerEndsAt: Date) {
  const existing = roomTimers.get(roomId);
  if (existing) clearTimeout(existing);

  const delayMs = Math.max(150, timerEndsAt.getTime() - Date.now());
  const timeout = setTimeout(() => {
    void finalizeCurrentPlayer(roomId, 'TIMER_EXPIRED');
  }, delayMs);
  roomTimers.set(roomId, timeout);
}

export async function startAuctionForRoom(roomId: string, actorUserId: string) {
  return withRoomLock(roomId, async () => {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: {
        settings: true,
        season: true,
        members: { where: { isKicked: false }, include: { team: true } },
        auction: true,
      },
    });

    if (!room) throw new Error('Room not found');
    if (room.ownerId !== actorUserId) throw new Error('Only the room owner can start the auction');
    if (room.status !== 'WAITING' && room.status !== 'STARTING_SOON') {
      throw new Error('Auction has already started or completed');
    }
    if (room.auction) throw new Error('Auction record already exists for this room');

    const settings = room.settings;
    if (!settings) throw new Error('Auction settings missing');

    if (room.members.length < settings.minParticipants) {
      throw new Error(
        `At least ${settings.minParticipants} participants are required to start the auction`
      );
    }

    const unassigned = room.members.filter((m) => !m.teamId);
    if (unassigned.length > 0) {
      throw new Error('All participants must select an IPL franchise before starting');
    }

    const isOfficialMini = isOfficial2027MiniAuction(room.season.code, settings.auctionMode);

    // In Official Mini Auction mode, never filter/omit players and preserve exact set + register order (Marquee set + Sets 1-39)
    let categories: string[] = [];
    if (!isOfficialMini && settings.categoryFilter && settings.categoryFilter !== 'ALL') {
      try {
        const parsed = JSON.parse(settings.categoryFilter);
        if (Array.isArray(parsed)) categories = parsed;
      } catch {
        categories = settings.categoryFilter.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }

    const rawPlayers = await prisma.player.findMany({
      where: {
        seasonId: room.seasonId,
        ...(categories.length > 0 ? { category: { in: categories } } : {}),
      },
      orderBy: isOfficialMini
        ? [{ setNumber: 'asc' }, { registerOrder: 'asc' }]
        : [{ basePriceLakhs: 'desc' }, { fullName: 'asc' }],
    });

    // Guarantee no retained player appears as an auction-eligible player in IPL 2027 Mini Auction
    const retainedNameSet = new Set<string>();
    if (isOfficialMini) {
      for (const cfg of Object.values(getAllOfficial2027TeamConfigs())) {
        for (const rp of cfg.retainedPlayers) {
          retainedNameSet.add(rp.fullName.trim().toLowerCase());
        }
      }
    }

    const players = isOfficialMini
      ? rawPlayers.filter((p) => !retainedNameSet.has(p.fullName.trim().toLowerCase()))
      : rawPlayers;

    if (players.length === 0) {
      throw new Error('No players match the selected season and category filters');
    }

    const sortedPlayers = isOfficialMini
      ? players
      : [...players].sort((a, b) => {
          if (b.basePriceLakhs !== a.basePriceLakhs) return b.basePriceLakhs - a.basePriceLakhs;
          return Math.random() - 0.5;
        });

    const allTeams = await prisma.team.findMany({ orderBy: { code: 'asc' } });
    const firstPlayer = sortedPlayers[0];
    const timerEndsAt = new Date(Date.now() + settings.timerDurationSec * 1000);

    const createdAuction = await prisma.$transaction(async (tx) => {
      const auction = await tx.auction.create({
        data: {
          roomId: room.id,
          seasonId: room.seasonId,
          status: 'LIVE',
          currentOrderIndex: 0,
          currentBidLakhs: 0,
          timerEndsAt,
          startedAt: new Date(),
        },
      });

      const createdEntries = [];
      for (let i = 0; i < sortedPlayers.length; i++) {
        const ap = await tx.auctionPlayer.create({
          data: {
            auctionId: auction.id,
            playerId: sortedPlayers[i].id,
            orderIndex: i,
            status: i === 0 ? 'ACTIVE' : 'PENDING',
          },
        });
        createdEntries.push(ap);
      }

      for (const team of allTeams) {
        const claimingMember = room.members.find((m) => m.teamId === team.id);
        const officialCfg = isOfficialMini ? getOfficial2027TeamConfig(team.code) : null;
        await tx.teamSquad.create({
          data: {
            auctionId: auction.id,
            teamId: team.id,
            ownerUserId: claimingMember?.userId || null,
            purseTotalLakhs: officialCfg ? officialCfg.remainingPurseLakhs : settings.purseLakhs,
            purseRemainingLakhs: officialCfg ? officialCfg.remainingPurseLakhs : settings.purseLakhs,
            playersCount: officialCfg ? officialCfg.retainedCount : 0,
            overseasCount: officialCfg ? officialCfg.retainedOverseasCount : 0,
            retainedCount: officialCfg ? officialCfg.retainedCount : 0,
            retainedOverseasCount: officialCfg ? officialCfg.retainedOverseasCount : 0,
          },
        });
      }

      const updatedAuction = await tx.auction.update({
        where: { id: auction.id },
        data: { currentAuctionPlayerId: createdEntries[0].id },
      });

      await tx.room.update({
        where: { id: room.id },
        data: { status: 'LIVE_AUCTION' },
      });

      await tx.roomEvent.create({
        data: {
          roomId: room.id,
          actorUserId,
          eventType: 'AUCTION_STARTED',
          message: `Auction started with ${sortedPlayers.length} players. Opening lot: ${firstPlayer.fullName}.`,
        },
      });

      return updatedAuction;
    });

    scheduleAuctionExpiry(roomId, timerEndsAt);
    await broadcastRoomState(roomId);
    await broadcastPublicRoomsUpdate();
    return createdAuction;
  });
}

export async function placeBidForRoom(
  roomId: string,
  userId: string,
  expectedNextAmountLakhs?: number
) {
  return withRoomLock(roomId, async () => {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: {
        settings: true,
        members: { where: { userId, isKicked: false }, include: { team: true } },
        auction: true,
      },
    });

    if (!room || !room.auction || !room.settings) {
      throw new Error('Auction is not active');
    }
    const auction = room.auction;
    const settings = room.settings;

    if (auction.status !== 'LIVE') {
      throw new Error('Auction is paused or completed');
    }

    const member = room.members[0];
    if (!member) {
      throw new Error('You are not an active participant in this room');
    }
    if (!member.teamId || !member.team) {
      throw new Error('You must represent an IPL team to place bids');
    }

    if (!auction.currentAuctionPlayerId) {
      throw new Error('No player is currently on the auction block');
    }
    if (auction.timerEndsAt && Date.now() > auction.timerEndsAt.getTime()) {
      throw new Error('Bidding window has closed for this player');
    }

    const currentAp = await prisma.auctionPlayer.findUnique({
      where: { id: auction.currentAuctionPlayerId },
      include: { player: true },
    });
    if (!currentAp || currentAp.status !== 'ACTIVE') {
      throw new Error('Current player lot is no longer open for bidding');
    }

    const teamSquad = await prisma.teamSquad.findUnique({
      where: {
        auctionId_teamId: { auctionId: auction.id, teamId: member.teamId },
      },
    });
    if (!teamSquad) {
      throw new Error('Team squad record not found');
    }

    if (
      !settings.allowDuplicateTeams &&
      teamSquad.ownerUserId &&
      teamSquad.ownerUserId !== userId
    ) {
      throw new Error('You are not authorized to bid for this team');
    }

    if (teamSquad.playersCount >= settings.maxSquadSize) {
      throw new Error(
        `${member.team.name} has no squad slots remaining (Max ${settings.maxSquadSize})`
      );
    }

    if (currentAp.player.isOverseas && teamSquad.overseasCount >= settings.maxOverseas) {
      throw new Error(
        `${member.team.name} has no overseas slots remaining (Max ${settings.maxOverseas})`
      );
    }

    if (auction.highestBidderTeamId === member.teamId) {
      throw new Error(`${member.team.name} already holds the highest bid`);
    }

    const requiredBidLakhs = auction.highestBidderTeamId
      ? auction.currentBidLakhs + settings.bidIncrementLakhs
      : currentAp.player.basePriceLakhs;

    if (
      expectedNextAmountLakhs !== undefined &&
      expectedNextAmountLakhs !== requiredBidLakhs
    ) {
      throw new Error(
        `Bid updated concurrently. Current next valid bid is ₹${(requiredBidLakhs / 100).toFixed(2)} Cr`
      );
    }

    if (teamSquad.purseRemainingLakhs < requiredBidLakhs) {
      throw new Error(
        `Insufficient purse! Remaining: ₹${(teamSquad.purseRemainingLakhs / 100).toFixed(2)} Cr`
      );
    }

    const newTimerEndsAt = new Date(Date.now() + settings.timerDurationSec * 1000);

    const bidRecord = await prisma.$transaction(async (tx) => {
      const bid = await tx.bid.create({
        data: {
          auctionId: auction.id,
          auctionPlayerId: currentAp.id,
          userId,
          teamId: member.teamId!,
          amountLakhs: requiredBidLakhs,
        },
        include: {
          team: true,
          user: { include: { profile: true } },
        },
      });

      await tx.auction.update({
        where: { id: auction.id },
        data: {
          currentBidLakhs: requiredBidLakhs,
          highestBidderTeamId: member.teamId!,
          highestBidderUserId: userId,
          timerEndsAt: newTimerEndsAt,
        },
      });

      await tx.roomEvent.create({
        data: {
          roomId: room.id,
          actorUserId: userId,
          eventType: 'BID_PLACED',
          message: `${member.team!.name} bid ₹${(requiredBidLakhs / 100).toFixed(2)} Cr for ${currentAp.player.fullName}`,
        },
      });

      return bid;
    });

    scheduleAuctionExpiry(roomId, newTimerEndsAt);

    if (ioRef) {
      ioRef.to(`room:${roomId}`).emit('auction:bid_placed', {
        bidId: bidRecord.id,
        amountLakhs: requiredBidLakhs,
        team: member.team,
        bidderName: bidRecord.user.profile?.displayName || 'Bidder',
        playerName: currentAp.player.fullName,
        timerEndsAt: newTimerEndsAt.getTime(),
      });
    }
    await broadcastRoomState(roomId);
    return bidRecord;
  });
}

export async function finalizeCurrentPlayer(
  roomId: string,
  reason: 'TIMER_EXPIRED' | 'OWNER_HAMMER' = 'TIMER_EXPIRED'
) {
  return withRoomLock(roomId, async () => {
    const existingTimer = roomTimers.get(roomId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      roomTimers.delete(roomId);
    }

    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { settings: true, auction: true },
    });
    if (!room || !room.auction || !room.settings) return null;

    const auction = room.auction;
    if (auction.status !== 'LIVE' || !auction.currentAuctionPlayerId) return null;

    const currentAp = await prisma.auctionPlayer.findUnique({
      where: { id: auction.currentAuctionPlayerId },
      include: { player: true },
    });
    if (!currentAp || currentAp.status !== 'ACTIVE') return null;

    // Guard against stale timeout firing after a bid extended timerEndsAt
    if (
      reason === 'TIMER_EXPIRED' &&
      auction.timerEndsAt &&
      Date.now() + 100 < auction.timerEndsAt.getTime()
    ) {
      scheduleAuctionExpiry(roomId, auction.timerEndsAt);
      return null;
    }

    const isSold = Boolean(auction.highestBidderTeamId && auction.currentBidLakhs > 0);
    let winningTeam = null;

    if (isSold && auction.highestBidderTeamId) {
      winningTeam = await prisma.team.findUnique({
        where: { id: auction.highestBidderTeamId },
      });
    }

    await prisma.$transaction(async (tx) => {
      if (isSold && auction.highestBidderTeamId) {
        await tx.auctionPlayer.update({
          where: { id: currentAp.id },
          data: {
            status: 'SOLD',
            finalBidLakhs: auction.currentBidLakhs,
            winningTeamId: auction.highestBidderTeamId,
            soldAt: new Date(),
          },
        });

        await tx.teamSquad.update({
          where: {
            auctionId_teamId: {
              auctionId: auction.id,
              teamId: auction.highestBidderTeamId,
            },
          },
          data: {
            purseRemainingLakhs: { decrement: auction.currentBidLakhs },
            totalSpentLakhs: { increment: auction.currentBidLakhs },
            playersCount: { increment: 1 },
            ...(currentAp.player.isOverseas ? { overseasCount: { increment: 1 } } : {}),
          },
        });

        await tx.auctionTransaction.create({
          data: {
            auctionId: auction.id,
            auctionPlayerId: currentAp.id,
            playerId: currentAp.playerId,
            teamId: auction.highestBidderTeamId,
            buyerUserId: auction.highestBidderUserId,
            status: 'SOLD',
            amountLakhs: auction.currentBidLakhs,
          },
        });

        await tx.roomEvent.create({
          data: {
            roomId: room.id,
            actorUserId: auction.highestBidderUserId,
            eventType: 'PLAYER_SOLD',
            message: `SOLD! ${currentAp.player.fullName} sold to ${winningTeam?.name || 'Team'} for ₹${(auction.currentBidLakhs / 100).toFixed(2)} Cr`,
          },
        });
      } else {
        await tx.auctionPlayer.update({
          where: { id: currentAp.id },
          data: { status: 'UNSOLD' },
        });

        await tx.auctionTransaction.create({
          data: {
            auctionId: auction.id,
            auctionPlayerId: currentAp.id,
            playerId: currentAp.playerId,
            status: 'UNSOLD',
            amountLakhs: 0,
          },
        });

        await tx.roomEvent.create({
          data: {
            roomId: room.id,
            eventType: 'PLAYER_UNSOLD',
            message: `UNSOLD: ${currentAp.player.fullName} went unsold.`,
          },
        });
      }

      // Clear active lot briefly during hammer celebration
      await tx.auction.update({
        where: { id: auction.id },
        data: {
          currentAuctionPlayerId: null,
          timerEndsAt: null,
        },
      });
    });

    if (ioRef) {
      ioRef.to(`room:${roomId}`).emit('auction:player_result', {
        status: isSold ? 'SOLD' : 'UNSOLD',
        player: currentAp.player,
        winningTeam,
        amountLakhs: isSold ? auction.currentBidLakhs : 0,
      });
    }
    await broadcastRoomState(roomId);

    // Advance to next pending player after 3.4s celebration
    const tTimer = setTimeout(() => {
      void advanceToNextPlayer(roomId);
    }, 3400);
    roomTransitionTimers.set(roomId, tTimer);
    return { status: isSold ? 'SOLD' : 'UNSOLD' };
  });
}

export async function advanceToNextPlayer(roomId: string) {
  return withRoomLock(roomId, async () => {
    const tt = roomTransitionTimers.get(roomId);
    if (tt) {
      clearTimeout(tt);
      roomTransitionTimers.delete(roomId);
    }

    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { settings: true, auction: true },
    });
    if (!room || !room.auction || !room.settings) return;

    const auction = room.auction;
    if (auction.status === 'COMPLETED') return;

    const nextPending = await prisma.auctionPlayer.findFirst({
      where: { auctionId: auction.id, status: 'PENDING' },
      orderBy: { orderIndex: 'asc' },
      include: { player: true },
    });

    if (!nextPending) {
      await prisma.$transaction(async (tx) => {
        await tx.auction.update({
          where: { id: auction.id },
          data: {
            status: 'COMPLETED',
            currentAuctionPlayerId: null,
            currentBidLakhs: 0,
            highestBidderTeamId: null,
            highestBidderUserId: null,
            timerEndsAt: null,
            endedAt: new Date(),
          },
        });
        await tx.room.update({
          where: { id: room.id },
          data: { status: 'COMPLETED' },
        });
        await tx.roomEvent.create({
          data: {
            roomId: room.id,
            eventType: 'AUCTION_COMPLETED',
            message: 'All auction lots completed! Final squads and results are ready.',
          },
        });
      });

      if (ioRef) {
        ioRef.to(`room:${roomId}`).emit('auction:completed', { roomId });
      }
      await broadcastRoomState(roomId);
      await broadcastPublicRoomsUpdate();
      return;
    }

    const nextTimerEndsAt =
      auction.status === 'LIVE'
        ? new Date(Date.now() + room.settings.timerDurationSec * 1000)
        : null;

    await prisma.$transaction(async (tx) => {
      await tx.auctionPlayer.update({
        where: { id: nextPending.id },
        data: { status: 'ACTIVE' },
      });
      await tx.auction.update({
        where: { id: auction.id },
        data: {
          currentOrderIndex: nextPending.orderIndex,
          currentAuctionPlayerId: nextPending.id,
          currentBidLakhs: 0,
          highestBidderTeamId: null,
          highestBidderUserId: null,
          timerEndsAt: nextTimerEndsAt,
          pausedRemainingMs:
            auction.status === 'PAUSED' ? room.settings!.timerDurationSec * 1000 : null,
        },
      });
      await tx.roomEvent.create({
        data: {
          roomId: room.id,
          eventType: 'NEXT_PLAYER',
          message: `Now on stage: ${nextPending.player.fullName} (Base ₹${(nextPending.player.basePriceLakhs / 100).toFixed(2)} Cr)`,
        },
      });
    });

    if (nextTimerEndsAt) {
      scheduleAuctionExpiry(roomId, nextTimerEndsAt);
    }
    await broadcastRoomState(roomId);
  });
}

export async function pauseAuctionForRoom(roomId: string, actorUserId: string) {
  return withRoomLock(roomId, async () => {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { auction: true },
    });
    if (!room || !room.auction) throw new Error('Auction not found');
    if (room.ownerId !== actorUserId) throw new Error('Only the room owner can pause the auction');
    if (room.auction.status !== 'LIVE') throw new Error('Auction is not live');

    const t = roomTimers.get(roomId);
    if (t) {
      clearTimeout(t);
      roomTimers.delete(roomId);
    }

    const remainingMs = room.auction.timerEndsAt
      ? Math.max(2000, room.auction.timerEndsAt.getTime() - Date.now())
      : 15000;

    await prisma.$transaction(async (tx) => {
      await tx.auction.update({
        where: { id: room.auction!.id },
        data: {
          status: 'PAUSED',
          pausedRemainingMs: remainingMs,
          timerEndsAt: null,
        },
      });
      await tx.room.update({
        where: { id: room.id },
        data: { status: 'PAUSED' },
      });
      await tx.roomEvent.create({
        data: {
          roomId: room.id,
          actorUserId,
          eventType: 'AUCTION_PAUSED',
          message: 'Room owner paused the auction.',
        },
      });
    });

    await broadcastRoomState(roomId);
    await broadcastPublicRoomsUpdate();
  });
}

export async function resumeAuctionForRoom(roomId: string, actorUserId: string) {
  return withRoomLock(roomId, async () => {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { auction: true, settings: true },
    });
    if (!room || !room.auction || !room.settings) throw new Error('Auction not found');
    if (room.ownerId !== actorUserId) throw new Error('Only the room owner can resume the auction');
    if (room.auction.status !== 'PAUSED') throw new Error('Auction is not paused');

    const remainingMs = room.auction.pausedRemainingMs || room.settings.timerDurationSec * 1000;
    const timerEndsAt = new Date(Date.now() + remainingMs);

    await prisma.$transaction(async (tx) => {
      await tx.auction.update({
        where: { id: room.auction!.id },
        data: {
          status: 'LIVE',
          pausedRemainingMs: null,
          timerEndsAt,
        },
      });
      await tx.room.update({
        where: { id: room.id },
        data: { status: 'LIVE_AUCTION' },
      });
      await tx.roomEvent.create({
        data: {
          roomId: room.id,
          actorUserId,
          eventType: 'AUCTION_RESUMED',
          message: 'Room owner resumed the auction.',
        },
      });
    });

    scheduleAuctionExpiry(roomId, timerEndsAt);
    await broadcastRoomState(roomId);
    await broadcastPublicRoomsUpdate();
  });
}

export async function endAuctionEarlyForRoom(roomId: string, actorUserId: string) {
  return withRoomLock(roomId, async () => {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { auction: true },
    });
    if (!room || !room.auction) throw new Error('Auction not found');
    if (room.ownerId !== actorUserId) throw new Error('Only the room owner can end the auction');

    clearRoomTimers(roomId);

    await prisma.$transaction(async (tx) => {
      await tx.auctionPlayer.updateMany({
        where: { auctionId: room.auction!.id, status: { in: ['ACTIVE', 'PENDING'] } },
        data: { status: 'SKIPPED' },
      });
      await tx.auction.update({
        where: { id: room.auction!.id },
        data: {
          status: 'COMPLETED',
          currentAuctionPlayerId: null,
          timerEndsAt: null,
          endedAt: new Date(),
        },
      });
      await tx.room.update({
        where: { id: room.id },
        data: { status: 'COMPLETED' },
      });
      await tx.roomEvent.create({
        data: {
          roomId: room.id,
          actorUserId,
          eventType: 'AUCTION_COMPLETED',
          message: 'Room owner concluded the auction.',
        },
      });
    });

    if (ioRef) {
      ioRef.to(`room:${roomId}`).emit('auction:completed', { roomId });
    }
    await broadcastRoomState(roomId);
    await broadcastPublicRoomsUpdate();
  });
}

export async function recoverActiveAuctionTimers() {
  const liveAuctions = await prisma.auction.findMany({
    where: { status: 'LIVE' },
    include: { room: { include: { settings: true } } },
  });
  for (const a of liveAuctions) {
    if (a.currentAuctionPlayerId && a.timerEndsAt) {
      scheduleAuctionExpiry(a.roomId, a.timerEndsAt);
    } else if (!a.currentAuctionPlayerId) {
      void advanceToNextPlayer(a.roomId);
    }
  }
}
