import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface RetainedPlayerRecord {
  fullName: string;
  country: string;
  isOverseas: boolean;
  playingRole: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  battingStyle: string;
  bowlingStyle: string;
  note: string;
}

export interface Official2027TeamConfig {
  remainingPurseLakhs: number;
  totalSlots: number;
  overseasSlots: number;
  retainedCount: number;
  retainedOverseasCount: number;
  retainedPlayers: RetainedPlayerRecord[];
}

const dataPath = path.resolve(__dirname, '../../prisma/data/ipl_2027_teams_official.json');
const OFFICIAL_TEAMS: Record<string, Official2027TeamConfig> = JSON.parse(
  fs.readFileSync(dataPath, 'utf-8')
);

export function isOfficial2027MiniAuction(seasonCode?: string | null, auctionMode?: string | null): boolean {
  return seasonCode === 'IPL_2027_MINI' || auctionMode === 'OFFICIAL_MINI_AUCTION';
}

export function getOfficial2027TeamConfig(teamCode: string): Official2027TeamConfig | null {
  return OFFICIAL_TEAMS[teamCode.toUpperCase()] || null;
}

export function getAllOfficial2027TeamConfigs(): Record<string, Official2027TeamConfig> {
  return OFFICIAL_TEAMS;
}
