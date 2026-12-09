import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gavel } from 'lucide-react';
import { Player, Team } from '../types';
import { formatCurrency, formatRole } from '../utils/format';
import { PlayerAvatar } from './PlayerAvatar';

export interface LotResultBanner {
  status: 'SOLD' | 'UNSOLD';
  player: Player;
  winningTeam: Team | null;
  amountLakhs: number;
}

interface SoldOverlayProps {
  result: LotResultBanner | null;
}

const SPARKS = [
  { x: -160, y: -120, delay: 0.08 },
  { x: 165, y: -115, delay: 0.1 },
  { x: -195, y: 15, delay: 0.12 },
  { x: 195, y: 20, delay: 0.14 },
  { x: -135, y: 125, delay: 0.16 },
  { x: 145, y: 130, delay: 0.12 },
  { x: 0, y: -155, delay: 0.06 },
  { x: -75, y: -145, delay: 0.11 },
  { x: 80, y: -140, delay: 0.09 },
];

export const SoldOverlay: React.FC<SoldOverlayProps> = ({ result }) => {
  const isSold = result?.status === 'SOLD' && Boolean(result.winningTeam);
  const teamColor = result?.winningTeam?.primaryColor || '#facc15';

  return (
    <AnimatePresence>
      {result && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#030613]/88 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden"
        >
          {/* Stadium Team-Color Radial Burst */}
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1.4, opacity: isSold ? 0.45 : 0.25 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="pointer-events-none absolute w-[560px] h-[560px] rounded-full blur-3xl"
            style={{
              background: isSold
                ? `radial-gradient(circle, ${teamColor} 0%, transparent 70%)`
                : 'radial-gradient(circle, #475569 0%, transparent 70%)',
            }}
          />

          {/* Golden Spark Burst for SOLD */}
          {isSold &&
            SPARKS.map((sp, i) => (
              <motion.span
                key={i}
                initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
                animate={{ x: sp.x, y: sp.y, scale: [0.5, 1.3, 0], opacity: [1, 1, 0] }}
                transition={{ duration: 0.85, delay: sp.delay, ease: 'easeOut' }}
                className="pointer-events-none absolute w-3 h-3 rounded-full"
                style={{ backgroundColor: i % 2 === 0 ? '#fde047' : teamColor }}
              />
            ))}

          <motion.div
            initial={{ scale: 0.72, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            className={`relative max-w-xl w-full rounded-3xl p-6 sm:p-8 text-center border-2 shadow-2xl overflow-hidden ${
              isSold
                ? 'bg-gradient-to-b from-[#131e46] via-[#0a112b] to-[#050817]'
                : 'bg-gradient-to-b from-slate-900 to-slate-950 border-slate-600'
            }`}
            style={
              isSold
                ? {
                    borderColor: teamColor,
                    boxShadow: `0 0 90px ${teamColor}66`,
                  }
                : undefined
            }
          >
            {/* Gavel Slam with Shockwave Ring */}
            <div className="relative w-20 h-20 mx-auto mb-3 flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.5, opacity: 0.9 }}
                animate={{ scale: 2.1, opacity: 0 }}
                transition={{ duration: 0.65, delay: 0.12 }}
                className="absolute inset-0 rounded-full border-2"
                style={{ borderColor: isSold ? '#fde047' : '#94a3b8' }}
              />
              <motion.div
                initial={{ rotate: -55, scale: 1.7 }}
                animate={{ rotate: [0, 12, 0], scale: 1 }}
                transition={{ duration: 0.45 }}
                className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-xl ${
                  isSold ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Gavel className="w-8 h-8" />
              </motion.div>
            </div>

            {/* Stamp Headline */}
            <motion.div
              initial={{ scale: 2.1, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.12, type: 'spring', stiffness: 260, damping: 16 }}
              className={`font-display text-5xl sm:text-6xl font-extrabold tracking-[0.22em] uppercase ${
                isSold ? 'gold-shimmer-text drop-shadow-[0_4px_20px_rgba(250,204,21,0.5)]' : 'text-slate-400'
              }`}
            >
              {result.status}!
            </motion.div>

            {/* Player Spotlight */}
            <div className="mt-5 flex flex-col items-center">
              <PlayerAvatar player={result.player} size="md" />
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
                {result.player.fullName}
              </h2>
              <p className="mt-1 text-xs font-bold uppercase tracking-widest text-cyan-300">
                {result.player.country} • {formatRole(result.player.playingRole)}
              </p>
            </div>

            {/* Winning Franchise & Final Price */}
            {isSold && result.winningTeam ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22 }}
                className="mt-5 pt-5 border-t border-slate-700/70 flex flex-col items-center"
              >
                <p className="text-[11px] font-extrabold uppercase tracking-[0.28em] text-emerald-300">
                  ACQUIRED BY {result.winningTeam.name.toUpperCase()}
                </p>
                <div className="mt-3 flex items-center justify-center gap-4 px-5 py-2.5 rounded-2xl bg-slate-950/85 border border-slate-700/80">
                  <img
                    src={result.winningTeam.logoUrl}
                    alt={result.winningTeam.name}
                    className="w-14 h-14 object-contain drop-shadow-lg"
                  />
                  <div className="text-left">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      FINAL HAMMER PRICE
                    </span>
                    <span className="font-display text-3xl sm:text-4xl font-extrabold gold-shimmer-text font-mono-num">
                      {formatCurrency(result.amountLakhs)}
                    </span>
                  </div>
                </div>
              </motion.div>
            ) : (
              <p className="mt-5 pt-4 border-t border-slate-800 text-sm text-slate-400">
                No valid bids received. Advancing to the next player...
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
