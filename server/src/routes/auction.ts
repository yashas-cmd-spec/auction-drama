import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { getOfficial2027TeamConfig, isOfficial2027MiniAuction } from '../data/official2027.js';

export const auctionRouter = Router();

auctionRouter.get('/:roomId/results', requireAuth, async (req: AuthedRequest, res) => {
  const roomId = String(req.params.roomId);
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      season: true,
      settings: true,
      auction: {
        include: {
          teamSquads: {
            include: { team: true },
            orderBy: { team: { code: 'asc' } },
          },
          players: {
            include: { player: true, winningTeam: true },
            orderBy: { orderIndex: 'asc' },
          },
          transactions: {
            include: { player: true, team: true },
            orderBy: { createdAt: 'desc' },
          },
        },
      },
    },
  });

  if (!room || !room.auction) {
    res.status(404).json({ error: 'Auction results not found' });
    return;
  }

  const soldTransactions = room.auction.transactions.filter((t) => t.status === 'SOLD');
  const unsoldTransactions = room.auction.transactions.filter((t) => t.status === 'UNSOLD');

  const sortedByPrice = [...soldTransactions].sort((a, b) => b.amountLakhs - a.amountLakhs);
  const mostExpensive = sortedByPrice[0] || null;
  const highestOverseas = sortedByPrice.find((t) => t.player.isOverseas) || null;
  const highestIndian = sortedByPrice.find((t) => !t.player.isOverseas) || null;

  const isMini2027 = isOfficial2027MiniAuction(room.season.code, room.settings?.auctionMode);
  const maxSquadSize = room.settings?.maxSquadSize || 25;
  const maxOverseas = room.settings?.maxOverseas || 8;

  const teamSummaries = room.auction.teamSquads.map((ts) => {
    const officialCfg = isMini2027 ? getOfficial2027TeamConfig(ts.team.code) : null;
    const retainedPlayers = officialCfg?.retainedPlayers || [];
    const squadPlayers = room.auction!.players
      .filter((ap) => ap.status === 'SOLD' && ap.winningTeamId === ts.teamId)
      .map((ap) => ({
        player: ap.player,
        finalBidLakhs: ap.finalBidLakhs || 0,
      }));
    const allRolePlayers = [
      ...squadPlayers.map((sp) => sp.player.playingRole),
      ...retainedPlayers.map((rp) => rp.playingRole),
    ];
    const roleDistribution = {
      BATTER: allRolePlayers.filter((r) => r === 'BATTER').length,
      BOWLER: allRolePlayers.filter((r) => r === 'BOWLER').length,
      ALL_ROUNDER: allRolePlayers.filter((r) => r === 'ALL_ROUNDER').length,
      WICKETKEEPER: allRolePlayers.filter((r) => r === 'WICKETKEEPER').length,
    };
    return {
      ...ts,
      availableSlots: Math.max(0, maxSquadSize - ts.playersCount),
      availableOverseasSlots: Math.max(0, maxOverseas - ts.overseasCount),
      retainedPlayers,
      squadPlayers,
      roleDistribution,
    };
  });

  res.json({
    room: {
      id: room.id,
      code: room.code,
      name: room.name,
      status: room.status,
      season: room.season,
      settings: room.settings,
    },
    summary: {
      totalSold: soldTransactions.length,
      totalUnsold: unsoldTransactions.length,
      totalSpentLakhs: soldTransactions.reduce((acc, t) => acc + t.amountLakhs, 0),
      mostExpensive,
      highestOverseas,
      highestIndian,
    },
    teamSummaries,
    transactions: room.auction.transactions,
  });
});
