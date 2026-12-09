import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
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
import {
  BallroomCameraMode,
  Wcc3AuctionBallroom3D,
} from './Wcc3AuctionBallroom3D';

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

const ROLE_RIBBON: Record<string, { bg: string; label: string }> = {
  BATTER: { bg: 'from-amber-400 to-orange-500', label: 'BATSMAN' },
  BOWLER: { bg: 'from-sky-400 to-indigo-500', label: 'BOWLER' },
  ALL_ROUNDER: { bg: 'from-fuchsia-500 to-purple-600', label: 'ALL-ROUNDER' },
  WICKETKEEPER: { bg: 'from-emerald-400 to-teal-500', label: 'WICKETKEEPER' },
};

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
  const [mobilePanel, setMobilePanel] = useState<'PLAYER' | 'TEAMS'>('PLAYER');
  const [cameraMode, setCameraMode] = useState<BallroomCameraMode>('AUTO');
  const [bidFlashKey, setBidFlashKey] = useState(0);

  // Reveal sound when a new player enters
  useEffect(() => {
    if (!currentPlayer?.id) {
      lastPlayerIdRef.current = null;
      return;
    }
    if (lastPlayerIdRef.current !== currentPlayer.id) {
      lastPlayerIdRef.current = currentPlayer.id;
      soundEngine.playPlayerReveal();
    }
  }, [currentPlayer?.id]);

  useEffect(() => {
    if (lastBidSeq > 0) {
      setBidFlashKey((k) => k + 1);
    }
  }, [lastBidSeq]);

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
      // ignore
    }
  };

  const highestTeam: Team | null = auction?.highestBidderTeam || null;
  const activeColor = highestTeam?.primaryColor || '#facc15';
  const roleRibbon =
    (currentPlayer && ROLE_RIBBON[currentPlayer.playingRole]) || ROLE_RIBBON.BATTER;

  const auctioneerLine = useMemo(() => {
    if (lotResult?.status === 'SOLD' && lotResult.winningTeam) {
      return `SOLD! ${lotResult.player.fullName} joins ${lotResult.winningTeam.name} for ${formatCurrency(lotResult.amountLakhs)}!`;
    }
    if (lotResult?.status === 'UNSOLD') {
      return `Going once, twice... ${lotResult.player.fullName} goes UNSOLD.`;
    }
    if (auction?.status === 'PAUSED') {
      return 'Auction paused by host. Stand by at your franchise tables.';
    }
    if (currentPlayer && highestTeam && (auction?.currentBidLakhs || 0) > 0) {
      return `Bid raised to ${formatCurrency(auction?.currentBidLakhs)} by ${highestTeam.name}!`;
    }
    if (currentPlayer) {
      return `Now on stage: ${currentPlayer.fullName} • Base ${formatCurrency(currentPlayer.basePriceLakhs)}.`;
    }
    return 'Preparing next player entrance on stage...';
  }, [lotResult, auction?.status, auction?.currentBidLakhs, currentPlayer, highestTeam]);

  const prevTeamMeta = currentPlayer?.previousTeamCode
    ? IPL_TEAMS_META.find((t) => t.code === currentPlayer.previousTeamCode)
    : null;

  const lotDisplayNumber =
    currentPlayer?.registerOrder || (auction?.currentOrderIndex ?? 0) + 1;

  // Radial timer circumference
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (timerPct / 100) * circumference;

  return (
    <div
      ref={stageRef}
      className="relative w-full min-h-[calc(100vh-4rem)] bg-[#110324] text-white flex flex-col justify-between overflow-hidden select-none"
    >
      {/* REAL 3D WCC3 AUCTION BALLROOM BACKGROUND */}
      <Wcc3AuctionBallroom3D
        teamSquads={auction?.teamSquads || []}
        highestBidderTeamId={auction?.highestBidderTeamId || null}
        currentPlayerId={currentPlayer?.id || null}
        lastBidSeq={lastBidSeq}
        secondsLeft={secondsLeft}
        isLive={auction?.status === 'LIVE'}
        lotResultStatus={lotResult?.status || null}
        cameraMode={cameraMode}
      />

      {/* WCC3 Diagonal Purple/Magenta/Gold Energy Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(105deg, rgba(20,5,44,0.78) 0%, rgba(16,4,36,0.22) 38%, rgba(16,4,36,0.18) 65%, rgba(20,5,44,0.75) 100%)',
        }}
      />

      {/* TOP WCC3 GAME CHROME BAR */}
      <div className="relative z-20 px-3 sm:px-5 pt-2.5 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Skewed Event Badge & Commentary */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="-skew-x-12 bg-gradient-to-r from-fuchsia-600 to-purple-700 border-l-4 border-yellow-400 px-3 py-1 shadow-[0_0_20px_rgba(236,72,153,0.45)] flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 skew-x-12 text-yellow-300 animate-pulse" />
            <span className="skew-x-12 font-display text-xs font-extrabold uppercase tracking-widest text-white">
              {auction?.status === 'PAUSED' ? 'PAUSED' : 'LIVE AUCTION'}
            </span>
          </div>

          <div className="-skew-x-12 bg-[#1a0838]/90 border border-purple-400/40 px-3 py-1 flex items-center gap-2">
            <span className="skew-x-12 font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-yellow-300">
              {room.name}
            </span>
            <span className="skew-x-12 text-[11px] font-mono-num text-purple-200 hidden sm:inline">
              • SOLD {auction?.soldCount || 0} • LEFT {auction?.remainingCount || 0}
              {!connected && ' • SYNCING'}
            </span>
          </div>

          {/* Live Auctioneer Callout Pill */}
          <motion.div
            key={auctioneerLine}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className="hidden xl:flex -skew-x-12 bg-black/55 border border-yellow-400/40 px-3.5 py-1 max-w-md"
          >
            <span className="skew-x-12 text-xs font-semibold text-amber-100 truncate">
              {auctioneerLine}
            </span>
          </motion.div>
        </div>

        {/* Right: Camera Selector + Audio + Full Stage + Host Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Camera Angle Switcher */}
          <div className="hidden md:flex items-center bg-[#150630]/90 border border-purple-400/35 p-0.5 rounded-sm">
            <Camera className="w-3.5 h-3.5 text-yellow-300 mx-1.5" />
            {(['AUTO', 'STAGE', 'TABLE', 'PODIUM'] as BallroomCameraMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCameraMode(mode);
                }}
                className={`px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition ${
                  cameraMode === mode
                    ? 'bg-yellow-400 text-slate-950'
                    : 'text-purple-200 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="px-2.5 py-1.5 bg-[#1b083d]/90 border border-purple-400/40 hover:border-yellow-400 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-yellow-300" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            className="px-2.5 py-1.5 bg-[#1b083d]/90 border border-purple-400/40 hover:border-yellow-400 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          {isOwner && auction && auction.status !== 'COMPLETED' && (
            <>
              {auction.status === 'LIVE' ? (
                <button
                  type="button"
                  onClick={() => onOwnerAction('pause')}
                  className="px-2.5 py-1.5 bg-amber-400 text-slate-950 text-xs font-extrabold uppercase flex items-center gap-1 cursor-pointer hover:bg-yellow-300"
                >
                  <Pause className="w-3.5 h-3.5" /> Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOwnerAction('resume')}
                  className="px-2.5 py-1.5 bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase flex items-center gap-1 cursor-pointer hover:bg-emerald-300"
                >
                  <Play className="w-3.5 h-3.5" /> Resume
                </button>
              )}

              {currentPlayer && (
                <button
                  type="button"
                  onClick={() => onOwnerAction('hammer')}
                  className="px-2.5 py-1.5 bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-extrabold uppercase flex items-center gap-1 cursor-pointer"
                >
                  <Gavel className="w-3.5 h-3.5" /> Hammer
                </button>
              )}

              <button
                type="button"
                onClick={() => onOwnerAction('end')}
                className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold uppercase flex items-center gap-1 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" /> End
              </button>
            </>
          )}

          {room.status === 'COMPLETED' && (
            <button
              type="button"
              onClick={onNavigateResults}
              className="px-3 py-1.5 bg-yellow-400 text-slate-950 text-xs font-extrabold uppercase flex items-center gap-1 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" /> Results
            </button>
          )}
        </div>
      </div>

      {/* MOBILE TOGGLE BAR (Player Focus vs Team Purses) */}
      <div className="relative z-20 lg:hidden px-3 pt-2">
        <div className="grid grid-cols-2 gap-1.5 bg-[#190638]/90 border border-purple-400/40 p-1">
          {(['PLAYER', 'TEAMS'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setMobilePanel(t)}
              className={`py-1.5 text-xs font-extrabold uppercase tracking-wider cursor-pointer ${
                mobilePanel === t
                  ? 'bg-yellow-400 text-slate-950'
                  : 'text-purple-200'
              }`}
            >
              {t === 'PLAYER' ? 'Player On Stage' : 'Franchise Purses'}
            </button>
          ))}
        </div>
      </div>

      {/* MIDDLE OVERLAY: LEFT PLAYER HERO SPOTLIGHT + OPEN 3D BALLROOM CENTER + RIGHT WCC3 PURSE STRIP */}
      <div className="relative z-20 flex-1 px-3 sm:px-5 py-2 flex items-center justify-between gap-4 pointer-events-none">
        {/* LEFT HERO PLAYER PRESENTATION (Main Visual Focus — Real Photo + WCC3 Purple-Gold Frame) */}
        <div
          className={`pointer-events-auto w-full lg:w-[465px] xl:w-[505px] ${
            mobilePanel === 'PLAYER' ? 'block' : 'hidden lg:block'
          }`}
        >
          <AnimatePresence mode="wait">
            {currentPlayer ? (
              <motion.div
                key={currentPlayer.id}
                initial={{ opacity: 0, x: -48, scale: 0.92 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 32, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                className="relative"
              >
                {/* Top Skewed Lot & Role Ribbons */}
                <div className="flex items-center gap-2 mb-1.5 pl-1">
                  <span
                    className={`-skew-x-12 px-3 py-0.5 bg-gradient-to-r ${roleRibbon.bg} text-white font-display text-xs font-extrabold uppercase tracking-widest shadow-lg`}
                  >
                    <span className="inline-block skew-x-12">{roleRibbon.label}</span>
                  </span>
                  <span className="-skew-x-12 px-2.5 py-0.5 bg-yellow-400 text-slate-950 font-display text-xs font-extrabold uppercase tracking-wider">
                    <span className="inline-block skew-x-12">
                      {currentPlayer.setCode === 'MARQUEE'
                        ? 'MARQUEE SET'
                        : currentPlayer.setNumber && currentPlayer.setCode
                        ? `SET ${currentPlayer.setNumber} • ${currentPlayer.setCode}`
                        : `LOT #${lotDisplayNumber}`}
                    </span>
                  </span>
                  {currentPlayer.isMarquee && (
                    <span className="-skew-x-12 px-2 py-0.5 bg-fuchsia-600 text-white font-display text-xs font-extrabold uppercase flex items-center gap-1">
                      <Sparkles className="w-3 h-3 skew-x-12 text-yellow-300" />
                      <span className="skew-x-12">STAR</span>
                    </span>
                  )}
                </div>

                {/* WCC3 Angular Purple-Gold Player Frame */}
                <div
                  className="relative bg-gradient-to-br from-[#2b0b59]/92 via-[#170636]/94 to-[#0d0420]/96 border-l-4 border-yellow-400 shadow-[0_20px_55px_rgba(0,0,0,0.85)] overflow-hidden"
                  style={{
                    clipPath: 'polygon(0 0, 96% 0, 100% 10%, 100% 100%, 3% 100%, 0 92%)',
                  }}
                >
                  {/* Diagonal Magenta/Gold Energy Streak */}
                  <div
                    className="pointer-events-none absolute -right-10 -top-10 w-56 h-56 opacity-30 rotate-12"
                    style={{
                      background:
                        'linear-gradient(135deg, #ec4899 0%, #facc15 50%, transparent 75%)',
                    }}
                  />

                  <div className="p-3 sm:p-4 flex flex-col sm:flex-row items-center sm:items-stretch gap-3.5 relative z-10">
                    {/* REAL PLAYER PHOTOGRAPH */}
                    <div className="relative shrink-0">
                      <div
                        className="absolute -inset-1.5 blur-md opacity-75"
                        style={{
                          background: `linear-gradient(160deg, ${activeColor}, #ec4899)`,
                        }}
                      />
                      <PlayerAvatar
                        player={currentPlayer}
                        size="hero"
                        className="relative z-10 !rounded-none border-2 border-yellow-400"
                      />
                      <div className="absolute bottom-2 left-2 right-2 z-20 -skew-x-12 bg-black/80 border border-yellow-400/70 px-2 py-0.5 text-center">
                        <span className="skew-x-12 block text-[10px] font-extrabold uppercase tracking-widest text-yellow-300">
                          {currentPlayer.country}
                          {currentPlayer.age ? ` • ${currentPlayer.age} YRS` : ''}
                        </span>
                      </div>
                    </div>

                    {/* Player Nameplate & Game Stats */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 w-full">
                      <div>
                        <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-white leading-[0.95] drop-shadow">
                          {currentPlayer.fullName}
                        </h2>
                        <p className="mt-1 text-xs font-bold uppercase tracking-wider text-fuchsia-300">
                          {currentPlayer.cuaStatus || formatCategory(currentPlayer.category)}
                          {currentPlayer.stateAssociation
                            ? ` • ${currentPlayer.stateAssociation}`
                            : ''}
                        </p>
                      </div>

                      {/* Angular Stat Bars */}
                      <div className="space-y-1.5 text-xs">
                        <div className="bg-[#12042b]/90 border-l-2 border-fuchsia-400 px-2.5 py-1 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
                            BAT
                          </span>
                          <span className="font-bold text-white truncate">
                            {currentPlayer.battingStyle}
                          </span>
                        </div>
                        <div className="bg-[#12042b]/90 border-l-2 border-cyan-400 px-2.5 py-1 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
                            BOWL
                          </span>
                          <span className="font-bold text-white truncate">
                            {currentPlayer.bowlingStyle}
                          </span>
                        </div>
                      </div>

                      {/* Career Caps */}
                      {(currentPlayer.testCaps !== null ||
                        currentPlayer.odiCaps !== null ||
                        currentPlayer.t20Caps !== null ||
                        currentPlayer.iplCaps !== null) && (
                        <div className="grid grid-cols-4 gap-1 text-center">
                          {[
                            { l: 'TEST', v: currentPlayer.testCaps },
                            { l: 'ODI', v: currentPlayer.odiCaps },
                            { l: 'T20I', v: currentPlayer.t20Caps },
                            { l: 'IPL', v: currentPlayer.iplCaps },
                          ].map((c) => (
                            <div
                              key={c.l}
                              className="bg-[#0b031d]/90 border border-purple-500/35 py-1"
                            >
                              <span className="block text-[9px] font-bold text-purple-300">
                                {c.l}
                              </span>
                              <span className="font-mono-num text-xs font-extrabold text-white">
                                {c.v ?? '—'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Base Price & Previous Team */}
                      <div className="flex items-stretch gap-2 pt-0.5">
                        <div className="flex-1 -skew-x-6 bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950 px-3 py-1.5 flex items-center justify-between gap-2 shadow-lg">
                          <span className="skew-x-6 text-[9px] font-extrabold uppercase tracking-widest shrink-0">
                            BASE
                          </span>
                          <span className="skew-x-6 font-display text-base sm:text-lg font-extrabold font-mono-num whitespace-nowrap">
                            {formatCurrency(currentPlayer.basePriceLakhs)}
                          </span>
                        </div>
                        {currentPlayer.previousTeamCode && (
                          <div className="bg-[#110429] border border-purple-400/50 px-2 py-1 flex items-center gap-1.5">
                            {prevTeamMeta && (
                              <img
                                src={prevTeamMeta.logoUrl}
                                alt={prevTeamMeta.code}
                                className="w-5 h-5 object-contain"
                              />
                            )}
                            <span className="font-display text-xs font-bold text-purple-100">
                              {currentPlayer.previousTeamCode}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="waiting-player"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="-skew-x-6 bg-[#1b073a]/90 border-l-4 border-yellow-400 px-6 py-8 shadow-2xl"
              >
                <div className="skew-x-6 flex items-center gap-3">
                  <Gavel className="w-8 h-8 text-yellow-400 animate-bounce" />
                  <div>
                    <p className="font-display text-2xl font-extrabold uppercase text-white">
                      NEXT PLAYER ENTERING
                    </p>
                    <p className="text-xs text-purple-200">
                      Stand by for the next reveal on the auction stage...
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* CENTER SPACE: KEPT OPEN SO 3D WCC3 BALLROOM, STAGE, TROPHY & BIDDING TABLES ARE CLEARLY VISIBLE */}
        <div className="hidden lg:block flex-1" />

        {/* RIGHT WCC3 FRANCHISE PURSE STRIP (Exact WCC3 Gold-Active / Royal-Purple List Styling) */}
        <div
          className={`pointer-events-auto w-full lg:w-[295px] xl:w-[320px] ${
            mobilePanel === 'TEAMS' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="bg-[#14052e]/88 border-r-4 border-fuchsia-500 backdrop-blur-sm shadow-2xl p-2.5">
            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-purple-500/40 px-1">
              <span className="font-display text-sm font-extrabold uppercase tracking-[0.18em] text-yellow-300">
                FRANCHISES
              </span>
              <span className="text-[10px] font-bold uppercase text-purple-200">
                PURSE • OS • SQ
              </span>
            </div>

            <div className="space-y-1">
              {auction?.teamSquads.map((ts) => {
                const isLeading = ts.teamId === auction.highestBidderTeamId;
                const isMine = ts.teamId === myMember?.team?.id;

                return (
                  <motion.div
                    key={ts.teamId}
                    animate={isLeading ? { x: -6, scale: 1.02 } : { x: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                    onClick={() => {
                      soundEngine.playClick();
                      setHubTab('SQUADS');
                      setHubOpen(true);
                    }}
                    className={`-skew-x-6 px-2.5 py-1 flex items-center justify-between gap-2 text-xs cursor-pointer border transition ${
                      isLeading
                        ? 'bg-yellow-400 text-slate-950 border-white shadow-[0_0_20px_rgba(250,204,21,0.7)] font-extrabold'
                        : isMine
                        ? 'bg-purple-800/85 text-white border-cyan-400'
                        : 'bg-[#1c093f]/85 text-slate-100 border-purple-500/30 hover:border-yellow-400/60'
                    }`}
                  >
                    <div className="skew-x-6 flex items-center gap-2 min-w-0">
                      <img
                        src={ts.team.logoUrl}
                        alt={ts.team.code}
                        className="w-5 h-5 object-contain shrink-0"
                      />
                      <span className="font-display text-sm font-extrabold uppercase">
                        {ts.team.code}
                      </span>
                      {isLeading && (
                        <span className="px-1 bg-slate-950 text-yellow-300 text-[9px] font-extrabold uppercase">
                          BID
                        </span>
                      )}
                      {isMine && !isLeading && (
                        <span className="px-1 bg-cyan-400 text-slate-950 text-[9px] font-extrabold uppercase">
                          YOU
                        </span>
                      )}
                    </div>

                    <div className="skew-x-6 flex items-center gap-2 font-mono-num text-[11px]">
                      <span className={isLeading ? 'text-slate-950 font-extrabold' : 'text-emerald-300 font-bold'}>
                        {formatCurrencyCompact(ts.purseRemainingLakhs)}
                      </span>
                      <span className={isLeading ? 'text-slate-900' : 'text-purple-200'}>
                        {ts.overseasCount}/{room.settings.maxOverseas}
                      </span>
                      <span className={isLeading ? 'text-slate-950 font-bold' : 'text-white font-bold'}>
                        {ts.playersCount}/{room.settings.maxSquadSize}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM WCC3 GAME BIDDING BAR */}
      <div className="relative z-20 bg-gradient-to-t from-[#090216] via-[#170636]/95 to-[#170636]/80 border-t-2 border-fuchsia-500/70 px-3 sm:px-5 py-2.5">
        {/* Bid Toast & Error */}
        <AnimatePresence>
          {bidToast && (
            <motion.div
              key={bidFlashKey}
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              className="absolute -top-9 right-5 -skew-x-12 bg-yellow-400 text-slate-950 px-4 py-1 text-xs font-extrabold uppercase tracking-wider shadow-[0_0_20px_rgba(250,204,21,0.65)]"
            >
              <span className="skew-x-12 inline-block">{bidToast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {bidError && (
          <div className="mb-2 px-3 py-1.5 bg-rose-600/30 border-l-4 border-rose-400 text-rose-100 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            {bidError}
          </div>
        )}

        <div className="max-w-[1600px] mx-auto grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          {/* LEFT: YOUR TEAM WALLET + AUCTION HUB */}
          <div className="md:col-span-3 flex items-center justify-between md:justify-start gap-2">
            {myMember?.team && myTeamSquad ? (
              <div className="-skew-x-6 bg-[#110429] border-l-4 border-yellow-400 px-3 py-1.5 flex items-center gap-2.5 flex-1 md:flex-initial min-w-0">
                <img
                  src={myMember.team.logoUrl}
                  alt={myMember.team.code}
                  className="skew-x-6 w-9 h-9 object-contain shrink-0"
                />
                <div className="skew-x-6 min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-purple-200 flex items-center gap-1">
                    <Wallet className="w-3 h-3 text-yellow-400" /> BAL:{' '}
                    <span className="text-yellow-300 font-mono-num text-xs">
                      {formatCurrencyCompact(myTeamSquad.purseRemainingLakhs)}
                    </span>
                  </p>
                  <p className="text-[10px] text-purple-200 font-mono-num truncate">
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
              <div className="-skew-x-6 bg-[#110429] border-l-4 border-purple-400 px-3 py-2 text-xs font-extrabold uppercase">
                <span className="skew-x-6 inline-block">Spectator</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setHubOpen(true);
              }}
              className="-skew-x-12 px-3.5 py-2.5 bg-gradient-to-r from-purple-700 to-fuchsia-600 hover:from-purple-600 hover:to-fuchsia-500 border border-yellow-400/70 text-white font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg shrink-0"
            >
              <LayoutGrid className="w-4 h-4 skew-x-12 text-yellow-300" />
              <span className="skew-x-12">AUCTION HUB</span>
            </button>
          </div>

          {/* CENTER: ANIMATED CURRENT BID + RADIAL TIMER + BIDDING FRANCHISE */}
          <div className="md:col-span-6 flex items-center justify-center gap-2 sm:gap-3">
            {/* Radial Countdown Ring */}
            <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
              <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                <circle
                  cx="28"
                  cy="28"
                  r={radius}
                  fill="rgba(12, 3, 28, 0.85)"
                  stroke="rgba(168, 85, 247, 0.35)"
                  strokeWidth="4"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={radius}
                  fill="none"
                  stroke={secondsLeft <= 5 ? '#f43f5e' : '#facc15'}
                  strokeWidth="4"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-200"
                />
              </svg>
              <span
                className={`absolute font-mono-num text-sm font-extrabold ${
                  secondsLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-yellow-300'
                }`}
              >
                {secondsLeft}s
              </span>
            </div>

            {/* CURRENT BID Display */}
            <motion.div
              key={`bid-${auction?.currentBidLakhs || 0}-${bidFlashKey}`}
              initial={{ scale: 0.88 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 16 }}
              className="-skew-x-12 flex-1 bg-gradient-to-r from-[#2e0b5c] via-[#4a107c] to-[#2e0b5c] border-2 border-yellow-400 px-4 py-1.5 text-center shadow-[0_0_25px_rgba(250,204,21,0.35)]"
            >
              <span className="skew-x-12 block text-[10px] font-extrabold uppercase tracking-[0.22em] text-yellow-200">
                {highestTeam ? 'CURRENT BID' : 'OPENING BASE'}
              </span>
              <span className="skew-x-12 block font-display text-2xl sm:text-3xl font-extrabold text-yellow-300 font-mono-num leading-tight">
                {currentPlayer
                  ? auction?.currentBidLakhs
                    ? formatCurrency(auction.currentBidLakhs)
                    : formatCurrency(currentPlayer.basePriceLakhs)
                  : '—'}
              </span>
            </motion.div>

            {/* BID BY TEAM Plaque */}
            <div
              className="-skew-x-12 px-3 sm:px-4 py-1.5 min-w-[128px] sm:min-w-[165px] bg-[#120429] border-2 flex items-center justify-center min-h-[56px]"
              style={{ borderColor: highestTeam ? activeColor : 'rgba(168,85,247,0.4)' }}
            >
              {highestTeam ? (
                <motion.div
                  key={highestTeam.id + bidFlashKey}
                  initial={{ scale: 0.85 }}
                  animate={{ scale: 1 }}
                  className="skew-x-12 flex items-center gap-2"
                >
                  <img
                    src={highestTeam.logoUrl}
                    alt={highestTeam.code}
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <div>
                    <span className="block text-[9px] font-extrabold uppercase tracking-widest text-purple-300">
                      BID BY
                    </span>
                    <span className="font-display text-lg font-extrabold uppercase text-white leading-none">
                      {highestTeam.code}
                    </span>
                  </div>
                </motion.div>
              ) : (
                <div className="skew-x-12 text-center">
                  <span className="block text-[9px] font-extrabold uppercase tracking-widest text-purple-400">
                    BID BY
                  </span>
                  <span className="font-display text-xs font-bold uppercase text-purple-200">
                    NO BIDS
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: GAME-STYLE RAISE PADDLE / BID TRIGGER */}
          <div className="md:col-span-3 flex flex-col items-stretch">
            {myMember?.team ? (
              <>
                <motion.button
                  type="button"
                  disabled={!canBid}
                  whileTap={canBid ? { scale: 0.94 } : undefined}
                  onClick={onPlaceBid}
                  className={`-skew-x-12 w-full py-3 px-4 font-display text-lg sm:text-xl font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer ${
                    canBid
                      ? 'bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-500 text-slate-950 border-2 border-white shadow-[0_0_30px_rgba(250,204,21,0.6)] hover:brightness-110'
                      : 'bg-[#1a0938] text-purple-300/60 border border-purple-500/35 cursor-not-allowed'
                  }`}
                >
                  <Gavel className="w-5 h-5 skew-x-12" />
                  <span className="skew-x-12">
                    {bidding
                      ? 'RAISING PADDLE...'
                      : canBid && auction
                      ? `BID ${formatCurrencyCompact(auction.nextBidLakhs)}`
                      : bidBlockReason || 'BID UNAVAILABLE'}
                  </span>
                </motion.button>
                {auction && currentPlayer && (
                  <p className="mt-1 text-[10px] text-center text-purple-200 font-mono-num">
                    Step +{formatCurrencyCompact(room.settings.bidIncrementLakhs)} • Next{' '}
                    {formatCurrencyCompact(auction.nextBidLakhs)}
                  </p>
                )}
              </>
            ) : (
              <div className="-skew-x-12 bg-[#1a0938] border border-purple-400/40 py-2.5 px-4 text-center text-xs font-extrabold uppercase tracking-wider text-purple-200">
                <span className="skew-x-12 inline-block">Live Broadcast View</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AUCTION HUB SLIDE-OUT DRAWER (Squads, Pool, Live Feed, Members) */}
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
              className="w-full max-w-xl h-full bg-[#120429] border-l-4 border-yellow-400 p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-purple-500/40 pb-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-yellow-300">
                    FRANCHISE CONTROL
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
                  className="p-2 bg-purple-900/70 border border-purple-400/50 text-white hover:bg-purple-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 bg-[#0b021b] p-1 border border-purple-500/35">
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
                    className={`py-2 px-1 text-[11px] font-extrabold uppercase tracking-wider cursor-pointer transition ${
                      hubTab === t.id
                        ? 'bg-yellow-400 text-slate-950'
                        : 'text-purple-200 hover:text-white'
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
                    <Search className="w-4 h-4 text-purple-300 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={poolSearch}
                      onChange={(e) => onPoolSearchChange(e.target.value)}
                      placeholder="Search player or country..."
                      className="w-full pl-9 pr-3 py-2 bg-[#0b021b] border border-purple-500/40 text-xs text-white focus:outline-none focus:border-yellow-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={poolRoleFilter}
                      onChange={(e) => onPoolRoleFilterChange(e.target.value)}
                      className="px-2.5 py-1.5 bg-[#0b021b] border border-purple-500/40 text-xs text-white"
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
                      className="px-2.5 py-1.5 bg-[#0b021b] border border-purple-500/40 text-xs text-white"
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
                        className={`px-3 py-2 border text-xs flex items-center justify-between gap-2 ${
                          ap.status === 'ACTIVE'
                            ? 'bg-yellow-400/20 border-yellow-400'
                            : 'bg-[#0b021b]/85 border-purple-500/30'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {ap.player.registerOrder && ap.player.registerOrder > 0
                              ? `#${ap.player.registerOrder} `
                              : ''}
                            {ap.player.fullName}
                            {ap.player.isMarquee && (
                              <span className="ml-1.5 px-1.5 py-0.5 bg-yellow-400/25 text-yellow-300 text-[9px] font-bold uppercase">
                                MARQUEE
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] text-purple-200">
                            {ap.player.country} • {formatRole(ap.player.playingRole)} • Base{' '}
                            {formatCurrencyCompact(ap.player.basePriceLakhs)}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase shrink-0 ${
                            ap.status === 'SOLD'
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : ap.status === 'UNSOLD'
                              ? 'bg-slate-800 text-slate-300'
                              : ap.status === 'ACTIVE'
                              ? 'bg-yellow-400 text-slate-950'
                              : 'bg-purple-900 text-purple-200'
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
                      className="bg-[#0b021b]/85 border border-purple-500/30 px-3 py-2 text-xs"
                    >
                      <p className="text-slate-100">{ev.message}</p>
                      <span className="text-[10px] text-purple-300">
                        {new Date(ev.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {hubTab === 'MEMBERS' && (
                <div className="space-y-2">
                  <h3 className="font-display text-base font-bold uppercase text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-yellow-400" />
                    CONNECTED PARTICIPANTS ({room.members.length})
                  </h3>
                  {room.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-xs px-3 py-2 bg-[#0b021b]/85 border border-purple-500/30"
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
                          <span className="text-[10px] font-bold text-yellow-300">
                            ({m.team.code})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.isOwner && <CheckCircle2 className="w-3.5 h-3.5 text-yellow-400" />}
                        {isOwner && !m.isOwner && (
                          <button
                            type="button"
                            onClick={() => onKickLive(m.userId)}
                            title={`Kick ${m.displayName}`}
                            className="p-1 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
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
