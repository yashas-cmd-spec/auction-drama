import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flag,
  Gavel,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  Search,
  Sparkles,
  Trophy,
  UserX,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  AuctionPlayerEntry,
  Player,
  RoomMember,
  RoomStatePayload,
  Team,
  TeamSquadEntry,
} from '../types';
import {
  formatCategory,
  formatCurrency,
  formatCurrencyCompact,
  formatRole,
} from '../utils/format';
import { IPL_TEAMS_META } from '../data/teams';
import { soundEngine } from '../utils/sound';
import { PlayerAvatar } from './PlayerAvatar';
import { SquadPanel } from './SquadPanel';
import { LotResultBanner } from './SoldOverlay';

interface VisualAuctionStageProps {
  roomState: RoomStatePayload;
  currentPlayer: Player | null;
  myMember: RoomMember | null;
  myTeamSquad: TeamSquadEntry | null;
  isOwner: boolean;
  connected: boolean;
  muted: boolean;
  onToggleMute: () => void;
  secondsLeft: number;
  timerPct: number;
  lastBidSeq: number;
  lotResult: LotResultBanner | null;
  bidToast: string | null;
  bidError: string | null;
  bidding: boolean;
  canBid: boolean;
  bidBlockReason: string;
  onPlaceBid: () => void;
  onOwnerAction: (action: 'pause' | 'resume' | 'hammer' | 'end') => void;
  onKickLive: (targetUserId: string) => void;
  onNavigateResults: () => void;
  filteredPool: AuctionPlayerEntry[];
  poolSearch: string;
  onPoolSearchChange: (v: string) => void;
  poolRoleFilter: string;
  onPoolRoleFilterChange: (v: string) => void;
  poolCatFilter: string;
  onPoolCatFilterChange: (v: string) => void;
}

const ROLE_CARD_ACCENT: Record<string, { border: string; glow: string; badge: string }> = {
  BATTER: {
    border: 'from-amber-400 via-yellow-300 to-orange-500',
    glow: 'rgba(250, 204, 21, 0.45)',
    badge: 'bg-amber-500/25 text-amber-200 border-amber-400/60',
  },
  BOWLER: {
    border: 'from-sky-400 via-cyan-300 to-blue-600',
    glow: 'rgba(56, 189, 248, 0.45)',
    badge: 'bg-sky-500/25 text-sky-200 border-sky-400/60',
  },
  ALL_ROUNDER: {
    border: 'from-fuchsia-400 via-purple-400 to-amber-400',
    glow: 'rgba(192, 132, 252, 0.45)',
    badge: 'bg-purple-500/25 text-purple-200 border-purple-400/60',
  },
  WICKETKEEPER: {
    border: 'from-emerald-400 via-teal-300 to-cyan-500',
    glow: 'rgba(52, 211, 153, 0.45)',
    badge: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
  },
};

const SuitRepAvatar: React.FC<{
  suitColor: string;
  tieColor: string;
  active: boolean;
}> = ({ suitColor, tieColor, active }) => (
  <svg viewBox="0 0 64 68" className="w-10 h-11 sm:w-12 sm:h-12 shrink-0 drop-shadow-md">
    <circle cx="32" cy="18" r="10" fill="#e2b494" />
    <path d="M22 17 C23 8, 41 8, 42 17 C39 12, 25 12, 22 17 Z" fill="#1e293b" />
    <path
      d="M12 56 C12 37, 20 31, 32 31 C44 31, 52 37, 52 56 Z"
      fill={suitColor}
      stroke={active ? '#fde047' : '#334155'}
      strokeWidth={active ? '2' : '1'}
    />
    <polygon points="28,32 36,32 32,48" fill="#f8fafc" />
    <polygon points="30.5,33 33.5,33 33,46 31,46" fill={tieColor} />
    {/* Laptop on desk */}
    <rect x="14" y="51" width="36" height="14" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
    <rect x="26" y="55" width="12" height="4" rx="1" fill={active ? '#facc15' : '#38bdf8'} opacity="0.7" />
  </svg>
);

