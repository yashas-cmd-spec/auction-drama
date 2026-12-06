import React from 'react';
import { motion } from 'framer-motion';
import { Player, Team } from '../types';
import { formatCurrency } from '../utils/format';

interface AuctioneerStageProps {
  player: Player | null;
  currentBidLakhs: number;
  highestTeam: Team | null;
  status: 'LIVE' | 'PAUSED' | 'HAMMER_SOLD' | 'HAMMER_UNSOLD' | 'WAITING';
}

export const AuctioneerStage: React.FC<AuctioneerStageProps> = ({
  player,
  currentBidLakhs,
  highestTeam,
  status,
}) => {
  const setPrefix =
    player?.setNumber && player?.setCode
      ? `Set ${player.setNumber} (${player.setCode}) • Lot #${player.registerOrder ?? ''} — `
      : '';

  let announcement = 'Awaiting next player on stage...';
  if (status === 'PAUSED') {
    announcement = 'Auction paused by the room host. Stand by.';
  } else if (status === 'HAMMER_SOLD' && player && highestTeam) {
    announcement = `SOLD! ${player.fullName} goes to ${highestTeam.name} for ${formatCurrency(currentBidLakhs)}!`;
  } else if (status === 'HAMMER_UNSOLD' && player) {
    announcement = `Going once, twice... ${player.fullName} goes UNSOLD.`;
  } else if (player && highestTeam && currentBidLakhs > 0) {
    announcement = `${setPrefix}Bid is at ${formatCurrency(currentBidLakhs)} with ${highestTeam.name}. Any advance?`;
  } else if (player) {
    announcement = `${setPrefix}Presenting ${player.fullName} at a reserve price of ${formatCurrency(player.basePriceLakhs)}. Do I hear an opening bid?`;
  }

  const isHammering = status === 'HAMMER_SOLD' || status === 'HAMMER_UNSOLD';

  return (
    <div className="flex items-center gap-4 px-4 py-3 rounded-2xl bg-gradient-to-r from-slate-950/90 via-[#10182b]/95 to-slate-950/90 border border-amber-400/30 shadow-lg">
      {/* Custom Illustrated Broadcast Auctioneer SVG */}
      <div className="relative w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-2xl bg-gradient-to-b from-amber-500/20 to-slate-900 border border-amber-400/50 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <linearGradient id="suitGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="goldTrim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f6e299" />
              <stop offset="100%" stopColor="#d4af37" />
            </linearGradient>
          </defs>
          {/* Podium */}
          <rect x="14" y="76" width="72" height="24" rx="4" fill="#0b101d" stroke="#d4af37" strokeWidth="1.5" />
          <rect x="44" y="81" width="12" height="6" rx="2" fill="url(#goldTrim)" />
          {/* Torso / Tailored Suit */}
          <path d="M25 76 C25 56, 36 52, 50 52 C64 52, 75 56, 75 76 Z" fill="url(#suitGrad)" stroke="#334155" strokeWidth="1" />
          {/* Shirt & Tie */}
          <polygon points="44,53 56,53 50,72" fill="#f8fafc" />
          <polygon points="48,54 52,54 51,70 49,70" fill="#d4af37" />
          {/* Head */}
          <circle cx="50" cy="34" r="13" fill="#e2b494" />
          {/* Hair */}
          <path d="M37 32 C37 21, 63 21, 63 32 C60 25, 40 25, 37 32 Z" fill="#1e293b" />
          {/* Broadcast Mic */}
          <path d="M39 40 Q43 44 49 44" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="50" cy="44" r="2" fill="#f59e0b" />
        </svg>

        {/* Animated Gavel Arm */}
        <motion.svg
          viewBox="0 0 40 40"
          className="absolute right-0.5 bottom-2 w-8 h-8 origin-bottom-right"
          animate={
            isHammering
              ? { rotate: [-35, 18, -10, 15, 0] }
              : currentBidLakhs > 0
              ? { rotate: [0, -14, 0] }
              : { rotate: 0 }
          }
          transition={{ duration: isHammering ? 0.5 : 0.35 }}
        >
          <rect x="14" y="20" width="20" height="4" rx="2" fill="#d4af37" transform="rotate(-35 20 22)" />
          <rect x="8" y="8" width="12" height="7" rx="2" fill="#b45309" stroke="#fde68a" strokeWidth="1" transform="rotate(-35 14 11)" />
        </motion.svg>
      </div>

      {/* Speech & Broadcast Callout */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
            AUCTIONEER STAGE
          </span>
          {status === 'LIVE' && (
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-red-400">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
              ON AIR
            </span>
          )}
        </div>
        <motion.p
          key={announcement}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-1.5 text-sm sm:text-base font-medium text-slate-100 leading-snug"
        >
          “{announcement}”
        </motion.p>
      </div>
    </div>
  );
};
