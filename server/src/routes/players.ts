import { Router } from 'express';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthedRequest, requireAdmin, requireAuth } from '../middleware/auth.js';
import { getOfficial2027TeamConfig } from '../data/official2027.js';

export const playersRouter = Router();

playersRouter.get('/seasons', async (_req, res) => {
  const seasons = await prisma.auctionSeason.findMany({
    orderBy: { year: 'desc' },
    include: { _count: { select: { players: true } } },
  });
  res.json({ seasons });
});

playersRouter.get('/teams', async (_req, res) => {
  const teams = await prisma.team.findMany({
    orderBy: { code: 'asc' },
  });
  res.json({
    teams: teams.map((t) => ({
      ...t,
      official2027: getOfficial2027TeamConfig(t.code),
    })),
  });
});

playersRouter.get('/', async (req, res) => {
  const seasonId = typeof req.query.seasonId === 'string' ? req.query.seasonId : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const role = typeof req.query.role === 'string' ? req.query.role : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const country = typeof req.query.country === 'string' ? req.query.country.trim() : undefined;
  const marquee = req.query.marquee === 'true';
  const setCode = typeof req.query.setCode === 'string' ? req.query.setCode.trim() : undefined;

  let resolvedSeasonId = seasonId;
  if (!resolvedSeasonId) {
    const def = await prisma.auctionSeason.findFirst({ where: { isDefault: true } });
    resolvedSeasonId = def?.id;
  }

  const players = await prisma.player.findMany({
    where: {
      ...(resolvedSeasonId ? { seasonId: resolvedSeasonId } : {}),
      ...(role && role !== 'ALL' ? { playingRole: role } : {}),
      ...(category && category !== 'ALL' && category !== 'MARQUEE' ? { category } : {}),
      ...(marquee || category === 'MARQUEE' ? { isMarquee: true } : {}),
      ...(setCode && setCode !== 'ALL' ? { setCode } : {}),
      ...(country && country !== 'ALL' ? { country } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search } },
              { country: { contains: search } },
              { previousTeamCode: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: [
      { setNumber: 'asc' },
      { registerOrder: 'asc' },
      { basePriceLakhs: 'desc' },
      { fullName: 'asc' },
    ],
  });

  res.json({ players, seasonId: resolvedSeasonId });
});

const playerInputSchema = z.object({
  externalId: z.string().trim().min(2).max(64).optional(),
  fullName: z.string().trim().min(2).max(80),
  photoUrl: z.string().url().optional().nullable(),
  country: z.string().trim().min(2).max(40),
  isOverseas: z.boolean().optional(),
  playingRole: z.enum(['BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKETKEEPER']),
  battingStyle: z.string().trim().min(2).max(50).default('Right-Hand Bat'),
  bowlingStyle: z.string().trim().min(1).max(50).default('None'),
  category: z.enum(['CAPPED_INDIAN', 'UNCAPPED_INDIAN', 'OVERSEAS']),
  basePriceLakhs: z.number().int().min(10).max(5000),
  previousTeamCode: z.string().trim().max(10).optional().nullable(),
  previousAuctionPriceLakhs: z.number().int().min(0).max(10000).optional().nullable(),
  previousAuctionNote: z.string().trim().max(200).optional().nullable(),
  source: z.string().trim().min(2).max(200).default('Manual Admin Import'),
});

const importSchema = z.object({
  seasonId: z.string().min(1),
  format: z.enum(['json', 'csv']),
  payload: z.string().min(2),
});

playersRouter.post('/import', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  const parsed = importSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid import payload' });
    return;
  }

  const season = await prisma.auctionSeason.findUnique({ where: { id: parsed.data.seasonId } });
  if (!season) {
    res.status(404).json({ error: 'Auction season not found' });
    return;
  }

  let rawRecords: Record<string, unknown>[] = [];
  try {
    if (parsed.data.format === 'json') {
      const jsonVal = JSON.parse(parsed.data.payload);
      if (!Array.isArray(jsonVal)) {
        res.status(400).json({ error: 'JSON import must be an array of player objects' });
        return;
      }
      rawRecords = jsonVal;
    } else {
      rawRecords = parse(parsed.data.payload, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    }
  } catch (err) {
    res.status(400).json({ error: `Failed to parse ${parsed.data.format.toUpperCase()} data` });
    return;
  }

  let imported = 0;
  const errors: string[] = [];

  for (let i = 0; i < rawRecords.length; i++) {
    const r = rawRecords[i];
    const normalized = {
      externalId: r.externalId ? String(r.externalId) : undefined,
      fullName: r.fullName ? String(r.fullName) : '',
      photoUrl: r.photoUrl ? String(r.photoUrl) : null,
      country: r.country ? String(r.country) : 'India',
      isOverseas:
        r.isOverseas !== undefined
          ? Boolean(r.isOverseas === true || r.isOverseas === 'true' || r.isOverseas === '1')
          : String(r.country || 'India').toLowerCase() !== 'india',
      playingRole: String(r.playingRole || 'BATTER').toUpperCase(),
      battingStyle: r.battingStyle ? String(r.battingStyle) : 'Right-Hand Bat',
      bowlingStyle: r.bowlingStyle ? String(r.bowlingStyle) : 'None',
      category: String(r.category || 'CAPPED_INDIAN').toUpperCase(),
      basePriceLakhs: Number(r.basePriceLakhs || 30),
      previousTeamCode: r.previousTeamCode ? String(r.previousTeamCode) : null,
      previousAuctionPriceLakhs:
        r.previousAuctionPriceLakhs !== undefined &&
        r.previousAuctionPriceLakhs !== null &&
        r.previousAuctionPriceLakhs !== ''
          ? Number(r.previousAuctionPriceLakhs)
          : null,
      previousAuctionNote: r.previousAuctionNote ? String(r.previousAuctionNote) : null,
      source: r.source ? String(r.source) : 'Manual Admin Import',
    };

    const rowResult = playerInputSchema.safeParse(normalized);
    if (!rowResult.success) {
      errors.push(`Row ${i + 1}: ${rowResult.error.errors[0]?.message}`);
      continue;
    }
    const d = rowResult.data;
    const extId =
      d.externalId ||
      `custom-${season.code.toLowerCase()}-${d.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    await prisma.player.upsert({
      where: { externalId: extId },
      update: {
        fullName: d.fullName,
        photoUrl: d.photoUrl || null,
        country: d.country,
        isOverseas: d.isOverseas ?? d.country.toLowerCase() !== 'india',
        playingRole: d.playingRole,
        battingStyle: d.battingStyle,
        bowlingStyle: d.bowlingStyle,
        category: d.category,
        basePriceLakhs: d.basePriceLakhs,
        previousTeamCode: d.previousTeamCode || null,
        previousAuctionPriceLakhs: d.previousAuctionPriceLakhs ?? null,
        previousAuctionNote: d.previousAuctionNote || null,
        source: d.source,
        lastUpdated: new Date(),
      },
      create: {
        externalId: extId,
        seasonId: season.id,
        fullName: d.fullName,
        photoUrl: d.photoUrl || null,
        country: d.country,
        isOverseas: d.isOverseas ?? d.country.toLowerCase() !== 'india',
        playingRole: d.playingRole,
        battingStyle: d.battingStyle,
        bowlingStyle: d.bowlingStyle,
        category: d.category,
        basePriceLakhs: d.basePriceLakhs,
        previousTeamCode: d.previousTeamCode || null,
        previousAuctionPriceLakhs: d.previousAuctionPriceLakhs ?? null,
        previousAuctionNote: d.previousAuctionNote || null,
        source: d.source,
        lastUpdated: new Date(),
      },
    });
    imported++;
  }

  res.json({ imported, errors });
});

playersRouter.patch('/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  const playerId = String(req.params.id);
  const parsed = playerInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid player update' });
    return;
  }
  const existing = await prisma.player.findUnique({ where: { id: playerId } });
  if (!existing) {
    res.status(404).json({ error: 'Player not found' });
    return;
  }
  const updated = await prisma.player.update({
    where: { id: playerId },
    data: {
      ...parsed.data,
      lastUpdated: new Date(),
    },
  });
  res.json({ player: updated });
});
