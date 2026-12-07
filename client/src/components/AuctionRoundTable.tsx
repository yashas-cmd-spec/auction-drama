import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Player, TeamSquadEntry } from '../types';
import { formatCurrencyCompact, formatRole } from '../utils/format';
import { PlayerAvatar } from './PlayerAvatar';

interface AuctionRoundTableProps {
  teamSquads: TeamSquadEntry[];
  highestBidderTeamId: string | null;
  currentBidLakhs: number;
  currentPlayer: Player | null;
  myTeamId: string | null;
  lastBidSeq: number;
}

// 10 seat coordinates (% of arena) arranged symmetrically around the elliptical auction hall table
const SEAT_COORDS: { x: number; y: number }[] = [
  { x: 50, y: 12 }, // Top Center
  { x: 76, y: 18 }, // Top Right
  { x: 87, y: 42 }, // Mid-Upper Right
  { x: 85, y: 70 }, // Mid-Lower Right
  { x: 67, y: 87 }, // Bottom Right
  { x: 33, y: 87 }, // Bottom Left
  { x: 15, y: 70 }, // Mid-Lower Left
  { x: 13, y: 42 }, // Mid-Upper Left
  { x: 24, y: 18 }, // Top Left
  { x: 50, y: 88 }, // Bottom Center
];

