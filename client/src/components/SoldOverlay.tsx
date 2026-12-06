import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gavel } from 'lucide-react';
import { Player, Team } from '../types';
import { formatCurrency } from '../utils/format';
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

export const SoldOverlay: React.FC<SoldOverlayProps> = ({ result }) => {
  return (
    <AnimatePresence>
      {result && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.78, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18 }}
            className={`max-w-xl w-full rounded-3xl p-8 text-center border-2 shadow-2xl ${
              result.status === 'SOLD'
                ? 'bg-gradient-to-b from-[#131c33] to-[#070b14] border-amber-400 shadow-[0_0_90px_rgba(212,175,55,0.45)]'
                : 'bg-gradient-to-b from-slate-900 to-slate-950 border-slate-600'
            }`}
          >
            <motion.div
              initial={{ rotate: -45, scale: 1.5 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ duration: 0.45 }}
              className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-4 ${
                result.status === 'SOLD'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Gavel className="w-8 h-8" />
            </motion.div>

            <motion.div
              initial={{ scale: 1.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.35 }}
              className={`font-display text-5xl sm:text-6xl font-extrabold tracking-[0.22em] uppercase ${
                result.status === 'SOLD' ? 'gold-shimmer-text' : 'text-slate-400'
              }`}
            >
              {result.status}!
            </motion.div>

            <div className="mt-6 flex flex-col items-center">
              <PlayerAvatar player={result.player} size="md" />
              <h2 className="mt-3 font-display text-3xl font-extrabold uppercase text-white">
                {result.player.fullName}
              </h2>
              <p className="text-xs uppercase tracking-widest text-slate-400">
                {result.player.country} • {result.player.playingRole.replace('_', ' ')}
              </p>
            </div>

            {result.status === 'SOLD' && result.winningTeam ? (
              <div className="mt-6 pt-5 border-t border-slate-800 flex flex-col items-center">
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">
                  SOLD TO {result.winningTeam.name.toUpperCase()}
                </p>
                <div className="mt-3 flex items-center justify-center gap-3">
                  <img
                    src={result.winningTeam.logoUrl}
                    alt={result.winningTeam.name}
                    className="w-12 h-12 object-contain"
                  />
                  <span className="font-display text-3xl sm:text-4xl font-extrabold text-amber-300 font-mono-num">
                    {formatCurrency(result.amountLakhs)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-6 pt-4 border-t border-slate-800 text-sm text-slate-400">
                No valid bids received. Moving to the next lot...
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