export const VisualAuctionStage: React.FC<VisualAuctionStageProps> = ({
  roomState,
  currentPlayer,
  myMember,
  myTeamSquad,
  isOwner,
  connected,
  muted,
  onToggleMute,
  secondsLeft,
  timerPct,
  lastBidSeq,
  lotResult,
  bidToast,
  bidError,
  bidding,
  canBid,
  bidBlockReason,
  onPlaceBid,
  onOwnerAction,
  onKickLive,
  onNavigateResults,
  filteredPool,
  poolSearch,
  onPoolSearchChange,
  poolRoleFilter,
  onPoolRoleFilterChange,
  poolCatFilter,
  onPoolCatFilterChange,
}) => {
  const { room, auction } = roomState;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastPlayerIdRef = useRef<string | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<'SQUADS' | 'POOL' | 'FEED' | 'MEMBERS'>('SQUADS');
  const [mobileScreen, setMobileScreen] = useState<'STAGE' | 'PROFILE' | 'TEAMS'>('STAGE');
  const [cameraMotion, setCameraMotion] = useState<{ x: number; y: number; scale: number }>({
    x: 0,
    y: 0,
    scale: 1,
  });

  // Play reveal sting & brief cinematic zoom whenever a new player enters the block
  useEffect(() => {
    if (!currentPlayer?.id) {
      lastPlayerIdRef.current = null;
      return;
    }
    if (lastPlayerIdRef.current !== currentPlayer.id) {
      lastPlayerIdRef.current = currentPlayer.id;
      soundEngine.playPlayerReveal();
      setCameraMotion({ x: 0, y: -0.6, scale: 1.03 });
      const t = setTimeout(() => setCameraMotion({ x: 0, y: 0, scale: 1 }), 850);
      return () => clearTimeout(t);
    }
  }, [currentPlayer?.id]);

  // Camera pan toward bidding franchise wing on each new bid
  useEffect(() => {
    if (!auction?.highestBidderTeamId || lastBidSeq === 0) return;
    const idx = auction.teamSquads.findIndex(
      (ts) => ts.teamId === auction.highestBidderTeamId
    );
    if (idx === -1) return;
    const isLeftWing = idx < Math.ceil(auction.teamSquads.length / 2);
    setCameraMotion({
      x: isLeftWing ? 1.8 : -1.8,
      y: 0.4,
      scale: 1.03,
    });
    const t = setTimeout(() => setCameraMotion({ x: 0, y: 0, scale: 1 }), 1050);
    return () => clearTimeout(t);
  }, [auction?.highestBidderTeamId, auction?.teamSquads, lastBidSeq]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    soundEngine.playClick();
    try {
      if (!document.fullscreenElement && stageRef.current) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if browser disallows
    }
  };

  const highestTeam: Team | null = auction?.highestBidderTeam || null;
  const activeColor = highestTeam?.primaryColor || '#facc15';
  const roleTheme =
    (currentPlayer && ROLE_CARD_ACCENT[currentPlayer.playingRole]) || ROLE_CARD_ACCENT.BATTER;

  const leftWingSquads = useMemo(() => {
    const list = auction?.teamSquads || [];
    return list.slice(0, Math.ceil(list.length / 2));
  }, [auction?.teamSquads]);

  const rightWingSquads = useMemo(() => {
    const list = auction?.teamSquads || [];
    return list.slice(Math.ceil(list.length / 2));
  }, [auction?.teamSquads]);

  const highestOnLeft = leftWingSquads.some(
    (ts) => ts.teamId === auction?.highestBidderTeamId
  );
  const highestOnRight = rightWingSquads.some(
    (ts) => ts.teamId === auction?.highestBidderTeamId
  );

  // Auctioneer commentary line
  const auctioneerCallout = useMemo(() => {
    if (lotResult?.status === 'SOLD' && lotResult.winningTeam) {
      return `SOLD! ${lotResult.player.fullName} joins ${lotResult.winningTeam.name} for ${formatCurrency(lotResult.amountLakhs)}!`;
    }
    if (lotResult?.status === 'UNSOLD') {
      return `Going once, twice... ${lotResult.player.fullName} goes UNSOLD.`;
    }
    if (auction?.status === 'PAUSED') {
      return 'Auction paused by the room host. Stand by at your franchise tables.';
    }
    if (currentPlayer && highestTeam && (auction?.currentBidLakhs || 0) > 0) {
      return `Current bid ${formatCurrency(auction?.currentBidLakhs)} with ${highestTeam.name}. Any advance?`;
    }
    if (currentPlayer) {
      return `On the block: ${currentPlayer.fullName} • Base ${formatCurrency(currentPlayer.basePriceLakhs)}. Waiting for opening paddle!`;
    }
    return 'Preparing the next star player on stage...';
  }, [lotResult, auction?.status, auction?.currentBidLakhs, currentPlayer, highestTeam]);

  const stageStatus = lotResult
    ? lotResult.status === 'SOLD'
      ? 'HAMMER_SOLD'
      : 'HAMMER_UNSOLD'
    : auction?.status === 'PAUSED'
    ? 'PAUSED'
    : currentPlayer
    ? 'LIVE'
    : 'WAITING';

  const prevTeamMeta = currentPlayer?.previousTeamCode
    ? IPL_TEAMS_META.find((t) => t.code === currentPlayer.previousTeamCode)
    : null;

  return (
    <div
      ref={stageRef}
      className="relative w-full min-h-[calc(100vh-4rem)] wcc-arena-bg text-slate-100 flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Stadium Atmospheric Lighting & Overhead Truss */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Overhead stadium floodlight cones */}
        <div
          className="absolute -top-24 left-[12%] w-72 h-[420px] opacity-25 blur-3xl rotate-[18deg]"
          style={{
            background: `linear-gradient(180deg, ${
              highestOnLeft ? activeColor : '#38bdf8'
            } 0%, transparent 85%)`,
          }}
        />
        <div
          className="absolute -top-24 right-[12%] w-72 h-[420px] opacity-25 blur-3xl -rotate-[18deg]"
          style={{
            background: `linear-gradient(180deg, ${
              highestOnRight ? activeColor : '#a855f7'
            } 0%, transparent 85%)`,
          }}
        />
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[520px] h-[440px] opacity-25 blur-3xl transition-colors duration-500"
          style={{
            background: `radial-gradient(ellipse at top, ${activeColor}, transparent 72%)`,
          }}
        />

        {/* Metallic Overhead Stage Truss */}
        <div
          className="absolute top-0 inset-x-0 h-8 border-b border-cyan-400/20 opacity-45"
          style={{
            backgroundImage:
              'repeating-linear-gradient(60deg, rgba(148,163,184,0.22) 0 2px, transparent 2px 18px), repeating-linear-gradient(-60deg, rgba(148,163,184,0.22) 0 2px, transparent 2px 18px)',
          }}
        />

        {/* Subtle geometric center hexagonal light frame (like reference stage backdrop) */}
        <svg
          viewBox="0 0 1200 600"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-35"
        >
          <polygon
            points="430,20 770,20 715,245 485,245"
            fill="rgba(37, 99, 235, 0.16)"
            stroke="#38bdf8"
            strokeWidth="2"
          />
          <polyline
            points="350,0 415,260 330,450"
            fill="none"
            stroke="#a855f7"
            strokeWidth="2"
            opacity="0.7"
          />
          <polyline
            points="850,0 785,260 870,450"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
            opacity="0.7"
          />
        </svg>

        {/* Stage Floor Reflection */}
        <div className="absolute bottom-0 inset-x-0 h-44 wcc-stage-floor border-t border-cyan-400/20 opacity-85" />
      </div>

      {/* Top Game Broadcast Bar & Host Controls */}
      <div className="relative z-30 px-3 sm:px-5 pt-2.5 pb-1.5 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-[#040714]/95 via-[#060b21]/80 to-transparent">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600/25 border border-red-500/60 text-red-200 text-[11px] font-extrabold uppercase tracking-wider shadow-[0_0_15px_rgba(239,68,68,0.25)]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            {auction?.status === 'PAUSED' ? 'PAUSED' : 'LIVE ARENA'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-white truncate">
                {room.name}
              </h1>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-indigo-500/25 border border-indigo-400/40 text-[10px] font-bold uppercase text-indigo-200">
                {room.season.name}
              </span>
            </div>
            <p className="text-[11px] text-slate-300/90 font-mono-num">
              Sold: <strong className="text-emerald-300">{auction?.soldCount || 0}</strong> • Unsold:{' '}
              <strong className="text-slate-200">{auction?.unsoldCount || 0}</strong> • Left:{' '}
              <strong className="text-amber-300">{auction?.remainingCount || 0}</strong>
              {!connected && <span className="text-red-400"> • Reconnecting...</span>}
            </p>
          </div>
        </div>

        {/* Owner / Audio / Fullscreen Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 hover:border-amber-400/50 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer transition"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-red-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen Arena'}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 hover:border-cyan-400/60 text-xs font-bold text-cyan-200 flex items-center gap-1.5 cursor-pointer transition"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">{isFullscreen ? 'Window' : 'Full Stage'}</span>
          </button>

          {isOwner && auction && auction.status !== 'COMPLETED' && (
            <>
              {auction.status === 'LIVE' ? (
                <button
                  type="button"
                  onClick={() => onOwnerAction('pause')}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/60 text-xs font-extrabold uppercase text-amber-200 flex items-center gap-1 cursor-pointer hover:bg-amber-500/30 transition"
                >
                  <Pause className="w-3.5 h-3.5" /> Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOwnerAction('resume')}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/60 text-xs font-extrabold uppercase text-emerald-200 flex items-center gap-1 cursor-pointer hover:bg-emerald-500/35 transition"
                >
                  <Play className="w-3.5 h-3.5" /> Resume
                </button>
              )}

              {currentPlayer && (
                <button
                  type="button"
                  onClick={() => onOwnerAction('hammer')}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600/35 border border-cyan-400/60 text-xs font-extrabold uppercase text-cyan-100 flex items-center gap-1 cursor-pointer hover:bg-indigo-600/50 transition"
                >
                  <Gavel className="w-3.5 h-3.5" /> Hammer Now
                </button>
              )}

              <button
                type="button"
                onClick={() => onOwnerAction('end')}
                className="px-2.5 py-1.5 rounded-lg bg-red-600/25 border border-red-500/60 text-xs font-extrabold uppercase text-red-200 flex items-center gap-1 cursor-pointer hover:bg-red-600/40 transition"
              >
                <Flag className="w-3.5 h-3.5" /> End
              </button>
            </>
          )}

          {room.status === 'COMPLETED' && (
            <button
              type="button"
              onClick={onNavigateResults}
              className="px-3 py-1.5 rounded-lg gold-gradient-btn text-slate-950 text-xs font-extrabold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" /> Results
            </button>
          )}
        </div>
      </div>

      {/* Mobile Screen Switcher (keeps mobile silky smooth without squishing 3D screens) */}
      <div className="relative z-30 lg:hidden px-3 pb-2">
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950/85 border border-indigo-400/30">
          {[
            { id: 'STAGE', label: 'Auction Stage' },
            { id: 'PROFILE', label: 'Player Stats' },
            { id: 'TEAMS', label: 'Franchises' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMobileScreen(tab.id as 'STAGE' | 'PROFILE' | 'TEAMS');
              }}
              className={`py-1.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wider cursor-pointer transition ${
                mobileScreen === tab.id
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* MAIN 3D STAGE VIEWPORT */}
      <motion.div
        animate={{
          x: `${cameraMotion.x}%`,
          y: `${cameraMotion.y}%`,
          scale: cameraMotion.scale,
        }}
        transition={{ type: 'spring', stiffness: 120, damping: 18 }}
        className="relative z-20 flex-1 px-2 sm:px-4 lg:px-6 flex flex-col justify-center"
      >
        <div className="max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-stretch">
          {/* LEFT GIANT JUMBOTRON: PLAYER PROFILE (Reference Image 1 & 3 Left Screen) */}
          <div
            className={`lg:col-span-4 flex flex-col justify-between ${
              mobileScreen === 'PROFILE' ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="lg:wcc-jumbotron-left relative rounded-2xl border-2 border-cyan-400/60 bg-gradient-to-b from-[#0b1b46]/95 via-[#071130]/95 to-[#050a1e]/95 shadow-[0_0_35px_rgba(34,211,238,0.22)] overflow-hidden p-3.5 sm:p-4">
              {/* Screen scan sweep */}
              <div className="pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-cyan-300/10 to-transparent wcc-scan-sweep" />

              {/* Jumbotron Header */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-cyan-400/30">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                  <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] text-cyan-200">
                    PLAYER PROFILE
                  </span>
                </div>
                {currentPlayer && (
                  <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                    {currentPlayer.setCode === 'MARQUEE'
                      ? 'MARQUEE SET'
                      : currentPlayer.setNumber && currentPlayer.setCode
                      ? `SET ${currentPlayer.setNumber} • ${currentPlayer.setCode}`
                      : `LOT #${currentPlayer.registerOrder || (auction?.currentOrderIndex ?? 0) + 1}`}
                  </span>
                )}
              </div>

              {currentPlayer ? (
                <motion.div
                  key={`profile-${currentPlayer.id}`}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                  className="mt-3 space-y-3"
                >
                  {/* Name & Country Header */}
                  <div className="flex items-center justify-between gap-3 bg-slate-950/75 border border-slate-700/70 rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <p className="font-display text-xl sm:text-2xl font-extrabold uppercase text-white truncate leading-tight">
                        {currentPlayer.fullName}
                      </p>
                      <p className="text-xs font-semibold text-amber-300 truncate">
                        {currentPlayer.country}
                        {currentPlayer.stateAssociation
                          ? ` • ${currentPlayer.stateAssociation}`
                          : ''}
                        {currentPlayer.age ? ` • Age ${currentPlayer.age}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="inline-block px-2 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/50 text-[10px] font-extrabold uppercase text-indigo-100">
                        {currentPlayer.isOverseas ? 'OVERSEAS' : 'INDIAN'}
                      </span>
                    </div>
                  </div>

                  {/* Specs Table (Matching Reference Left Screen Grid) */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-[#0d1c44]/90 border border-cyan-400/25 px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase tracking-widest text-cyan-300/80">
                        ROLE
                      </span>
                      <span className="font-display text-base font-extrabold uppercase text-white">
                        {formatRole(currentPlayer.playingRole)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#0d1c44]/90 border border-cyan-400/25 px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase tracking-widest text-cyan-300/80">
                        CATEGORY
                      </span>
                      <span className="font-display text-base font-extrabold uppercase text-amber-200 truncate block">
                        {currentPlayer.cuaStatus || formatCategory(currentPlayer.category)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#0d1c44]/90 border border-cyan-400/25 px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase tracking-widest text-cyan-300/80">
                        BATTING STYLE
                      </span>
                      <span className="font-semibold text-slate-100 truncate block">
                        {currentPlayer.battingStyle}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#0d1c44]/90 border border-cyan-400/25 px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase tracking-widest text-cyan-300/80">
                        BOWLING STYLE
                      </span>
                      <span className="font-semibold text-slate-100 truncate block">
                        {currentPlayer.bowlingStyle}
                      </span>
                    </div>
                  </div>

                  {/* Career Caps Strip */}
                  {(currentPlayer.testCaps !== null ||
                    currentPlayer.odiCaps !== null ||
                    currentPlayer.t20Caps !== null ||
                    currentPlayer.iplCaps !== null) && (
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      {[
                        { label: 'TEST', val: currentPlayer.testCaps },
                        { label: 'ODI', val: currentPlayer.odiCaps },
                        { label: 'T20I', val: currentPlayer.t20Caps },
                        { label: 'IPL', val: currentPlayer.iplCaps },
                      ].map((cap) => (
                        <div
                          key={cap.label}
                          className="rounded-lg bg-slate-950/85 border border-slate-700/70 py-1.5"
                        >
                          <span className="block text-[9px] font-bold tracking-wider text-slate-400">
                            {cap.label}
                          </span>
                          <span className="font-mono-num text-sm font-extrabold text-white">
                            {cap.val ?? '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Base Price & Previous Season Footer */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex-1 rounded-xl bg-gradient-to-r from-amber-500/25 to-yellow-500/15 border border-amber-400/60 px-3 py-2 flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-200">
                        BASE PRICE
                      </span>
                      <span className="font-display text-xl font-extrabold text-amber-300 font-mono-num">
                        {formatCurrency(currentPlayer.basePriceLakhs)}
                      </span>
                    </div>
                    {currentPlayer.previousTeamCode && (
                      <div className="rounded-xl bg-slate-950/90 border border-slate-700 px-2.5 py-2 flex items-center gap-1.5">
                        {prevTeamMeta && (
                          <img
                            src={prevTeamMeta.logoUrl}
                            alt={prevTeamMeta.code}
                            className="w-5 h-5 object-contain"
                          />
                        )}
                        <div className="leading-tight">
                          <span className="block text-[9px] text-slate-400 uppercase">2026</span>
                          <span className="text-[11px] font-bold text-white">
                            {currentPlayer.previousTeamCode}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="py-16 text-center text-slate-400 text-sm">
                  Awaiting next player profile...
                </div>
              )}
            </div>

            {/* LEFT WING FRANCHISE DESK (Desktop stage foreground) */}
            <div className="hidden lg:block mt-3">
              <div
                className="rounded-t-2xl border-t-2 border-x px-3 pt-2.5 pb-2 bg-gradient-to-b from-[#0f1c45]/95 to-[#060b1c]/95 shadow-2xl transition-all duration-300"
                style={{
                  borderColor: highestOnLeft ? activeColor : 'rgba(56, 189, 248, 0.35)',
                  boxShadow: highestOnLeft ? `0 0 28px ${activeColor}55` : undefined,
                }}
              >
                <div className="flex items-end justify-around gap-1">
                  {leftWingSquads.map((ts, i) => {
                    const isBidding = ts.teamId === auction?.highestBidderTeamId;
                    const isMine = ts.teamId === myMember?.team?.id;
                    return (
                      <motion.div
                        key={ts.teamId}
                        animate={isBidding ? { y: -6, scale: 1.08 } : { y: 0, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                        className="flex flex-col items-center relative"
                      >
                        {isBidding && (
                          <span
                            className="absolute -top-4 px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase text-slate-950 shadow animate-bounce"
                            style={{ backgroundColor: ts.team.primaryColor || '#facc15' }}
                          >
                            BID!
                          </span>
                        )}
                        <SuitRepAvatar
                          suitColor={i % 2 === 0 ? '#1e293b' : '#312e81'}
                          tieColor={ts.team.primaryColor}
                          active={isBidding}
                        />
                        <div
                          className={`mt-0.5 px-1.5 py-0.5 rounded-md border flex items-center gap-1 ${
                            isBidding
                              ? 'bg-slate-900 border-amber-300'
                              : isMine
                              ? 'bg-sky-950/90 border-sky-400/70'
                              : 'bg-slate-950/90 border-slate-700/70'
                          }`}
                        >
                          <img
                            src={ts.team.logoUrl}
                            alt={ts.team.code}
                            className="w-3.5 h-3.5 object-contain"
                          />
                          <span className="text-[9px] font-extrabold text-white">
                            {ts.team.code}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* CENTER STAGE: AUCTIONEER PODIUM + HERO PLAYER REVEAL */}
          <div
            className={`lg:col-span-4 flex flex-col items-center justify-between gap-2.5 ${
              mobileScreen === 'STAGE' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Stage Event Crest & Auctioneer Podium + Commentary */}
            <div className="w-full flex flex-col items-center">
              {/* Broadcast Podium + Auctioneer + Stage Hosts */}
              <div className="relative w-full flex items-end justify-center gap-2 pt-1">
                {/* Left Presenter Silhouette (Stage Presence) */}
                <svg
                  viewBox="0 0 60 110"
                  className="hidden sm:block w-11 h-20 opacity-80 drop-shadow-lg"
                >
                  <circle cx="30" cy="18" r="9" fill="#d9a886" />
                  <path d="M21 17 C22 8, 38 8, 39 17 Z" fill="#1e293b" />
                  <path d="M16 58 L20 30 L40 30 L44 58 L40 105 L32 105 L30 68 L28 105 L20 105 Z" fill="#475569" />
                  <polygon points="27,31 33,31 30,45" fill="#f8fafc" />
                </svg>

                {/* Center Auctioneer at Illuminated Podium */}
                <div className="relative flex flex-col items-center">
                  <div className="relative w-32 h-24 flex items-end justify-center">
                    <svg viewBox="0 0 120 96" className="w-full h-full drop-shadow-[0_10px_25px_rgba(0,0,0,0.85)]">
                      <defs>
                        <linearGradient id="wccPodium" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#1e3a8a" />
                          <stop offset="50%" stopColor="#312e81" />
                          <stop offset="100%" stopColor="#0f172a" />
                        </linearGradient>
                      </defs>
                      {/* Auctioneer Torso */}
                      <path
                        d="M36 56 C36 40, 46 36, 60 36 C74 36, 84 40, 84 56 Z"
                        fill="#0f172a"
                        stroke="#475569"
                        strokeWidth="1"
                      />
                      <polygon points="54,37 66,37 60,53" fill="#f8fafc" />
                      <polygon points="58.5,38 61.5,38 61,52 59,52" fill="#ef4444" />
                      <circle cx="60" cy="22" r="10.5" fill="#e2b494" />
                      <path d="M49.5 21 C50 11, 70 11, 70.5 21 C67 15, 53 15, 49.5 21 Z" fill="#0f172a" />
                      {/* Podium Stand */}
                      <path
                        d="M22 54 L98 54 L90 94 L30 94 Z"
                        fill="url(#wccPodium)"
                        stroke="#38bdf8"
                        strokeWidth="2"
                      />
                      <rect x="40" y="64" width="40" height="14" rx="3" fill="#020617" stroke="#facc15" strokeWidth="1" />
                      <text
                        x="60"
                        y="74"
                        textAnchor="middle"
                        fill="#fde047"
                        fontSize="7"
                        fontWeight="800"
                        fontFamily="Barlow Condensed, sans-serif"
                      >
                        AUCTION DRAMA
                      </text>
                    </svg>

                    {/* Animated Gavel */}
                    <motion.svg
                      viewBox="0 0 40 40"
                      className="absolute right-2 bottom-9 w-8 h-8 origin-bottom-right"
                      animate={
                        stageStatus === 'HAMMER_SOLD' || stageStatus === 'HAMMER_UNSOLD'
                          ? { rotate: [-40, 22, -12, 18, 0] }
                          : (auction?.currentBidLakhs || 0) > 0
                          ? { rotate: [0, -18, 0] }
                          : { rotate: 0 }
                      }
                      transition={{ duration: 0.45 }}
                    >
                      <rect x="14" y="20" width="20" height="4" rx="2" fill="#facc15" transform="rotate(-35 20 22)" />
                      <rect
                        x="8"
                        y="8"
                        width="12"
                        height="7"
                        rx="2"
                        fill="#b45309"
                        stroke="#fef08a"
                        strokeWidth="1"
                        transform="rotate(-35 14 11)"
                      />
                    </motion.svg>
                  </div>
                </div>

                {/* Right Presenter Silhouette */}
                <svg
                  viewBox="0 0 60 110"
                  className="hidden sm:block w-11 h-20 opacity-80 drop-shadow-lg"
                >
                  <circle cx="30" cy="18" r="9" fill="#d9a886" />
                  <path d="M19 20 C19 9, 41 9, 41 26 L38 26 L36 16 L24 16 L22 26 Z" fill="#0f172a" />
                  <path d="M18 30 L42 30 L44 104 L16 104 Z" fill="#312e81" />
                  <rect x="20" y="48" width="16" height="18" rx="2" fill="#db2777" opacity="0.9" />
                </svg>
              </div>

              {/* Auctioneer Live Callout Banner */}
              <motion.div
                key={auctioneerCallout}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full rounded-xl bg-slate-950/90 border border-cyan-400/40 px-3.5 py-2 text-center shadow-lg"
              >
                <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-snug">
                  “{auctioneerCallout}”
                </p>
              </motion.div>
            </div>

            {/* HERO CENTERPIECE: PLAYER REVEAL CARD */}
            <div className="w-full flex-1 flex items-center justify-center py-1">
              <AnimatePresence mode="wait">
                {currentPlayer ? (
                  <motion.div
                    key={currentPlayer.id}
                    initial={{ scale: 0.72, y: 36, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    exit={{ scale: 0.85, y: -24, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 210, damping: 20 }}
                    className="relative w-full max-w-[330px]"
                  >
                    {/* Dynamic Spotlight Aura */}
                    <div
                      className="pointer-events-none absolute -inset-3 rounded-3xl blur-2xl opacity-55 transition-colors duration-500"
                      style={{
                        background: highestTeam
                          ? `radial-gradient(circle, ${highestTeam.primaryColor}, transparent 70%)`
                          : `radial-gradient(circle, ${roleTheme.glow}, transparent 70%)`,
                      }}
                    />

                    {/* Collectible Game Card Frame */}
                    <div
                      className={`relative rounded-3xl p-[2px] bg-gradient-to-br ${roleTheme.border} shadow-2xl`}
                    >
                      <div className="relative rounded-[22px] bg-gradient-to-b from-[#111c44] via-[#091029] to-[#050816] px-4 pt-3 pb-4 flex flex-col items-center overflow-hidden">
                        {/* Diagonal Stadium Streak */}
                        <div className="pointer-events-none absolute -right-12 -top-12 w-40 h-40 rounded-full bg-fuchsia-500/15 blur-2xl" />

                        {/* Card Top Badges */}
                        <div className="w-full flex items-center justify-between gap-2 mb-2.5 relative z-10">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wider ${roleTheme.badge}`}
                          >
                            {formatRole(currentPlayer.playingRole)}
                          </span>
                          <div className="flex items-center gap-1">
                            {currentPlayer.isMarquee && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                                <Sparkles className="w-3 h-3" /> MARQUEE
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-700 text-[10px] font-bold uppercase text-slate-200">
                              #{currentPlayer.registerOrder || currentPlayer.setNumber || (auction?.currentOrderIndex ?? 0) + 1}
                            </span>
                          </div>
                        </div>

                        {/* Large Player Photo / Portrait */}
                        <div className="relative z-10 flex justify-center">
                          <PlayerAvatar
                            player={currentPlayer}
                            size="xl"
                            className="border-2 border-amber-300/80 shadow-[0_12px_35px_rgba(0,0,0,0.85)]"
                          />
                        </div>

                        {/* Bold Game Nameplate */}
                        <div className="mt-3 w-full text-center relative z-10">
                          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none truncate">
                            {currentPlayer.fullName}
                          </h2>
                          <p className="mt-1 text-xs font-bold uppercase tracking-widest text-amber-300">
                            {currentPlayer.country}
                            {currentPlayer.age ? ` • ${currentPlayer.age} YRS` : ''}
                          </p>
                        </div>

                        {/* Base Price Pill */}
                        <div className="mt-2.5 w-full rounded-xl bg-slate-950/90 border border-slate-700/80 px-3 py-1.5 flex items-center justify-between text-xs relative z-10">
                          <span className="font-bold uppercase tracking-wider text-slate-400">
                            Base Reserve
                          </span>
                          <span className="font-mono-num font-extrabold text-amber-300">
                            {formatCurrency(currentPlayer.basePriceLakhs)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="waiting-lot"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="rounded-3xl border border-cyan-400/35 bg-slate-950/85 px-8 py-12 text-center space-y-2 shadow-2xl"
                  >
                    <Gavel className="w-10 h-10 text-amber-400 mx-auto animate-bounce" />
                    <p className="font-display text-2xl font-extrabold uppercase tracking-wider text-white">
                      NEXT LOT APPROACHING
                    </p>
                    <p className="text-xs text-slate-400">
                      Stand by for the next player reveal on stage...
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* RIGHT GIANT JUMBOTRON: FRANCHISE SUMMARY (Reference Image 3 Right Screen) */}
          <div
            className={`lg:col-span-4 flex flex-col justify-between ${
              mobileScreen === 'TEAMS' ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="lg:wcc-jumbotron-right relative rounded-2xl border-2 border-cyan-400/60 bg-gradient-to-b from-[#0b1b46]/95 via-[#071130]/95 to-[#050a1e]/95 shadow-[0_0_35px_rgba(34,211,238,0.22)] overflow-hidden p-3 sm:p-4">
              <div className="pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-indigo-300/10 to-transparent wcc-scan-sweep" />

              {/* Jumbotron Header */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-cyan-400/30">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_#facc15]" />
                  <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] text-cyan-200">
                    FRANCHISE SUMMARY
                  </span>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  MAX {room.settings.maxSquadSize} • OS {room.settings.maxOverseas}
                </span>
              </div>

              {/* Column Labels */}
              <div className="grid grid-cols-12 gap-1 px-2 pt-2 pb-1 text-[9px] font-extrabold uppercase tracking-wider text-cyan-300/80">
                <span className="col-span-5">TEAM</span>
                <span className="col-span-3 text-right">PURSE</span>
                <span className="col-span-2 text-center">OS</span>
                <span className="col-span-2 text-right">SQUAD</span>
              </div>

              {/* 10 Franchise Rows */}
              <div className="space-y-1 max-h-[360px] overflow-y-auto pr-0.5">
                {auction?.teamSquads.map((ts) => {
                  const isLeading = ts.teamId === auction.highestBidderTeamId;
                  const isMine = ts.teamId === myMember?.team?.id;
                  const justWon =
                    lotResult?.status === 'SOLD' &&
                    lotResult.winningTeam?.id === ts.teamId;

                  return (
                    <motion.div
                      key={ts.teamId}
                      animate={
                        isLeading || justWon ? { scale: 1.015 } : { scale: 1 }
                      }
                      onClick={() => {
                        soundEngine.playClick();
                        setHubTab('SQUADS');
                        setHubOpen(true);
                      }}
                      className={`grid grid-cols-12 gap-1 items-center px-2 py-1 rounded-lg border text-xs cursor-pointer transition ${
                        isLeading
                          ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_15px_rgba(250,204,21,0.3)]'
                          : isMine
                          ? 'bg-sky-500/15 border-sky-400/60'
                          : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-600'
                      }`}
                    >
                      <div className="col-span-5 flex items-center gap-1.5 min-w-0">
                        <img
                          src={ts.team.logoUrl}
                          alt={ts.team.code}
                          className="w-5 h-5 object-contain shrink-0"
                        />
                        <span className="font-display text-sm font-extrabold uppercase text-white truncate">
                          {ts.team.code}
                        </span>
                        {isLeading && (
                          <span className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[8px] font-extrabold uppercase">
                            BID
                          </span>
                        )}
                        {isMine && !isLeading && (
                          <span className="px-1 py-0.2 rounded bg-sky-400/25 text-sky-300 text-[8px] font-extrabold uppercase">
                            YOU
                          </span>
                        )}
                      </div>
                      <span className="col-span-3 text-right font-mono-num text-[11px] font-bold text-emerald-300">
                        {formatCurrencyCompact(ts.purseRemainingLakhs)}
                      </span>
                      <span className="col-span-2 text-center font-mono-num text-[11px] text-sky-300">
                        {ts.overseasCount}/{room.settings.maxOverseas}
                      </span>
                      <span className="col-span-2 text-right font-mono-num text-[11px] font-bold text-slate-200">
                        {ts.playersCount}/{room.settings.maxSquadSize}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT WING FRANCHISE DESK (Desktop stage foreground) */}
            <div className="hidden lg:block mt-3">
              <div
                className="rounded-t-2xl border-t-2 border-x px-3 pt-2.5 pb-2 bg-gradient-to-b from-[#0f1c45]/95 to-[#060b1c]/95 shadow-2xl transition-all duration-300"
                style={{
                  borderColor: highestOnRight ? activeColor : 'rgba(168, 85, 247, 0.35)',
                  boxShadow: highestOnRight ? `0 0 28px ${activeColor}55` : undefined,
                }}
              >
                <div className="flex items-end justify-around gap-1">
                  {rightWingSquads.map((ts, i) => {
                    const isBidding = ts.teamId === auction?.highestBidderTeamId;
                    const isMine = ts.teamId === myMember?.team?.id;
                    return (
                      <motion.div
                        key={ts.teamId}
                        animate={isBidding ? { y: -6, scale: 1.08 } : { y: 0, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                        className="flex flex-col items-center relative"
                      >
                        {isBidding && (
                          <span
                            className="absolute -top-4 px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase text-slate-950 shadow animate-bounce"
                            style={{ backgroundColor: ts.team.primaryColor || '#facc15' }}
                          >
                            BID!
                          </span>
                        )}
                        <SuitRepAvatar
                          suitColor={i % 2 === 0 ? '#334155' : '#1e1b4b'}
                          tieColor={ts.team.primaryColor}
                          active={isBidding}
                        />
                        <div
                          className={`mt-0.5 px-1.5 py-0.5 rounded-md border flex items-center gap-1 ${
                            isBidding
                              ? 'bg-slate-900 border-amber-300'
                              : isMine
                              ? 'bg-sky-950/90 border-sky-400/70'
                              : 'bg-slate-950/90 border-slate-700/70'
                          }`}
                        >
                          <img
                            src={ts.team.logoUrl}
                            alt={ts.team.code}
                            className="w-3.5 h-3.5 object-contain"
                          />
                          <span className="text-[9px] font-extrabold text-white">
                            {ts.team.code}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* BOTTOM GAMING HUD BAR (Matching Reference Image 1 & 3 Bottom Arcade Bar) */}
      <div className="relative z-30 mt-2 border-t-2 border-cyan-400/45 bg-gradient-to-b from-[#0a1333]/95 via-[#070d24]/98 to-[#040714] shadow-[0_-12px_40px_rgba(0,0,0,0.85)]">
        {/* Live Countdown Progress Bar */}
        <div className="h-1.5 w-full bg-slate-950">
          <div
            className={`h-full transition-all duration-200 ${
              secondsLeft <= 5
                ? 'bg-gradient-to-r from-red-600 via-rose-400 to-red-500'
                : 'bg-gradient-to-r from-cyan-400 via-amber-400 to-yellow-300'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>

        {/* Floating Bid Notification Toast & Error */}
        <div className="relative max-w-[1600px] mx-auto px-3 sm:px-5">
          <AnimatePresence>
            {bidToast && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="absolute -top-9 right-4 px-3 py-1 rounded-full bg-emerald-500/90 text-slate-950 text-xs font-extrabold uppercase tracking-wider shadow-lg"
              >
                {bidToast}
              </motion.div>
            )}
          </AnimatePresence>
          {bidError && (
            <div className="mt-2 p-2 rounded-lg bg-red-500/20 border border-red-400/60 text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              {bidError}
            </div>
          )}
        </div>

        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 sm:py-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-3 items-center">
          {/* 1. LEFT: TEAM WALLET + AUCTION HUB BUTTON */}
          <div className="md:col-span-3 flex items-center justify-between md:justify-start gap-2.5">
            {myMember?.team && myTeamSquad ? (
              <div className="flex items-center gap-2.5 bg-slate-950/90 border border-indigo-400/40 rounded-xl px-3 py-2 flex-1 md:flex-initial min-w-0">
                <img
                  src={myMember.team.logoUrl}
                  alt={myMember.team.code}
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <Wallet className="w-3 h-3" /> BAL:{' '}
                    <span className="text-emerald-300 font-mono-num text-xs">
                      {formatCurrencyCompact(myTeamSquad.purseRemainingLakhs)}
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-300 font-mono-num truncate">
                    {myMember.team.code} •{' '}
                    {myTeamSquad.availableSlots ??
                      Math.max(0, room.settings.maxSquadSize - myTeamSquad.playersCount)}{' '}
                    Slots •{' '}
                    {myTeamSquad.availableOverseasSlots ??
                      Math.max(0, room.settings.maxOverseas - myTeamSquad.overseasCount)}{' '}
                    OS
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-slate-950/90 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold uppercase text-slate-300">
                Spectator Mode
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setHubOpen(true);
              }}
              className="px-3 py-2.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 border border-cyan-400/60 text-white font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer shrink-0 transition"
            >
              <LayoutGrid className="w-4 h-4 text-cyan-300" />
              AUCTION HUB
            </button>
          </div>

          {/* 2. CENTER: CURRENT BID + COUNTDOWN + BID BY FRANCHISE */}
          <div className="md:col-span-6 grid grid-cols-12 gap-2 items-center">
            {/* Current Bid Plaque */}
            <div className="col-span-7 sm:col-span-6 rounded-xl bg-gradient-to-b from-amber-500/25 to-orange-600/20 border-2 border-amber-400/80 px-3 py-1.5 text-center shadow-[0_0_24px_rgba(245,158,11,0.3)]">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-widest">
                <span className="text-amber-200">
                  {highestTeam ? 'CURRENT BID' : 'OPENING BASE'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-num ${
                    secondsLeft <= 5
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-slate-950/90 text-amber-300 border border-amber-400/40'
                  }`}
                >
                  <Clock className="w-3 h-3" /> {secondsLeft}s
                </span>
              </div>
              <motion.div
                key={auction?.currentBidLakhs || currentPlayer?.basePriceLakhs || 0}
                initial={{ scale: 0.82, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                className="font-display text-2xl sm:text-3xl font-extrabold gold-shimmer-text font-mono-num leading-tight mt-0.5"
              >
                {currentPlayer
                  ? auction?.currentBidLakhs
                    ? formatCurrency(auction.currentBidLakhs)
                    : formatCurrency(currentPlayer.basePriceLakhs)
                  : '—'}
              </motion.div>
            </div>

            {/* BID BY TEAM Plaque */}
            <div className="col-span-5 sm:col-span-6 rounded-xl bg-slate-950/90 border border-slate-700/90 px-3 py-1.5 flex items-center justify-center min-h-[62px]">
              {highestTeam ? (
                <motion.div
                  key={highestTeam.id}
                  initial={{ scale: 0.88, opacity: 0.5 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <div
                    className="w-10 h-10 rounded-lg p-1 flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${highestTeam.primaryColor}22`,
                      borderColor: highestTeam.primaryColor,
                    }}
                  >
                    <img
                      src={highestTeam.logoUrl}
                      alt={highestTeam.code}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9px] font-extrabold uppercase tracking-[0.2em] text-slate-400">
                      BID BY
                    </span>
                    <span className="font-display text-lg sm:text-xl font-extrabold uppercase text-white truncate block leading-none">
                      {highestTeam.code}
                    </span>
                  </div>
                </motion.div>
              ) : (
                <div className="text-center">
                  <span className="block text-[9px] font-extrabold uppercase tracking-[0.2em] text-slate-500">
                    BID BY
                  </span>
                  <span className="font-display text-sm font-bold uppercase text-slate-400">
                    NO BIDS YET
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 3. RIGHT: BIG TACTILE BID ACTION BUTTON */}
          <div className="md:col-span-3 flex flex-col items-stretch justify-center">
            {myMember?.team ? (
              <>
                <button
                  type="button"
                  disabled={!canBid}
                  onClick={onPlaceBid}
                  className="w-full py-3 px-4 rounded-xl gold-gradient-btn text-slate-950 font-display text-lg sm:text-xl font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer transition active:scale-95 shadow-[0_0_25px_rgba(250,204,21,0.4)]"
                >
                  <Gavel className="w-5 h-5" />
                  {bidding
                    ? 'PLACING BID...'
                    : canBid && auction
                    ? `BID ${formatCurrencyCompact(auction.nextBidLakhs)}`
                    : bidBlockReason || 'BID UNAVAILABLE'}
                </button>
                {auction && currentPlayer && (
                  <p className="mt-1 text-[10px] text-center text-slate-300/80 font-mono-num">
                    Increment: +{formatCurrencyCompact(room.settings.bidIncrementLakhs)} • Next:{' '}
                    {formatCurrencyCompact(auction.nextBidLakhs)}
                  </p>
                )}
              </>
            ) : (
              <div className="rounded-xl bg-slate-900/90 border border-slate-700 py-3 px-4 text-center text-xs font-bold uppercase tracking-wider text-slate-400">
                Watching Live Broadcast
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AUCTION HUB DRAWER (Preserves Squads, Player Pool, Live Feed & Room Members / Kick) */}
      <AnimatePresence>
        {hubOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
            onClick={() => setHubOpen(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl h-full bg-[#070b1d] border-l-2 border-cyan-400/50 p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-cyan-300">
                    CONTROL CENTER
                  </p>
                  <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                    AUCTION HUB
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setHubOpen(false);
                  }}
                  className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Hub Tabs */}
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
                {[
                  { id: 'SQUADS', label: 'Squads' },
                  { id: 'POOL', label: 'Pool' },
                  { id: 'FEED', label: 'Feed' },
                  { id: 'MEMBERS', label: `Members (${room.members.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setHubTab(t.id as 'SQUADS' | 'POOL' | 'FEED' | 'MEMBERS');
                    }}
                    className={`py-2 px-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider cursor-pointer transition ${
                      hubTab === t.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {hubTab === 'SQUADS' && auction && (
                <SquadPanel
                  teamSquads={auction.teamSquads}
                  maxSquadSize={room.settings.maxSquadSize}
                  maxOverseas={room.settings.maxOverseas}
                  defaultTeamId={myMember?.team?.id}
                />
              )}

              {hubTab === 'POOL' && auction && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={poolSearch}
                      onChange={(e) => onPoolSearchChange(e.target.value)}
                      placeholder="Search player or country..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={poolRoleFilter}
                      onChange={(e) => onPoolRoleFilterChange(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                    >
                      <option value="ALL">All Roles</option>
                      <option value="BATTER">Batters</option>
                      <option value="BOWLER">Bowlers</option>
                      <option value="ALL_ROUNDER">All-Rounders</option>
                      <option value="WICKETKEEPER">Wicketkeepers</option>
                    </select>
                    <select
                      value={poolCatFilter}
                      onChange={(e) => onPoolCatFilterChange(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                    >
                      <option value="ALL">All Categories</option>
                      <option value="MARQUEE">★ Marquee Players (All)</option>
                      <option value="MARQUEE_INDIAN">★ Indian Marquee Players</option>
                      <option value="MARQUEE_OVERSEAS">★ Overseas Marquee Players</option>
                      <option value="CAPPED_INDIAN">Capped Indian</option>
                      <option value="UNCAPPED_INDIAN">Uncapped Indian</option>
                      <option value="OVERSEAS">Overseas</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    {filteredPool.map((ap) => (
                      <div
                        key={ap.id}
                        className={`rounded-lg px-3 py-2 border text-xs flex items-center justify-between gap-2 ${
                          ap.status === 'ACTIVE'
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-slate-950/75 border-slate-800/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {ap.player.registerOrder && ap.player.registerOrder > 0
                              ? `#${ap.player.registerOrder} `
                              : ''}
                            {ap.player.fullName}
                            {ap.player.isMarquee && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                                MARQUEE
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {ap.player.country} • {formatRole(ap.player.playingRole)} • Base{' '}
                            {formatCurrencyCompact(ap.player.basePriceLakhs)}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                            ap.status === 'SOLD'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : ap.status === 'UNSOLD'
                              ? 'bg-slate-800 text-slate-400'
                              : ap.status === 'ACTIVE'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-900 text-slate-300'
                          }`}
                        >
                          {ap.status === 'SOLD' && ap.winningTeam
                            ? `${ap.winningTeam.code} ${formatCurrencyCompact(ap.finalBidLakhs)}`
                            : ap.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hubTab === 'FEED' && (
                <div className="space-y-2">
                  {roomState.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg bg-slate-950/80 border border-slate-800/80 px-3 py-2 text-xs"
                    >
                      <p className="text-slate-200">{ev.message}</p>
                      <span className="text-[10px] text-slate-500">
                        {new Date(ev.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {hubTab === 'MEMBERS' && (
                <div className="space-y-2">
                  <h3 className="font-display text-base font-bold uppercase text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400" />
                    CONNECTED PARTICIPANTS ({room.members.length})
                  </h3>
                  {room.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            m.connectionStatus === 'CONNECTED'
                              ? 'bg-emerald-400'
                              : 'bg-slate-500'
                          }`}
                        />
                        <span className="font-semibold text-white truncate">{m.displayName}</span>
                        {m.team && (
                          <span className="text-[10px] font-bold text-amber-300">
                            ({m.team.code})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.isOwner && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />}
                        {isOwner && !m.isOwner && (
                          <button
                            type="button"
                            onClick={() => onKickLive(m.userId)}
                            title={`Kick ${m.displayName}`}
                            className="p-1 rounded text-red-400 hover:bg-red-500/15 cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