export const AuctionRoundTable: React.FC<AuctionRoundTableProps> = ({
  teamSquads,
  highestBidderTeamId,
  currentBidLakhs,
  currentPlayer,
  myTeamId,
  lastBidSeq,
}) => {
  // Simulated cinematic camera focus: zooms/pans briefly toward the bidding team, then returns center
  const [cameraTarget, setCameraTarget] = useState<{ x: number; y: number; scale: number }>({
    x: 0,
    y: 0,
    scale: 1,
  });

  useEffect(() => {
    if (!highestBidderTeamId || lastBidSeq === 0) {
      setCameraTarget({ x: 0, y: 0, scale: 1 });
      return;
    }
    const idx = teamSquads.findIndex((ts) => ts.teamId === highestBidderTeamId);
    if (idx === -1) return;
    const seat = SEAT_COORDS[idx % SEAT_COORDS.length];
    const offsetX = (50 - seat.x) * 0.22;
    const offsetY = (50 - seat.y) * 0.22;
    setCameraTarget({ x: offsetX, y: offsetY, scale: 1.07 });

    const resetTimer = setTimeout(() => {
      setCameraTarget({ x: 0, y: 0, scale: 1 });
    }, 1150);

    return () => clearTimeout(resetTimer);
  }, [highestBidderTeamId, lastBidSeq, teamSquads]);

  const activeTeam = teamSquads.find((ts) => ts.teamId === highestBidderTeamId);

  return (
    <div className="broadcast-panel rounded-2xl p-4 overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-400">
            VIRTUAL AUCTION HALL
          </p>
          <h3 className="font-display text-lg font-bold uppercase text-white">
            10 FRANCHISE BIDDING TABLES
          </h3>
        </div>
        {activeTeam && currentBidLakhs > 0 && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/50 text-xs font-bold text-amber-300">
            <img
              src={activeTeam.team.logoUrl}
              alt={activeTeam.team.code}
              className="w-4 h-4 object-contain"
            />
            <span>
              Spotlight: {activeTeam.team.code} ({formatCurrencyCompact(currentBidLakhs)})
            </span>
          </div>
        )}
      </div>

      {/* Desktop / Tablet Elliptical Round Table with Simulated Camera Pan */}
      <div className="hidden md:block relative w-full h-[410px] rounded-2xl bg-[#050811] border border-slate-800/90 overflow-hidden">
        <motion.div
          animate={{
            x: `${cameraTarget.x}%`,
            y: `${cameraTarget.y}%`,
            scale: cameraTarget.scale,
          }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          className="relative w-full h-full"
        >
          {/* Central Round Table Surface — Shows Current Player Image + Live Bidding Status */}
          <div className="absolute inset-x-[24%] inset-y-[25%] rounded-full border-2 border-amber-500/40 bg-[radial-gradient(ellipse_at_center,rgba(30,41,59,0.85)_0%,rgba(6,9,17,0.97)_75%)] shadow-[inset_0_0_50px_rgba(212,175,55,0.16)] flex flex-col items-center justify-center text-center px-5">
            {currentPlayer ? (
              <div className="flex items-center gap-4 max-w-md">
                <PlayerAvatar player={currentPlayer} size="sm" />
                <div className="text-left min-w-0">
                  <p className="text-[9px] uppercase tracking-[0.24em] text-amber-400 font-bold">
                    {currentPlayer.setCode === 'MARQUEE'
                      ? 'MARQUEE PLAYERS SET'
                      : currentPlayer.setNumber && currentPlayer.setCode
                      ? `SET ${currentPlayer.setNumber} • ${currentPlayer.setCode} • LOT #${currentPlayer.registerOrder}`
                      : 'ON THE BLOCK'}
                  </p>
                  <p className="font-display text-lg font-extrabold text-white uppercase truncate">
                    {currentPlayer.fullName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {currentPlayer.country} • {formatRole(currentPlayer.playingRole)}
                  </p>

                  {activeTeam && currentBidLakhs > 0 ? (
                    <motion.div
                      key={activeTeam.teamId + currentBidLakhs}
                      initial={{ scale: 0.9, opacity: 0.5 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mt-1.5 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/50"
                    >
                      <img
                        src={activeTeam.team.logoUrl}
                        alt={activeTeam.team.code}
                        className="w-5 h-5 object-contain"
                      />
                      <span className="font-display text-xs font-extrabold text-amber-300 uppercase">
                        {activeTeam.team.code}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-white">
                        {formatCurrencyCompact(currentBidLakhs)}
                      </span>
                    </motion.div>
                  ) : (
                    <p className="mt-1 text-xs font-semibold text-amber-300/90 font-mono-num">
                      Base: {formatCurrencyCompact(currentPlayer.basePriceLakhs)} • Awaiting Bids
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="font-display text-xl font-bold text-slate-400 uppercase">
                Preparing Next Lot...
              </p>
            )}
          </div>

          {/* 10 Team Tables around the Arena */}
          {teamSquads.map((ts, idx) => {
            const seat = SEAT_COORDS[idx % SEAT_COORDS.length];
            const isHighest = ts.teamId === highestBidderTeamId;
            const isMine = ts.teamId === myTeamId;

            return (
              <div
                key={ts.teamId}
                style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isHighest ? 'z-20' : isMine ? 'z-10' : 'z-0'
                }`}
              >
                <motion.div
                  animate={{
                    scale: isHighest ? 1.1 : 1,
                  }}
                  transition={{ duration: 0.25 }}
                  className={`relative w-36 rounded-xl px-2.5 py-2 border backdrop-blur-md transition-colors ${
                    isHighest
                      ? 'bg-slate-900/95 border-amber-400 shadow-[0_0_28px_rgba(212,175,55,0.7)]'
                      : isMine
                      ? 'bg-slate-900/90 border-sky-400/75'
                      : 'bg-slate-950/90 border-slate-800/90 opacity-95'
                  }`}
                >
                  {isHighest && (
                    <div
                      className="pointer-events-none absolute -inset-2 rounded-2xl blur-md opacity-45"
                      style={{ backgroundColor: ts.team.primaryColor }}
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-2.5">
                    <div
                      className="w-10 h-10 rounded-lg bg-slate-900/90 border border-slate-700/70 p-1 flex items-center justify-center shrink-0"
                      style={{ boxShadow: `inset 0 0 12px ${ts.team.primaryColor}33` }}
                    >
                      <img
                        src={ts.team.logoUrl}
                        alt={ts.team.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs font-extrabold text-white tracking-wider">
                          {ts.team.code}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono-num">
                          {ts.availableSlots !== undefined
                            ? `${ts.availableSlots}S • ${ts.availableOverseasSlots ?? 0}OS`
                            : `${ts.playersCount}P`}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono-num font-bold text-emerald-300 truncate">
                        {formatCurrencyCompact(ts.purseRemainingLakhs)}
                      </p>
                    </div>
                  </div>
                  {isHighest && currentBidLakhs > 0 && (
                    <div className="relative z-10 mt-1 text-center py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-extrabold uppercase tracking-wider">
                      BID {formatCurrencyCompact(currentBidLakhs)}
                    </div>
                  )}
                  {isMine && !isHighest && (
                    <div className="relative z-10 mt-0.5 text-center text-[9px] font-bold text-sky-400 uppercase tracking-wider">
                      YOUR TEAM
                    </div>
                  )}
                </motion.div>
              </div>
            );
          })}
        </motion.div>
      </div>

      {/* Mobile Compact Paddock with Current Player Image */}
      <div className="space-y-3 md:hidden">
        {currentPlayer && (
          <div className="rounded-xl bg-slate-950/90 border border-amber-400/40 p-3 flex items-center gap-3">
            <PlayerAvatar player={currentPlayer} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-extrabold text-white uppercase truncate">
                {currentPlayer.fullName}
              </p>
              <p className="text-[11px] text-slate-400">
                {activeTeam && currentBidLakhs > 0
                  ? `${activeTeam.team.code} leading at ${formatCurrencyCompact(currentBidLakhs)}`
                  : `Base: ${formatCurrencyCompact(currentPlayer.basePriceLakhs)}`}
              </p>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {teamSquads.map((ts) => {
            const isHighest = ts.teamId === highestBidderTeamId;
            const isMine = ts.teamId === myTeamId;
            return (
              <div
                key={ts.teamId}
                className={`rounded-xl p-2.5 border flex items-center gap-2 ${
                  isHighest
                    ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(212,175,55,0.4)]'
                    : isMine
                    ? 'bg-slate-900 border-sky-400/60'
                    : 'bg-slate-950/80 border-slate-800'
                }`}
              >
                <img
                  src={ts.team.logoUrl}
                  alt={ts.team.code}
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold text-white">
                    {ts.team.code} {isMine && <span className="text-sky-400">• YOU</span>}
                  </p>
                  <p className="text-[10px] text-emerald-300 font-mono-num">
                    {formatCurrencyCompact(ts.purseRemainingLakhs)} •{' '}
                    {ts.availableSlots !== undefined
                      ? `${ts.availableSlots} Slots (${ts.availableOverseasSlots ?? 0} OS)`
                      : `${ts.playersCount}P`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
