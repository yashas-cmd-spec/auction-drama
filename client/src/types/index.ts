export interface User {
  id: string;
  email: string | null;
  authProvider: 'GOOGLE' | 'GUEST';
  role: 'USER' | 'ADMIN';
  isGuest: boolean;
  displayName: string;
  avatarUrl: string;
  onlineStatus: string;
  introSeen: boolean;
}

export interface RetainedPlayer {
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
  retainedPlayers: RetainedPlayer[];
}

export interface Team {
  id: string;
  code: string;
  name: string;
  shortName: string;
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  official2027?: Official2027TeamConfig | null;
}

export interface AuctionSeason {
  id: string;
  code: string;
  name: string;
  year: number;
  isDefault: boolean;
  purseLakhs: number;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  defaultIncrementLakhs: number;
  source: string;
  lastUpdated: string;
  _count?: { players: number };
}

export interface Player {
  id: string;
  externalId: string;
  fullName: string;
  photoUrl: string | null;
  country: string;
  isOverseas: boolean;
  playingRole: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  battingStyle: string;
  bowlingStyle: string;
  category: 'CAPPED_INDIAN' | 'UNCAPPED_INDIAN' | 'OVERSEAS';
  cuaStatus?: string | null;
  isMarquee?: boolean;
  registerOrder?: number | null;
  setNumber?: number | null;
  setCode?: string | null;
  stateAssociation?: string | null;
  dob?: string | null;
  age?: number | null;
  testCaps?: number | null;
  odiCaps?: number | null;
  t20Caps?: number | null;
  iplCaps?: number | null;
  ipl2026Caps?: number | null;
  basePriceLakhs: number;
  seasonId: string;
  previousTeamCode: string | null;
  previousAuctionPriceLakhs: number | null;
  previousAuctionNote: string | null;
  source: string;
  lastUpdated: string;
}

export interface PublicRoomSummary {
  id: string;
  code: string;
  name: string;
  status: 'WAITING' | 'STARTING_SOON' | 'LIVE_AUCTION' | 'PAUSED' | 'COMPLETED' | 'CLOSED';
  ownerName: string;
  ownerAvatar: string | null;
  joinedCount: number;
  maxParticipants: number;
  availableTeamSlots: number;
  seasonName: string;
  purseLakhs: number;
  isTeamWisePurse?: boolean;
  allowGuests: boolean;
  createdAt: string;
}

export interface RoomMember {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  isGuest: boolean;
  isOwner: boolean;
  isReady: boolean;
  connectionStatus: 'CONNECTED' | 'DISCONNECTED';
  team: Team | null;
}

export interface AuctionSetting {
  id: string;
  roomId: string;
  auctionMode: 'STANDARD' | 'OFFICIAL_MINI_AUCTION';
  purseLakhs: number;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  bidIncrementLakhs: number;
  timerDurationSec: number;
  categoryFilter: string;
  allowDuplicateTeams: boolean;
  allowGuests: boolean;
  minParticipants: number;
  rulesSummary: string;
}

export interface AuctionPlayerEntry {
  id: string;
  orderIndex: number;
  status: 'PENDING' | 'ACTIVE' | 'SOLD' | 'UNSOLD' | 'SKIPPED';
  finalBidLakhs: number | null;
  winningTeam: Team | null;
  player: Player;
}

export interface TeamSquadEntry {
  id: string;
  auctionId: string;
  teamId: string;
  ownerUserId: string | null;
  purseTotalLakhs: number;
  purseRemainingLakhs: number;
  totalSpentLakhs: number;
  playersCount: number;
  overseasCount: number;
  retainedCount?: number;
  retainedOverseasCount?: number;
  availableSlots?: number;
  availableOverseasSlots?: number;
  retainedPlayers?: RetainedPlayer[];
  team: Team;
  players: {
    auctionPlayerId: string;
    player: Player;
    finalBidLakhs: number;
    soldAt: string | null;
  }[];
}

export interface RoomStatePayload {
  serverNow: number;
  room: {
    id: string;
    code: string;
    name: string;
    isPublic: boolean;
    ownerId: string;
    status: 'WAITING' | 'STARTING_SOON' | 'LIVE_AUCTION' | 'PAUSED' | 'COMPLETED' | 'CLOSED';
    maxParticipants: number;
    season: AuctionSeason;
    settings: AuctionSetting;
    isTeamWiseMiniAuction?: boolean;
    officialTeams2027?: Record<string, Official2027TeamConfig> | null;
    members: RoomMember[];
  };
  auction: {
    id: string;
    status: 'NOT_STARTED' | 'LIVE' | 'PAUSED' | 'COMPLETED';
    currentOrderIndex: number;
    currentBidLakhs: number;
    nextBidLakhs: number;
    highestBidderTeamId: string | null;
    highestBidderUserId: string | null;
    highestBidderTeam: Team | null;
    timerEndsAt: number | null;
    pausedRemainingMs: number | null;
    currentPlayer: AuctionPlayerEntry | null;
    totalPlayers: number;
    soldCount: number;
    unsoldCount: number;
    remainingCount: number;
    teamSquads: TeamSquadEntry[];
    recentBids: {
      id: string;
      amountLakhs: number;
      createdAt: string;
      team: Team;
      bidderName: string;
    }[];
    transactions: {
      id: string;
      status: 'SOLD' | 'UNSOLD';
      amountLakhs: number;
      createdAt: string;
      player: Player;
      team: Team | null;
    }[];
    pool: AuctionPlayerEntry[];
  } | null;
  events: {
    id: string;
    eventType: string;
    message: string;
    createdAt: string;
  }[];
}
