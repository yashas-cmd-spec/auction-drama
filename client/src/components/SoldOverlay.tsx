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
  { x: -175, y: -130, delay: 0.06 },
  { x: 180, y: -125, delay: 0.09 },
  { x: -210, y: 18, delay: 0.12 },
  { x: 210, y: 20, delay: 0.14 },
  { x: -145, y: 135, delay: 0.16 },
  { x: 155, y: 135, delay: 0.11 },
  { x: 0, y: -165, delay: 0.05 },
  { x: -85, y: -155, delay: 0.1 },
  { x: 90, y: -150, delay: 0.08 },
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
          className="fixed inset-0 z-50 bg-[#0d021d]/88 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden"
        >
          {/* WCC3 Purple/Magenta/Team Radial Burst */}
          <motion.div
            initial={{ scale: 0.35, opacity: 0 }}
            animate={{ scale: 1.5, opacity: isSold ? 0.55 : 0.3 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="pointer-events-none absolute w-[600px] h-[600px] rounded-full blur-3xl"
            style={{
              background: isSold
                ? `radial-gradient(circle, ${teamColor} 0%, #9333ea 45%, transparent 72%)`
                : 'radial-gradient(circle, #6b21a8 0%, transparent 70%)',
            }}
          />

          {/* Golden Spark Burst */}
          {isSold &&
            SPARKS.map((sp, i) => (
              <motion.span
                key={i}
                initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
                animate={{ x: sp.x, y: sp.y, scale: [0.5, 1.4, 0], opacity: [1, 1, 0] }}
                transition={{ duration: 0.85, delay: sp.delay, ease: 'easeOut' }}
                className="pointer-events-none absolute w-3 h-3 rotate-45"
                style={{ backgroundColor: i % 2 === 0 ? '#facc15' : '#ec4899' }}
              />
            ))}

          <motion.div
            initial={{ scale: 0.72, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            className="relative max-w-xl w-full p-6 sm:p-8 text-center border-2 shadow-2xl overflow-hidden bg-gradient-to-br from-[#2b0b59] via-[#170636] to-[#0a021a]"
            style={{
              borderColor: isSold ? '#facc15' : '#a855f7',
              boxShadow: isSold
                ? `0 0 90px ${teamColor}66`
                : '0 0 60px rgba(168, 85, 247, 0.35)',
              clipPath: 'polygon(0 0, 96% 0, 100% 7%, 100% 100%, 4% 100%, 0 93%)',
            }}
          >
            {/* Gavel Slam */}
            <div className="relative w-20 h-20 mx-auto mb-2 flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.5, opacity: 0.9 }}
                animate={{ scale: 2.2, opacity: 0 }}
                transition={{ duration: 0.65, delay: 0.1 }}
                className="absolute inset-0 rounded-full border-2"
                style={{ borderColor: isSold ? '#facc15' : '#c084fc' }}
              />
              <motion.div
                initial={{ rotate: -55, scale: 1.7 }}
                animate={{ rotate: [0, 12, 0], scale: 1 }}
                transition={{ duration: 0.45 }}
                className={`-skew-x-12 w-16 h-16 flex items-center justify-center shadow-xl ${
                  isSold ? 'bg-yellow-400 text-slate-950' : 'bg-purple-900 text-purple-200'
                }`}
              >
                <Gavel className="w-8 h-8 skew-x-12" />
              </motion.div>
            </div>

            {/* Stamp Headline */}
            <motion.div
              initial={{ scale: 2.1, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.12, type: 'spring', stiffness: 260, damping: 16 }}
              className={`-skew-x-6 font-display text-5xl sm:text-6xl font-extrabold tracking-[0.2em] uppercase ${
                isSold
                  ? 'text-yellow-300 drop-shadow-[0_4px_25px_rgba(250,204,21,0.75)]'
                  : 'text-purple-300'
              }`}
            >
              {result.status}!
            </motion.div>

            {/* Player Spotlight with Real Photo */}
            <div className="mt-4 flex flex-col items-center">
              <PlayerAvatar
                player={result.player}
                size="md"
                className="!rounded-none border-2 border-yellow-400"
              />
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
                {result.player.fullName}
              </h2>
              <p className="mt-1 text-xs font-bold uppercase tracking-widest text-fuchsia-300">
                {result.player.country} • {formatRole(result.player.playingRole)}
              </p>
            </div>

            {/* Winning Franchise & Final Price */}
            {isSold && result.winningTeam ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22 }}
                className="mt-5 pt-4 border-t border-purple-500/40 flex flex-col items-center"
              >
                <p className="text-[11px] font-extrabold uppercase tracking-[0.28em] text-yellow-300">
                  SOLD TO {result.winningTeam.name.toUpperCase()}
                </p>
                <div className="-skew-x-6 mt-3 flex items-center justify-center gap-4 px-6 py-2.5 bg-[#0e0324] border-2 border-yellow-400">
                  <img
                    src={result.winningTeam.logoUrl}
                    alt={result.winningTeam.name}
                    className="skew-x-6 w-14 h-14 object-contain drop-shadow-lg"
                  />
                  <div className="skew-x-6 text-left">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-purple-300">
                      FINAL HAMMER PRICE
                    </span>
                    <span className="font-display text-3xl sm:text-4xl font-extrabold text-yellow-300 font-mono-num">
                      {formatCurrency(result.amountLakhs)}
                    </span>
                  </div>
                </div>
              </motion.div>
            ) : (
              <p className="mt-5 pt-4 border-t border-purple-500/40 text-sm text-purple-200">
                No valid bids received. Advancing to the next player...
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
